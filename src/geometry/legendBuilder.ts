import * as THREE from 'three';
import { Font, FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import helvetikerBold from '../data/helvetiker_bold.typeface.json';
import { getClipartById } from '../data/cliparts';
import { getManifold, manifoldToGeometry } from './manifoldEngine';
import { prepareForCSG } from './meshUtils';
import { parseSvgPathToShapePath } from './svgPathParser';

let cachedFont: Font | null = null;

function getFont(): Font {
  if (!cachedFont) {
    cachedFont = new Font(helvetikerBold as unknown as FontData);
  }
  return cachedFont;
}

/**
 * Centers a geometry on X/Z and puts its bottom at Y=0 after rotating it to face +Y.
 */
function orientLegendToTopFace(
  extrudedInXY: THREE.BufferGeometry,
  maxSpanMm: number,
  depthMm: number
): THREE.BufferGeometry {
  extrudedInXY.computeBoundingBox();
  const box = extrudedInXY.boundingBox;
  if (!box) return prepareForCSG(extrudedInXY);

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Center in XY, put Z=0 at back
  extrudedInXY.translate(-center.x, -center.y, -box.min.z);

  // Uniformly scale X and Y to fit comfortably inside maxSpanMm x maxSpanMm
  const maxDim = Math.max(size.x, size.y, 0.001);
  const scaleXY = maxSpanMm / maxDim;
  const scaleZ = depthMm / Math.max(size.z, 0.001);
  extrudedInXY.scale(scaleXY, scaleXY, scaleZ);

  // Rotate -90 deg around X so local +Z becomes +Y (pointing up out of keycap top)
  extrudedInXY.rotateX(-Math.PI / 2);

  // Ensure bottom sits exactly at Y=0
  extrudedInXY.computeBoundingBox();
  if (extrudedInXY.boundingBox) {
    extrudedInXY.translate(0, -extrudedInXY.boundingBox.min.y, 0);
  }

  return prepareForCSG(extrudedInXY);
}

/**
 * Builds an extruded 3D letter/short-label geometry oriented facing +Y,
 * centered at (0, 0) in XZ with bottom at Y=0 and height = depthMm.
 */
export function buildLetterLegendGeometry(
  rawText: string,
  maxSpanMm: number,
  depthMm: number
): THREE.BufferGeometry | null {
  const font = getFont();
  const supportedGlyphs = (font.data as unknown as { glyphs?: Record<string, unknown> }).glyphs ?? {};
  const filtered = Array.from(rawText.trim())
    .filter((ch) => Boolean(supportedGlyphs[ch]))
    .slice(0, 3)
    .join('');
  if (!filtered) return null;

  const geo = new TextGeometry(filtered, {
    font,
    size: 10,
    depth: depthMm,
    curveSegments: 6,
    bevelEnabled: false,
  });

  // Shrink span slightly for single characters vs multi-char labels
  const targetSpan = filtered.length === 1 ? maxSpanMm * 0.78 : maxSpanMm * 0.94;
  return orientLegendToTopFace(geo, targetSpan, depthMm);
}

/**
 * Builds an extruded 3D clipart geometry from our curated SVG library,
 * oriented facing +Y, centered at (0, 0) in XZ with bottom at Y=0 and height = depthMm.
 */
export function buildClipartLegendGeometry(
  clipartId: string,
  maxSpanMm: number,
  depthMm: number
): THREE.BufferGeometry | null {
  const { CrossSection } = getManifold();
  const item = getClipartById(clipartId);

  // Convert each SVG path's subpaths into a 2D CrossSection (EvenOdd handles holes like eyes/mouths),
  // then union all paths in 2D so overlapping shapes (like 4-leaf clover) merge cleanly!
  const csParts: ReturnType<typeof CrossSection.ofPolygons>[] = [];
  for (const d of item.paths) {
    const shapePath = parseSvgPathToShapePath(d);
    const polys: Array<Array<[number, number]>> = [];
    for (const sub of shapePath.subPaths) {
      const pts = sub.getPoints(12);
      if (pts.length >= 3) {
        polys.push(pts.map((p) => [p.x, -p.y]));
      }
    }
    if (polys.length > 0) {
      csParts.push(CrossSection.ofPolygons(polys, 'EvenOdd'));
    }
  }
  if (csParts.length === 0) return null;

  const unioned = csParts.length === 1 ? csParts[0] : CrossSection.union(csParts);
  if (csParts.length > 1) csParts.forEach((c) => c.delete());

  const bounds = unioned.bounds();
  const width = Math.max(0.001, bounds.max[0] - bounds.min[0]);
  const height = Math.max(0.001, bounds.max[1] - bounds.min[1]);
  const cx = (bounds.min[0] + bounds.max[0]) / 2;
  const cy = (bounds.min[1] + bounds.max[1]) / 2;

  const targetSpan = maxSpanMm * 0.88;
  const scale = targetSpan / Math.max(width, height);

  const centeredScaled = unioned.translate([-cx, -cy]).scale(scale);
  unioned.delete();

  // Extrude along +Z by depthMm, then convert to Three.js and rotate -90 deg X so it faces +Y
  const extrudedMan = centeredScaled.extrude(depthMm);
  centeredScaled.delete();

  const geo = manifoldToGeometry(extrudedMan);
  extrudedMan.delete();

  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  return geo;
}
