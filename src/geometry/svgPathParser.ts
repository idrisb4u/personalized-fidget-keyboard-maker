import * as THREE from 'three';

/**
 * Parses an SVG path `d` attribute string directly into a THREE.ShapePath
 * without requiring DOMParser (works identically in browser and Node/Vitest).
 */
export function parseSvgPathToShapePath(d: string): THREE.ShapePath {
  const path = new THREE.ShapePath();
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return path;

  let i = 0;
  let cmd = '';
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let lastCx = 0;
  let lastCy = 0;

  const nextNum = () => parseFloat(tokens[i++]);
  const isCmd = (tok: string) => /^[a-zA-Z]$/.test(tok);

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    } else if (!cmd) {
      break;
    }

    switch (cmd) {
      case 'M': {
        x = nextNum();
        y = nextNum();
        path.moveTo(x, y);
        startX = x;
        startY = y;
        cmd = 'L';
        break;
      }
      case 'm': {
        x += nextNum();
        y += nextNum();
        path.moveTo(x, y);
        startX = x;
        startY = y;
        cmd = 'l';
        break;
      }
      case 'L': {
        x = nextNum();
        y = nextNum();
        path.lineTo(x, y);
        break;
      }
      case 'l': {
        x += nextNum();
        y += nextNum();
        path.lineTo(x, y);
        break;
      }
      case 'H': {
        x = nextNum();
        path.lineTo(x, y);
        break;
      }
      case 'h': {
        x += nextNum();
        path.lineTo(x, y);
        break;
      }
      case 'V': {
        y = nextNum();
        path.lineTo(x, y);
        break;
      }
      case 'v': {
        y += nextNum();
        path.lineTo(x, y);
        break;
      }
      case 'C': {
        const cx1 = nextNum();
        const cy1 = nextNum();
        const cx2 = nextNum();
        const cy2 = nextNum();
        x = nextNum();
        y = nextNum();
        path.bezierCurveTo(cx1, cy1, cx2, cy2, x, y);
        lastCx = cx2;
        lastCy = cy2;
        break;
      }
      case 'c': {
        const cx1 = x + nextNum();
        const cy1 = y + nextNum();
        const cx2 = x + nextNum();
        const cy2 = y + nextNum();
        x += nextNum();
        y += nextNum();
        path.bezierCurveTo(cx1, cy1, cx2, cy2, x, y);
        lastCx = cx2;
        lastCy = cy2;
        break;
      }
      case 'S': {
        const cx1 = 2 * x - lastCx;
        const cy1 = 2 * y - lastCy;
        const cx2 = nextNum();
        const cy2 = nextNum();
        x = nextNum();
        y = nextNum();
        path.bezierCurveTo(cx1, cy1, cx2, cy2, x, y);
        lastCx = cx2;
        lastCy = cy2;
        break;
      }
      case 'Q': {
        const cx = nextNum();
        const cy = nextNum();
        x = nextNum();
        y = nextNum();
        path.quadraticCurveTo(cx, cy, x, y);
        lastCx = cx;
        lastCy = cy;
        break;
      }
      case 'A':
      case 'a': {
        const isRel = cmd === 'a';
        const rx = nextNum();
        const ry = nextNum();
        const xAxisRotation = nextNum();
        const largeArcFlag = nextNum() !== 0;
        const sweepFlag = nextNum() !== 0;
        const nx = isRel ? x + nextNum() : nextNum();
        const ny = isRel ? y + nextNum() : nextNum();
        appendSvgArc(path, x, y, nx, ny, rx, ry, xAxisRotation, largeArcFlag, sweepFlag);
        x = nx;
        y = ny;
        break;
      }
      case 'Z':
      case 'z': {
        path.lineTo(startX, startY);
        x = startX;
        y = startY;
        break;
      }
      default: {
        i++;
        break;
      }
    }
  }

  return path;
}

/** Converts an SVG elliptical arc command into cubic bezier segments on a ShapePath. */
function appendSvgArc(
  path: THREE.ShapePath,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  xAxisRotDeg: number,
  largeArc: boolean,
  sweep: boolean
): void {
  if (x0 === x1 && y0 === y1) return;
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) {
    path.lineTo(x1, y1);
    return;
  }

  const phi = (xAxisRotDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx2 = (x0 - x1) / 2;
  const dy2 = (y0 - y1) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;

  const lambda = x1p2 / rx2 + y1p2 / ry2;
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }

  const rxs = rx * rx;
  const rys = ry * ry;
  const num = Math.max(0, rxs * rys - rxs * y1p2 - rys * x1p2);
  const den = rxs * y1p2 + rys * x1p2;
  const factor = (largeArc === sweep ? -1 : 1) * Math.sqrt(den === 0 ? 0 : num / den);

  const cxp = factor * ((rx * y1p) / ry);
  const cyp = factor * (-(ry * x1p) / rx);

  const cx = cosPhi * cxp - sinPhi * cyp + (x0 + x1) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y0 + y1) / 2;

  const vecAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const cos = Math.max(-1, Math.min(1, dot / (len || 1)));
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    return sign * Math.acos(cos);
  };

  const theta1 = vecAngle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dTheta = vecAngle(
    (x1p - cxp) / rx,
    (y1p - cyp) / ry,
    (-x1p - cxp) / rx,
    (-y1p - cyp) / ry
  );

  if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI;
  if (sweep && dTheta < 0) dTheta += 2 * Math.PI;

  const segs = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
  const delta = dTheta / segs;

  for (let s = 0; s < segs; s++) {
    const t1 = theta1 + s * delta;
    const t2 = t1 + delta;
    const alpha = (4 / 3) * Math.tan((t2 - t1) / 4);

    const cos1 = Math.cos(t1), sin1 = Math.sin(t1);
    const cos2 = Math.cos(t2), sin2 = Math.sin(t2);

    const e1x = cos1 - alpha * sin1;
    const e1y = sin1 + alpha * cos1;
    const e2x = cos2 + alpha * sin2;
    const e2y = sin2 - alpha * cos2;

    const mapPt = (px: number, py: number): [number, number] => {
      const sx = px * rx;
      const sy = py * ry;
      return [cx + cosPhi * sx - sinPhi * sy, cy + sinPhi * sx + cosPhi * sy];
    };

    const [c1x, c1y] = mapPt(e1x, e1y);
    const [c2x, c2y] = mapPt(e2x, e2y);
    const [ex, ey] = mapPt(cos2, sin2);
    path.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
  }
}
