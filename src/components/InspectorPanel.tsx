import React, { useState } from 'react';
import {
  Download,
  FileArchive,
  KeyRound,
  LayoutGrid,
  Palette,
  Sliders,
  Sparkles,
  Type,
  Ban,
  Check,
  Copy,
  Volume2,
} from 'lucide-react';
import {
  AcousticProfile,
  CaseStyle,
  FidgetConfig,
  KeyConfig,
  KeyFontId,
  KeyringPosition,
  LayoutType,
  LegendKind,
  LegendStyle,
  StemTolerance,
} from '../types/fidget';
import { CLIPART_LIBRARY } from '../data/cliparts';
import { KEY_FONT_OPTIONS } from '../data/fonts';
import { BASE_PALETTE, KEYCAP_PALETTE } from '../data/presets';
import { LAYOUT_OPTIONS } from '../geometry/layout';
import { getKeycapFilename } from '../geometry/stlExporter';
import { playSwitchClickSound } from '../utils/clickSound';
import { ClipartSvgPreview, LayoutDiagramIcon } from './LayoutIcon';

export type InspectorTab = 'layout' | 'keys' | 'export';

interface InspectorPanelProps {
  config: FidgetConfig;
  selectedKeyIndex: number;
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  onSelectKey: (idx: number) => void;
  onUpdateConfig: (updater: (prev: FidgetConfig) => FidgetConfig) => void;
  onUpdateKey: (idx: number, patch: Partial<KeyConfig>) => void;
  onApplyColorToAllKeys: (hex: string) => void;
  onApplyFontToAllKeys: (fontId: KeyFontId) => void;
  onExportBase: () => void;
  onExportKeycap: (idx: number) => void;
  onExportAllZip: () => void;
  onExportAllSeparate: () => void;
  isExporting: boolean;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  config,
  selectedKeyIndex,
  activeTab,
  onChangeTab,
  onSelectKey,
  onUpdateConfig,
  onUpdateKey,
  onApplyColorToAllKeys,
  onApplyFontToAllKeys,
  onExportBase,
  onExportKeycap,
  onExportAllZip,
  onExportAllSeparate,
  isExporting,
}) => {
  const [clipartFilter, setClipartFilter] = useState<'all' | 'symbols' | 'gaming' | 'nature' | 'fun'>('all');
  const selectedKey = config.keys[selectedKeyIndex] ?? config.keys[0];

  const handleLayoutChange = (layout: LayoutType, minKeys: number) => {
    onUpdateConfig((prev) => {
      const nextCount = Math.max(prev.keyCount, minKeys);
      return { ...prev, layout, keyCount: nextCount };
    });
  };

  const handleKeyCountChange = (count: number) => {
    const clamped = Math.max(1, Math.min(9, count));
    onUpdateConfig((prev) => ({ ...prev, keyCount: clamped }));
    if (selectedKeyIndex >= clamped) {
      onSelectKey(clamped - 1);
    }
  };

  const filteredCliparts =
    clipartFilter === 'all'
      ? CLIPART_LIBRARY
      : CLIPART_LIBRARY.filter((c) => c.category === clipartFilter);

  return (
    <aside className="flex h-full w-full flex-col border-l border-slate-800/90 bg-slate-950/95 text-slate-100 lg:w-[400px] xl:w-[420px]">
      {/* Tab Navigation */}
      <div className="grid grid-cols-3 gap-1 border-b border-slate-800/80 bg-slate-900/60 p-2">
        <button
          type="button"
          onClick={() => onChangeTab('layout')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            activeTab === 'layout'
              ? 'bg-indigo-600 text-white shadow'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          Base & Shape
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('keys')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            activeTab === 'keys'
              ? 'bg-indigo-600 text-white shadow'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Keys ({config.keyCount})
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('export')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            activeTab === 'export'
              ? 'bg-indigo-600 text-white shadow'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <Download className="h-3.5 w-3.5" />
          Fit & Export
        </button>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {activeTab === 'layout' && (
          <>
            {/* Number of Keys */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Number of Keys
                </label>
                <span className="font-mono-tech rounded bg-slate-800 px-2 py-0.5 text-xs text-indigo-300">
                  {config.keyCount} {config.keyCount === 1 ? 'key' : 'keys'}
                </span>
              </div>
              <div className="grid grid-cols-9 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleKeyCountChange(num)}
                    className={`h-9 rounded-lg font-mono-tech text-xs font-semibold transition ${
                      config.keyCount === num
                        ? 'bg-indigo-600 text-white ring-2 ring-indigo-400/50'
                        : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </section>

            {/* Design Layout */}
            <section className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Design Shape
              </label>
              <div className="grid grid-cols-2 gap-2">
                {LAYOUT_OPTIONS.map((opt) => {
                  const active = config.layout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleLayoutChange(opt.id, opt.minKeys)}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-500/15 text-white'
                          : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                      }`}
                    >
                      <div className={active ? 'text-indigo-400' : 'text-slate-400'}>
                        <LayoutDiagramIcon layout={opt.id} className="h-7 w-7 shrink-0" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{opt.label}</div>
                        <div className="truncate text-[10px] text-slate-400">{opt.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Case Edge Style & Base Color */}
            <section className="space-y-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Case Style & Preview Color
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['rounded', 'chamfered'] as CaseStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onUpdateConfig((p) => ({ ...p, caseStyle: style }))}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition ${
                      config.caseStyle === style
                        ? 'border-indigo-500 bg-indigo-500/15 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {style === 'rounded' ? 'Smooth Rounded' : 'Angular Chamfer'}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {BASE_PALETTE.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.name}
                    onClick={() => onUpdateConfig((p) => ({ ...p, baseColor: swatch.hex }))}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      config.baseColor.toLowerCase() === swatch.hex
                        ? 'scale-110 border-white ring-2 ring-indigo-500/50'
                        : 'border-slate-700 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-slate-700">
                  <Palette className="h-3.5 w-3.5 text-slate-400" />
                  <span>Custom</span>
                  <input
                    type="color"
                    value={config.baseColor}
                    onChange={(e) => onUpdateConfig((p) => ({ ...p, baseColor: e.target.value }))}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
            </section>

            {/* Sound Profile (CAD Chamber + Keycap Walls + Audio Preview) */}
            <section className="space-y-2.5 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4 text-indigo-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">Sound Profile</div>
                    <div className="text-[11px] text-slate-400">
                      Tunes chamber, ports &amp; cap thickness
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playSwitchClickSound(true, config.acousticProfile)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-indigo-300 transition hover:border-indigo-500 hover:text-white"
                >
                  Test Sound
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'loud', label: 'Loud', sub: '6mm port + tunnel' },
                    { id: 'pitch', label: 'High Pitch', sub: 'Tight + crisp' },
                    { id: 'soft', label: 'Soft', sub: 'Sealed + thick' },
                  ] as Array<{ id: AcousticProfile; label: string; sub: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdateConfig((p) => ({
                        ...p,
                        acousticProfile: opt.id,
                        baseHeight:
                          opt.id === 'soft'
                            ? Math.max(10.2, p.baseHeight <= 10.2 ? 10.2 : p.baseHeight)
                            : Math.min(p.baseHeight, 10.2) === 10.2
                            ? 9.8
                            : p.baseHeight,
                      }));
                      playSwitchClickSound(true, opt.id);
                    }}
                    className={`rounded-lg border px-2 py-2 text-center transition ${
                      config.acousticProfile === opt.id
                        ? 'border-indigo-500 bg-indigo-500/20 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[10px] opacity-75">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </section>

            {/* Keyring Hole */}
            <section className="space-y-3 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-indigo-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">Keyring Hole</div>
                    <div className="text-[11px] text-slate-400">Integrated keychain loop</div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.hasKeyring}
                  onClick={() => onUpdateConfig((p) => ({ ...p, hasKeyring: !p.hasKeyring }))}
                  className={`relative h-6 w-11 rounded-full transition ${
                    config.hasKeyring ? 'bg-indigo-600' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                      config.hasKeyring ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {config.hasKeyring && (
                <div className="space-y-3 border-t border-slate-800/80 pt-3">
                  <div>
                    <div className="mb-1.5 text-[11px] font-medium text-slate-400">Anchor Side</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['left', 'top', 'right'] as KeyringPosition[]).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => onUpdateConfig((p) => ({ ...p, keyringPosition: pos }))}
                          className={`rounded-lg border py-1.5 text-xs font-medium capitalize transition ${
                            config.keyringPosition === pos
                              ? 'border-indigo-500 bg-indigo-500/20 text-white'
                              : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-slate-400">Hole Diameter</span>
                      <span className="font-mono-tech text-slate-200">
                        {config.keyringHoleDiameter.toFixed(1)} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2.5}
                      max={5.0}
                      step={0.5}
                      value={config.keyringHoleDiameter}
                      onChange={(e) =>
                        onUpdateConfig((p) => ({
                          ...p,
                          keyringHoleDiameter: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-indigo-500"
                    />
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'keys' && selectedKey && (
          <>
            {/* Key Slot Picker */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Select Key to Edit
                </label>
                <span className="text-[11px] text-slate-400">Or click key in 3D</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {config.keys.slice(0, config.keyCount).map((k, idx) => {
                  const isSel = idx === selectedKeyIndex;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => onSelectKey(idx)}
                      className={`flex h-10 min-w-[42px] items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition ${
                        isSel
                          ? 'border-indigo-400 bg-indigo-600/25 text-white ring-2 ring-indigo-500/40'
                          : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/20"
                        style={{ backgroundColor: k.color }}
                      />
                      {k.legendKind === 'letter' ? (
                        <span
                          style={{
                            fontFamily:
                              KEY_FONT_OPTIONS.find((f) => f.id === (k.fontId ?? 'sans'))
                                ?.cssFamily ?? 'inherit',
                          }}
                        >
                          {k.letter || '?'}
                        </span>
                      ) : k.legendKind === 'clipart' ? (
                        <ClipartSvgPreview clipartId={k.clipartId} className="h-3.5 w-3.5" />
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Per-Key Legend Type */}
            <section className="space-y-3 rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-300">
                  Editing Key #{selectedKeyIndex + 1}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'letter', label: 'Letter', icon: Type },
                    { id: 'clipart', label: 'Clipart', icon: Sparkles },
                    { id: 'blank', label: 'Blank', icon: Ban },
                  ] as Array<{ id: LegendKind; label: string; icon: typeof Type }>
                ).map((item) => {
                  const Icon = item.icon;
                  const active = selectedKey.legendKind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateKey(selectedKeyIndex, { legendKind: item.id })}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600/25 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {selectedKey.legendKind === 'letter' && (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <label className="block text-[11px] font-medium text-slate-400">
                      Key Character or Short Label (up to 3 chars)
                    </label>
                    <input
                      type="text"
                      maxLength={3}
                      value={selectedKey.letter}
                      onChange={(e) => onUpdateKey(selectedKeyIndex, { letter: e.target.value })}
                      placeholder="A, 1, Joy..."
                      style={{
                        fontFamily:
                          KEY_FONT_OPTIONS.find((f) => f.id === (selectedKey.fontId ?? 'sans'))
                            ?.cssFamily ?? 'inherit',
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base font-semibold text-white outline-none focus:border-indigo-500"
                    />
                    <div className="flex flex-wrap gap-1">
                      {['A', 'W', 'S', 'D', 'ESC', 'OK', 'Joy', '!'].map((quick) => (
                        <button
                          key={quick}
                          type="button"
                          onClick={() => onUpdateKey(selectedKeyIndex, { letter: quick })}
                          className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono-tech text-[11px] text-slate-300 hover:border-indigo-500/60 hover:text-white"
                        >
                          {quick}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Style Picker */}
                  <div className="space-y-2 border-t border-slate-800/70 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-400">
                        Letter Font Style
                      </span>
                      <button
                        type="button"
                        onClick={() => onApplyFontToAllKeys(selectedKey.fontId ?? 'sans')}
                        className="flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300"
                      >
                        <Copy className="h-3 w-3" />
                        Apply font to all
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {KEY_FONT_OPTIONS.map((font) => {
                        const active = (selectedKey.fontId ?? 'sans') === font.id;
                        return (
                          <button
                            key={font.id}
                            type="button"
                            onClick={() => onUpdateKey(selectedKeyIndex, { fontId: font.id })}
                            className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left transition ${
                              active
                                ? 'border-indigo-500 bg-indigo-600/25 text-white ring-1 ring-indigo-500/50'
                                : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:text-white'
                            }`}
                          >
                            <span className="truncate text-[11px] font-medium">{font.name}</span>
                            <span
                              className="ml-1.5 text-sm leading-none text-indigo-300"
                              style={{ fontFamily: font.cssFamily }}
                            >
                              {font.sample}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {selectedKey.legendKind === 'clipart' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-1">
                    {(['all', 'symbols', 'gaming', 'nature', 'fun'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setClipartFilter(cat)}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize transition ${
                          clipartFilter === cat
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="grid max-h-48 grid-cols-6 gap-1.5 overflow-y-auto pr-1">
                    {filteredCliparts.map((clip) => {
                      const active = selectedKey.clipartId === clip.id;
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          title={clip.name}
                          onClick={() => onUpdateKey(selectedKeyIndex, { clipartId: clip.id })}
                          className={`flex aspect-square items-center justify-center rounded-lg border transition ${
                            active
                              ? 'border-indigo-400 bg-indigo-600/30 text-white ring-1 ring-indigo-400'
                              : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:text-white'
                          }`}
                        >
                          <ClipartSvgPreview clipartId={clip.id} className="h-5 w-5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cap Preview Color */}
              <div className="space-y-2 border-t border-slate-800/80 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-400">Keycap Color</span>
                  <button
                    type="button"
                    onClick={() => onApplyColorToAllKeys(selectedKey.color)}
                    className="flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    <Copy className="h-3 w-3" />
                    Apply to all
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {KEYCAP_PALETTE.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.name}
                      onClick={() => onUpdateKey(selectedKeyIndex, { color: sw.hex })}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        selectedKey.color.toLowerCase() === sw.hex
                          ? 'scale-110 border-white ring-2 ring-indigo-500/50'
                          : 'border-slate-700 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={selectedKey.color}
                    onChange={(e) => onUpdateKey(selectedKeyIndex, { color: e.target.value })}
                    title="Custom color"
                    className="h-6 w-6 cursor-pointer rounded border border-slate-700 bg-transparent p-0"
                  />
                </div>
              </div>
            </section>

            {/* Legend Style (Global) */}
            <section className="space-y-3 rounded-xl border border-slate-800/80 bg-slate-900/40 p-3.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                3D Legend Engraving
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['embossed', 'debossed'] as LegendStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onUpdateConfig((p) => ({ ...p, legendStyle: style }))}
                    className={`rounded-lg border py-2 text-xs font-medium transition ${
                      config.legendStyle === style
                        ? 'border-indigo-500 bg-indigo-500/20 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {style === 'embossed' ? 'Raised (Embossed)' : 'Recessed (Debossed)'}
                  </button>
                ))}
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-slate-400">Relief Depth</span>
                  <span className="font-mono-tech text-slate-200">
                    {config.legendDepth.toFixed(2)} mm
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={1.0}
                  step={0.1}
                  value={config.legendDepth}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({ ...p, legendDepth: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-indigo-500"
                />
              </div>
            </section>
          </>
        )}

        {activeTab === 'export' && (
          <>
            {/* Cherry MX Print Fit Settings */}
            <section className="space-y-3 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Sliders className="h-4 w-4 text-indigo-400" />
                Cherry MX Mechanical Switch Fit
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-slate-400">Switch Plate Cutout (14.0mm + tol)</span>
                  <span className="font-mono-tech text-indigo-300">
                    {(14.0 + config.switchTolerance).toFixed(2)} mm
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.3}
                  step={0.05}
                  value={config.switchTolerance}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({ ...p, switchTolerance: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <div className="mb-1.5 text-[11px] text-slate-400">Keycap Cross (+) Stem Fit</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['tight', 'standard', 'loose'] as StemTolerance[]).map((tol) => (
                    <button
                      key={tol}
                      type="button"
                      onClick={() => onUpdateConfig((p) => ({ ...p, stemTolerance: tol }))}
                      className={`rounded-lg border py-1.5 text-xs font-medium capitalize transition ${
                        config.stemTolerance === tol
                          ? 'border-indigo-500 bg-indigo-500/20 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tol}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] text-slate-400">
                  Sound Profile (CAD Chamber &amp; Cap Walls)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'loud', label: 'Loud', sub: '6mm port + tunnel' },
                      { id: 'pitch', label: 'High Pitch', sub: 'Tight + crisp' },
                      { id: 'soft', label: 'Soft', sub: 'Sealed + thick' },
                    ] as Array<{ id: AcousticProfile; label: string; sub: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onUpdateConfig((p) => ({
                          ...p,
                          acousticProfile: opt.id,
                          baseHeight:
                            opt.id === 'soft'
                              ? Math.max(10.2, p.baseHeight <= 10.2 ? 10.2 : p.baseHeight)
                              : Math.min(p.baseHeight, 10.2) === 10.2
                              ? 9.8
                              : p.baseHeight,
                        }));
                        playSwitchClickSound(true, opt.id);
                      }}
                      className={`rounded-lg border px-2 py-1.5 text-center transition ${
                        config.acousticProfile === opt.id
                          ? 'border-indigo-500 bg-indigo-500/20 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{opt.label}</div>
                      <div className="text-[10px] opacity-75">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-slate-400">Bezel Shroud (hides switch)</span>
                  <span className="font-mono-tech text-indigo-300">
                    {config.shroudHeight.toFixed(1)} mm
                  </span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={9.5}
                  step={0.2}
                  value={config.shroudHeight}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      shroudHeight: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-slate-400">Lower Switch Cavity Height</span>
                  <span className="font-mono-tech text-slate-200">
                    {config.baseHeight.toFixed(1)} mm
                  </span>
                </div>
                <input
                  type="range"
                  min={9.8}
                  max={13.5}
                  step={0.2}
                  value={config.baseHeight}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      baseHeight: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-500"
                />
              </div>
            </section>

            {/* Multi-STL Individual & Batch Exports */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  STL Files ({1 + config.keyCount} files)
                </span>
                <button
                  type="button"
                  onClick={onExportAllSeparate}
                  disabled={isExporting}
                  className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300 disabled:opacity-50"
                >
                  Download all separately
                </button>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={onExportBase}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2.5 text-left transition hover:border-indigo-500/60 hover:bg-slate-900"
                >
                  <div>
                    <div className="font-mono-tech text-xs font-semibold text-white">
                      fidget-base-{config.layout}-{config.keyCount}keys.stl
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Right-side up • Hidden-switch bezel • Support-free
                    </div>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-indigo-400" />
                </button>

                {config.keys.slice(0, config.keyCount).map((k, idx) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => onExportKeycap(idx)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/50 px-3 py-2 text-left transition hover:border-indigo-500/60 hover:bg-slate-900"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded border border-white/20"
                        style={{ backgroundColor: k.color }}
                      />
                      <div>
                        <div className="font-mono-tech text-xs font-medium text-slate-100">
                          {getKeycapFilename(idx, config)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Cherry MX cross stem • {config.legendStyle}
                        </div>
                      </div>
                    </div>
                    <Download className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Sticky Primary Export Footer */}
      <div className="border-t border-slate-800/90 bg-slate-900/80 p-3.5">
        <button
          type="button"
          onClick={onExportAllZip}
          disabled={isExporting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-50"
        >
          {isExporting ? (
            <>
              <Check className="h-4 w-4 animate-pulse" />
              Exporting STLs...
            </>
          ) : (
            <>
              <FileArchive className="h-4 w-4" />
              Export All {1 + config.keyCount} STLs (.zip)
            </>
          )}
        </button>
        <p className="mt-1.5 text-center text-[11px] text-slate-400">
          Includes 1 Base STL + {config.keyCount} individual Keycap STLs + Print Guide
        </p>
      </div>
    </aside>
  );
};
