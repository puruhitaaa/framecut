import { describe, expect, test } from 'bun:test';
import { createInitialEditState } from '../src/engine/session.ts';
import { isValidHexColor, parseEditorFormData } from '../src/lib/validation.ts';

describe('validation', () => {
  test('validates hex colors strictly', () => {
    expect(isValidHexColor('#0b57d0')).toBe(true);
    expect(isValidHexColor('#FFFFFF')).toBe(true);
    expect(isValidHexColor('#fff')).toBe(false);
    expect(isValidHexColor('red')).toBe(false);
  });

  test('parses valid editor form data and clamps out-of-bounds crop', () => {
    const current = createInitialEditState(1000, 800, 'image/png');
    const fd = new FormData();
    fd.set('aspectPreset', '16:9');
    fd.set('cropX', '50');
    fd.set('cropY', '50');
    fd.set('cropW', '1200');
    fd.set('cropH', '900');
    fd.set('outW', '800');
    fd.set('outH', '450');
    fd.set('lockOutputRatio', 'true');
    fd.set('fitMode', 'contain');
    fd.set('anchor', 'north');
    fd.set('padColor', '#112233');
    fd.set('format', 'avif');
    fd.set('quality', '78');

    const res = parseEditorFormData(fd, current, 1000, 800, 'outW');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.crop).toEqual({ x: 50, y: 50, width: 950, height: 750 });
      expect(res.value.fitMode).toBe('contain');
      expect(res.value.padTransparent).toBe(false);
      expect(res.value.format).toBe('avif');
      expect(res.value.quality).toBe(78);
    }
  });

  test('rejects invalid numeric dimensions and colors cleanly', () => {
    const current = createInitialEditState(1000, 800, 'image/jpeg');
    const fd = new FormData();
    fd.set('outW', '99999');
    fd.set('outH', '0');
    fd.set('padColor', 'not-a-color');

    const res = parseEditorFormData(fd, current, 1000, 800);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      const fields = res.issues.map((i) => i.field);
      expect(fields).toContain('outW');
      expect(fields).toContain('outH');
      expect(fields).toContain('padColor');
    }
  });
});
