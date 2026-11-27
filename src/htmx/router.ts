import {
  MAX_OUTPUT_DIM,
  MIN_OUTPUT_DIM,
  clamp,
  clampCropRect,
  computeCenteredCrop,
  formatBytes,
  resolveAspectRatio,
  syncOutputDimensions,
} from '../lib/geometry.ts';
import { html } from '../lib/html.ts';
import { ASPECT_PRESETS, findDimensionPreset } from '../lib/presets.ts';
import { parseEditorFormData } from '../lib/validation.ts';
import { SessionManager, createInitialEditState } from '../engine/session.ts';
import type { AspectPresetId, ClientSession, EditState, ImageEngine } from '../types.ts';
import { renderDropzone } from '../views/dropzone.ts';
import { renderFormErrorOob, renderLiveStatus, renderPreviewCard } from '../views/preview-card.ts';
import { renderWorkspace } from '../views/workspace.ts';

export interface LocalRouteResult {
  html: string;
  targetOverride?: string;
  swapOverride?: string;
}

export interface LocalRouterDeps {
  engine: ImageEngine;
  sessions: SessionManager;
}

const VALID_ASPECT_IDS = new Set<AspectPresetId>(ASPECT_PRESETS.map((p) => p.id));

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

function readTriggerState(
  formData: FormData,
  session: ClientSession,
  triggerName?: string,
): { ok: true; state: EditState } | { ok: false; message: string } {
  const parsed = parseEditorFormData(
    formData,
    session.state,
    session.stageWidth,
    session.stageHeight,
    triggerName,
  );
  if (!parsed.ok) {
    return {
      ok: false,
      message: parsed.issues[0]?.message ?? 'Please check the highlighted input values.',
    };
  }
  return { ok: true, state: parsed.value };
}

export function createLocalRouter({ engine, sessions }: LocalRouterDeps) {
  async function renderAndUpdateOutput(session: ClientSession, nextState: EditState): Promise<void> {
    const rendered = await engine.renderOutput(nextState);
    const nextUrl = URL.createObjectURL(rendered.blob);
    sessions.updateOutput(
      nextUrl,
      {
        width: rendered.width,
        height: rendered.height,
        bytes: rendered.bytes,
        format: rendered.format,
        mimeType: rendered.mimeType,
        usedFallbackEncoder: rendered.usedFallbackEncoder,
      },
      nextState,
    );
  }

  async function handleUpload(formData: FormData): Promise<LocalRouteResult> {
    const file = formData.get('file');
    if (!(file instanceof Blob) || file.size === 0) {
      return {
        html: renderDropzone('Please select or drop a valid image file first.').__html,
        targetOverride: '#app-main',
        swapOverride: 'innerHTML',
      };
    }

    const filename = file instanceof File && file.name ? file.name : 'pasted-image.png';
    const mimeType = file.type || 'image/png';

    try {
      const ingested = await engine.ingest(file);
      const stageUrl = URL.createObjectURL(ingested.stageBlob);
      const initialState = createInitialEditState(
        ingested.stageWidth,
        ingested.stageHeight,
        mimeType,
      );
      const rendered = await engine.renderOutput(initialState);
      const outputUrl = URL.createObjectURL(rendered.blob);

      const session: ClientSession = {
        id: crypto.randomUUID(),
        filename,
        originalMimeType: mimeType,
        originalWidth: ingested.originalWidth,
        originalHeight: ingested.originalHeight,
        originalBytes: file.size,
        stageWidth: ingested.stageWidth,
        stageHeight: ingested.stageHeight,
        stageUrl,
        stageRev: 1,
        outputUrl,
        outputRev: 1,
        outputMeta: {
          width: rendered.width,
          height: rendered.height,
          bytes: rendered.bytes,
          format: rendered.format,
          mimeType: rendered.mimeType,
          usedFallbackEncoder: rendered.usedFallbackEncoder,
        },
        state: initialState,
      };

      sessions.set(session);
      return {
        html: renderWorkspace(
          session,
          `Loaded ${filename}, ${ingested.originalWidth} by ${ingested.originalHeight} pixels.`,
        ).__html,
      };
    } catch {
      return {
        html: renderDropzone(
          'Could not decode this file. Try a PNG, JPEG, WebP, GIF, or AVIF image.',
        ).__html,
        targetOverride: '#app-main',
        swapOverride: 'innerHTML',
      };
    }
  }

  async function handlePreview(formData: FormData, triggerName?: string): Promise<LocalRouteResult> {
    const session = sessions.get();
    if (!session) {
      return {
        html: renderDropzone('Session expired. Please choose an image again.').__html,
        targetOverride: '#app-main',
        swapOverride: 'innerHTML',
      };
    }

    const parsed = readTriggerState(formData, session, triggerName);
    if (!parsed.ok) {
      return {
        html: html`${renderFormErrorOob(parsed.message)}${renderLiveStatus(parsed.message)}`.__html,
        swapOverride: 'none',
      };
    }

    await renderAndUpdateOutput(session, parsed.state);
    const summary = `Updated preview: ${session.outputMeta.width} by ${session.outputMeta.height} pixels, ${formatBytes(session.outputMeta.bytes)}.`;

    return {
      html: html`
        ${renderPreviewCard(session)}
        ${renderFormErrorOob()}
        ${renderLiveStatus(summary)}
      `.__html,
    };
  }

  async function handleAspect(formData: FormData): Promise<LocalRouteResult> {
    const session = sessions.get();
    if (!session) {
      return { html: renderDropzone().__html, targetOverride: '#app-main', swapOverride: 'innerHTML' };
    }

    const parsed = readTriggerState(formData, session);
    const baseState = parsed.ok ? parsed.state : session.state;

    const rawTarget = String(formData.get('targetAspect') ?? baseState.aspectPreset) as AspectPresetId;
    const aspectPreset: AspectPresetId = VALID_ASPECT_IDS.has(rawTarget)
      ? rawTarget
      : baseState.aspectPreset;

    let customRatioW = baseState.customRatioW;
    let customRatioH = baseState.customRatioH;
    if (formData.get('swapRatio') === '1') {
      [customRatioW, customRatioH] = [customRatioH, customRatioW];
    }

    const ratio = resolveAspectRatio(
      aspectPreset,
      session.stageWidth,
      session.stageHeight,
      customRatioW,
      customRatioH,
    );
    const crop = computeCenteredCrop(session.stageWidth, session.stageHeight, ratio);
    const synced = syncOutputDimensions(
      crop,
      baseState.outW,
      baseState.outH,
      'crop',
      baseState.lockOutputRatio,
    );

    const nextState: EditState = {
      ...baseState,
      aspectPreset,
      customRatioW,
      customRatioH,
      crop,
      outW: synced.outW,
      outH: synced.outH,
    };

    await renderAndUpdateOutput(session, nextState);
    return {
      html: renderWorkspace(
        session,
        `Aspect ratio set to ${aspectPreset === 'custom' ? `${customRatioW}:${customRatioH}` : aspectPreset}.`,
      ).__html,
    };
  }

  async function handleTransform(formData: FormData): Promise<LocalRouteResult> {
    const session = sessions.get();
    if (!session) {
      return { html: renderDropzone().__html, targetOverride: '#app-main', swapOverride: 'innerHTML' };
    }

    const op = String(formData.get('op') ?? '');
    const parsed = readTriggerState(formData, session);
    const baseState = parsed.ok ? parsed.state : session.state;

    if (op === 'match-crop-to-output') {
      const divisor = gcd(baseState.outW, baseState.outH);
      const ratioW = Math.max(1, Math.round(baseState.outW / divisor));
      const ratioH = Math.max(1, Math.round(baseState.outH / divisor));
      const ratio = baseState.outW / baseState.outH;
      const crop = computeCenteredCrop(session.stageWidth, session.stageHeight, ratio);

      const nextState: EditState = {
        ...baseState,
        aspectPreset: 'custom',
        customRatioW: clamp(ratioW, 1, 999),
        customRatioH: clamp(ratioH, 1, 999),
        crop,
      };
      await renderAndUpdateOutput(session, nextState);
      return {
        html: renderWorkspace(session, 'Crop box matched to output aspect ratio.').__html,
      };
    }

    if (op === 'reset-crop') {
      const crop = { x: 0, y: 0, width: session.stageWidth, height: session.stageHeight };
      const synced = syncOutputDimensions(
        crop,
        baseState.outW,
        baseState.outH,
        'crop',
        baseState.lockOutputRatio,
      );
      const nextState: EditState = {
        ...baseState,
        aspectPreset: 'free',
        crop,
        outW: synced.outW,
        outH: synced.outH,
      };
      await renderAndUpdateOutput(session, nextState);
      return {
        html: renderWorkspace(session, 'Crop selection reset to full image.').__html,
      };
    }

    if (op === 'reset-all') {
      const stageResult = await engine.renderStage(0, false, false);
      const stageUrl = URL.createObjectURL(stageResult.blob);
      sessions.updateStage(stageUrl, stageResult.width, stageResult.height);
      const resetState = createInitialEditState(
        stageResult.width,
        stageResult.height,
        session.originalMimeType,
      );
      await renderAndUpdateOutput(session, resetState);
      return {
        html: renderWorkspace(session, 'All edits reset to original image.').__html,
      };
    }

    let rotate = baseState.rotate;
    let flipH = baseState.flipH;
    let flipV = baseState.flipV;
    let statusMsg = 'Image transformed.';

    if (op === 'rotate-cw') {
      rotate = ((rotate + 90) % 360) as EditState['rotate'];
      statusMsg = 'Rotated 90 degrees clockwise.';
    } else if (op === 'rotate-ccw') {
      rotate = ((rotate + 270) % 360) as EditState['rotate'];
      statusMsg = 'Rotated 90 degrees counter-clockwise.';
    } else if (op === 'flip-h') {
      flipH = !flipH;
      statusMsg = flipH ? 'Flipped horizontally.' : 'Horizontal flip cleared.';
    } else if (op === 'flip-v') {
      flipV = !flipV;
      statusMsg = flipV ? 'Flipped vertically.' : 'Vertical flip cleared.';
    }

    const stageResult = await engine.renderStage(rotate, flipH, flipV);
    const stageUrl = URL.createObjectURL(stageResult.blob);
    sessions.updateStage(stageUrl, stageResult.width, stageResult.height);

    const isRotation = op === 'rotate-cw' || op === 'rotate-ccw';
    const ratio = resolveAspectRatio(
      baseState.aspectPreset,
      stageResult.width,
      stageResult.height,
      baseState.customRatioW,
      baseState.customRatioH,
    );
    const crop = isRotation
      ? computeCenteredCrop(stageResult.width, stageResult.height, ratio)
      : clampCropRect(baseState.crop, stageResult.width, stageResult.height);

    const synced = syncOutputDimensions(
      crop,
      baseState.outW,
      baseState.outH,
      isRotation ? 'crop' : 'width',
      baseState.lockOutputRatio,
    );

    const nextState: EditState = {
      ...baseState,
      rotate,
      flipH,
      flipV,
      crop,
      outW: synced.outW,
      outH: synced.outH,
    };

    await renderAndUpdateOutput(session, nextState);
    return {
      html: renderWorkspace(session, statusMsg).__html,
    };
  }

  async function handlePreset(formData: FormData): Promise<LocalRouteResult> {
    const session = sessions.get();
    if (!session) {
      return { html: renderDropzone().__html, targetOverride: '#app-main', swapOverride: 'innerHTML' };
    }

    const parsed = readTriggerState(formData, session);
    const baseState = parsed.ok ? parsed.state : session.state;

    const scaleRaw = formData.get('scalePct');
    if (scaleRaw !== null && String(scaleRaw).trim() !== '') {
      const pct = clamp(Number(scaleRaw) || 100, 1, 1000);
      const outW = clamp(Math.round((baseState.crop.width * pct) / 100), MIN_OUTPUT_DIM, MAX_OUTPUT_DIM);
      const outH = clamp(Math.round((baseState.crop.height * pct) / 100), MIN_OUTPUT_DIM, MAX_OUTPUT_DIM);
      const nextState: EditState = {
        ...baseState,
        outW,
        outH,
      };
      await renderAndUpdateOutput(session, nextState);
      return {
        html: renderWorkspace(session, `Scaled output to ${pct}% (${outW} by ${outH} pixels).`).__html,
      };
    }

    const presetId = String(formData.get('presetId') ?? '');
    const preset = findDimensionPreset(presetId);
    if (!preset) {
      return { html: renderWorkspace(session).__html };
    }

    const cropRatio = baseState.crop.width / baseState.crop.height;
    const presetRatio = preset.width / preset.height;
    const ratiosMatch = Math.abs(cropRatio - presetRatio) < 0.01;

    const nextState: EditState = {
      ...baseState,
      outW: preset.width,
      outH: preset.height,
      lockOutputRatio: ratiosMatch ? baseState.lockOutputRatio : false,
    };

    await renderAndUpdateOutput(session, nextState);
    return {
      html: renderWorkspace(session, `Applied preset: ${preset.label}.`).__html,
    };
  }

  async function handleNew(): Promise<LocalRouteResult> {
    sessions.clear();
    return {
      html: renderDropzone().__html,
    };
  }

  async function dispatch(
    path: string,
    formData: FormData,
    triggerName?: string,
  ): Promise<LocalRouteResult> {
    switch (path) {
      case '/local/upload':
        return handleUpload(formData);
      case '/local/preview':
        return handlePreview(formData, triggerName);
      case '/local/aspect':
        return handleAspect(formData);
      case '/local/transform':
        return handleTransform(formData);
      case '/local/preset':
        return handlePreset(formData);
      case '/local/new':
        return handleNew();
      default:
        return { html: renderDropzone('Unknown local route.').__html };
    }
  }

  return { dispatch };
}
