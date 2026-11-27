import { clamp, clampCropRect, formatAspectLabel, syncOutputDimensions } from '../lib/geometry.ts';
import type { CropRect } from '../types.ts';

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'move';

interface DragSession {
  dir: HandleDir;
  startClientX: number;
  startClientY: number;
  startRect: CropRect;
  stageRect: DOMRect;
  pointerId: number;
}

let activeCleanup: (() => void) | null = null;

function readIntInput(id: string, fallback: number): number {
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) {
    const val = Number(el.value);
    if (Number.isFinite(val)) return Math.round(val);
  }
  return fallback;
}

function setIntInput(id: string, value: number): void {
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement && document.activeElement !== el) {
    el.value = String(Math.round(value));
  }
}

function resizeWithAspect(
  start: CropRect,
  dir: HandleDir,
  dx: number,
  dy: number,
  stageW: number,
  stageH: number,
  ratio: number | null,
): CropRect {
  const minDim = Math.min(16, stageW, stageH);

  if (dir === 'move') {
    const x = clamp(Math.round(start.x + dx), 0, Math.max(0, stageW - start.width));
    const y = clamp(Math.round(start.y + dy), 0, Math.max(0, stageH - start.height));
    return { x, y, width: start.width, height: start.height };
  }

  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;

  if (dir.includes('w')) left += dx;
  if (dir.includes('e')) right += dx;
  if (dir.includes('n')) top += dy;
  if (dir.includes('s')) bottom += dy;

  if (ratio === null) {
    if (dir.includes('w')) left = clamp(left, 0, right - minDim);
    if (dir.includes('e')) right = clamp(right, left + minDim, stageW);
    if (dir.includes('n')) top = clamp(top, 0, bottom - minDim);
    if (dir.includes('s')) bottom = clamp(bottom, top + minDim, stageH);
    return clampCropRect(
      { x: left, y: top, width: right - left, height: bottom - top },
      stageW,
      stageH,
    );
  }

  // Aspect-ratio locked resize
  const anchorRight = start.x + start.width;
  const anchorBottom = start.y + start.height;
  const centerX = start.x + start.width / 2;
  const centerY = start.y + start.height / 2;

  let width = right - left;
  let height = bottom - top;

  const isEdgeVertical = dir === 'n' || dir === 's';
  const isEdgeHorizontal = dir === 'e' || dir === 'w';

  if (isEdgeVertical) {
    height = Math.max(minDim, height);
    width = height * ratio;
  } else if (isEdgeHorizontal) {
    width = Math.max(minDim, width);
    height = width / ratio;
  } else {
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    if (absDx >= absDy * ratio) {
      width = Math.max(minDim, width);
      height = width / ratio;
    } else {
      height = Math.max(minDim, height);
      width = height * ratio;
    }
  }

  // Compute maximum allowed dimensions from the anchor point
  let maxW = stageW;
  let maxH = stageH;

  if (dir.includes('w')) maxW = anchorRight;
  else if (dir.includes('e')) maxW = stageW - start.x;
  else maxW = Math.min(centerX, stageW - centerX) * 2;

  if (dir.includes('n')) maxH = anchorBottom;
  else if (dir.includes('s')) maxH = stageH - start.y;
  else maxH = Math.min(centerY, stageH - centerY) * 2;

  if (width > maxW) {
    width = maxW;
    height = width / ratio;
  }
  if (height > maxH) {
    height = maxH;
    width = height * ratio;
  }

  if (width < minDim) {
    width = minDim;
    height = width / ratio;
  }
  if (height < minDim) {
    height = minDim;
    width = height * ratio;
  }

  const finalW = Math.max(1, Math.round(width));
  const finalH = Math.max(1, Math.round(height));

  let x = start.x;
  let y = start.y;

  if (dir.includes('w')) x = anchorRight - finalW;
  else if (!dir.includes('e')) x = Math.round(centerX - finalW / 2);

  if (dir.includes('n')) y = anchorBottom - finalH;
  else if (!dir.includes('s')) y = Math.round(centerY - finalH / 2);

  return clampCropRect({ x, y, width: finalW, height: finalH }, stageW, stageH);
}

export function bindCropper(): void {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  const stageEl = document.getElementById('crop-stage');
  const boxEl = document.getElementById('crop-box');
  const hudEl = document.getElementById('crop-hud');
  const formEl = document.getElementById('editor-form');
  if (!stageEl || !boxEl) return;

  const stageW = Math.max(1, Number(stageEl.dataset.stageW ?? 1));
  const stageH = Math.max(1, Number(stageEl.dataset.stageH ?? 1));
  const rawRatio = stageEl.dataset.aspectRatio ?? '';
  const lockedRatio = rawRatio !== '' && Number(rawRatio) > 0 ? Number(rawRatio) : null;

  let currentCrop: CropRect = clampCropRect(
    {
      x: Number(stageEl.dataset.cropX ?? 0),
      y: Number(stageEl.dataset.cropY ?? 0),
      width: Number(stageEl.dataset.cropW ?? stageW),
      height: Number(stageEl.dataset.cropH ?? stageH),
    },
    stageW,
    stageH,
  );

  function paintCropBox(rect: CropRect): void {
    currentCrop = rect;
    const leftPct = (rect.x / stageW) * 100;
    const topPct = (rect.y / stageH) * 100;
    const widthPct = (rect.width / stageW) * 100;
    const heightPct = (rect.height / stageH) * 100;

    boxEl!.style.left = `${leftPct}%`;
    boxEl!.style.top = `${topPct}%`;
    boxEl!.style.width = `${widthPct}%`;
    boxEl!.style.height = `${heightPct}%`;

    stageEl!.dataset.cropX = String(rect.x);
    stageEl!.dataset.cropY = String(rect.y);
    stageEl!.dataset.cropW = String(rect.width);
    stageEl!.dataset.cropH = String(rect.height);

    if (hudEl) {
      hudEl.textContent = `${rect.width} × ${rect.height} (${formatAspectLabel(rect.width, rect.height)})`;
    }
  }

  function syncInputsFromCrop(rect: CropRect): void {
    setIntInput('cropX', rect.x);
    setIntInput('cropY', rect.y);
    setIntInput('cropW', rect.width);
    setIntInput('cropH', rect.height);

    const lockEl = document.getElementById('lockOutputRatio');
    if (lockEl instanceof HTMLInputElement && lockEl.checked) {
      const synced = syncOutputDimensions(
        rect,
        readIntInput('outW', rect.width),
        readIntInput('outH', rect.height),
        'crop',
        true,
      );
      setIntInput('outW', synced.outW);
      setIntInput('outH', synced.outH);
    }
  }

  function emitCropChanged(): void {
    formEl?.dispatchEvent(new CustomEvent('framecut:crop-changed', { bubbles: false }));
  }

  paintCropBox(currentCrop);

  let drag: DragSession | null = null;

  const onPointerDown = (e: PointerEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const handle = target.closest<HTMLElement>('[data-handle]');
    const dir = (handle?.dataset.handle ?? (target === boxEl || boxEl.contains(target) ? 'move' : null)) as HandleDir | null;
    if (!dir) return;

    e.preventDefault();
    boxEl.setPointerCapture(e.pointerId);
    drag = {
      dir,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startRect: { ...currentCrop },
      stageRect: stageEl.getBoundingClientRect(),
      pointerId: e.pointerId,
    };
    boxEl.classList.add('is-dragging');
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const scaleX = drag.stageRect.width > 0 ? stageW / drag.stageRect.width : 1;
    const scaleY = drag.stageRect.height > 0 ? stageH / drag.stageRect.height : 1;
    const dx = (e.clientX - drag.startClientX) * scaleX;
    const dy = (e.clientY - drag.startClientY) * scaleY;

    const next = resizeWithAspect(drag.startRect, drag.dir, dx, dy, stageW, stageH, lockedRatio);
    paintCropBox(next);
    syncInputsFromCrop(next);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (boxEl.hasPointerCapture(e.pointerId)) {
      boxEl.releasePointerCapture(e.pointerId);
    }
    drag = null;
    boxEl.classList.remove('is-dragging');
    emitCropChanged();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 1;
    let next: CropRect | null = null;

    switch (e.key) {
      case 'ArrowLeft':
        next = resizeWithAspect(currentCrop, 'move', -step, 0, stageW, stageH, lockedRatio);
        break;
      case 'ArrowRight':
        next = resizeWithAspect(currentCrop, 'move', step, 0, stageW, stageH, lockedRatio);
        break;
      case 'ArrowUp':
        next = resizeWithAspect(currentCrop, 'move', 0, -step, stageW, stageH, lockedRatio);
        break;
      case 'ArrowDown':
        next = resizeWithAspect(currentCrop, 'move', 0, step, stageW, stageH, lockedRatio);
        break;
      case '+':
      case '=':
        next = resizeWithAspect(currentCrop, 'se', 10, 10, stageW, stageH, lockedRatio);
        break;
      case '-':
      case '_':
        next = resizeWithAspect(currentCrop, 'se', -10, -10, stageW, stageH, lockedRatio);
        break;
      default:
        return;
    }

    if (next) {
      e.preventDefault();
      paintCropBox(next);
      syncInputsFromCrop(next);
      emitCropChanged();
    }
  };

  const onNumericInput = (e: Event) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (!['cropX', 'cropY', 'cropW', 'cropH'].includes(target.id)) return;
    const next = clampCropRect(
      {
        x: readIntInput('cropX', currentCrop.x),
        y: readIntInput('cropY', currentCrop.y),
        width: readIntInput('cropW', currentCrop.width),
        height: readIntInput('cropH', currentCrop.height),
      },
      stageW,
      stageH,
    );
    paintCropBox(next);
  };

  const onAfterSwapSync = () => {
    const previewCard = document.getElementById('preview-card');
    if (!previewCard) return;
    const cx = Number(previewCard.dataset.cropX);
    const cy = Number(previewCard.dataset.cropY);
    const cw = Number(previewCard.dataset.cropW);
    const ch = Number(previewCard.dataset.cropH);
    const ow = Number(previewCard.dataset.outW);
    const oh = Number(previewCard.dataset.outH);

    if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(cw) && Number.isFinite(ch)) {
      const clamped = clampCropRect({ x: cx, y: cy, width: cw, height: ch }, stageW, stageH);
      paintCropBox(clamped);
      setIntInput('cropX', clamped.x);
      setIntInput('cropY', clamped.y);
      setIntInput('cropW', clamped.width);
      setIntInput('cropH', clamped.height);
    }
    if (Number.isFinite(ow)) setIntInput('outW', ow);
    if (Number.isFinite(oh)) setIntInput('outH', oh);
  };

  boxEl.addEventListener('pointerdown', onPointerDown);
  boxEl.addEventListener('pointermove', onPointerMove);
  boxEl.addEventListener('pointerup', onPointerUp);
  boxEl.addEventListener('pointercancel', onPointerUp);
  boxEl.addEventListener('keydown', onKeyDown);
  formEl?.addEventListener('input', onNumericInput);
  document.addEventListener('framecut:swapped', onAfterSwapSync);

  activeCleanup = () => {
    boxEl.removeEventListener('pointerdown', onPointerDown);
    boxEl.removeEventListener('pointermove', onPointerMove);
    boxEl.removeEventListener('pointerup', onPointerUp);
    boxEl.removeEventListener('pointercancel', onPointerUp);
    boxEl.removeEventListener('keydown', onKeyDown);
    formEl?.removeEventListener('input', onNumericInput);
    document.removeEventListener('framecut:swapped', onAfterSwapSync);
  };
}
