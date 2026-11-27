import { describe, expect, test } from 'bun:test';
import {
  buildDownloadFilename,
  clampCropRect,
  computeCenteredCrop,
  computeFitDrawGeometry,
  formatAspectLabel,
  formatBytes,
  formatSavings,
  resolveAspectRatio,
  syncOutputDimensions,
} from '../src/lib/geometry.ts';

describe('resolveAspectRatio', () => {
  test('returns null for freeform', () => {
    expect(resolveAspectRatio('free', 1920, 1080, 5, 4)).toBeNull();
  });

  test('returns stage ratio for original', () => {
    expect(resolveAspectRatio('original', 1920, 1080, 1, 1)).toBeCloseTo(16 / 9, 5);
  });

  test('resolves fixed presets and custom ratios', () => {
    expect(resolveAspectRatio('1:1', 800, 600, 5, 4)).toBe(1);
    expect(resolveAspectRatio('16:9', 800, 600, 5, 4)).toBeCloseTo(16 / 9, 5);
    expect(resolveAspectRatio('9:16', 800, 600, 5, 4)).toBeCloseTo(9 / 16, 5);
    expect(resolveAspectRatio('4:5', 800, 600, 5, 4)).toBeCloseTo(0.8, 5);
    expect(resolveAspectRatio('custom', 800, 600, 5, 4)).toBeCloseTo(1.25, 5);
  });
});

describe('computeCenteredCrop', () => {
  test('centers 1:1 square inside landscape stage', () => {
    expect(computeCenteredCrop(1200, 800, 1)).toEqual({
      x: 200,
      y: 0,
      width: 800,
      height: 800,
    });
  });

  test('centers 16:9 inside portrait stage', () => {
    expect(computeCenteredCrop(900, 1600, 16 / 9)).toEqual({
      x: 0,
      y: 547,
      width: 900,
      height: 506,
    });
  });

  test('returns full stage for null ratio', () => {
    expect(computeCenteredCrop(640, 480, null)).toEqual({
      x: 0,
      y: 0,
      width: 640,
      height: 480,
    });
  });
});

describe('clampCropRect', () => {
  test('clamps negative offsets and overflowing sizes cleanly', () => {
    expect(clampCropRect({ x: -20, y: -10, width: 1500, height: 900 }, 1000, 800)).toEqual({
      x: 0,
      y: 0,
      width: 1000,
      height: 800,
    });

    expect(clampCropRect({ x: 950, y: 780, width: 200, height: 100 }, 1000, 800)).toEqual({
      x: 950,
      y: 780,
      width: 50,
      height: 20,
    });
  });
});

describe('syncOutputDimensions', () => {
  test('preserves coupled aspect ratio when locked', () => {
    const crop = { x: 0, y: 0, width: 1600, height: 900 };
    expect(syncOutputDimensions(crop, 800, 999, 'width', true)).toEqual({
      outW: 800,
      outH: 450,
    });
    expect(syncOutputDimensions(crop, 999, 540, 'height', true)).toEqual({
      outW: 960,
      outH: 540,
    });
  });

  test('allows independent dimensions when unlocked', () => {
    const crop = { x: 0, y: 0, width: 1600, height: 900 };
    expect(syncOutputDimensions(crop, 500, 500, 'width', false)).toEqual({
      outW: 500,
      outH: 500,
    });
  });
});

describe('computeFitDrawGeometry', () => {
  const crop = { x: 100, y: 50, width: 1200, height: 800 }; // 3:2

  test('fill stretches entire crop to full output canvas', () => {
    expect(computeFitDrawGeometry(crop, 400, 400, 'fill', 'center')).toEqual({
      sx: 100,
      sy: 50,
      sw: 1200,
      sh: 800,
      dx: 0,
      dy: 0,
      dw: 400,
      dh: 400,
    });
  });

  test('contain letterboxes wider crop inside square output', () => {
    expect(computeFitDrawGeometry(crop, 600, 600, 'contain', 'center')).toEqual({
      sx: 100,
      sy: 50,
      sw: 1200,
      sh: 800,
      dx: 0,
      dy: 100,
      dw: 600,
      dh: 400,
    });
  });

  test('cover trims wider crop using west, center, and east anchors', () => {
    expect(computeFitDrawGeometry(crop, 500, 500, 'cover', 'west')).toEqual({
      sx: 100,
      sy: 50,
      sw: 800,
      sh: 800,
      dx: 0,
      dy: 0,
      dw: 500,
      dh: 500,
    });

    expect(computeFitDrawGeometry(crop, 500, 500, 'cover', 'center')).toEqual({
      sx: 300,
      sy: 50,
      sw: 800,
      sh: 800,
      dx: 0,
      dy: 0,
      dw: 500,
      dh: 500,
    });

    expect(computeFitDrawGeometry(crop, 500, 500, 'cover', 'east')).toEqual({
      sx: 500,
      sy: 50,
      sw: 800,
      sh: 800,
      dx: 0,
      dy: 0,
      dw: 500,
      dh: 500,
    });
  });
});

describe('formatting helpers', () => {
  test('formats aspect labels, bytes, savings, and filenames', () => {
    expect(formatAspectLabel(1920, 1080)).toBe('16:9');
    expect(formatAspectLabel(1200, 630)).toBe('1.90:1');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatSavings(1000, 400)).toBe('−60%');
    expect(buildDownloadFilename('my photo (final).png', 1200, 630, 'webp')).toBe(
      'my-photo-final-1200x630.webp',
    );
  });
});
