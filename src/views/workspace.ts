import { formatBytes } from '../lib/geometry.ts';
import { html, type HtmlFragment } from '../lib/html.ts';
import type { ClientSession } from '../types.ts';
import { renderInspector } from './inspector.ts';
import { renderLiveStatus } from './preview-card.ts';
import { renderStageCanvas } from './stage-canvas.ts';

export function renderWorkspace(session: ClientSession, statusAnnouncement?: string): HtmlFragment {
  return html`
    <div class="workspace-shell">
      <div class="file-bar">
        <div class="file-meta">
          <span class="file-name" title="${session.filename}">${session.filename}</span>
          <span class="file-stats">
            Original: ${session.originalWidth} × ${session.originalHeight} px · ${formatBytes(session.originalBytes)}
          </span>
        </div>
        <div class="file-bar-actions">
          <button
            type="button"
            class="btn btn-secondary btn-compact"
            hx-post="/local/new"
            hx-target="#app-main"
            hx-swap="innerHTML"
          >
            New Image
          </button>
        </div>
      </div>

      <div class="workbench-grid">
        ${renderStageCanvas(session)}
        ${renderInspector(session)}
      </div>
    </div>
    ${statusAnnouncement ? renderLiveStatus(statusAnnouncement) : ''}
  `;
}
