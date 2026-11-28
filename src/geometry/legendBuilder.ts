import * as THREE from 'three';
import { Font, FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import helvetikerBold from '../data/helvetiker_bold.typeface.json';
import { getClipartById } from '../data/cliparts';
import { KeyFontId } from '../types/fidget';
import { getOpenTypeFont } from './fontRegistry';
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

  extrudedInXY.translate(-center.x, -center.y, -box.min.z);

  const maxDim = Math.max(size.x, size.y, 0.001);
  const scaleXY = maxSpanMm / maxDim;
  const scaleZ = depthMm / Math.max(size.z, 0.001);
  extrudedInXY.scale(scaleXY, scaleXY, scaleZ);

  extrudedInXY.rotateX(-Math.PI / 2);

  extrudedInXY.computeBoundingBox();
  if (extrudedInXY.boundingBox) {
    extrudedInXY.translate(0, -extrudedInXY.boundingBox.min.y, 0);
  }

  return prepareForCSG(extrudedInXY);
}

/**
 * Extrudes an array of 2D polygons using Manifold CrossSection (handles holes & overlapping
 * cursive calligraphy joins cleanly) and orients the result facing +Y with bottom at Y=0.
 */
function extrudePolygonsToTopFace(
  polys: Array<Array<[number, number]>>,
  fillRule: 'NonZero' | 'EvenOdd',
  targetSpanMm: number,
  depthMm: number,
  fuseCorners = false
): THREE.BufferGeometry | null {
  if (polys.length === 0) return null;
  const { CrossSection } = getManifold();

  const rawCs = CrossSection.ofPolygons(polys, fillRule);
  const cs = fuseCorners ? rawCs.offset(0.15, 'Miter') : rawCs;
  if (fuseCorners) rawCs.delete();
  const bounds = cs.bounds();
  const width = bounds.max[0] - bounds.min[0];
  const height = bounds.max[1] - bounds.min[1];
  if (width <= 0.001 || height <= 0.001) {
    cs.delete();
    return null;
  }

  const cx = (bounds.min[0] + bounds.max[0]) / 2;
  const cy = (bounds.min[1] + bounds.max[1]) / 2;
  const scale = targetSpanMm / Math.max(width, height);

  const centeredScaled = cs.translate([-cx, -cy]).scale(scale);
  cs.delete();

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

/**
 * Builds an extruded 3D letter/short-label geometry in the chosen font style,
 * oriented facing +Y centered at (0, 0) in XZ with bottom at Y=0.
 */
export function buildLetterLegendGeometry(
  rawText: string,
  maxSpanMm: number,
  depthMm: number,
  fontId: KeyFontId = 'sans'
): THREE.BufferGeometry | null {
  const trimmed = rawText.trim().slice(0, 3);
  if (!trimmed) return null;

  const targetSpan = trimmed.length === 1 ? maxSpanMm * 0.78 : maxSpanMm * 0.94;

  // Use OpenType.js + Manifold CrossSection for serif, mono, comic, bubble, calligraphy, script, pixel
  if (fontId !== 'sans') {
    const otFont = getOpenTypeFont(fontId);
    if (otFont) {
      const otPath = otFont.getPath(trimmed, 0, 0, 72);
      const shapePath = new THREE.ShapePath();
      let startX = 0;
      let startY = 0;

      for (const cmd of otPath.commands) {
        switch (cmd.type) {
          case 'M':
            startX = cmd.x ?? 0;
            startY = cmd.y ?? 0;
            shapePath.moveTo(startX, startY);
            break;
          case 'L':
            shapePath.lineTo(cmd.x ?? 0, cmd.y ?? 0);
            break;
          case 'Q':
            shapePath.quadraticCurveTo(cmd.x1 ?? 0, cmd.y1 ?? 0, cmd.x ?? 0, cmd.y ?? 0);
            break;
          case 'C':
            shapePath.bezierCurveTo(
              cmd.x1 ?? 0,
              cmd.y1 ?? 0,
              cmd.x2 ?? 0,
              cmd.y2 ?? 0,
              cmd.x ?? 0,
              cmd.y ?? 0
            );
            break;
          case 'Z':
            shapePath.lineTo(startX, startY);
            break;
        }
      }

      const polys: Array<Array<[number, number]>> = [];
      for (const sub of shapePath.subPaths) {
        const pts = sub.getPoints(12);
        if (pts.length >= 3) {
          polys.push(pts.map((p) => [p.x, -p.y]));
        }
      }

      const built = extrudePolygonsToTopFace(
        polys,
        'NonZero',
        targetSpan,
        depthMm,
        fontId === 'pixel'
      );
      if (built) return built;
    }
  }

  // Default / fallback: bundled Helvetiker Bold typeface
  const font = getFont();
  const supportedGlyphs = (font.data as unknown as { glyphs?: Record<string, unknown> }).glyphs ?? {};
  const filtered = Array.from(trimmed)
    .filter((ch) => Boolean(supportedGlyphs[ch]))
    .join('');
  if (!filtered) return null;

  const geo = new TextGeometry(filtered, {
    font,
    size: 10,
    depth: depthMm,
    curveSegments: 6,
    bevelEnabled: false,
  });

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
