import { buildDownloadFilename, formatAspectLabel, formatBytes, formatSavings } from '../lib/geometry.ts';
import { html, type HtmlFragment } from '../lib/html.ts';
import { getFormatInfo } from '../lib/presets.ts';
import type { ClientSession } from '../types.ts';

export function renderPreviewCard(session: ClientSession, oob = false): HtmlFragment {
  const { outputMeta, outputUrl, originalBytes, filename, state } = session;
  const formatInfo = getFormatInfo(outputMeta.format);
  const downloadName = buildDownloadFilename(
    filename,
    outputMeta.width,
    outputMeta.height,
    formatInfo.ext,
  );
  const ratioBadge = formatAspectLabel(outputMeta.width, outputMeta.height);
  const sizeText = formatBytes(outputMeta.bytes);
  const savings = formatSavings(originalBytes, outputMeta.bytes);

  return html`
    <section
      id="preview-card"
      class="preview-card"
      aria-labelledby="preview-heading"
      data-crop-x="${state.crop.x}"
      data-crop-y="${state.crop.y}"
      data-crop-w="${state.crop.width}"
      data-crop-h="${state.crop.height}"
      data-out-w="${state.outW}"
      data-out-h="${state.outH}"
      ${oob ? 'hx-swap-oob="outerHTML"' : ''}
    >
      <div class="preview-header">
        <h2 id="preview-heading">Output Preview</h2>
        <span class="ratio-badge">${ratioBadge}</span>
      </div>

      <div class="preview-thumb-wrap checkerboard">
        <img
          src="${outputUrl}"
          alt="Rendered output preview at ${outputMeta.width} by ${outputMeta.height} pixels"
          class="preview-thumb"
          width="${outputMeta.width}"
          height="${outputMeta.height}"
        />
      </div>

      <dl class="telemetry-grid">
        <div>
          <dt>Dimensions</dt>
          <dd>${outputMeta.width} × ${outputMeta.height} px</dd>
        </div>
        <div>
          <dt>Format</dt>
          <dd>${formatInfo.label}${outputMeta.usedFallbackEncoder ? ' (WASM)' : ''}</dd>
        </div>
        <div>
          <dt>File Size</dt>
          <dd>
            ${sizeText}
            ${savings ? html`<span class="delta-badge">${savings}</span>` : ''}
          </dd>
        </div>
      </dl>

      <a
        href="${outputUrl}"
        download="${downloadName}"
        class="btn btn-primary btn-download"
        id="download-btn"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        Download ${formatInfo.label} (${sizeText})
      </a>
    </section>
  `;
}

export function renderLiveStatus(message: string): HtmlFragment {
  return html`
    <p id="live-status" role="status" class="visually-hidden" hx-swap-oob="outerHTML">
      ${message}
    </p>
  `;
}

export function renderFormErrorOob(message?: string): HtmlFragment {
  if (!message) {
    return html`<div id="editor-error" class="form-alert" role="alert" aria-live="polite" hidden hx-swap-oob="outerHTML"></div>`;
  }
  return html`<div id="editor-error" class="form-alert" role="alert" aria-live="polite" hx-swap-oob="outerHTML">${message}</div>`;
}
