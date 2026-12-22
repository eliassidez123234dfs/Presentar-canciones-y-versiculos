export type ItemKind = 'song' | 'verse';

export type LineAdaptMode =
  | '2-lines'
  | '3-lines'
  | '4-lines'
  | 'by-verse'
  | 'by-space'
  | 'manual';

export type ProjectionFontFamily =
  | 'sans'
  | 'serif'
  | 'condensed'
  | 'montserrat'
  | 'playfair'
  | 'dm-sans';

export type ProjectionAlign = 'center' | 'left';

export type VerticalAlign = 'top' | 'center' | 'bottom';

export interface ChordToken {
  chord: string;
  text: string;
}

export interface SlideLine {
  raw: string;
  plain: string;
  segments: ChordToken[];
}

export interface Slide {
  id: string;
  label: string;
  lines: SlideLine[];
}

export interface BackgroundPreset {
  id: string;
  name: string;
  kind: 'image' | 'solid';
  value: string;
  defaultScrim: number;
}

export interface ProjectionStyle {
  backgroundId: string;
  customBackgroundUrl?: string;
  scrimOpacity: number;
  fontFamily: ProjectionFontFamily;
  fontSizeScale: number;
  fontWeight?: 400 | 600 | 700;
  textColor?: string;
  lineHeight?: number;
  letterSpacing?: number;
  autoFit?: boolean;
  autoOverflowSplit?: boolean;
  textAreaWidthPct?: number;
  lockSizeAndWidth?: boolean;
  textAlign: ProjectionAlign;
  verticalAlign: VerticalAlign;
  showChords: boolean;
  chordColor: string;
  showReference: boolean;
  textShadow: boolean;
}

export interface LineAdaptSettings {
  mode: LineAdaptMode;
  maxCharsPerLine: number;
  ignoreOriginalBreaks: boolean;
}

export interface WorshipItem {
  id: string;
  kind: ItemKind;
  number: string;
  title: string;
  reference: string;
  author: string;
  copyright: string;
  musicalKey: string;
  rawText: string;
  adaptSettings: LineAdaptSettings;
  manualSlides?: Slide[];
  styleOverride?: Partial<ProjectionStyle>;
  updatedAt: number;
}

export interface VideoMediaItem {
  id: string;
  name: string;
  objectUrl: string;
  duration?: number;
  createdAt: number;
}

export interface AgendaEntry {
  id: string;
  itemId: string;
  kind?: 'item' | 'video' | 'presentation';
}

export interface BibleChapter {
  number: number;
  verses: Record<string, string>;
}

export interface BibleBook {
  name: string;
  abbrev?: string;
  chapters: BibleChapter[];
}

export interface BibleVersion {
  id: string;
  name: string;
  abbrev: string;
  language: string;
  importedAt: number;
  totalVerses: number;
  books: BibleBook[];
  isSample?: boolean;
}

export interface PresentationSlide {
  id: string;
  index: number;
  label: string;
  imageUrl: string;
}

export interface PresentationDeck {
  id: string;
  name: string;
  sourceType: 'pdf' | 'images';
  slides: PresentationSlide[];
  createdAt: number;
}

export interface LiveProjectionPayload {
  slide: Slide | null;
  mediaImageUrl?: string;
  mediaVideoUrl?: string;
  videoPlaying?: boolean;
  videoMuted?: boolean;
  videoLoop?: boolean;
  videoSeekTime?: number;
  videoSeekNonce?: number;
  itemTitle: string;
  itemReference: string;
  itemKind: ItemKind | 'presentation' | 'video';
  style: ProjectionStyle;
  backgroundUrl: string;
  backgroundKind: 'image' | 'solid';
  blackout: boolean;
  clearText: boolean;
  showLogo: boolean;
  logoText: string;
  slideIndex: number;
  totalSlides: number;
  updatedAt: number;
}

export type SyncMessage =
  | { type: 'STATE_UPDATE'; payload: LiveProjectionPayload }
  | { type: 'PROJECTOR_READY' }
  | { type: 'PROJECTOR_PING' }
  | { type: 'PROJECTOR_PONG' }
  | { type: 'PROJECTOR_CLOSED' }
  | { type: 'REQUEST_STATE' };
