import { html, type HtmlFragment } from '../lib/html.ts';

export function renderDropzone(errorMessage?: string): HtmlFragment {
  return html`
    <section class="dropzone-shell" aria-labelledby="dropzone-heading">
      <div class="dropzone-hero">
        <span class="privacy-pill">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          100% Local Processing — Images never leave your device
        </span>
        <h1 id="dropzone-heading">Resize, crop &amp; convert images directly in your browser</h1>
        <p class="dropzone-lead">
          Drop any PNG, JPEG, WebP, GIF, or AVIF image below. FrameCut runs on your own CPU/GPU via Web Workers and OffscreenCanvas with zero server uploads.
        </p>
      </div>

      <form
        id="upload-form"
        class="dropzone-card"
        action="/local/upload"
        method="POST"
        enctype="multipart/form-data"
        hx-post="/local/upload"
        hx-target="#app-main"
        hx-swap="innerHTML"
        hx-encoding="multipart/form-data"
      >
        <label for="file-input" class="dropzone-target" id="dropzone-target">
          <input
            id="file-input"
            name="file"
            type="file"
            class="visually-hidden"
            accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
            aria-describedby="dropzone-hint"
            required
          />
          <span class="dropzone-icon" aria-hidden="true">
            <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="3"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          </span>
          <span class="dropzone-label">Click anywhere to choose an image</span>
          <span class="dropzone-hint" id="dropzone-hint">
            Or drag &amp; drop a file here, or paste from clipboard (<kbd>Ctrl</kbd>+<kbd>V</kbd> / <kbd>⌘</kbd>+<kbd>V</kbd>)
          </span>
          <span class="dropzone-formats">PNG · JPEG · WebP · GIF · AVIF</span>
        </label>

        <div id="upload-error" class="form-alert" role="alert" aria-live="polite" ${errorMessage ? '' : 'hidden'}>
          ${errorMessage ?? ''}
        </div>
      </form>

      <ul class="feature-strip" aria-label="Capabilities">
        <li>
          <strong>Aspect Ratio Lock</strong>
          <span>Presets (1:1, 16:9, 4:5, 9:16) &amp; custom W:H</span>
        </li>
        <li>
          <strong>Smart Fit Modes</strong>
          <span>Cover with anchor, Contain with padding, or Stretch</span>
        </li>
        <li>
          <strong>Modern Export</strong>
          <span>WebP, JPEG, PNG &amp; WASM AVIF with live size readout</span>
        </li>
      </ul>
    </section>
  `;
}
