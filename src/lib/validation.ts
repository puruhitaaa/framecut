import {
  MAX_OUTPUT_DIM,
  MIN_OUTPUT_DIM,
  clamp,
  clampCropRect,
  syncOutputDimensions,
} from './geometry.ts';
import { ASPECT_PRESETS, CROP_ANCHORS, FIT_MODES, OUTPUT_FORMATS } from './presets.ts';
import type { AspectPresetId, CropAnchor, EditState, FitMode, OutputFormat } from '../types.ts';

export interface ValidationIssue {
  field: string;
  message: string;
}

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; issues: ValidationIssue[] };

const VALID_ASPECTS = new Set<AspectPresetId>(ASPECT_PRESETS.map((p) => p.id));
const VALID_FITS = new Set<FitMode>(FIT_MODES.map((f) => f.id));
const VALID_ANCHORS = new Set<CropAnchor>(CROP_ANCHORS.map((a) => a.id));
const VALID_FORMATS = new Set<OutputFormat>(OUTPUT_FORMATS.map((f) => f.id));

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function readInt(formData: FormData, key: string, fallback: number): number | null {
  const raw = formData.get(key);
  if (raw === null || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed);
}

function readBool(formData: FormData, key: string): boolean {
  const raw = formData.get(key);
  return raw === 'on' || raw === 'true' || raw === '1';
}

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

/**
 * Parse and validate #editor-form FormData into an updated EditState.
 * Returns structured ValidationIssues if numeric or color fields are malformed.
 */
export function parseEditorFormData(
  formData: FormData,
  current: EditState,
  stageW: number,
  stageH: number,
  triggerName?: string,
): ParseResult<EditState> {
  const issues: ValidationIssue[] = [];

  const rawAspect = String(formData.get('aspectPreset') ?? current.aspectPreset) as AspectPresetId;
  const aspectPreset: AspectPresetId = VALID_ASPECTS.has(rawAspect) ? rawAspect : current.aspectPreset;

  const customRatioW = readInt(formData, 'customRatioW', current.customRatioW);
  const customRatioH = readInt(formData, 'customRatioH', current.customRatioH);
  if (customRatioW === null || customRatioW < 1 || customRatioW > 999) {
    issues.push({ field: 'customRatioW', message: 'Custom width ratio must be between 1 and 999.' });
  }
  if (customRatioH === null || customRatioH < 1 || customRatioH > 999) {
    issues.push({ field: 'customRatioH', message: 'Custom height ratio must be between 1 and 999.' });
  }

  const cropX = readInt(formData, 'cropX', current.crop.x);
  const cropY = readInt(formData, 'cropY', current.crop.y);
  const cropW = readInt(formData, 'cropW', current.crop.width);
  const cropH = readInt(formData, 'cropH', current.crop.height);
  if (cropX === null || cropX < 0) {
    issues.push({ field: 'cropX', message: 'Crop X must be 0 or greater.' });
  }
  if (cropY === null || cropY < 0) {
    issues.push({ field: 'cropY', message: 'Crop Y must be 0 or greater.' });
  }
  if (cropW === null || cropW < 1) {
    issues.push({ field: 'cropW', message: 'Crop width must be at least 1 px.' });
  }
  if (cropH === null || cropH < 1) {
    issues.push({ field: 'cropH', message: 'Crop height must be at least 1 px.' });
  }

  const outWInput = readInt(formData, 'outW', current.outW);
  const outHInput = readInt(formData, 'outH', current.outH);
  if (outWInput === null || outWInput < MIN_OUTPUT_DIM || outWInput > MAX_OUTPUT_DIM) {
    issues.push({
      field: 'outW',
      message: `Output width must be between ${MIN_OUTPUT_DIM} and ${MAX_OUTPUT_DIM} px.`,
    });
  }
  if (outHInput === null || outHInput < MIN_OUTPUT_DIM || outHInput > MAX_OUTPUT_DIM) {
    issues.push({
      field: 'outH',
      message: `Output height must be between ${MIN_OUTPUT_DIM} and ${MAX_OUTPUT_DIM} px.`,
    });
  }

  const rawFit = String(formData.get('fitMode') ?? current.fitMode) as FitMode;
  const fitMode: FitMode = VALID_FITS.has(rawFit) ? rawFit : current.fitMode;

  const rawAnchor = String(formData.get('anchor') ?? current.anchor) as CropAnchor;
  const anchor: CropAnchor = VALID_ANCHORS.has(rawAnchor) ? rawAnchor : current.anchor;

  const rawPadColor = String(formData.get('padColor') ?? current.padColor).trim();
  if (!isValidHexColor(rawPadColor)) {
    issues.push({ field: 'padColor', message: 'Pad color must be a valid 6-digit hex color.' });
  }

  const rawFormat = String(formData.get('format') ?? current.format) as OutputFormat;
  const format: OutputFormat = VALID_FORMATS.has(rawFormat) ? rawFormat : current.format;

  const qualityInput = readInt(formData, 'quality', current.quality);
  if (qualityInput === null || qualityInput < 1 || qualityInput > 100) {
    issues.push({ field: 'quality', message: 'Quality must be between 1 and 100.' });
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  const clampedCrop = clampCropRect(
    {
      x: cropX!,
      y: cropY!,
      width: cropW!,
      height: cropH!,
    },
    stageW,
    stageH,
  );

  const lockOutputRatio = readBool(formData, 'lockOutputRatio');
  const padTransparent = readBool(formData, 'padTransparent');
  const showGrid = formData.has('showGrid') ? readBool(formData, 'showGrid') : current.showGrid;

  const changedAxis: 'width' | 'height' | 'crop' =
    triggerName === 'outH'
      ? 'height'
      : triggerName === 'outW'
        ? 'width'
        : triggerName === 'cropW' || triggerName === 'cropH'
          ? 'crop'
          : outHInput !== current.outH && outWInput === current.outW
            ? 'height'
            : 'width';

  const synced = syncOutputDimensions(
    clampedCrop,
    outWInput!,
    outHInput!,
    changedAxis,
    lockOutputRatio,
  );

  return {
    ok: true,
    value: {
      ...current,
      aspectPreset,
      customRatioW: clamp(customRatioW!, 1, 999),
      customRatioH: clamp(customRatioH!, 1, 999),
      crop: clampedCrop,
      outW: synced.outW,
      outH: synced.outH,
      lockOutputRatio,
      fitMode,
      anchor,
      padColor: rawPadColor.toLowerCase(),
      padTransparent,
      format,
      quality: clamp(qualityInput!, 1, 100),
      showGrid,
    },
  };
}
