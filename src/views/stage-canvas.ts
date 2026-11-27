import { formatAspectLabel, resolveAspectRatio } from '../lib/geometry.ts';
import { html, type HtmlFragment } from '../lib/html.ts';
import type { ClientSession } from '../types.ts';

export function renderStageCanvas(session: ClientSession): HtmlFragment {
  const { stageUrl, stageWidth, stageHeight, state } = session;
  const { crop } = state;
  const lockedRatio = resolveAspectRatio(
    state.aspectPreset,
    stageWidth,
    stageHeight,
    state.customRatioW,
    state.customRatioH,
  );
  const cropRatioBadge = formatAspectLabel(crop.width, crop.height);

  return html`
    <section class="stage-panel" aria-label="Image crop canvas">
      <div
        role="toolbar"
        focusgroup="toolbar wrap"
        aria-label="Image transforms"
        aria-controls="crop-stage"
        class="stage-toolbar"
      >
        <div role="group" aria-label="Rotate" class="toolbar-group">
          <button
            type="button"
            class="tool-btn"
            aria-label="Rotate 90 degrees counter-clockwise"
            title="Rotate 90° CCW"
            hx-post="/local/transform"
            hx-target="#app-main"
            hx-swap="innerHTML"
            hx-vals='{"op":"rotate-ccw"}'
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path>
              <path d="M3 3v5h5"></path>
            </svg>
          </button>
          <button
            type="button"
            class="tool-btn"
            aria-label="Rotate 90 degrees clockwise"
            title="Rotate 90° CW"
            hx-post="/local/transform"
            hx-target="#app-main"
            hx-swap="innerHTML"
            hx-vals='{"op":"rotate-cw"}'
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path>
              <path d="M21 3v5h-5"></path>
            </svg>
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" class="toolbar-sep"></span>

        <div role="group" aria-label="Flip" class="toolbar-group">
          <button
            type="button"
            class="tool-btn"
            aria-label="Flip horizontal"
            title="Flip Horizontal"
            aria-pressed="${state.flipH ? 'true' : 'false'}"
            hx-post="/local/transform"
            hx-target="#app-main"
            hx-swap="innerHTML"
            hx-vals='{"op":"flip-h"}'
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h3"></path>
              <path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"></path>
              <line x1="12" y1="20" x2="12" y2="4"></line>
            </svg>
          </button>
          <button
            type="button"
            class="tool-btn"
            aria-label="Flip vertical"
            title="Flip Vertical"
            aria-pressed="${state.flipV ? 'true' : 'false'}"
            hx-post="/local/transform"
            hx-target="#app-main"
            hx-swap="innerHTML"
            hx-vals='{"op":"flip-v"}'
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 8V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3"></path>
              <path d="M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"></path>
              <line x1="4" y1="12" x2="20" y2="12"></line>
            </svg>
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" class="toolbar-sep"></span>

        <div role="group" aria-label="Guides and Reset" class="toolbar-group">
          <button
            type="button"
            class="tool-btn"
            id="toggle-grid-btn"
            aria-label="Toggle rule of thirds grid"
            title="Toggle Rule-of-Thirds Grid"
            aria-pressed="${state.showGrid ? 'true' : 'false'}"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="1"></rect>
              <line x1="9" y1="3" x2="9" y2="21"></line>
              <line x1="15" y1="3" x2="15" y2="21"></line>
              <line x1="3" y1="9" x2="21" y2="9"></line>
              <line x1="3" y1="15" x2="21" y2="15"></line>
            </svg>
          </button>
          <button
            type="button"
            class="tool-btn tool-btn-text"
            aria-label="Reset crop selection"
            title="Reset Crop"
            hx-post="/local/transform"
            hx-target="#app-main"
            hx-swap="innerHTML"
            hx-vals='{"op":"reset-crop"}'
          >
            Reset Crop
          </button>
          <button
            type="button"
            class="tool-btn tool-btn-text"
            aria-label="Reset all edits"
            title="Reset All"
            hx-post="/local/transform"
            hx-target="#app-main"
            hx-swap="innerHTML"
            hx-vals='{"op":"reset-all"}'
          >
            Reset All
          </button>
        </div>
      </div>

      <div class="stage-viewport checkerboard" id="crop-stage-wrap">
        <div
          id="crop-stage"
          class="crop-stage"
          data-stage-w="${stageWidth}"
          data-stage-h="${stageHeight}"
          data-crop-x="${crop.x}"
          data-crop-y="${crop.y}"
          data-crop-w="${crop.width}"
          data-crop-h="${crop.height}"
          data-aspect-ratio="${lockedRatio !== null ? String(lockedRatio) : ''}"
        >
          <img
            id="stage-image"
            src="${stageUrl}"
            alt="Working image stage for ${session.filename}"
            width="${stageWidth}"
            height="${stageHeight}"
            draggable="false"
          />

          <div class="crop-scrim" aria-hidden="true"></div>

          <div
            id="crop-box"
            class="crop-box ${state.showGrid ? 'show-grid' : ''}"
            tabindex="0"
            role="group"
            aria-label="Crop selection box. Use arrow keys to move, Shift plus arrows for 10 pixel steps, plus or minus to scale."
          >
            <div class="crop-grid" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
            </div>
            <div class="crop-hud" id="crop-hud" aria-hidden="true">
              ${crop.width} × ${crop.height} (${cropRatioBadge})
            </div>

            <button type="button" class="crop-handle handle-nw" data-handle="nw" aria-label="Resize top-left corner" tabindex="-1"></button>
            <button type="button" class="crop-handle handle-n" data-handle="n" aria-label="Resize top edge" tabindex="-1"></button>
            <button type="button" class="crop-handle handle-ne" data-handle="ne" aria-label="Resize top-right corner" tabindex="-1"></button>
            <button type="button" class="crop-handle handle-e" data-handle="e" aria-label="Resize right edge" tabindex="-1"></button>
            <button type="button" class="crop-handle handle-se" data-handle="se" aria-label="Resize bottom-right corner" tabindex="-1"></button>
            <button type="button" class="crop-handle handle-s" data-handle="s" aria-label="Resize bottom edge" tabindex="-1"></button>
            <button type="button" class="crop-handle handle-sw" data-handle="sw" aria-label="Resize bottom-left corner" tabindex="-1"></button>
            <button type="button" class="crop-handle handle-w" data-handle="w" aria-label="Resize left edge" tabindex="-1"></button>
          </div>
        </div>
      </div>

      <p class="stage-footnote">
        Stage: ${stageWidth} × ${stageHeight} px · Drag corners or edges to resize · Arrow keys nudge crop
      </p>
    </section>
  `;
}
