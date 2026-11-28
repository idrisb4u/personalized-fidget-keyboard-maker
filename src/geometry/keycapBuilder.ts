import * as THREE from 'three';
import { FidgetConfig, KeyConfig, StemTolerance } from '../types/fidget';
import { buildClipartLegendGeometry, buildLetterLegendGeometry } from './legendBuilder';
import { geometryToManifold, getManifold, manifoldToGeometry } from './manifoldEngine';

export interface LoftRing {
  y: number;
  halfSize: number;
  radius: number;
}

/**
 * Generates a single horizontal ring of points in CCW order (viewed from +Y)
 * forming a rounded square centered at (0, y, 0).
 */
function generateRoundedSquareRing(
  y: number,
  halfSize: number,
  radius: number,
  cornerSegs: number
): THREE.Vector3[] {
  const r = Math.min(radius, halfSize - 0.05);
  const inner = halfSize - r;
  const pts: THREE.Vector3[] = [];

  const corners: Array<{ cx: number; cz: number; startAngle: number }> = [
    { cx: inner, cz: -inner, startAngle: 0 },
    { cx: -inner, cz: -inner, startAngle: Math.PI / 2 },
    { cx: -inner, cz: inner, startAngle: Math.PI },
    { cx: inner, cz: inner, startAngle: (3 * Math.PI) / 2 },
  ];

  for (const c of corners) {
    for (let s = 0; s <= cornerSegs; s++) {
      const angle = c.startAngle + (s / cornerSegs) * (Math.PI / 2);
      const x = c.cx + r * Math.cos(angle);
      const z = c.cz - r * Math.sin(angle);
      pts.push(new THREE.Vector3(x, y, z));
    }
  }
  return pts;
}

/**
 * Builds a mathematically watertight, outward-normal lofted rounded-square solid.
 */
export function buildLoftedRoundedSquare(
  rings: LoftRing[],
  cornerSegs = 6
): THREE.BufferGeometry {
  const ringPts = rings.map((r) =>
    generateRoundedSquareRing(r.y, r.halfSize, r.radius, cornerSegs)
  );
  const n = ringPts[0].length;
  const positions: number[] = [];

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let r = 0; r < ringPts.length - 1; r++) {
    const bot = ringPts[r];
    const top = ringPts[r + 1];
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      pushTri(bot[i], bot[next], top[next]);
      pushTri(bot[i], top[next], top[i]);
    }
  }

  const botRing = ringPts[0];
  const botCenter = new THREE.Vector3(0, rings[0].y, 0);
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    pushTri(botCenter, botRing[next], botRing[i]);
  }

  const topRing = ringPts[ringPts.length - 1];
  const topCenter = new THREE.Vector3(0, rings[rings.length - 1].y, 0);
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    pushTri(topCenter, topRing[i], topRing[next]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function getStemCrossDims(tolerance: StemTolerance): { armWidth: number; armLen: number } {
  switch (tolerance) {
    case 'tight':
      return { armWidth: 1.22, armLen: 4.10 };
    case 'loose':
      return { armWidth: 1.38, armLen: 4.30 };
    case 'standard':
    default:
      return { armWidth: 1.30, armLen: 4.20 };
  }
}

export function getContrastingLegendColor(capHex: string): string {
  const c = new THREE.Color(capHex);
  const luminance = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return luminance > 0.48 ? '#1b1f27' : '#f5f2ea';
}

export interface BuiltKeycap {
  geometry: THREE.BufferGeometry;
  materials: THREE.Material[];
}

const KEYCAP_HEIGHT_MM = 8.8;

function getAcousticKeycapDimensions(profile: FidgetConfig['acousticProfile']) {
  switch (profile) {
    case 'loud':
      // Thinner crisp walls (1.25mm) & 1.4mm roof amplify switch volume & resonance
      return { wall: 1.25, roofCeiling: 7.4 };
    case 'pitch':
      // Crisp 1.35mm walls & 1.5mm roof emphasize bright high-mid frequencies
      return { wall: 1.35, roofCeiling: 7.3 };
    case 'soft':
    default:
      // Heavy 1.75mm walls & 2.2mm roof absorb treble for a muted, soft thock
      return { wall: 1.75, roofCeiling: 6.6 };
  }
}

/**
 * Builds a guaranteed watertight 2-manifold Cherry MX compatible keycap
 * tuned for the chosen acoustic profile, with internal cross (+) stem and legend.
 */
export function buildKeycapGeometry(
  key: KeyConfig,
  config: Pick<FidgetConfig, 'legendStyle' | 'legendDepth' | 'stemTolerance' | 'acousticProfile'>
): BuiltKeycap {
  const { Manifold } = getManifold();
  const { wall, roofCeiling } = getAcousticKeycapDimensions(config.acousticProfile ?? 'soft');

  const shellMat = new THREE.MeshStandardMaterial({
    color: key.color,
    roughness: 0.42,
    metalness: 0.04,
  });
  const legendMat = new THREE.MeshStandardMaterial({
    color: getContrastingLegendColor(key.color),
    roughness: 0.35,
    metalness: 0.05,
  });

  // 1. Outer sculpted keycap body (18.0mm base -> 13.6mm top)
  const outerGeo = buildLoftedRoundedSquare([
    { y: 0.0, halfSize: 9.0, radius: 2.0 },
    { y: 7.2, halfSize: 7.25, radius: 1.5 },
    { y: KEYCAP_HEIGHT_MM, halfSize: 6.8, radius: 1.4 },
  ]);
  const outerMan = geometryToManifold(outerGeo);
  outerGeo.dispose();

  // 2. Hollow underside cavity tuned by acoustic wall & roof thickness
  const cavityGeo = buildLoftedRoundedSquare([
    { y: -0.5, halfSize: 9.0 - wall, radius: 1.4 },
    { y: roofCeiling - 0.9, halfSize: Math.max(4.8, 7.25 - wall), radius: 1.0 },
    { y: roofCeiling, halfSize: Math.max(4.6, 6.8 - wall), radius: 0.9 },
  ]);
  const cavityMan = geometryToManifold(cavityGeo);
  cavityGeo.dispose();

  // 3. Cherry MX stem cylinder (5.5mm OD, flush at Y=0, embedded into ceiling)
  const stemHeight = roofCeiling + 0.7;
  // Manifold.cylinder extrudes along Z from 0..h, so rotate -90 deg around X to align with +Y
  const stemCyl = Manifold.cylinder(stemHeight, 2.75, 2.75, 32, false).rotate([-90, 0, 0]);

  // 4. Cherry MX cross (+) socket (4.2mm deep from Y=0)
  const { armWidth, armLen } = getStemCrossDims(config.stemTolerance);
  const slotDepth = 4.2;
  const cutHeight = slotDepth + 0.6;
  const crossH = Manifold.cube([armLen, cutHeight, armWidth], true).translate([0, cutHeight / 2 - 0.6, 0]);
  const crossV = Manifold.cube([armWidth, cutHeight, armLen], true).translate([0, cutHeight / 2 - 0.6, 0]);

  const shellRaw = outerMan.subtract(cavityMan).add(stemCyl).subtract(crossH).subtract(crossV);
  outerMan.delete();
  cavityMan.delete();
  stemCyl.delete();
  crossH.delete();
  crossV.delete();

  const shellTagged = shellRaw.asOriginal();
  const shellId = shellTagged.originalID();
  shellRaw.delete();

  const idToMat = new Map<number, number>([[shellId, 0]]);
  let finalMan = shellTagged;

  // 5. Add or subtract Legend (letter or clipart)
  const depth = Math.max(0.35, Math.min(1.0, config.legendDepth));
  const overlap = 0.35;
  let legendGeo: THREE.BufferGeometry | null = null;

  if (key.legendKind === 'letter' && key.letter.trim().length > 0) {
    legendGeo = buildLetterLegendGeometry(
      key.letter,
      9.6,
      depth + overlap,
      key.fontId ?? 'sans'
    );
  } else if (key.legendKind === 'clipart') {
    legendGeo = buildClipartLegendGeometry(key.clipartId, 9.6, depth + overlap);
  }

  if (legendGeo) {
    if (config.legendStyle === 'embossed') {
      legendGeo.translate(0, KEYCAP_HEIGHT_MM - overlap, 0);
      const legRaw = geometryToManifold(legendGeo);
      const legTagged = legRaw.asOriginal();
      idToMat.set(legTagged.originalID(), 1);
      legRaw.delete();

      const combined = shellTagged.add(legTagged);
      shellTagged.delete();
      legTagged.delete();
      finalMan = combined;
    } else {
      legendGeo.translate(0, KEYCAP_HEIGHT_MM - depth, 0);
      const legRaw = geometryToManifold(legendGeo);
      const legTagged = legRaw.asOriginal();
      idToMat.set(legTagged.originalID(), 1);
      legRaw.delete();

      const combined = shellTagged.subtract(legTagged);
      shellTagged.delete();
      legTagged.delete();
      finalMan = combined;
    }
    legendGeo.dispose();
  }

  const geometry = manifoldToGeometry(finalMan, idToMat);
  finalMan.delete();

  return {
    geometry,
    materials: idToMat.size > 1 ? [shellMat, legendMat] : [shellMat],
  };
}
