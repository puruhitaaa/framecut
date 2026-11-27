const ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export interface HtmlFragment {
  readonly __html: string;
}

/** Escape arbitrary text for safe HTML interpolation. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch] ?? ch);
}

/** Mark an already-sanitized or trusted HTML fragment for unescaped composition. */
export function raw(markup: string): HtmlFragment {
  return { __html: markup };
}

function isHtmlFragment(value: unknown): value is HtmlFragment {
  return typeof value === 'object' && value !== null && '__html' in value;
}

function renderValue(value: unknown): string {
  if (value === null || value === undefined || value === false) return '';
  if (value === true) return '';
  if (Array.isArray(value)) return value.map(renderValue).join('');
  if (isHtmlFragment(value)) return value.__html;
  return escapeHtml(String(value));
}

/**
 * Safe tagged HTML template literal.
 * Automatically escapes interpolated strings, numbers, and arrays while passing through nested HtmlFragments.
 */
export function html(strings: TemplateStringsArray, ...values: unknown[]): HtmlFragment {
  let out = '';
  for (let i = 0; i < strings.length; i += 1) {
    out += strings[i] ?? '';
    if (i < values.length) {
      out += renderValue(values[i]);
    }
  }
  return { __html: out };
}
