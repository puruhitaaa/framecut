import { computeFitDrawGeometry, clamp } from '../lib/geometry.ts';
import { getFormatInfo } from '../lib/presets.ts';
import type { EditState, OutputFormat } from '../types.ts';
import type { WorkerCommand, WorkerReply } from '../engine/worker-protocol.ts';

let originalBitmap: ImageBitmap | null = null;
let stageCanvas: OffscreenCanvas | null = null;
let nativeAvifSupport: boolean | null = null;
let avifEncodeFn:
  | ((data: ImageData, opts?: { quality?: number; speed?: number; lossless?: boolean }) => Promise<ArrayBuffer>)
  | null = null;

async function checkNativeAvif(): Promise<boolean> {
  if (nativeAvifSupport !== null) return nativeAvifSupport;
  try {
    const probe = new OffscreenCanvas(2, 2);
    const ctx = probe.getContext('2d');
    if (!ctx) {
      nativeAvifSupport = false;
      return false;
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 2, 2);
    const blob = await probe.convertToBlob({ type: 'image/avif', quality: 0.7 });
    nativeAvifSupport = blob.type === 'image/avif';
  } catch {
    nativeAvifSupport = false;
  }
  return nativeAvifSupport;
}

async function encodeAvifWasm(canvas: OffscreenCanvas, quality: number): Promise<Blob> {
  if (!avifEncodeFn) {
    const mod = await import('@jsquash/avif/encode');
    await mod.init({
      locateFile: (path: string) => new URL(`./${path}`, import.meta.url).href,
    });
    avifEncodeFn = mod.default;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D context for AVIF encoding.');
  }
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const buffer = await avifEncodeFn(imageData, {
    quality: clamp(quality, 1, 100),
    speed: 6,
    lossless: quality >= 100,
  });
  return new Blob([buffer], { type: 'image/avif' });
}

function buildStageCanvas(rotate: 0 | 90 | 180 | 270, flipH: boolean, flipV: boolean): OffscreenCanvas {
  if (!originalBitmap) {
    throw new Error('No image loaded in worker.');
  }
  const swapAxes = rotate === 90 || rotate === 270;
  const width = swapAxes ? originalBitmap.height : originalBitmap.width;
  const height = swapAxes ? originalBitmap.width : originalBitmap.height;

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context.');
  }

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(originalBitmap, -originalBitmap.width / 2, -originalBitmap.height / 2);
  ctx.restore();

  stageCanvas = canvas;
  return canvas;
}

async function encodeOutputBlob(
  canvas: OffscreenCanvas,
  format: OutputFormat,
  quality: number,
): Promise<{ blob: Blob; mimeType: string; usedFallbackEncoder: boolean }> {
  const info = getFormatInfo(format);

  if (format === 'avif') {
    if (await checkNativeAvif()) {
      const blob = await canvas.convertToBlob({
        type: 'image/avif',
        quality: clamp(quality, 1, 100) / 100,
      });
      return { blob, mimeType: 'image/avif', usedFallbackEncoder: false };
    }
    const blob = await encodeAvifWasm(canvas, quality);
    return { blob, mimeType: 'image/avif', usedFallbackEncoder: true };
  }

  const blob = await canvas.convertToBlob({
    type: info.mimeType,
    quality: info.lossy ? clamp(quality, 1, 100) / 100 : undefined,
  });
  return { blob, mimeType: blob.type || info.mimeType, usedFallbackEncoder: false };
}

async function handleRenderOutput(state: EditState) {
  if (!stageCanvas) {
    throw new Error('No working image stage available.');
  }

  const outW = Math.max(1, Math.round(state.outW));
  const outH = Math.max(1, Math.round(state.outH));
  const outCanvas = new OffscreenCanvas(outW, outH);
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create output 2D context.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const info = getFormatInfo(state.format);
  if (!info.supportsAlpha) {
    ctx.fillStyle = state.fitMode === 'contain' && !state.padTransparent ? state.padColor : '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  } else if (state.fitMode === 'contain' && !state.padTransparent) {
    ctx.fillStyle = state.padColor;
    ctx.fillRect(0, 0, outW, outH);
  }

  const geo = computeFitDrawGeometry(state.crop, outW, outH, state.fitMode, state.anchor);
  ctx.drawImage(stageCanvas, geo.sx, geo.sy, geo.sw, geo.sh, geo.dx, geo.dy, geo.dw, geo.dh);

  const encoded = await encodeOutputBlob(outCanvas, state.format, state.quality);
  return {
    blob: encoded.blob,
    width: outW,
    height: outH,
    bytes: encoded.blob.size,
    format: state.format,
    mimeType: encoded.mimeType,
    usedFallbackEncoder: encoded.usedFallbackEncoder,
  };
}

self.addEventListener('message', async (event: MessageEvent<WorkerCommand>) => {
  const msg = event.data;
  try {
    if (msg.type === 'dispose') {
      if (originalBitmap) {
        originalBitmap.close();
        originalBitmap = null;
      }
      stageCanvas = null;
      const reply: WorkerReply = { id: msg.id, ok: true, type: 'dispose' };
      self.postMessage(reply);
      return;
    }

    if (msg.type === 'ingest') {
      if (originalBitmap) {
        originalBitmap.close();
        originalBitmap = null;
      }
      originalBitmap = await createImageBitmap(msg.file, { imageOrientation: 'from-image' });
      const canvas = buildStageCanvas(0, false, false);
      const stageBlob = await canvas.convertToBlob({ type: 'image/png' });
      const reply: WorkerReply = {
        id: msg.id,
        ok: true,
        type: 'ingest',
        originalWidth: originalBitmap.width,
        originalHeight: originalBitmap.height,
        stageWidth: canvas.width,
        stageHeight: canvas.height,
        stageBlob,
      };
      self.postMessage(reply);
      return;
    }

    if (msg.type === 'renderStage') {
      const canvas = buildStageCanvas(msg.rotate, msg.flipH, msg.flipV);
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      const reply: WorkerReply = {
        id: msg.id,
        ok: true,
        type: 'renderStage',
        blob,
        width: canvas.width,
        height: canvas.height,
      };
      self.postMessage(reply);
      return;
    }

    if (msg.type === 'renderOutput') {
      const result = await handleRenderOutput(msg.state);
      const reply: WorkerReply = {
        id: msg.id,
        ok: true,
        type: 'renderOutput',
        ...result,
      };
      self.postMessage(reply);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Image processing failed.';
    const reply: WorkerReply = { id: msg.id, ok: false, error: message };
    self.postMessage(reply);
  }
});
