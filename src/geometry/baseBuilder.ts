import * as THREE from 'three';
import { CaseStyle, FidgetConfig, KeySlotPosition } from '../types/fidget';
import {
  CELL_PAD_MM,
  MX_CUTOUT_BASE_MM,
  MX_PLATE_THICKNESS_MM,
  MX_POCKET_MM,
  computeKeySlots,
} from './layout';
import { buildLoftedRoundedSquare } from './keycapBuilder';
import { geometryToManifold, getManifold, manifoldToGeometry } from './manifoldEngine';

function createPadPolygon(size: number, style: CaseStyle): Array<[number, number]> {
  const half = size / 2;
  const shape = new THREE.Shape();

  if (style === 'rounded') {
    const r = 3.5;
    shape.moveTo(-half + r, -half);
    shape.lineTo(half - r, -half);
    shape.quadraticCurveTo(half, -half, half, -half + r);
    shape.lineTo(half, half - r);
    shape.quadraticCurveTo(half, half, half - r, half);
    shape.lineTo(-half + r, half);
    shape.quadraticCurveTo(-half, half, -half, half - r);
    shape.lineTo(-half, -half + r);
    shape.quadraticCurveTo(-half, -half, -half + r, -half);
  } else {
    const c = 3.5;
    shape.moveTo(-half + c, -half);
    shape.lineTo(half - c, -half);
    shape.lineTo(half, -half + c);
    shape.lineTo(half, half - c);
    shape.lineTo(half - c, half);
    shape.lineTo(-half + c, half);
    shape.lineTo(-half, half - c);
    shape.lineTo(-half, -half + c);
    shape.closePath();
  }

  return shape.getPoints(10).map((p) => [p.x, p.y]);
}

function createBridgePolygon(
  a: KeySlotPosition,
  b: KeySlotPosition,
  width: number
): Array<[number, number]> {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy * (width / 2);
  const ny = ux * (width / 2);

  return [
    [a.x + nx, a.y + ny],
    [b.x + nx, b.y + ny],
    [b.x - nx, b.y - ny],
    [a.x - nx, a.y - ny],
  ];
}

function computeKeyringAnchor(
  slots: KeySlotPosition[],
  position: FidgetConfig['keyringPosition']
): { holeX: number; holeZ: number; dirX: number; dirZ: number } {
  const padHalf = CELL_PAD_MM / 2;
  const holeOffsetFromEdge = 5.8;

  if (position === 'right') {
    const maxX = Math.max(...slots.map((s) => s.x));
    const candidates = slots.filter((s) => Math.abs(s.x - maxX) < 0.1);
    const avgY = candidates.reduce((acc, s) => acc + s.y, 0) / candidates.length;
    return {
      holeX: maxX + padHalf + holeOffsetFromEdge,
      holeZ: avgY,
      dirX: 1,
      dirZ: 0,
    };
  }

  if (position === 'top') {
    const minY = Math.min(...slots.map((s) => s.y));
    const candidates = slots.filter((s) => Math.abs(s.y - minY) < 0.1);
    const avgX = candidates.reduce((acc, s) => acc + s.x, 0) / candidates.length;
    return {
      holeX: avgX,
      holeZ: minY - padHalf - holeOffsetFromEdge,
      dirX: 0,
      dirZ: -1,
    };
  }

  const minX = Math.min(...slots.map((s) => s.x));
  const candidates = slots.filter((s) => Math.abs(s.x - minX) < 0.1);
  const avgY = candidates.reduce((acc, s) => acc + s.y, 0) / candidates.length;
  return {
    holeX: minX - padHalf - holeOffsetFromEdge,
    holeZ: avgY,
    dirX: -1,
    dirZ: 0,
  };
}

function createKeyringLugPolygon(
  holeRadius: number,
  holeX: number,
  holeZ: number,
  dirX: number,
  dirZ: number
): Array<[number, number]> {
  const outerRadius = Math.max(6.2, holeRadius + 3.8);
  const shape = new THREE.Shape();
  const backX = -9.0;
  shape.moveTo(backX, -outerRadius);
  shape.lineTo(0, -outerRadius);
  shape.absarc(0, 0, outerRadius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(backX, outerRadius);
  shape.closePath();

  const angle = Math.atan2(dirZ, dirX);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  return shape.getPoints(16).map((p) => [
    holeX + p.x * cosA - p.y * sinA,
    holeZ + p.x * sinA + p.y * cosA,
  ]);
}

/**
 * Builds the complete, guaranteed watertight 2-manifold Cherry MX fidget keyboard base.
 */
export function buildBaseGeometry(config: FidgetConfig): THREE.BufferGeometry {
  const { Manifold, CrossSection } = getManifold();
  const slots = computeKeySlots(config.keyCount, config.layout);
  const height = Math.max(11.0, Math.min(16.0, config.baseHeight));

  // 1. Build unified 2D footprint in (X, Z) plane using Clipper2 CrossSection
  const csParts: ReturnType<typeof CrossSection.ofPolygons>[] = [];
  const basePadPoly = createPadPolygon(CELL_PAD_MM, config.caseStyle);
  const basePadCS = CrossSection.ofPolygons([basePadPoly], 'Positive');

  for (const slot of slots) {
    csParts.push(basePadCS.translate([slot.x, slot.y]));
  }
  basePadCS.delete();

  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const dist = Math.hypot(slots[j].x - slots[i].x, slots[j].y - slots[i].y);
      if (dist > 0.1 && dist <= 24.5) {
        const bridgePoly = createBridgePolygon(slots[i], slots[j], CELL_PAD_MM);
        csParts.push(CrossSection.ofPolygons([bridgePoly], 'Positive'));
      }
    }
  }

  let holeCoords: { x: number; z: number } | null = null;
  const holeRadius = Math.max(1.5, Math.min(4.0, config.keyringHoleDiameter / 2));

  if (config.hasKeyring) {
    const anchor = computeKeyringAnchor(slots, config.keyringPosition);
    const lugPoly = createKeyringLugPolygon(
      holeRadius,
      anchor.holeX,
      anchor.holeZ,
      anchor.dirX,
      anchor.dirZ
    );
    csParts.push(CrossSection.ofPolygons([lugPoly], 'Positive'));
    holeCoords = { x: anchor.holeX, z: anchor.holeZ };
  }

  const footprintCS = CrossSection.union(csParts);
  csParts.forEach((c) => c.delete());

  // 2. Extrude cleanly from unified 2D footprint (note: 2D (x, y) maps to 3D (x, Y_up, z) after +90 deg X rotation)
  // Using Three.js ExtrudeGeometry on the unified Clipper2 polygon(s) gives crisp 0.6mm 45-deg top/bottom chamfers!
  const unifiedPolys = footprintCS.toPolygons();
  footprintCS.delete();

  const shapes: THREE.Shape[] = [];
  for (const poly of unifiedPolys) {
    if (poly.length < 3) continue;
    const s = new THREE.Shape();
    s.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) {
      s.lineTo(poly[k][0], poly[k][1]);
    }
    s.closePath();
    shapes.push(s);
  }

  const bevel = 0.6;
  const innerHeight = Math.max(2, height - bevel * 2);
  const bodyGeo = new THREE.ExtrudeGeometry(shapes, {
    depth: innerHeight,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  });
  // Rotate +90 deg around X: (x, y_2d, z_extrude) -> (x, -z_extrude, y_2d)
  // Then translate Y so minY === 0
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.computeBoundingBox();
  if (bodyGeo.boundingBox) {
    bodyGeo.translate(0, -bodyGeo.boundingBox.min.y, 0);
  }

  const bodyMan = geometryToManifold(bodyGeo);
  bodyGeo.dispose();

  // 3. Subtract switch cavities + optional keyring hole
  const subParts: ReturnType<typeof geometryToManifold>[] = [];
  const cutSize = MX_CUTOUT_BASE_MM + Math.max(0, Math.min(0.4, config.switchTolerance));
  const cutHalf = cutSize / 2;
  const pocketHalf = MX_POCKET_MM / 2;
  const plateBottomY = height - MX_PLATE_THICKNESS_MM;
  const chamferDrop = Math.max(1.0, pocketHalf - cutHalf);
  const chamferBottomY = plateBottomY - chamferDrop;

  const cutterGeo = buildLoftedRoundedSquare(
    [
      { y: -0.6, halfSize: pocketHalf, radius: 0.5 },
      { y: chamferBottomY, halfSize: pocketHalf, radius: 0.5 },
      { y: plateBottomY, halfSize: cutHalf, radius: 0.2 },
      { y: height + 0.8, halfSize: cutHalf, radius: 0.2 },
    ],
    3
  );
  const baseCutterMan = geometryToManifold(cutterGeo);
  cutterGeo.dispose();

  for (const slot of slots) {
    subParts.push(baseCutterMan.translate([slot.x, 0, slot.y]));
  }
  baseCutterMan.delete();

  if (holeCoords) {
    const holeCyl = Manifold.cylinder(height + 2.0, holeRadius, holeRadius, 32, false)
      .rotate([-90, 0, 0])
      .translate([holeCoords.x, -1.0, holeCoords.z]);
    subParts.push(holeCyl);
  }

  const cuttersUnion = Manifold.union(subParts);
  subParts.forEach((p) => p.delete());

  const finalMan = bodyMan.subtract(cuttersUnion);
  bodyMan.delete();
  cuttersUnion.delete();

  const geometry = manifoldToGeometry(finalMan);
  finalMan.delete();
  return geometry;
}
