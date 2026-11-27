import type { EditState, ImageEngine, RenderOutputResult, RenderStageResult } from '../types.ts';
import type { WorkerCommand, WorkerPayload, WorkerReply } from './worker-protocol.ts';

interface PendingRequest {
  resolve: (value: WorkerReply) => void;
  reject: (reason: Error) => void;
}

export class SupersededRenderError extends Error {
  constructor() {
    super('Render superseded by a newer request.');
    this.name = 'SupersededRenderError';
  }
}

/**
 * Browser ImageEngine client backed by a dedicated OffscreenCanvas Web Worker.
 * Implements latest-wins cancellation for output previews so rapid drags never queue stale work.
 */
export class WorkerImageEngine implements ImageEngine {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();
  private latestOutputId = 0;

  constructor(workerUrl = './assets/image-worker.js') {
    this.worker = new Worker(workerUrl, { type: 'module' });
    this.worker.addEventListener('message', (event: MessageEvent<WorkerReply>) => {
      const reply = event.data;
      const entry = this.pending.get(reply.id);
      if (!entry) return;
      this.pending.delete(reply.id);
      if (!reply.ok) {
        entry.reject(new Error(reply.error));
      } else {
        entry.resolve(reply);
      }
    });
    this.worker.addEventListener('error', (event) => {
      const err = new Error(event.message || 'Image worker crashed.');
      for (const [, entry] of this.pending) {
        entry.reject(err);
      }
      this.pending.clear();
    });
  }

  private send<T extends WorkerReply>(command: WorkerPayload): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (value: WorkerReply) => void,
        reject,
      });
      this.worker.postMessage({ ...command, id } as WorkerCommand);
    });
  }

  async ingest(file: File | Blob) {
    const reply = await this.send<Extract<WorkerReply, { ok: true; type: 'ingest' }>>({
      type: 'ingest',
      file,
    });
    return {
      originalWidth: reply.originalWidth,
      originalHeight: reply.originalHeight,
      stageWidth: reply.stageWidth,
      stageHeight: reply.stageHeight,
      stageBlob: reply.stageBlob,
    };
  }

  async renderStage(
    rotate: 0 | 90 | 180 | 270,
    flipH: boolean,
    flipV: boolean,
  ): Promise<RenderStageResult> {
    const reply = await this.send<Extract<WorkerReply, { ok: true; type: 'renderStage' }>>({
      type: 'renderStage',
      rotate,
      flipH,
      flipV,
    });
    return {
      blob: reply.blob,
      width: reply.width,
      height: reply.height,
    };
  }

  async renderOutput(state: EditState): Promise<RenderOutputResult> {
    const mySeq = ++this.latestOutputId;
    const reply = await this.send<Extract<WorkerReply, { ok: true; type: 'renderOutput' }>>({
      type: 'renderOutput',
      state,
    });
    if (mySeq !== this.latestOutputId) {
      throw new SupersededRenderError();
    }
    return {
      blob: reply.blob,
      width: reply.width,
      height: reply.height,
      bytes: reply.bytes,
      format: reply.format,
      mimeType: reply.mimeType,
      usedFallbackEncoder: reply.usedFallbackEncoder,
    };
  }

  dispose(): void {
    void this.send({ type: 'dispose' }).catch(() => {});
    this.worker.terminate();
    this.pending.clear();
  }
}
