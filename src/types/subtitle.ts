export type WorkspaceTab = "workspace" | "dictionary" | "export" | "guide";

export interface SubtitleSegment {
  id: string;
  start: number;
  end: number;
  rawText: string;
  customText?: string;
  secondaryText?: string;
}

export interface ProcessedSegment extends SubtitleSegment {
  displayText: string;
  charCount: number;
  isOverLimit: boolean;
  wasConvertedByOpenCC: boolean;
  appliedDictionaryHits: string[];
}

export interface DictionaryEntry {
  id: string;
  find: string;
  replace: string;
  enabled: boolean;
  note?: string;
}

export interface ProcessingOptions {
  enableOpenCC: boolean;
  commaToSpace: boolean;
  spaceStyle: "half" | "full";
  stripTrailingPeriod: boolean;
  preserveQuestionAndExclamation: boolean;
  maxCharsPerLine: number;
  pauseThresholdSec: number;
}

export interface ExportOptions {
  includeSecondary: boolean;
  fcpxmlFontFamily: string;
  fcpxmlFontSize: number;
  fcpxmlOutlineWidth: number;
  fcpxmlPositionY: number;
  projectTitle: string;
  frameRate: 24 | 30 | 60;
}

export interface MediaProjectState {
  fileName: string;
  mediaUrl: string | null;
  mediaType: "video" | "audio" | "demo";
  duration: number;
  waveformPeaks: number[];
}
