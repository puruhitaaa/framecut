import { isValidHexColor } from '../lib/validation.ts';

function triggerUploadWithFile(file: File): void {
  const form = document.getElementById('upload-form');
  const input = document.getElementById('file-input');
  if (!(form instanceof HTMLFormElement) || !(input instanceof HTMLInputElement)) return;

  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;

  if (window.htmx) {
    window.htmx.trigger(form, 'submit');
  } else {
    form.requestSubmit();
  }
}

function bindDropzoneInteractions(): void {
  const target = document.getElementById('dropzone-target');
  const fileInput = document.getElementById('file-input');
  if (!target || !(fileInput instanceof HTMLInputElement)) return;
  if (target.dataset.dropBound === '1') return;
  target.dataset.dropBound = '1';

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    target.classList.add('is-dragover');
  };

  const onDragLeave = () => {
    target.classList.remove('is-dragover');
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    target.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      triggerUploadWithFile(file);
    }
  };

  const onFileChange = () => {
    if (fileInput.files && fileInput.files.length > 0) {
      const form = document.getElementById('upload-form');
      if (form instanceof HTMLFormElement) {
        if (window.htmx) window.htmx.trigger(form, 'submit');
        else form.requestSubmit();
      }
    }
  };

  target.addEventListener('dragover', onDragOver);
  target.addEventListener('dragleave', onDragLeave);
  target.addEventListener('drop', onDrop);
  fileInput.addEventListener('change', onFileChange);
}

function syncQualityProgressFallback(slider: HTMLInputElement): void {
  if (!CSS.supports('accent-color', 'auto')) {
    const min = Number(slider.min || 1);
    const max = Number(slider.max || 100);
    const pct = ((Number(slider.value) - min) / Math.max(1, max - min)) * 100;
    slider.style.setProperty('--progress', `${pct}%`);
  }
}

function validateNumberInput(input: HTMLInputElement): string | null {
  const val = Number(input.value);
  const min = input.min !== '' ? Number(input.min) : -Infinity;
  const max = input.max !== '' ? Number(input.max) : Infinity;

  if (input.value.trim() === '' || !Number.isFinite(val)) {
    return 'Please enter a valid number.';
  }
  if (val < min || val > max) {
    return `Value must be between ${min} and ${max}.`;
  }
  return null;
}

function bindWorkspaceInteractions(): void {
  const form = document.getElementById('editor-form');
  if (!(form instanceof HTMLFormElement) || form.dataset.uiBound === '1') return;
  form.dataset.uiBound = '1';

  const qualityRange = document.getElementById('qualityRange');
  const qualityOutput = document.getElementById('qualityOutput');
  const qualityField = document.getElementById('quality-field');
  const pngNote = document.getElementById('png-lossless-note');
  const anchorField = document.getElementById('anchor-field');
  const padControls = document.getElementById('pad-controls');
  const padColor = document.getElementById('padColor');
  const padTransparent = document.getElementById('padTransparent');
  const toggleGridBtn = document.getElementById('toggle-grid-btn');
  const showGridInput = document.getElementById('showGridInput');
  const cropBox = document.getElementById('crop-box');
  const errorBox = document.getElementById('editor-error');

  if (qualityRange instanceof HTMLInputElement) {
    syncQualityProgressFallback(qualityRange);
    qualityRange.addEventListener('input', () => {
      if (qualityOutput) qualityOutput.textContent = `${qualityRange.value}%`;
      syncQualityProgressFallback(qualityRange);
    });
  }

  if (toggleGridBtn instanceof HTMLButtonElement) {
    toggleGridBtn.addEventListener('click', () => {
      const nextPressed = toggleGridBtn.getAttribute('aria-pressed') !== 'true';
      toggleGridBtn.setAttribute('aria-pressed', nextPressed ? 'true' : 'false');
      cropBox?.classList.toggle('show-grid', nextPressed);
      if (showGridInput instanceof HTMLInputElement) {
        showGridInput.value = nextPressed ? 'true' : 'false';
      }
      const statusEl = document.getElementById('live-status');
      if (statusEl) {
        statusEl.textContent = nextPressed
          ? 'Rule of thirds grid enabled.'
          : 'Rule of thirds grid hidden.';
      }
    });
  }

  const updateConditionalSections = () => {
    const fitRadio = form.querySelector<HTMLInputElement>('input[name="fitMode"]:checked');
    if (fitRadio) {
      if (anchorField) anchorField.hidden = fitRadio.value !== 'cover';
      if (padControls) padControls.hidden = fitRadio.value !== 'contain';
    }

    const fmtRadio = form.querySelector<HTMLInputElement>('input[name="format"]:checked');
    if (fmtRadio) {
      const isLosslessPng = fmtRadio.value === 'png';
      if (qualityField) qualityField.hidden = isLosslessPng;
      if (pngNote) pngNote.hidden = !isLosslessPng;
    }

    if (padColor instanceof HTMLInputElement && padTransparent instanceof HTMLInputElement) {
      padColor.disabled = padTransparent.checked;
    }
  };

  form.addEventListener('change', (e) => {
    updateConditionalSections();

    // Immediate client-side output ratio coupling when outW or outH changes
    const target = e.target;
    if (target instanceof HTMLInputElement && (target.id === 'outW' || target.id === 'outH')) {
      const lockEl = document.getElementById('lockOutputRatio');
      if (lockEl instanceof HTMLInputElement && lockEl.checked) {
        const cropW = Number((document.getElementById('cropW') as HTMLInputElement | null)?.value || 1);
        const cropH = Number((document.getElementById('cropH') as HTMLInputElement | null)?.value || 1);
        const ratio = Math.max(1, cropW) / Math.max(1, cropH);
        const val = Number(target.value);
        if (Number.isFinite(val) && val >= 1) {
          if (target.id === 'outW') {
            const outH = document.getElementById('outH') as HTMLInputElement | null;
            if (outH) outH.value = String(Math.min(8192, Math.max(1, Math.round(val / ratio))));
          } else {
            const outW = document.getElementById('outW') as HTMLInputElement | null;
            if (outW) outW.value = String(Math.min(8192, Math.max(1, Math.round(val * ratio))));
          }
        }
      }
    }
  });

  // Validation Event Timing Matrix: clear errors on input, validate on blur
  form.addEventListener('input', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.type === 'number') {
      const msg = validateNumberInput(target);
      if (!msg) {
        target.removeAttribute('aria-invalid');
        target.setCustomValidity('');
        if (errorBox) errorBox.hidden = true;
      }
    } else if (target.type === 'color' && isValidHexColor(target.value)) {
      target.removeAttribute('aria-invalid');
    }
  });

  form.addEventListener(
    'blur',
    (e) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement) || target.type !== 'number') return;
      const msg = validateNumberInput(target);
      if (msg) {
        target.setAttribute('aria-invalid', 'true');
        target.setCustomValidity(msg);
        if (errorBox) {
          errorBox.textContent = msg;
          errorBox.hidden = false;
        }
      } else {
        target.removeAttribute('aria-invalid');
        target.setCustomValidity('');
      }
    },
    true,
  );
}

let globalPasteBound = false;

export function bindGlobalPaste(): void {
  if (globalPasteBound) return;
  globalPasteBound = true;

  document.addEventListener('paste', (e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (!blob) continue;
        const uploadForm = document.getElementById('upload-form');
        if (uploadForm) {
          e.preventDefault();
          triggerUploadWithFile(blob);
        }
        break;
      }
    }
  });
}

export function bindAllUiInteractions(): void {
  bindDropzoneInteractions();
  bindWorkspaceInteractions();
  bindGlobalPaste();
}
