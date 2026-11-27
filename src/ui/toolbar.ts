let tipCounter = 0;

/**
 * Configures accessible toolbar behavior per modern-web-guidance:
 * - Installs roving-tabindex keyboard fallback only when native `focusGroup` is unsupported.
 * - Upgrades icon-only `title` tooltips to `popover="hint"` + `interestfor` only when both
 *   Interest Invokers and CSS Anchor Positioning (`position-area`) are supported.
 */
export function bindToolbars(): void {
  const toolbars = document.querySelectorAll<HTMLElement>('[role="toolbar"]');
  const supportsFocusGroup = 'focusGroup' in HTMLElement.prototype;
  const supportsInterestHints =
    'interestForElement' in HTMLButtonElement.prototype &&
    CSS.supports('position-area', 'block-end');

  for (const bar of toolbars) {
    if (bar.dataset.toolbarBound === '1') continue;
    bar.dataset.toolbarBound = '1';

    const items = Array.from(bar.querySelectorAll<HTMLButtonElement>('button'));

    if (!supportsFocusGroup && items.length > 0) {
      items.forEach((btn, idx) => {
        btn.tabIndex = idx === 0 ? 0 : -1;
      });

      bar.addEventListener('focusin', (e) => {
        const target = e.target;
        if (!(target instanceof HTMLButtonElement) || !items.includes(target)) return;
        for (const btn of items) {
          btn.tabIndex = btn === target ? 0 : -1;
        }
      });

      bar.addEventListener('keydown', (e) => {
        const target = e.target;
        if (!(target instanceof HTMLButtonElement)) return;
        const idx = items.indexOf(target);
        if (idx === -1) return;

        const vertical = bar.getAttribute('aria-orientation') === 'vertical';
        const rtl = getComputedStyle(bar).direction === 'rtl';
        const stepMap: Record<string, number> = vertical
          ? { ArrowDown: 1, ArrowUp: -1 }
          : { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };

        let nextIdx: number | null = null;
        if (e.key in stepMap) {
          nextIdx = (idx + stepMap[e.key]! + items.length) % items.length;
        } else if (e.key === 'Home') {
          nextIdx = 0;
        } else if (e.key === 'End') {
          nextIdx = items.length - 1;
        }

        if (nextIdx !== null) {
          e.preventDefault();
          items[nextIdx]?.focus();
        }
      });
    }

    if (supportsInterestHints) {
      for (const btn of items) {
        const title = btn.getAttribute('title');
        if (!title) continue;
        const tip = document.createElement('div');
        tip.id = `toolbar-tip-${++tipCounter}`;
        tip.textContent = title;
        tip.popover = 'hint';
        btn.setAttribute('interestfor', tip.id);
        btn.removeAttribute('title');
        document.body.append(tip);
      }
    }
  }
}
