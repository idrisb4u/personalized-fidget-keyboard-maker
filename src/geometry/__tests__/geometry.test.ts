import { beforeAll, describe, expect, it } from 'vitest';
import { CLIPART_LIBRARY } from '../../data/cliparts';
import { KEY_FONT_OPTIONS } from '../../data/fonts';
import { DEFAULT_CONFIG } from '../../data/presets';
import { buildBaseGeometry } from '../baseBuilder';
import { initFonts } from '../fontRegistry';
import { buildKeycapGeometry } from '../keycapBuilder';
import { computeKeySlots } from '../layout';
import { initManifold } from '../manifoldEngine';
import { geometryToSTLBuffer, validateManifold } from '../meshUtils';
import { FidgetConfig, LayoutType } from '../../types/fidget';

describe('Geometry Engine — Manifold & Cherry MX Spec Verification', () => {
  beforeAll(async () => {
    await Promise.all([initManifold(), initFonts()]);
  });
  it('computes centered 19.05mm pitch slots for all layouts', () => {
    const layouts: LayoutType[] = [
      'straight',
      'vertical',
      'right-angle',
      'grid',
      't-shape',
      'staggered',
    ];
    for (const layout of layouts) {
      const slots = computeKeySlots(4, layout);
      expect(slots).toHaveLength(4);
      const minX = Math.min(...slots.map((s) => s.x));
      const maxX = Math.max(...slots.map((s) => s.x));
      expect(Math.abs((minX + maxX) / 2)).toBeLessThan(0.01);
    }
  });

  it('builds watertight manifold base geometries across layouts and keyring options', () => {
    const cases: Array<Partial<FidgetConfig>> = [
      { keyCount: 1, layout: 'straight', hasKeyring: true, keyringPosition: 'top', caseStyle: 'rounded', acousticProfile: 'soft' },
      { keyCount: 4, layout: 'straight', hasKeyring: true, keyringPosition: 'left', caseStyle: 'rounded', acousticProfile: 'loud' },
      { keyCount: 3, layout: 'right-angle', hasKeyring: true, keyringPosition: 'right', caseStyle: 'chamfered', acousticProfile: 'pitch' },
      { keyCount: 4, layout: 'grid', hasKeyring: false, caseStyle: 'rounded', acousticProfile: 'loud' },
      { keyCount: 4, layout: 't-shape', hasKeyring: false, caseStyle: 'chamfered', acousticProfile: 'soft' },
      { keyCount: 5, layout: 'staggered', hasKeyring: true, keyringPosition: 'left', caseStyle: 'rounded', acousticProfile: 'pitch' },
      { keyCount: 4, layout: 'vertical', hasKeyring: true, keyringPosition: 'top', caseStyle: 'rounded', acousticProfile: 'loud' },
    ];

    for (const override of cases) {
      const cfg: FidgetConfig = { ...DEFAULT_CONFIG, ...override };
      const geo = buildBaseGeometry(cfg);
      const report = validateManifold(geo);
      expect(report.triangleCount).toBeGreaterThan(100);
      expect(report.boundaryEdges, `Layout ${cfg.layout} boundary`).toBe(0);
      expect(report.nonManifoldEdges, `Layout ${cfg.layout} nonManifold`).toBe(0);
      expect(report.isManifold, `Layout ${cfg.layout} failed`).toBe(true);
      const minPlateY = cfg.acousticProfile === 'soft' ? 10.2 : 9.8;
      const expectedHeight = Math.max(minPlateY, cfg.baseHeight) + cfg.shroudHeight;
      expect(report.boundingBoxMm.y).toBeCloseTo(expectedHeight, 1);

      const stl = geometryToSTLBuffer(geo, 'upright');
      expect(stl.byteLength).toBeGreaterThan(84);
      geo.dispose();
    }
  });

  it('builds watertight manifold keycaps for letters, blank, embossed & debossed across sound profiles', () => {
    const samples = [
      { legendKind: 'letter' as const, letter: 'A', style: 'embossed' as const, acoustic: 'loud' as const },
      { legendKind: 'letter' as const, letter: 'ESC', style: 'debossed' as const, acoustic: 'pitch' as const },
      { legendKind: 'blank' as const, letter: '', style: 'embossed' as const, acoustic: 'soft' as const },
    ];

    for (const s of samples) {
      const built = buildKeycapGeometry(
        { id: 'test', legendKind: s.legendKind, letter: s.letter, clipartId: 'heart', color: '#e05a47' },
        { legendStyle: s.style, legendDepth: 0.7, stemTolerance: 'standard', acousticProfile: s.acoustic }
      );
      const report = validateManifold(built.geometry);
      expect(report.boundaryEdges).toBe(0);
      expect(report.nonManifoldEdges).toBe(0);
      expect(report.isManifold).toBe(true);
      expect(report.boundingBoxMm.x).toBeCloseTo(18, 0);
      expect(report.boundingBoxMm.z).toBeCloseTo(18, 0);

      const stl = geometryToSTLBuffer(built.geometry, 'upright');
      expect(stl.byteLength).toBeGreaterThan(84);
      built.geometry.dispose();
    }
  });

  it('builds watertight manifold keycaps for every font style (sans, serif, mono, comic, bubble, calligraphy, script, pixel)', () => {
    const samples = ['A', 'B', 'Hi!', 'Joy'];
    for (const font of KEY_FONT_OPTIONS) {
      for (const text of samples) {
        const built = buildKeycapGeometry(
          {
            id: `font-${font.id}-${text}`,
            legendKind: 'letter',
            letter: text,
            fontId: font.id,
            clipartId: 'heart',
            color: '#e05a47',
          },
          {
            legendStyle: 'embossed',
            legendDepth: 0.7,
            stemTolerance: 'standard',
            acousticProfile: 'soft',
          }
        );
        const report = validateManifold(built.geometry);
        expect(
          report.isManifold,
          `Font ${font.id} ("${text}") failed manifold check (boundary=${report.boundaryEdges}, nonManifold=${report.nonManifoldEdges})`
        ).toBe(true);
        built.geometry.dispose();
      }
    }
  }, 25000);

  it('builds watertight manifold keycaps for every clipart in library', () => {
    for (const clip of CLIPART_LIBRARY) {
      const built = buildKeycapGeometry(
        { id: clip.id, legendKind: 'clipart', letter: 'A', clipartId: clip.id, color: '#3b6fe0' },
        { legendStyle: 'embossed', legendDepth: 0.7, stemTolerance: 'standard', acousticProfile: 'soft' }
      );
      const report = validateManifold(built.geometry);
      expect(report.isManifold, `Clipart ${clip.id} failed manifold check (boundary=${report.boundaryEdges}, nonManifold=${report.nonManifoldEdges})`).toBe(true);
      built.geometry.dispose();
    }
  });
});
