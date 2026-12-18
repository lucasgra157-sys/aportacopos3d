export type SpeciesId =
  | 'sapo'
  | 'suricato'
  | 'preguica'
  | 'gazela'
  | 'bufalo'
  | 'crocodilo';

export type SequencePhase =
  | 'idle'
  | 'adding-animals'
  | 'adding-cups'
  | 'pouring-latte'
  | 'finale';

export type PaceSpeed = 'slow' | 'normal' | 'fast';

export type YarnTone = 'vivid' | 'pastel';

export type CupPatternId =
  | 'stars'
  | 'rainbow'
  | 'polka'
  | 'hearts'
  | 'leaves'
  | 'watermelon'
  | 'ocean'
  | 'daisies';

export type CupShapeId = 'classic' | 'chubby' | 'tall' | 'fluted';

export type LatteArtId =
  | 'heart'
  | 'rosetta'
  | 'tulip'
  | 'bear'
  | 'cat'
  | 'swan'
  | 'starburst'
  | 'sun';

export interface SpeciesMeta {
  id: SpeciesId;
  label: string;
  plural: string;
  noteBaseMidi: number;
}

export interface AnimalColorPreset {
  id: string;
  name: string;
  main: string;
  accent: string;
  snout: string;
  innerMouth: string;
  tongue: string;
}

export interface CupDesignPreset {
  id: CupPatternId;
  title: string;
  shape: CupShapeId;
  baseColor: string;
  rimColor: string;
  drinkColor: string;
  roughness: number;
  clearcoat: number;
  bumpIntensity: number;
}

export interface ActiveCaption {
  number: number;
  title: string;
  subtitle: string;
  accentColor: string;
}

export interface StudioState {
  species: SpeciesId;
  count: number;
  pace: PaceSpeed;
  yarnTone: YarnTone;
  phase: SequencePhase;
  isPlaying: boolean;
  isRecording: boolean;
  muted: boolean;
  showCaptions: boolean;
  animalsShown: number;
  cupsShown: number;
  lattesDone: number;
  activeIndex: number;
  caption: ActiveCaption | null;
}
