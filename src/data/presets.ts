import { FidgetConfig, KeyConfig } from '../types/fidget';

export const KEYCAP_PALETTE = [
  { name: 'Slate Dark', hex: '#272b33' },
  { name: 'Ivory Cream', hex: '#ece7db' },
  { name: 'Coral Red', hex: '#e05a47' },
  { name: 'Cobalt Blue', hex: '#3b6fe0' },
  { name: 'Mint Sage', hex: '#4ca68a' },
  { name: 'Mustard Gold', hex: '#dfa535' },
  { name: 'Lavender', hex: '#8b6ce0' },
  { name: 'Rose Pink', hex: '#e06b9b' },
  { name: 'Charcoal', hex: '#181a1f' },
];

export const BASE_PALETTE = [
  { name: 'Obsidian', hex: '#1e222a' },
  { name: 'Pearl White', hex: '#e8e6e1' },
  { name: 'Indigo', hex: '#313a6e' },
  { name: 'Forest', hex: '#234237' },
  { name: 'Terracotta', hex: '#8c3b2b' },
  { name: 'Translucent Ice', hex: '#9eb8d9' },
];

export const DEFAULT_KEYS: KeyConfig[] = [
  { id: 'k-1', legendKind: 'letter', letter: 'F', clipartId: 'heart', color: '#e05a47' },
  { id: 'k-2', legendKind: 'clipart', letter: 'I', clipartId: 'bolt', color: '#dfa535' },
  { id: 'k-3', legendKind: 'clipart', letter: 'D', clipartId: 'star', color: '#3b6fe0' },
  { id: 'k-4', legendKind: 'clipart', letter: 'G', clipartId: 'heart', color: '#4ca68a' },
  { id: 'k-5', legendKind: 'letter', letter: '5', clipartId: 'rocket', color: '#8b6ce0' },
  { id: 'k-6', legendKind: 'clipart', letter: '6', clipartId: 'crown', color: '#e06b9b' },
  { id: 'k-7', legendKind: 'letter', letter: '7', clipartId: 'moon', color: '#ece7db' },
  { id: 'k-8', legendKind: 'clipart', letter: '8', clipartId: 'flame', color: '#272b33' },
  { id: 'k-9', legendKind: 'clipart', letter: '9', clipartId: 'gamepad', color: '#e05a47' },
];

export const DEFAULT_CONFIG: FidgetConfig = {
  keyCount: 4,
  layout: 'straight',
  caseStyle: 'rounded',
  baseColor: '#1e222a',
  hasKeyring: true,
  keyringPosition: 'left',
  keyringHoleDiameter: 4.5,
  legendStyle: 'embossed',
  legendDepth: 0.7,
  switchTolerance: 0.1,
  stemTolerance: 'standard',
  acousticProfile: 'thock-closed',
  baseHeight: 12.5,
  shroudHeight: 8.6,
  keys: DEFAULT_KEYS.slice(0, 4),
};

export interface PresetTemplate {
  id: string;
  name: string;
  subtitle: string;
  config: Partial<FidgetConfig> & { keys: KeyConfig[] };
}

export const FIDGET_PRESETS: PresetTemplate[] = [
  {
    id: 'pastel-duo',
    name: '2-Key Pastel Duo',
    subtitle: 'Pocket hidden-switch bar',
    config: {
      keyCount: 2,
      layout: 'straight',
      caseStyle: 'chamfered',
      baseColor: '#e8e6e1',
      hasKeyring: true,
      keyringPosition: 'right',
      legendStyle: 'debossed',
      keys: [
        { id: 'k-1', legendKind: 'clipart', letter: 'A', clipartId: 'heart', color: '#4ca68a' },
        { id: 'k-2', legendKind: 'clipart', letter: 'B', clipartId: 'star', color: '#4ca68a' },
      ],
    },
  },
  {
    id: 'keychain-4',
    name: '4-Key Fidget Bar',
    subtitle: 'Straight line + keyring',
    config: {
      keyCount: 4,
      layout: 'straight',
      caseStyle: 'rounded',
      baseColor: '#1e222a',
      hasKeyring: true,
      keyringPosition: 'left',
      legendStyle: 'embossed',
      keys: [
        { id: 'k-1', legendKind: 'letter', letter: 'C', clipartId: 'heart', color: '#e05a47' },
        { id: 'k-2', legendKind: 'clipart', letter: 'L', clipartId: 'bolt', color: '#dfa535' },
        { id: 'k-3', legendKind: 'clipart', letter: 'I', clipartId: 'star', color: '#3b6fe0' },
        { id: 'k-4', legendKind: 'clipart', letter: 'K', clipartId: 'heart', color: '#4ca68a' },
      ],
    },
  },
  {
    id: 'l-corner-3',
    name: 'Right-Angle Trio',
    subtitle: 'L-shape 3-key corner',
    config: {
      keyCount: 3,
      layout: 'right-angle',
      caseStyle: 'rounded',
      baseColor: '#313a6e',
      hasKeyring: true,
      keyringPosition: 'top',
      legendStyle: 'embossed',
      keys: [
        { id: 'k-1', legendKind: 'clipart', letter: '1', clipartId: 'moon', color: '#ece7db' },
        { id: 'k-2', legendKind: 'clipart', letter: '2', clipartId: 'star', color: '#dfa535' },
        { id: 'k-3', legendKind: 'clipart', letter: '3', clipartId: 'sun', color: '#e05a47' },
      ],
    },
  },
  {
    id: 'wasd-t',
    name: 'WASD Gamer Pad',
    subtitle: 'Inverted-T 4-key',
    config: {
      keyCount: 4,
      layout: 't-shape',
      caseStyle: 'chamfered',
      baseColor: '#181a1f',
      hasKeyring: false,
      legendStyle: 'debossed',
      keys: [
        { id: 'k-1', legendKind: 'letter', letter: 'W', clipartId: 'arrow-up', color: '#e05a47' },
        { id: 'k-2', legendKind: 'letter', letter: 'A', clipartId: 'gamepad', color: '#272b33' },
        { id: 'k-3', legendKind: 'letter', letter: 'S', clipartId: 'gamepad', color: '#272b33' },
        { id: 'k-4', legendKind: 'letter', letter: 'D', clipartId: 'gamepad', color: '#272b33' },
      ],
    },
  },
  {
    id: 'grid-2x2',
    name: '2×2 Pocket Cube',
    subtitle: 'Compact 4-key cluster',
    config: {
      keyCount: 4,
      layout: 'grid',
      caseStyle: 'rounded',
      baseColor: '#234237',
      hasKeyring: true,
      keyringPosition: 'left',
      legendStyle: 'embossed',
      keys: [
        { id: 'k-1', legendKind: 'clipart', letter: '1', clipartId: 'paw', color: '#ece7db' },
        { id: 'k-2', legendKind: 'clipart', letter: '2', clipartId: 'cat', color: '#e06b9b' },
        { id: 'k-3', legendKind: 'clipart', letter: '3', clipartId: 'clover', color: '#4ca68a' },
        { id: 'k-4', legendKind: 'clipart', letter: '4', clipartId: 'smile', color: '#dfa535' },
      ],
    },
  },
  {
    id: 'single-clicker',
    name: '1-Key Clicker',
    subtitle: 'Minimalist keychain',
    config: {
      keyCount: 1,
      layout: 'straight',
      caseStyle: 'rounded',
      baseColor: '#8c3b2b',
      hasKeyring: true,
      keyringPosition: 'top',
      legendStyle: 'embossed',
      keys: [
        { id: 'k-1', legendKind: 'clipart', letter: '!', clipartId: 'rocket', color: '#ece7db' },
      ],
    },
  },
];
