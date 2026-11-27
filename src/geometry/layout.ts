import { KeySlotPosition, LayoutType } from '../types/fidget';

/** Standard Cherry MX 1u key pitch in millimeters */
export const MX_PITCH_MM = 19.05;
/** Outer pad size around each switch center in mm (with 0.45mm bevel => 22.4mm outer wall, 1.6mm printable bezel wall) */
export const CELL_PAD_MM = 21.5;
/** Inner recessed keywell opening per 1u key in mm (leaves 0.6mm clearance around 18mm keycap) */
export const KEYWELL_PAD_MM = 19.2;
/** Standard Cherry MX switch plate cutout in mm */
export const MX_CUTOUT_BASE_MM = 14.0;
/** Standard Cherry MX plate thickness in mm for snap-in clips */
export const MX_PLATE_THICKNESS_MM = 1.5;
/** Clearance pocket under the 1.5mm plate for switch clip latches */
export const MX_POCKET_MM = 15.8;

export interface LayoutMeta {
  id: LayoutType;
  label: string;
  description: string;
  minKeys: number;
}

export const LAYOUT_OPTIONS: LayoutMeta[] = [
  { id: 'straight', label: 'Straight Line', description: 'Classic 1×N inline bar', minKeys: 1 },
  { id: 'vertical', label: 'Vertical Stick', description: 'N×1 pocket column', minKeys: 1 },
  { id: 'right-angle', label: 'Right Angle (L)', description: '90° L-shaped corner', minKeys: 3 },
  { id: 'grid', label: 'Compact Grid', description: '2×2 / 3×2 / 3×3 cluster', minKeys: 2 },
  { id: 't-shape', label: 'T-Cluster / WASD', description: 'Inverted-T / cross pad', minKeys: 4 },
  { id: 'staggered', label: 'Staggered Rows', description: '0.5u keyboard stagger', minKeys: 3 },
];

/**
 * Computes centered (x, y) coordinates in millimeters for each key slot.
 * Returned coordinates are centered around (0, 0) in the XZ plane (x = right, y = front/back).
 */
export function computeKeySlots(keyCount: number, layout: LayoutType): KeySlotPosition[] {
  const n = Math.max(1, Math.min(9, Math.round(keyCount)));
  const coords: Array<{ col: number; row: number }> = [];

  switch (layout) {
    case 'straight': {
      for (let i = 0; i < n; i++) coords.push({ col: i, row: 0 });
      break;
    }
    case 'vertical': {
      for (let i = 0; i < n; i++) coords.push({ col: 0, row: i });
      break;
    }
    case 'right-angle': {
      if (n <= 2) {
        for (let i = 0; i < n; i++) coords.push({ col: i, row: 0 });
      } else {
        // Horizontal top bar + vertical left arm forming a clean 90-degree L
        const hCount = Math.ceil(n / 2);
        for (let c = 0; c < hCount; c++) {
          coords.push({ col: c, row: 0 });
        }
        const vCount = n - hCount;
        for (let r = 1; r <= vCount; r++) {
          coords.push({ col: 0, row: r });
        }
      }
      break;
    }
    case 'grid': {
      const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
      for (let i = 0; i < n; i++) {
        coords.push({ col: i % cols, row: Math.floor(i / cols) });
      }
      break;
    }
    case 't-shape': {
      if (n === 4) {
        // Iconic WASD / Arrow Inverted-T
        coords.push({ col: 1, row: 0 });
        coords.push({ col: 0, row: 1 });
        coords.push({ col: 1, row: 1 });
        coords.push({ col: 2, row: 1 });
      } else if (n === 5) {
        // Symmetric Plus / Cross
        coords.push({ col: 1, row: 0 });
        coords.push({ col: 0, row: 1 });
        coords.push({ col: 1, row: 1 });
        coords.push({ col: 2, row: 1 });
        coords.push({ col: 1, row: 2 });
      } else if (n < 4) {
        for (let i = 0; i < n; i++) coords.push({ col: i, row: 0 });
      } else {
        // Top bar of 3 + vertical stem of (n-3)
        coords.push({ col: 0, row: 0 });
        coords.push({ col: 1, row: 0 });
        coords.push({ col: 2, row: 0 });
        for (let r = 1; r <= n - 3; r++) {
          coords.push({ col: 1, row: r });
        }
      }
      break;
    }
    case 'staggered': {
      if (n <= 2) {
        for (let i = 0; i < n; i++) coords.push({ col: i, row: 0 });
      } else {
        const topCount = Math.ceil(n / 2);
        const botCount = n - topCount;
        for (let c = 0; c < topCount; c++) coords.push({ col: c, row: 0 });
        for (let c = 0; c < botCount; c++) coords.push({ col: c + 0.5, row: 1 });
      }
      break;
    }
  }

  // Center the bounding box of all slot centers around (0, 0)
  const xs = coords.map((p) => p.col * MX_PITCH_MM);
  const ys = coords.map((p) => p.row * MX_PITCH_MM);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return coords.map((p, index) => ({
    index,
    col: p.col,
    row: p.row,
    x: p.col * MX_PITCH_MM - cx,
    y: p.row * MX_PITCH_MM - cy,
  }));
}
