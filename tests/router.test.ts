import { describe, expect, test } from 'bun:test';
import { SessionManager } from '../src/engine/session.ts';
import { createLocalRouter } from '../src/htmx/router.ts';
import type { EditState, ImageEngine } from '../src/types.ts';

function createMockEngine(): ImageEngine {
  let stageW = 1200;
  let stageH = 800;

  return {
    async ingest() {
      stageW = 1200;
      stageH = 800;
      return {
        originalWidth: 1200,
        originalHeight: 800,
        stageWidth: stageW,
        stageHeight: stageH,
        stageBlob: new Blob(['stage'], { type: 'image/png' }),
      };
    },
    async renderStage(rotate) {
      const swap = rotate === 90 || rotate === 270;
      stageW = swap ? 800 : 1200;
      stageH = swap ? 1200 : 800;
      return {
        blob: new Blob(['stage-rotated'], { type: 'image/png' }),
        width: stageW,
        height: stageH,
      };
    },
    async renderOutput(state: EditState) {
      const bytes = Math.max(100, Math.round((state.outW * state.outH * state.quality) / 1000));
      return {
        blob: new Blob([new Uint8Array(bytes)], { type: `image/${state.format}` }),
        width: state.outW,
        height: state.outH,
        bytes,
        format: state.format,
        mimeType: `image/${state.format}`,
        usedFallbackEncoder: false,
      };
    },
    dispose() {},
  };
}

describe('local HTMX router end-to-end', () => {
  test('uploads, adjusts aspect ratio, rotates, applies preset, previews, and resets', async () => {
    const engine = createMockEngine();
    const sessions = new SessionManager();
    const router = createLocalRouter({ engine, sessions });

    // 1. Upload with XSS payload in filename
    const uploadFd = new FormData();
    uploadFd.set(
      'file',
      new File([new Uint8Array(2048)], '<img onerror=alert(1)>.png', { type: 'image/png' }),
    );
    const uploadRes = await router.dispatch('/local/upload', uploadFd);
    expect(uploadRes.html).toContain('id="editor-form"');
    expect(uploadRes.html).toContain('id="crop-box"');
    expect(uploadRes.html).not.toContain('<img onerror=alert(1)>');
    expect(uploadRes.html).toContain('&lt;img onerror=alert(1)&gt;.png');

    // 2. Apply 16:9 aspect ratio preset
    const aspectFd = new FormData();
    aspectFd.set('targetAspect', '16:9');
    const aspectRes = await router.dispatch('/local/aspect', aspectFd);
    expect(aspectRes.html).toContain('Aspect ratio set to 16:9.');
    expect(sessions.get()?.state.aspectPreset).toBe('16:9');
    expect(sessions.get()?.state.crop).toEqual({
      x: 0,
      y: 62,
      width: 1200,
      height: 675,
    });

    // 3. Apply custom ratio + swap W<->H
    const customFd = new FormData();
    customFd.set('targetAspect', 'custom');
    customFd.set('customRatioW', '5');
    customFd.set('customRatioH', '4');
    customFd.set('swapRatio', '1');
    await router.dispatch('/local/aspect', customFd);
    expect(sessions.get()?.state.customRatioW).toBe(4);
    expect(sessions.get()?.state.customRatioH).toBe(5);
    expect(sessions.get()?.state.crop).toEqual({
      x: 280,
      y: 0,
      width: 640,
      height: 800,
    });

    // 4. Rotate 90 degrees clockwise
    const rotFd = new FormData();
    rotFd.set('op', 'rotate-cw');
    await router.dispatch('/local/transform', rotFd);
    expect(sessions.get()?.stageWidth).toBe(800);
    expect(sessions.get()?.stageHeight).toBe(1200);
    expect(sessions.get()?.state.rotate).toBe(90);

    // 5. Apply Open Graph dimension preset (1200x630)
    const presetFd = new FormData();
    presetFd.set('presetId', 'og-card');
    await router.dispatch('/local/preset', presetFd);
    expect(sessions.get()?.state.outW).toBe(1200);
    expect(sessions.get()?.state.outH).toBe(630);
    expect(sessions.get()?.state.lockOutputRatio).toBe(false);

    // 6. Preview with contain + custom pad color + AVIF format
    const previewFd = new FormData();
    previewFd.set('aspectPreset', 'custom');
    previewFd.set('customRatioW', '4');
    previewFd.set('customRatioH', '5');
    previewFd.set('cropX', '0');
    previewFd.set('cropY', '0');
    previewFd.set('cropW', '800');
    previewFd.set('cropH', '1000');
    previewFd.set('outW', '1200');
    previewFd.set('outH', '630');
    previewFd.set('fitMode', 'contain');
    previewFd.set('padColor', '#1a2b3c');
    previewFd.set('format', 'avif');
    previewFd.set('quality', '80');

    const prevRes = await router.dispatch('/local/preview', previewFd);
    expect(prevRes.html).toContain('id="preview-card"');
    expect(prevRes.html).toContain('1200 × 630 px');
    expect(prevRes.html).toContain('AVIF');

    // 7. New image clears session and returns Dropzone
    const newRes = await router.dispatch('/local/new', new FormData());
    expect(sessions.get()).toBeNull();
    expect(newRes.html).toContain('id="upload-form"');
  });

  test('returns helpful error alert when empty upload is submitted', async () => {
    const engine = createMockEngine();
    const sessions = new SessionManager();
    const router = createLocalRouter({ engine, sessions });

    const res = await router.dispatch('/local/upload', new FormData());
    expect(res.html).toContain('Please select or drop a valid image file first.');
    expect(sessions.get()).toBeNull();
  });
});
