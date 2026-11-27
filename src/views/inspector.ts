import { html, type HtmlFragment } from '../lib/html.ts';
import {
  ASPECT_PRESETS,
  CROP_ANCHORS,
  DIMENSION_PRESETS,
  FIT_MODES,
  OUTPUT_FORMATS,
  SCALE_PRESETS,
  getFormatInfo,
} from '../lib/presets.ts';
import type { ClientSession } from '../types.ts';
import { renderPreviewCard } from './preview-card.ts';

function renderPresetOptgroups(): HtmlFragment {
  const groups: Array<'Social' | 'Web & Video' | 'Icons & Avatars'> = [
    'Social',
    'Web & Video',
    'Icons & Avatars',
  ];
  return html`
    ${groups.map(
      (group) => html`
        <optgroup label="${group}">
          ${DIMENSION_PRESETS.filter((p) => p.group === group).map(
            (p) => html`<option value="${p.id}">${p.label}</option>`,
          )}
        </optgroup>
      `,
    )}
  `;
}

export function renderInspector(session: ClientSession): HtmlFragment {
  const { state, stageWidth, stageHeight } = session;
  const formatInfo = getFormatInfo(state.format);
  const isCustomAspect = state.aspectPreset === 'custom';
  const showAnchor = state.fitMode === 'cover';
  const showPad = state.fitMode === 'contain';

  return html`
    <aside class="inspector-panel" aria-label="Image controls">
      <form
        id="editor-form"
        action="/local/preview"
        method="POST"
        hx-post="/local/preview"
        hx-target="#preview-card"
        hx-swap="outerHTML"
        hx-trigger="framecut:crop-changed delay:120ms, change delay:160ms, submit"
        novalidate
      >
        <input type="hidden" id="aspectPresetInput" name="aspectPreset" value="${state.aspectPreset}" />
        <input type="hidden" id="showGridInput" name="showGrid" value="${state.showGrid ? 'true' : 'false'}" />

        <div id="editor-error" class="form-alert" role="alert" aria-live="polite" hidden></div>

        <!-- 1. Aspect Ratio -->
        <fieldset class="control-group">
          <legend>Aspect Ratio</legend>
          <div class="aspect-pill-grid" role="group" aria-label="Aspect ratio presets">
            ${ASPECT_PRESETS.map((preset) => {
              const pressed = state.aspectPreset === preset.id;
              return html`
                <button
                  type="button"
                  class="pill-btn ${pressed ? 'is-active' : ''}"
                  aria-pressed="${pressed ? 'true' : 'false'}"
                  hx-post="/local/aspect"
                  hx-target="#app-main"
                  hx-swap="innerHTML"
                  hx-include="#editor-form"
                  hx-vals='${JSON.stringify({ targetAspect: preset.id })}'
                >
                  ${preset.label}
                </button>
              `;
            })}
          </div>

          <div class="custom-ratio-row" ${isCustomAspect ? '' : 'hidden'}>
            <div class="field-inline">
              <label for="customRatioW">W</label>
              <input
                id="customRatioW"
                name="customRatioW"
                type="number"
                min="1"
                max="999"
                step="1"
                inputmode="numeric"
                value="${state.customRatioW}"
                required
              />
            </div>
            <span class="ratio-colon" aria-hidden="true">:</span>
            <div class="field-inline">
              <label for="customRatioH">H</label>
              <input
                id="customRatioH"
                name="customRatioH"
                type="number"
                min="1"
                max="999"
                step="1"
                inputmode="numeric"
                value="${state.customRatioH}"
                required
              />
            </div>
            <button
              type="button"
              class="btn btn-secondary btn-compact"
              hx-post="/local/aspect"
              hx-target="#app-main"
              hx-swap="innerHTML"
              hx-include="#editor-form"
              hx-vals='{"targetAspect":"custom","swapRatio":"1"}'
              title="Swap width and height ratio"
            >
              Swap W↔H
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-compact"
              hx-post="/local/aspect"
              hx-target="#app-main"
              hx-swap="innerHTML"
              hx-include="#editor-form"
              hx-vals='{"targetAspect":"custom"}'
            >
              Apply
            </button>
          </div>
        </fieldset>

        <!-- 2. Crop Coordinates -->
        <fieldset class="control-group">
          <legend>Crop Region (px)</legend>
          <div class="quad-grid">
            <div class="field">
              <label for="cropX">X</label>
              <input
                id="cropX"
                name="cropX"
                type="number"
                min="0"
                max="${Math.max(0, stageWidth - 1)}"
                step="1"
                inputmode="numeric"
                value="${state.crop.x}"
                required
              />
            </div>
            <div class="field">
              <label for="cropY">Y</label>
              <input
                id="cropY"
                name="cropY"
                type="number"
                min="0"
                max="${Math.max(0, stageHeight - 1)}"
                step="1"
                inputmode="numeric"
                value="${state.crop.y}"
                required
              />
            </div>
            <div class="field">
              <label for="cropW">Width</label>
              <input
                id="cropW"
                name="cropW"
                type="number"
                min="1"
                max="${stageWidth}"
                step="1"
                inputmode="numeric"
                value="${state.crop.width}"
                required
              />
            </div>
            <div class="field">
              <label for="cropH">Height</label>
              <input
                id="cropH"
                name="cropH"
                type="number"
                min="1"
                max="${stageHeight}"
                step="1"
                inputmode="numeric"
                value="${state.crop.height}"
                required
              />
            </div>
          </div>
        </fieldset>

        <!-- 3. Output Dimensions & Aspect Fit Mode -->
        <fieldset class="control-group">
          <legend>Resize &amp; Aspect Fit</legend>

          <div class="field">
            <label for="dimension-preset">Social &amp; Device Presets</label>
            <select
              id="dimension-preset"
              name="presetId"
              hx-post="/local/preset"
              hx-target="#app-main"
              hx-swap="innerHTML"
              hx-include="#editor-form"
              hx-trigger="change"
            >
              <option value="">Choose a preset dimension…</option>
              ${renderPresetOptgroups()}
            </select>
          </div>

          <div class="scale-row" role="group" aria-label="Scale crop by percentage">
            ${SCALE_PRESETS.map(
              (pct) => html`
                <button
                  type="button"
                  class="pill-btn pill-btn-sm"
                  hx-post="/local/preset"
                  hx-target="#app-main"
                  hx-swap="innerHTML"
                  hx-include="#editor-form"
                  hx-vals='${JSON.stringify({ scalePct: String(pct) })}'
                >
                  ${pct}%
                </button>
              `,
            )}
          </div>

          <div class="dual-grid">
            <div class="field">
              <label for="outW">Output Width (px)</label>
              <input
                id="outW"
                name="outW"
                type="number"
                min="1"
                max="8192"
                step="1"
                inputmode="numeric"
                value="${state.outW}"
                required
              />
            </div>
            <div class="field">
              <label for="outH">Output Height (px)</label>
              <input
                id="outH"
                name="outH"
                type="number"
                min="1"
                max="8192"
                step="1"
                inputmode="numeric"
                value="${state.outH}"
                required
              />
            </div>
          </div>

          <div class="checkbox-row">
            <input
              type="checkbox"
              id="lockOutputRatio"
              name="lockOutputRatio"
              value="true"
              ${state.lockOutputRatio ? 'checked' : ''}
            />
            <label for="lockOutputRatio"><span>Lock output aspect ratio to crop</span></label>
          </div>

          <div class="match-action-row">
            <button
              type="button"
              class="btn btn-secondary btn-full"
              hx-post="/local/transform"
              hx-target="#app-main"
              hx-swap="innerHTML"
              hx-include="#editor-form"
              hx-vals='{"op":"match-crop-to-output"}'
            >
              Match crop box to output ratio
            </button>
          </div>

          <div class="radio-section">
            <span class="sub-legend" id="fit-mode-label">When crop &amp; output ratios differ</span>
            <div class="radio-stack" role="radiogroup" aria-labelledby="fit-mode-label">
              ${FIT_MODES.map(
                (mode) => html`
                  <div class="radio-item">
                    <input
                      type="radio"
                      id="fit-${mode.id}"
                      name="fitMode"
                      value="${mode.id}"
                      ${state.fitMode === mode.id ? 'checked' : ''}
                    />
                    <label for="fit-${mode.id}">
                      <span>
                        <strong>${mode.label}</strong>
                        <small>${mode.hint}</small>
                      </span>
                    </label>
                  </div>
                `,
              )}
            </div>
          </div>

          <div class="field" id="anchor-field" ${showAnchor ? '' : 'hidden'}>
            <label for="anchorSelect">Cover Alignment Anchor</label>
            <select id="anchorSelect" name="anchor">
              ${CROP_ANCHORS.map(
                (a) => html`
                  <option value="${a.id}" ${state.anchor === a.id ? 'selected' : ''}>
                    ${a.label}
                  </option>
                `,
              )}
            </select>
          </div>

          <div class="pad-controls" id="pad-controls" ${showPad ? '' : 'hidden'}>
            <div class="field-color-row">
              <label for="padColor">Letterbox Background</label>
              <input
                type="color"
                id="padColor"
                name="padColor"
                value="${state.padColor}"
                ${state.padTransparent ? 'disabled' : ''}
              />
            </div>
            <div class="checkbox-row">
              <input
                type="checkbox"
                id="padTransparent"
                name="padTransparent"
                value="true"
                ${state.padTransparent ? 'checked' : ''}
              />
              <label for="padTransparent"><span>Transparent padding (PNG/WebP/AVIF)</span></label>
            </div>
          </div>
        </fieldset>

        <!-- 4. Output Format & Quality -->
        <fieldset class="control-group">
          <legend>Export Format &amp; Quality</legend>
          <div class="format-radio-grid" role="radiogroup" aria-label="Output format">
            ${OUTPUT_FORMATS.map(
              (fmt) => html`
                <div class="format-option">
                  <input
                    type="radio"
                    id="fmt-${fmt.id}"
                    name="format"
                    value="${fmt.id}"
                    ${state.format === fmt.id ? 'checked' : ''}
                  />
                  <label for="fmt-${fmt.id}"><span>${fmt.label}</span></label>
                </div>
              `,
            )}
          </div>

          <div class="field range-field" id="quality-field" ${formatInfo.lossy ? '' : 'hidden'}>
            <div class="range-header">
              <label for="qualityRange">Quality</label>
              <output id="qualityOutput" for="qualityRange">${state.quality}%</output>
            </div>
            <input
              id="qualityRange"
              name="quality"
              type="range"
              min="1"
              max="100"
              step="1"
              value="${state.quality}"
            />
          </div>

          <p class="field-note" id="png-lossless-note" ${formatInfo.lossy ? 'hidden' : ''}>
            PNG uses lossless compression (quality slider not applicable).
          </p>
        </fieldset>

        ${renderPreviewCard(session)}
      </form>
    </aside>
  `;
}
