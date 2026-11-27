import { ASPECT_PRESETS } from './presets.ts';
import type { AspectPresetId, CropAnchor, CropRect, FitMode } from '../types.ts';

export const MIN_OUTPUT_DIM = 1;
export const MAX_OUTPUT_DIM = 8192;

export interface FitDrawGeometry {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/** Resolve target width/height aspect ratio for a preset, or null for Freeform. */
export function resolveAspectRatio(
  preset: AspectPresetId,
  stageW: number,
  stageH: number,
  customW: number,
  customH: number,
): number | null {
  if (preset === 'free') return null;
  if (preset === 'original') {
    return stageW > 0 && stageH > 0 ? stageW / stageH : 1;
  }
  if (preset === 'custom') {
    const w = customW > 0 ? customW : 1;
    const h = customH > 0 ? customH : 1;
    return w / h;
  }
  const found = ASPECT_PRESETS.find((p) => p.id === preset);
  if (found?.ratio) {
    return found.ratio[0] / found.ratio[1];
  }
  return null;
}

/** Compute the largest centered crop rectangle inside the stage that matches the ratio. */
export function computeCenteredCrop(
  stageW: number,
  stageH: number,
  ratio: number | null,
): CropRect {
  const safeW = Math.max(1, Math.round(stageW));
  const safeH = Math.max(1, Math.round(stageH));
  if (ratio === null || !Number.isFinite(ratio) || ratio <= 0) {
    return { x: 0, y: 0, width: safeW, height: safeH };
  }

  const stageRatio = safeW / safeH;
  let width: number;
  let height: number;

  if (stageRatio >= ratio) {
    height = safeH;
    width = Math.max(1, Math.round(height * ratio));
    if (width > safeW) {
      width = safeW;
      height = Math.max(1, Math.round(width / ratio));
    }
  } else {
    width = safeW;
    height = Math.max(1, Math.round(width / ratio));
    if (height > safeH) {
      height = safeH;
      width = Math.max(1, Math.round(height * ratio));
    }
  }

  const x = Math.max(0, Math.floor((safeW - width) / 2));
  const y = Math.max(0, Math.floor((safeH - height) / 2));

  return clampCropRect({ x, y, width, height }, safeW, safeH);
}

/** Clamp a crop rectangle cleanly inside [0..stageW, 0..stageH] with minimum 1x1 dimensions. */
export function clampCropRect(rect: CropRect, stageW: number, stageH: number): CropRect {
  const safeStageW = Math.max(1, Math.round(stageW));
  const safeStageH = Math.max(1, Math.round(stageH));

  const x = clamp(Math.round(rect.x), 0, safeStageW - 1);
  const y = clamp(Math.round(rect.y), 0, safeStageH - 1);
  const width = clamp(Math.round(rect.width), 1, safeStageW - x);
  const height = clamp(Math.round(rect.height), 1, safeStageH - y);

  return { x, y, width, height };
}

/**
 * Synchronize output dimensions when lockOutputRatio is enabled.
 * Uses the crop rectangle's ratio as the source of truth so rapid edits don't accumulate rounding drift.
 */
export function syncOutputDimensions(
  crop: CropRect,
  requestedW: number,
  requestedH: number,
  changedAxis: 'width' | 'height' | 'crop',
  lockRatio: boolean,
): { outW: number; outH: number } {
  const safeW = clamp(Math.round(requestedW), MIN_OUTPUT_DIM, MAX_OUTPUT_DIM);
  const safeH = clamp(Math.round(requestedH), MIN_OUTPUT_DIM, MAX_OUTPUT_DIM);

  if (!lockRatio) {
    return { outW: safeW, outH: safeH };
  }

  const ratio = Math.max(1, crop.width) / Math.max(1, crop.height);

  if (changedAxis === 'height') {
    const outW = clamp(Math.round(safeH * ratio), MIN_OUTPUT_DIM, MAX_OUTPUT_DIM);
    return { outW, outH: safeH };
  }

  const targetW = changedAxis === 'crop' ? clamp(crop.width, MIN_OUTPUT_DIM, MAX_OUTPUT_DIM) : safeW;
  const outH = clamp(Math.round(targetW / ratio), MIN_OUTPUT_DIM, MAX_OUTPUT_DIM);
  return { outW: targetW, outH };
}

function anchorFactors(anchor: CropAnchor): { ax: number; ay: number } {
  switch (anchor) {
    case 'north':
      return { ax: 0.5, ay: 0 };
    case 'south':
      return { ax: 0.5, ay: 1 };
    case 'west':
      return { ax: 0, ay: 0.5 };
    case 'east':
      return { ax: 1, ay: 0.5 };
    case 'northwest':
      return { ax: 0, ay: 0 };
    case 'northeast':
      return { ax: 1, ay: 0 };
    case 'southwest':
      return { ax: 0, ay: 1 };
    case 'southeast':
      return { ax: 1, ay: 1 };
    case 'center':
    default:
      return { ax: 0.5, ay: 0.5 };
  }
}

/**
 * Compute exact source and destination coordinates for OffscreenCanvas.drawImage()
 * given a cropped region, target dimensions, fit mode, and alignment anchor.
 */
export function computeFitDrawGeometry(
  crop: CropRect,
  outW: number,
  outH: number,
  fitMode: FitMode,
  anchor: CropAnchor,
): FitDrawGeometry {
  const safeOutW = Math.max(1, Math.round(outW));
  const safeOutH = Math.max(1, Math.round(outH));

  if (fitMode === 'fill') {
    return {
      sx: crop.x,
      sy: crop.y,
      sw: crop.width,
      sh: crop.height,
      dx: 0,
      dy: 0,
      dw: safeOutW,
      dh: safeOutH,
    };
  }

  const cropRatio = crop.width / crop.height;
  const outRatio = safeOutW / safeOutH;

  if (fitMode === 'contain') {
    let dw: number;
    let dh: number;
    if (cropRatio >= outRatio) {
      dw = safeOutW;
      dh = Math.max(1, Math.round(safeOutW / cropRatio));
    } else {
      dh = safeOutH;
      dw = Math.max(1, Math.round(safeOutH * cropRatio));
    }
    const dx = Math.floor((safeOutW - dw) / 2);
    const dy = Math.floor((safeOutH - dh) / 2);
    return {
      sx: crop.x,
      sy: crop.y,
      sw: crop.width,
      sh: crop.height,
      dx,
      dy,
      dw,
      dh,
    };
  }

  // fitMode === 'cover': trim overflow inside crop according to anchor
  let sx = crop.x;
  let sy = crop.y;
  let sw = crop.width;
  let sh = crop.height;

  const { ax, ay } = anchorFactors(anchor);

  if (Math.abs(cropRatio - outRatio) > 0.0001) {
    if (cropRatio > outRatio) {
      sw = clamp(Math.round(crop.height * outRatio), 1, crop.width);
      sx = crop.x + Math.round((crop.width - sw) * ax);
    } else {
      sh = clamp(Math.round(crop.width / outRatio), 1, crop.height);
      sy = crop.y + Math.round((crop.height - sh) * ay);
    }
  }

  return {
    sx,
    sy,
    sw,
    sh,
    dx: 0,
    dy: 0,
    dw: safeOutW,
    dh: safeOutH,
  };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/** Format an integer width/height pair as a readable aspect ratio badge (e.g. "16:9" or "1.91:1"). */
export function formatAspectLabel(w: number, h: number): string {
  const safeW = Math.max(1, Math.round(w));
  const safeH = Math.max(1, Math.round(h));
  const divisor = gcd(safeW, safeH);
  const rw = safeW / divisor;
  const rh = safeH / divisor;
  if (rw <= 32 && rh <= 32) {
    return `${rw}:${rh}`;
  }
  const decimal = safeW / safeH;
  return `${decimal >= 10 ? decimal.toFixed(1) : decimal.toFixed(2)}:1`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatSavings(originalBytes: number, outputBytes: number): string {
  if (originalBytes <= 0) return '';
  const deltaPct = Math.round(((outputBytes - originalBytes) / originalBytes) * 100);
  if (deltaPct === 0) return '0%';
  return deltaPct < 0 ? `−${Math.abs(deltaPct)}%` : `+${deltaPct}%`;
}

export function buildDownloadFilename(filename: string, width: number, height: number, ext: string): string {
  const dot = filename.lastIndexOf('.');
  const rawStem = dot > 0 ? filename.slice(0, dot) : filename;
  const cleanStem = rawStem.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
  return `${cleanStem}-${Math.round(width)}x${Math.round(height)}.${ext}`;
}
