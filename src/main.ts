import { WorkerImageEngine } from './engine/client.ts';
import { SessionManager } from './engine/session.ts';
import { installLocalHtmxTransport } from './htmx/local-transport.ts';
import { createLocalRouter } from './htmx/router.ts';
import { bindCropper } from './ui/cropper.ts';
import { bindAllUiInteractions } from './ui/interactions.ts';
import { bindToolbars } from './ui/toolbar.ts';
import { renderDropzone } from './views/dropzone.ts';

function boot(): void {
  const engine = new WorkerImageEngine('./assets/image-worker.js');
  const sessions = new SessionManager();
  const router = createLocalRouter({ engine, sessions });

  installLocalHtmxTransport(router);

  const mainEl = document.getElementById('app-main');
  if (mainEl && window.htmx) {
    window.htmx.swap(
      mainEl,
      renderDropzone().__html,
      { swapStyle: 'innerHTML', swapDelay: 0, settleDelay: 0 },
      {
        afterSettleCallback: () => {
          bindAllUiInteractions();
          bindToolbars();
          bindCropper();
        },
      },
    );
  } else if (mainEl) {
    mainEl.innerHTML = renderDropzone().__html;
    bindAllUiInteractions();
    bindToolbars();
    bindCropper();
  }

  document.addEventListener('framecut:swapped', () => {
    bindAllUiInteractions();
    bindToolbars();
    bindCropper();
  });

  window.addEventListener('beforeunload', () => {
    sessions.clear();
    engine.dispose();
  });
}

if (document.readyState === 'complete') {
  boot();
} else {
  document.addEventListener('DOMContentLoaded', boot);
}
