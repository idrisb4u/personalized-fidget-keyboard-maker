import * as THREE from 'three';
import { CaseStyle, FidgetConfig, KeySlotPosition } from '../types/fidget';
import {
  CELL_PAD_MM,
  KEYWELL_PAD_MM,
  MX_CUTOUT_BASE_MM,
  MX_PLATE_THICKNESS_MM,
  MX_POCKET_MM,
  computeKeySlots,
} from './layout';
import { buildLoftedRoundedSquare } from './keycapBuilder';
import { geometryToManifold, getManifold, manifoldToGeometry } from './manifoldEngine';

const OUTER_BEVEL_MM = 0.45;

function createPadPolygon(
  size: number,
  cornerRadius: number,
  style: CaseStyle
): Array<[number, number]> {
  const half = size / 2;
  const c = Math.min(cornerRadius, half - 0.1);
  const shape = new THREE.Shape();

  if (style === 'rounded') {
    shape.moveTo(-half + c, -half);
    shape.lineTo(half - c, -half);
    shape.quadraticCurveTo(half, -half, half, -half + c);
    shape.lineTo(half, half - c);
    shape.quadraticCurveTo(half, half, half - c, half);
    shape.lineTo(-half + c, half);
    shape.quadraticCurveTo(-half, half, -half, half - c);
    shape.lineTo(-half, -half + c);
    shape.quadraticCurveTo(-half, -half, -half + c, -half);
  } else {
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

function unionSlotFootprint(
  slots: KeySlotPosition[],
  padSize: number,
  cornerRadius: number,
  style: CaseStyle
): Array<Array<[number, number]>> {
  const { CrossSection } = getManifold();
  const csParts: ReturnType<typeof CrossSection.ofPolygons>[] = [];
  const basePoly = createPadPolygon(padSize, cornerRadius, style);
  const baseCS = CrossSection.ofPolygons([basePoly], 'Positive');

  for (const slot of slots) {
    csParts.push(baseCS.translate([slot.x, slot.y]));
  }
  baseCS.delete();

  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const dist = Math.hypot(slots[j].x - slots[i].x, slots[j].y - slots[i].y);
      if (dist > 0.1 && dist <= 24.5) {
        const bridgePoly = createBridgePolygon(slots[i], slots[j], padSize);
        csParts.push(CrossSection.ofPolygons([bridgePoly], 'Positive'));
      }
    }
  }

  const unified = csParts.length === 1 ? csParts[0] : CrossSection.union(csParts);
  if (csParts.length > 1) csParts.forEach((c) => c.delete());

  const polys = unified.toPolygons();
  unified.delete();
  return polys;
}

function extrudePolygonsToY(
  polys: Array<Array<[number, number]>>,
  height: number,
  bevel: number
): THREE.BufferGeometry {
  const shapes: THREE.Shape[] = [];
  for (const poly of polys) {
    if (poly.length < 3) continue;
    const s = new THREE.Shape();
    s.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) {
      s.lineTo(poly[k][0], poly[k][1]);
    }
    s.closePath();
    shapes.push(s);
  }

  const innerHeight = Math.max(1.5, height - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth: innerHeight,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel > 0 ? 1 : 0,
  });

  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  return geo;
}

function computeKeyringAnchor(
  slots: KeySlotPosition[],
  position: FidgetConfig['keyringPosition']
): { holeX: number; holeZ: number; dirX: number; dirZ: number } {
  const padHalf = CELL_PAD_MM / 2 + OUTER_BEVEL_MM;
  // Compact minimal keyring offset (just enough wall between case and hole)
  const holeOffsetFromEdge = 3.2;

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

function buildKeyringLugGeometry(
  holeRadius: number,
  lugHeight: number,
  dirX: number,
  dirZ: number
): THREE.BufferGeometry {
  // Minimal 1.8mm ring wall around the keyring hole
  const outerRadius = Math.max(3.4, holeRadius + 1.8);
  const bevel = 0.35;
  const shape = new THREE.Shape();

  const backX = -6.0;
  shape.moveTo(backX, -outerRadius);
  shape.lineTo(0, -outerRadius);
  shape.absarc(0, 0, outerRadius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(backX, outerRadius);
  shape.closePath();

  const innerHeight = Math.max(1.5, lugHeight - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerHeight,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 16,
  });

  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }

  const angle = Math.atan2(dirZ, dirX);
  geo.rotateY(-angle);
  return geo;
}

function buildVaultedAcousticTunnel(
  a: KeySlotPosition,
  b: KeySlotPosition,
  floorY: number
): THREE.BufferGeometry {
  const dx = b.x - a.x;
  const dz = b.y - a.y;
  const dist = Math.hypot(dx, dz);

  // Compact 45-deg vaulted tunnel staying well below the 8.3mm plateBottomY
  const y0 = floorY + 0.3;
  const span = Math.max(4, dist - 2.0);
  const shape = new THREE.Shape();
  shape.moveTo(-3.8, y0);
  shape.lineTo(3.8, y0);
  shape.lineTo(3.8, y0 + 2.0);
  shape.lineTo(0.6, y0 + 5.2);
  shape.lineTo(-0.6, y0 + 5.2);
  shape.lineTo(-3.8, y0 + 2.0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -span / 2);

  const angle = Math.atan2(dx, dz);
  geo.rotateY(angle);
  geo.translate((a.x + b.x) / 2, 0, (a.y + b.y) / 2);
  return geo;
}

/**
 * Builds the filament-optimized, watertight 2-manifold Cherry MX fidget keyboard base
 * with minimal height (bare required for 8.3mm switch pins + floor), thin 1.6mm printable
 * bezel walls, recessed switch-hiding shroud, and compact 4.5mm-tall keyring notch.
 */
export function buildBaseGeometry(config: FidgetConfig): THREE.BufferGeometry {
  const { Manifold } = getManifold();
  const slots = computeKeySlots(config.keyCount, config.layout);
  const acoustic = config.acousticProfile ?? 'soft';

  // Bare minimum plateTopY: floor (1.0mm or 1.4mm) + 8.3mm switch pins + 0.5mm clearance
  const minPlateY = acoustic === 'soft' ? 10.2 : 9.8;
  const plateTopY = Math.max(minPlateY, Math.min(14.5, config.baseHeight));
  const shroudHeight = Math.max(0.0, Math.min(10.0, config.shroudHeight ?? 7.8));
  const totalHeight = plateTopY + shroudHeight;

  // 1. Unified outer case body (0 .. totalHeight) with lean 0.45mm 45-deg top & bottom chamfer
  const outerPolys = unionSlotFootprint(slots, CELL_PAD_MM, 2.2, config.caseStyle);
  const outerGeo = extrudePolygonsToY(outerPolys, totalHeight, OUTER_BEVEL_MM);
  const outerMan = geometryToManifold(outerGeo);
  outerGeo.dispose();

  const addParts: ReturnType<typeof geometryToManifold>[] = [outerMan];

  // 2. Minimal Keyring Notch (low-profile 4.5mm tab flush on print bed)
  let holeCoords: { x: number; z: number } | null = null;
  const holeRadius = Math.max(1.25, Math.min(3.0, config.keyringHoleDiameter / 2));

  if (config.hasKeyring) {
    const anchor = computeKeyringAnchor(slots, config.keyringPosition);
    const lugHeight = Math.min(totalHeight, 4.5);
    const lugGeo = buildKeyringLugGeometry(holeRadius, lugHeight, anchor.dirX, anchor.dirZ);
    lugGeo.translate(anchor.holeX, 0, anchor.holeZ);
    addParts.push(geometryToManifold(lugGeo));
    lugGeo.dispose();
    holeCoords = { x: anchor.holeX, z: anchor.holeZ };
  }

  const bodyMan = addParts.length === 1 ? addParts[0] : Manifold.union(addParts);
  if (addParts.length > 1) addParts.forEach((p) => p.delete());

  // 3. Subtract: recessed keywell + switch cutouts + acoustic chamber/ports + keyring hole
  const subParts: ReturnType<typeof geometryToManifold>[] = [];

  if (shroudHeight > 0.1) {
    const wellPolys = unionSlotFootprint(slots, KEYWELL_PAD_MM, 1.4, config.caseStyle);
    const wellGeo = extrudePolygonsToY(wellPolys, shroudHeight + 1.2, 0);
    wellGeo.translate(0, plateTopY, 0);
    subParts.push(geometryToManifold(wellGeo));
    wellGeo.dispose();
  }

  const cutSize = MX_CUTOUT_BASE_MM + Math.max(0, Math.min(0.4, config.switchTolerance));
  const cutHalf = cutSize / 2;
  const pocketHalf = acoustic === 'pitch' ? 7.6 : MX_POCKET_MM / 2;
  const plateBottomY = plateTopY - MX_PLATE_THICKNESS_MM;
  const chamferDrop = Math.max(0.85, pocketHalf - cutHalf);
  const chamferBottomY = plateBottomY - chamferDrop;

  // Bare minimum printable solid floor: 1.4mm for soft, 1.0mm (5 layers @ 0.2mm) for loud/pitch
  const cavityStartY = acoustic === 'soft' ? 1.4 : 1.0;

  const cutterGeo = buildLoftedRoundedSquare(
    [
      { y: cavityStartY, halfSize: pocketHalf, radius: 0.4 },
      { y: chamferBottomY, halfSize: pocketHalf, radius: 0.4 },
      { y: plateBottomY, halfSize: cutHalf, radius: 0.2 },
      { y: plateTopY + 1.2, halfSize: cutHalf, radius: 0.2 },
    ],
    3
  );
  const baseCutterMan = geometryToManifold(cutterGeo);
  cutterGeo.dispose();

  for (const slot of slots) {
    subParts.push(baseCutterMan.translate([slot.x, 0, slot.y]));
  }
  baseCutterMan.delete();

  if (acoustic === 'loud') {
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const dist = Math.hypot(slots[j].x - slots[i].x, slots[j].y - slots[i].y);
        if (dist > 0.1 && dist <= 24.5) {
          const tunnelGeo = buildVaultedAcousticTunnel(slots[i], slots[j], cavityStartY);
          subParts.push(geometryToManifold(tunnelGeo));
          tunnelGeo.dispose();
        }
      }
    }
    const loudPort = Manifold.cylinder(2.6, 2.8, 2.8, 28, false).rotate([-90, 0, 0]);
    for (const slot of slots) {
      subParts.push(loudPort.translate([slot.x, -0.6, slot.y]));
    }
    loudPort.delete();
  } else if (acoustic === 'pitch') {
    const pitchPort = Manifold.cylinder(2.6, 1.65, 1.65, 24, false).rotate([-90, 0, 0]);
    for (const slot of slots) {
      subParts.push(pitchPort.translate([slot.x, -0.6, slot.y]));
    }
    pitchPort.delete();
  }

  if (holeCoords) {
    const holeCyl = Manifold.cylinder(totalHeight + 2.0, holeRadius, holeRadius, 32, false)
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
