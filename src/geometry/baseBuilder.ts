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

  // Rotate +90 deg around X so 2D (x, y) maps to 3D (x, Y_up, z)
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
  const padHalf = CELL_PAD_MM / 2 + 0.8; // include outer 0.8mm bezel chamfer
  const holeOffsetFromEdge = 5.5;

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
  const outerRadius = Math.max(6.0, holeRadius + 3.6);
  const bevel = 0.6;
  const shape = new THREE.Shape();

  const backX = -10.0;
  shape.moveTo(backX, -outerRadius);
  shape.lineTo(0, -outerRadius);
  shape.absarc(0, 0, outerRadius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(backX, outerRadius);
  shape.closePath();

  const innerHeight = Math.max(2, lugHeight - bevel * 2);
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

  // Start 0.3mm above floorY and shorten span slightly so ends sit cleanly inside adjacent pockets
  // without coplanar face collisions on grid corners
  const y0 = floorY + 0.3;
  const span = Math.max(4, dist - 2.0);
  const shape = new THREE.Shape();
  shape.moveTo(-4.6, y0);
  shape.lineTo(4.6, y0);
  shape.lineTo(4.6, y0 + 2.8);
  shape.lineTo(0.6, y0 + 6.8);
  shape.lineTo(-0.6, y0 + 6.8);
  shape.lineTo(-4.6, y0 + 2.8);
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
 * Builds the complete, guaranteed watertight 2-manifold Cherry MX fidget keyboard base
 * with a raised recessed bezel shroud and acoustic chamber tuned for Loud / Pitch / Soft.
 * Prints right-side up cleanly with zero supports via 45-deg internal chamfers.
 */
export function buildBaseGeometry(config: FidgetConfig): THREE.BufferGeometry {
  const { Manifold } = getManifold();
  const slots = computeKeySlots(config.keyCount, config.layout);
  const acoustic = config.acousticProfile ?? 'soft';
  const minPlateY = acoustic === 'soft' ? 12.8 : 12.2;
  const plateTopY = Math.max(minPlateY, Math.min(15.5, config.baseHeight));
  const shroudHeight = Math.max(0.0, Math.min(10.5, config.shroudHeight ?? 8.6));
  const totalHeight = plateTopY + shroudHeight;

  // 1. Unified outer case body (0 .. totalHeight) with 0.8mm 45-deg top & bottom chamfer
  const outerPolys = unionSlotFootprint(slots, CELL_PAD_MM, 3.2, config.caseStyle);
  const outerGeo = extrudePolygonsToY(outerPolys, totalHeight, 0.8);
  const outerMan = geometryToManifold(outerGeo);
  outerGeo.dispose();

  const addParts: ReturnType<typeof geometryToManifold>[] = [outerMan];

  // 2. Optional Keyring Lug (flush with bottom print bed, sleek profile height)
  let holeCoords: { x: number; z: number } | null = null;
  const holeRadius = Math.max(1.5, Math.min(4.0, config.keyringHoleDiameter / 2));

  if (config.hasKeyring) {
    const anchor = computeKeyringAnchor(slots, config.keyringPosition);
    const lugHeight = Math.min(totalHeight, Math.max(10.0, plateTopY - 0.5));
    const lugGeo = buildKeyringLugGeometry(holeRadius, lugHeight, anchor.dirX, anchor.dirZ);
    lugGeo.translate(anchor.holeX, 0, anchor.holeZ);
    addParts.push(geometryToManifold(lugGeo));
    lugGeo.dispose();
    holeCoords = { x: anchor.holeX, z: anchor.holeZ };
  }

  const bodyMan = addParts.length === 1 ? addParts[0] : Manifold.union(addParts);
  if (addParts.length > 1) addParts.forEach((p) => p.delete());

  // 3. Subtract: recessed keywell + switch cutouts + acoustic chamber/ports + optional keyring hole
  const subParts: ReturnType<typeof geometryToManifold>[] = [];

  if (shroudHeight > 0.1) {
    const wellPolys = unionSlotFootprint(slots, KEYWELL_PAD_MM, 1.6, config.caseStyle);
    const wellGeo = extrudePolygonsToY(wellPolys, shroudHeight + 1.2, 0);
    wellGeo.translate(0, plateTopY, 0);
    subParts.push(geometryToManifold(wellGeo));
    wellGeo.dispose();
  }

  const cutSize = MX_CUTOUT_BASE_MM + Math.max(0, Math.min(0.4, config.switchTolerance));
  const cutHalf = cutSize / 2;
  // Tighter chamber for 'pitch' shifts resonance higher; larger chamber for 'loud' & 'soft'
  const pocketHalf = acoustic === 'pitch' ? 7.8 : MX_POCKET_MM / 2;
  const plateBottomY = plateTopY - MX_PLATE_THICKNESS_MM;
  const chamferDrop = Math.max(1.0, pocketHalf - cutHalf);
  const chamferBottomY = plateBottomY - chamferDrop;

  // 'soft' uses a heavy 2.6mm sealed floor; 'loud' and 'pitch' use a 2.0mm floor
  const cavityStartY = acoustic === 'soft' ? 2.6 : 2.0;

  // Support-free right-side-up cavity: pocket -> 45-deg taper -> 14.1mm plate cutout
  const cutterGeo = buildLoftedRoundedSquare(
    [
      { y: cavityStartY, halfSize: pocketHalf, radius: 0.5 },
      { y: chamferBottomY, halfSize: pocketHalf, radius: 0.5 },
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

  // 'loud': 45-deg vaulted sound tunnels connecting adjacent chambers + 6.0mm sound ports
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
    const loudPort = Manifold.cylinder(3.2, 3.0, 3.0, 28, false).rotate([-90, 0, 0]);
    for (const slot of slots) {
      subParts.push(loudPort.translate([slot.x, -0.6, slot.y]));
    }
    loudPort.delete();
  } else if (acoustic === 'pitch') {
    // 'pitch': tight 3.5mm crisp acoustic port per isolated chamber
    const pitchPort = Manifold.cylinder(3.2, 1.75, 1.75, 24, false).rotate([-90, 0, 0]);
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
