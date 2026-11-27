export type LayoutType =
  | 'straight'
  | 'vertical'
  | 'right-angle'
  | 'grid'
  | 't-shape'
  | 'staggered';

export type LegendKind = 'letter' | 'clipart' | 'blank';
export type LegendStyle = 'embossed' | 'debossed';
export type CaseStyle = 'rounded' | 'chamfered';
export type KeyringPosition = 'left' | 'right' | 'top';
export type StemTolerance = 'tight' | 'standard' | 'loose';
export type AcousticProfile = 'thock-closed' | 'pop-vented' | 'open-bottom';
export type ViewMode = 'assembled' | 'exploded' | 'print-bed';

export interface KeyConfig {
  id: string;
  legendKind: LegendKind;
  letter: string;
  clipartId: string;
  color: string;
}

export interface FidgetConfig {
  keyCount: number;
  layout: LayoutType;
  caseStyle: CaseStyle;
  baseColor: string;
  hasKeyring: boolean;
  keyringPosition: KeyringPosition;
  keyringHoleDiameter: number;
  legendStyle: LegendStyle;
  legendDepth: number;
  switchTolerance: number;
  stemTolerance: StemTolerance;
  acousticProfile: AcousticProfile;
  baseHeight: number;
  shroudHeight: number;
  keys: KeyConfig[];
}

export interface KeySlotPosition {
  index: number;
  /** X position in mm (center of switch) */
  x: number;
  /** Y position in mm (center of switch, in 2D plan view; maps to -Z or Y in 3D) */
  y: number;
  /** Grid column unit */
  col: number;
  /** Grid row unit */
  row: number;
}

export interface ValidationReport {
  isManifold: boolean;
  triangleCount: number;
  boundaryEdges: number;
  nonManifoldEdges: number;
  boundingBoxMm: { x: number; y: number; z: number };
}
