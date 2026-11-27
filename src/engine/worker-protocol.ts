import type { EditState, OutputFormat } from '../types.ts';

export type WorkerCommand =
  | { id: number; type: 'ingest'; file: Blob }
  | { id: number; type: 'renderStage'; rotate: 0 | 90 | 180 | 270; flipH: boolean; flipV: boolean }
  | { id: number; type: 'renderOutput'; state: EditState }
  | { id: number; type: 'dispose' };

export type WorkerPayload = WorkerCommand extends infer T ? (T extends WorkerCommand ? Omit<T, 'id'> : never) : never;

export type WorkerReply =
  | {
      id: number;
      ok: true;
      type: 'ingest';
      originalWidth: number;
      originalHeight: number;
      stageWidth: number;
      stageHeight: number;
      stageBlob: Blob;
    }
  | {
      id: number;
      ok: true;
      type: 'renderStage';
      blob: Blob;
      width: number;
      height: number;
    }
  | {
      id: number;
      ok: true;
      type: 'renderOutput';
      blob: Blob;
      width: number;
      height: number;
      bytes: number;
      format: OutputFormat;
      mimeType: string;
      usedFallbackEncoder: boolean;
    }
  | { id: number; ok: true; type: 'dispose' }
  | { id: number; ok: false; error: string };
