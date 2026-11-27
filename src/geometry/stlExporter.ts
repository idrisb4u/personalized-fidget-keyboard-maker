import JSZip from 'jszip';
import * as THREE from 'three';
import { FidgetConfig } from '../types/fidget';
import { getClipartById } from '../data/cliparts';
import { geometryToSTLBuffer } from './meshUtils';

export function sanitizeFilenamePart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'key';
}

export function getKeycapFilename(index: number, config: FidgetConfig): string {
  const key = config.keys[index];
  if (!key) return `keycap-${index + 1}.stl`;
  if (key.legendKind === 'letter' && key.letter.trim()) {
    return `keycap-${index + 1}-${sanitizeFilenamePart(key.letter)}.stl`;
  }
  if (key.legendKind === 'clipart') {
    const clip = getClipartById(key.clipartId);
    return `keycap-${index + 1}-${sanitizeFilenamePart(clip.id)}.stl`;
  }
  return `keycap-${index + 1}-blank.stl`;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSingleSTL(
  geometry: THREE.BufferGeometry,
  filename: string,
  orientation: 'upright' | 'flipped-for-bed'
): void {
  const buffer = geometryToSTLBuffer(geometry, orientation);
  triggerDownload(new Blob([buffer], { type: 'model/stl' }), filename);
}

export async function exportAllSTLsAsZip(
  baseGeometry: THREE.BufferGeometry,
  keycapGeometries: THREE.BufferGeometry[],
  config: FidgetConfig
): Promise<void> {
  const zip = new JSZip();

  const baseBuffer = geometryToSTLBuffer(baseGeometry, 'upright');
  zip.file(`fidget-base-${config.layout}-${config.keyCount}keys.stl`, baseBuffer);

  keycapGeometries.forEach((geo, idx) => {
    const capBuffer = geometryToSTLBuffer(geo, 'upright');
    zip.file(getKeycapFilename(idx, config), capBuffer);
  });

  const acousticTip =
    config.acousticProfile === 'loud'
      ? '- Walls / Infill (Loud): 3 walls, 15-20% infill (lighter shell projects louder resonance)'
      : config.acousticProfile === 'pitch'
      ? '- Walls / Infill (High Pitch): 3-4 walls, 30% Grid infill (stiffer shell boosts crisp high tone)'
      : '- Walls / Infill (Soft): 4-5 walls, 45-60% Gyroid infill (dense mass dampens treble for soft thock)';

  const printGuide = [
    'KeyForge 3D — Fidget Keyboard Print Guide',
    '==========================================',
    `Layout: ${config.layout} (${config.keyCount} keys)`,
    `Recessed Bezel Shroud: ${config.shroudHeight.toFixed(1)}mm (hides mechanical switch housing)`,
    `Sound Profile: ${config.acousticProfile}`,
    `Keyring Hole: ${config.hasKeyring ? `Yes (${config.keyringHoleDiameter}mm, ${config.keyringPosition})` : 'No'}`,
    `Switch Cutout: ${(14.0 + config.switchTolerance).toFixed(2)}mm x ${(14.0 + config.switchTolerance).toFixed(2)}mm (Cherry MX / Gateron / Kailh compatible)`,
    `Stem Fit Tolerance: ${config.stemTolerance}`,
    '',
    'Recommended Slicer Settings (PLA / PETG):',
    '- Layer Height: 0.16mm or 0.20mm (0.16mm recommended for crisp legends)',
    acousticTip,
    '- Supports: NONE! Both base (upright with 45-deg internal switch chamfers) and keycaps print support-free.',
    '- Multi-color tip: Add a filament color change at the top legend layers for embossed caps.',
  ].join('\n');

  zip.file('PRINT-GUIDE.txt', printGuide);

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `fidget-keyboard-${config.layout}-${config.keyCount}keys.zip`);
}
