import type htmxType from 'htmx.org';
import { SupersededRenderError } from '../engine/client.ts';
import type { LocalRouteResult } from './router.ts';

declare global {
  interface Window {
    htmx?: typeof htmxType;
  }
}

interface HtmxBeforeRequestDetail {
  requestConfig: {
    path: string;
    formData: FormData;
    elt: Element;
    target: Element;
    triggeringEvent?: Event;
  };
}

export interface LocalRouterLike {
  dispatch(path: string, formData: FormData, triggerName?: string): Promise<LocalRouteResult>;
}

/**
 * Intercepts HTMX requests targeting `/local/*` before any network call leaves the browser,
 * executes the local router (backed by the Web Worker), and swaps the returned HTML via `htmx.swap()`.
 */
export function installLocalHtmxTransport(router: LocalRouterLike): void {
  document.addEventListener('htmx:beforeRequest', (rawEvent: Event) => {
    const evt = rawEvent as CustomEvent<HtmxBeforeRequestDetail>;
    const cfg = evt.detail?.requestConfig;
    if (!cfg || !cfg.path.startsWith('/local/')) return;

    evt.preventDefault();

    const htmx = window.htmx;
    if (!htmx) return;

    const triggerEl = cfg.triggeringEvent?.target;
    const triggerName =
      triggerEl instanceof HTMLInputElement || triggerEl instanceof HTMLSelectElement
        ? triggerEl.name
        : undefined;

    const targetEl = cfg.target;
    targetEl.setAttribute('aria-busy', 'true');
    targetEl.classList.add('is-rendering');

    void (async () => {
      try {
        const result = await router.dispatch(cfg.path, cfg.formData, triggerName);
        const finalTarget = result.targetOverride
          ? document.querySelector(result.targetOverride) ?? targetEl
          : targetEl;

        const swapAttr = cfg.elt.getAttribute('hx-swap') ?? 'innerHTML';
        const swapStyle = result.swapOverride ?? swapAttr.split(/\s+/)[0] ?? 'innerHTML';

        htmx.swap(
          finalTarget,
          result.html,
          { swapStyle, swapDelay: 0, settleDelay: 0 },
          {
            contextElement: cfg.elt,
            afterSettleCallback: () => {
              document.dispatchEvent(new CustomEvent('framecut:swapped'));
            },
          },
        );
      } catch (err) {
        if (err instanceof SupersededRenderError) {
          return;
        }
        const statusEl = document.getElementById('live-status');
        if (statusEl) {
          statusEl.textContent = err instanceof Error ? err.message : 'Processing error.';
        }
      } finally {
        targetEl.removeAttribute('aria-busy');
        targetEl.classList.remove('is-rendering');
      }
    })();
  });
}
