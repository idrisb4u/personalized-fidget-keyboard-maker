import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Keyboard, FileArchive, Sparkles } from 'lucide-react';
import { FidgetConfig, KeyConfig, KeyFontId, ValidationReport, ViewMode } from './types/fidget';
import { DEFAULT_CONFIG, DEFAULT_KEYS, FIDGET_PRESETS } from './data/presets';
import { computeKeySlots } from './geometry/layout';
import { initManifold } from './geometry/manifoldEngine';
import { initFonts } from './geometry/fontRegistry';
import { buildBaseGeometry } from './geometry/baseBuilder';
import { BuiltKeycap, buildKeycapGeometry } from './geometry/keycapBuilder';
import { validateManifold } from './geometry/meshUtils';
import {
  exportAllSTLsAsZip,
  exportSingleSTL,
  getKeycapFilename,
} from './geometry/stlExporter';
import { Viewport3D } from './components/Viewport3D';
import { InspectorPanel, InspectorTab } from './components/InspectorPanel';

function ensureKeyArray(keys: KeyConfig[], count: number): KeyConfig[] {
  const next = [...keys];
  while (next.length < count) {
    const idx = next.length;
    const template = DEFAULT_KEYS[idx % DEFAULT_KEYS.length];
    next.push({
      ...template,
      id: `k-${idx + 1}-${Date.now()}`,
      letter: String(idx + 1),
    });
  }
  return next;
}

export const App: React.FC = () => {
  const [manifoldReady, setManifoldReady] = useState(false);
  const [manifoldError, setManifoldError] = useState<string | null>(null);
  const [config, setConfig] = useState<FidgetConfig>(DEFAULT_CONFIG);
  const [selectedKeyIndex, setSelectedKeyIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<InspectorTab>('layout');
  const [viewMode, setViewMode] = useState<ViewMode>('assembled');
  const [showSwitches, setShowSwitches] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  // Cache keycap geometries by config signature so editing one key never rebuilds the others
  const keycapCacheRef = useRef<Map<string, BuiltKeycap>>(new Map());
  const baseGeoRef = useRef<THREE.BufferGeometry | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([initManifold(), initFonts()])
      .then(() => {
        if (mounted) setManifoldReady(true);
      })
      .catch((err) => {
        if (mounted) {
          setManifoldError(err instanceof Error ? err.message : 'Failed to load 3D CAD kernel');
        }
      });
    return () => {
      mounted = false;
      baseGeoRef.current?.dispose();
      keycapCacheRef.current.forEach((cap) => {
        cap.geometry.dispose();
        cap.materials.forEach((m) => m.dispose());
      });
      keycapCacheRef.current.clear();
    };
  }, []);

  const slots = useMemo(
    () => computeKeySlots(config.keyCount, config.layout),
    [config.keyCount, config.layout]
  );

  // Build Base Geometry (only depends on base shape/layout/cutout params)
  const { baseGeometry, validation } = useMemo<{
    baseGeometry: THREE.BufferGeometry | null;
    validation: ValidationReport | null;
  }>(() => {
    if (!manifoldReady) return { baseGeometry: null, validation: null };
    baseGeoRef.current?.dispose();
    const geo = buildBaseGeometry(config);
    baseGeoRef.current = geo;
    const report = validateManifold(geo);
    return { baseGeometry: geo, validation: report };
  }, [
    manifoldReady,
    config.keyCount,
    config.layout,
    config.caseStyle,
    config.hasKeyring,
    config.keyringPosition,
    config.keyringHoleDiameter,
    config.switchTolerance,
    config.acousticProfile,
    config.baseHeight,
    config.shroudHeight,
  ]);

  // Build Keycap Geometries (cached per key signature)
  const keycaps = useMemo<BuiltKeycap[]>(() => {
    if (!manifoldReady) return [];
    const activeKeys = config.keys.slice(0, config.keyCount);
    const cache = keycapCacheRef.current;
    const neededSignatures = new Set<string>();

    const built = activeKeys.map((key) => {
      const sig = [
        key.legendKind,
        key.letter,
        key.fontId ?? 'sans',
        key.clipartId,
        key.color,
        config.legendStyle,
        config.legendDepth.toFixed(2),
        config.stemTolerance,
        config.acousticProfile,
      ].join('|');
      neededSignatures.add(sig);

      const existing = cache.get(sig);
      if (existing) return existing;

      const fresh = buildKeycapGeometry(key, config);
      cache.set(sig, fresh);
      return fresh;
    });

    // Evict stale entries to keep memory bounded
    if (cache.size > 36) {
      for (const [sig, item] of cache.entries()) {
        if (!neededSignatures.has(sig)) {
          item.geometry.dispose();
          item.materials.forEach((m) => m.dispose());
          cache.delete(sig);
        }
      }
    }

    return built;
  }, [
    manifoldReady,
    config.keys,
    config.keyCount,
    config.legendStyle,
    config.legendDepth,
    config.stemTolerance,
    config.acousticProfile,
  ]);

  const handleUpdateConfig = useCallback((updater: (prev: FidgetConfig) => FidgetConfig) => {
    setConfig((prev) => {
      const next = updater(prev);
      return {
        ...next,
        keys: ensureKeyArray(next.keys, next.keyCount),
      };
    });
  }, []);

  const handleUpdateKey = useCallback((idx: number, patch: Partial<KeyConfig>) => {
    setConfig((prev) => {
      const nextKeys = ensureKeyArray(prev.keys, prev.keyCount);
      nextKeys[idx] = { ...nextKeys[idx], ...patch };
      return { ...prev, keys: nextKeys };
    });
  }, []);

  const handleApplyColorToAllKeys = useCallback((hex: string) => {
    setConfig((prev) => ({
      ...prev,
      keys: prev.keys.map((k) => ({ ...k, color: hex })),
    }));
  }, []);

  const handleApplyFontToAllKeys = useCallback((fontId: KeyFontId) => {
    setConfig((prev) => ({
      ...prev,
      keys: prev.keys.map((k) => ({ ...k, fontId })),
    }));
  }, []);

  const handleSelectKeyFrom3D = useCallback((idx: number) => {
    setSelectedKeyIndex(idx);
    setActiveTab('keys');
  }, []);

  const applyPreset = (presetId: string) => {
    const found = FIDGET_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setConfig((prev) => ({
      ...prev,
      ...found.config,
      keys: found.config.keys.map((k) => ({ ...k })),
    }));
    setSelectedKeyIndex(0);
  };

  const handleExportBase = () => {
    if (!baseGeometry) return;
    exportSingleSTL(
      baseGeometry,
      `fidget-base-${config.layout}-${config.keyCount}keys.stl`,
      'upright'
    );
  };

  const handleExportKeycap = (idx: number) => {
    const cap = keycaps[idx];
    if (!cap) return;
    exportSingleSTL(cap.geometry, getKeycapFilename(idx, config), 'upright');
  };

  const handleExportAllZip = async () => {
    if (!baseGeometry || keycaps.length === 0) return;
    setIsExporting(true);
    try {
      await exportAllSTLsAsZip(
        baseGeometry,
        keycaps.map((k) => k.geometry),
        config
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportAllSeparate = () => {
    if (!baseGeometry) return;
    setIsExporting(true);
    handleExportBase();
    keycaps.forEach((cap, idx) => {
      setTimeout(() => {
        exportSingleSTL(cap.geometry, getKeycapFilename(idx, config), 'upright');
        if (idx === keycaps.length - 1) setIsExporting(false);
      }, (idx + 1) * 180);
    });
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Studio Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-slate-950 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/20">
            <Keyboard className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base font-bold tracking-tight text-white">
                KeyForge 3D
              </h1>
              <span className="hidden rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-300 sm:inline-block">
                Cherry MX Compatible
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              WYSIWYG Personalized Mechanical Fidget Keyboard Studio
            </p>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="hidden items-center gap-1.5 xl:flex">
          <span className="mr-1 flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Sparkles className="h-3 w-3 text-indigo-400" />
            Presets:
          </span>
          {FIDGET_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-indigo-500/50 hover:bg-slate-800 hover:text-white"
            >
              {preset.name}
            </button>
          ))}
        </div>

        {/* Header Quick Export */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportAllZip}
            disabled={!manifoldReady || isExporting}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50"
          >
            <FileArchive className="h-3.5 w-3.5" />
            <span>Export STLs ({1 + config.keyCount})</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Live 3D WYSIWYG Canvas */}
        <div className="relative min-h-[340px] flex-1">
          {manifoldError ? (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-rose-400">
              Failed to initialize 3D CAD engine: {manifoldError}
            </div>
          ) : !manifoldReady ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 bg-slate-950">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
              <div className="text-xs font-medium text-slate-400">
                Initializing Manifold 3D CAD Kernel...
              </div>
            </div>
          ) : (
            <Viewport3D
              config={config}
              slots={slots}
              baseGeometry={baseGeometry}
              keycaps={keycaps}
              selectedKeyIndex={selectedKeyIndex}
              onSelectKey={handleSelectKeyFrom3D}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              showSwitches={showSwitches}
              onToggleSwitches={() => setShowSwitches((s) => !s)}
              validation={validation}
              isBuilding={!baseGeometry}
            />
          )}
        </div>

        {/* Right Studio Inspector */}
        <div className="h-[46vh] shrink-0 lg:h-full">
          <InspectorPanel
            config={config}
            selectedKeyIndex={selectedKeyIndex}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            onSelectKey={setSelectedKeyIndex}
            onUpdateConfig={handleUpdateConfig}
            onUpdateKey={handleUpdateKey}
            onApplyColorToAllKeys={handleApplyColorToAllKeys}
            onApplyFontToAllKeys={handleApplyFontToAllKeys}
            onExportBase={handleExportBase}
            onExportKeycap={handleExportKeycap}
            onExportAllZip={handleExportAllZip}
            onExportAllSeparate={handleExportAllSeparate}
            isExporting={isExporting}
          />
        </div>
      </main>
    </div>
  );
};

export default App;
