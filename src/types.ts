export type AspectPresetId =
  | 'free'
  | 'original'
  | '1:1'
  | '4:3'
  | '3:2'
  | '16:9'
  | '9:16'
  | '4:5'
  | '21:9'
  | 'custom';

export type FitMode = 'cover' | 'contain' | 'fill';

export type CropAnchor =
  | 'center'
  | 'north'
  | 'south'
  | 'east'
  | 'west'
  | 'northwest'
  | 'northeast'
  | 'southwest'
  | 'southeast';

export type OutputFormat = 'webp' | 'jpeg' | 'png' | 'avif';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditState {
  rotate: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  aspectPreset: AspectPresetId;
  customRatioW: number;
  customRatioH: number;
  crop: CropRect;
  outW: number;
  outH: number;
  lockOutputRatio: boolean;
  fitMode: FitMode;
  anchor: CropAnchor;
  padColor: string;
  padTransparent: boolean;
  format: OutputFormat;
  quality: number;
  showGrid: boolean;
}

export interface OutputMeta {
  width: number;
  height: number;
  bytes: number;
  format: OutputFormat;
  mimeType: string;
  usedFallbackEncoder?: boolean;
}

export interface ClientSession {
  id: string;
  filename: string;
  originalMimeType: string;
  originalWidth: number;
  originalHeight: number;
  originalBytes: number;
  stageWidth: number;
  stageHeight: number;
  stageUrl: string;
  stageRev: number;
  outputUrl: string;
  outputRev: number;
  outputMeta: OutputMeta;
  state: EditState;
}

export interface RenderStageResult {
  blob: Blob;
  width: number;
  height: number;
}

export interface RenderOutputResult {
  blob: Blob;
  width: number;
  height: number;
  bytes: number;
  format: OutputFormat;
  mimeType: string;
  usedFallbackEncoder?: boolean;
}

export interface ImageEngine {
  ingest(file: File | Blob): Promise<{
    originalWidth: number;
    originalHeight: number;
    stageWidth: number;
    stageHeight: number;
    stageBlob: Blob;
  }>;
  renderStage(rotate: 0 | 90 | 180 | 270, flipH: boolean, flipV: boolean): Promise<RenderStageResult>;
  renderOutput(state: EditState): Promise<RenderOutputResult>;
  dispose(): void;
}
