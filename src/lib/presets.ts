import type { AspectPresetId, CropAnchor, FitMode, OutputFormat } from '../types.ts';

export interface AspectPresetDef {
  id: AspectPresetId;
  label: string;
  ratio: [number, number] | null;
}

export const ASPECT_PRESETS: readonly AspectPresetDef[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1', ratio: [1, 1] },
  { id: '4:3', label: '4:3', ratio: [4, 3] },
  { id: '3:2', label: '3:2', ratio: [3, 2] },
  { id: '16:9', label: '16:9', ratio: [16, 9] },
  { id: '9:16', label: '9:16', ratio: [9, 16] },
  { id: '4:5', label: '4:5', ratio: [4, 5] },
  { id: '21:9', label: '21:9', ratio: [21, 9] },
  { id: 'custom', label: 'Custom', ratio: null },
] as const;

export interface DimensionPreset {
  id: string;
  group: 'Social' | 'Web & Video' | 'Icons & Avatars';
  label: string;
  width: number;
  height: number;
}

export const DIMENSION_PRESETS: readonly DimensionPreset[] = [
  { id: 'ig-square', group: 'Social', label: 'Instagram Square (1080×1080)', width: 1080, height: 1080 },
  { id: 'ig-portrait', group: 'Social', label: 'Instagram Portrait (1080×1350)', width: 1080, height: 1350 },
  { id: 'ig-story', group: 'Social', label: 'Story / Reels (1080×1920)', width: 1080, height: 1920 },
  { id: 'x-header', group: 'Social', label: 'X / Twitter Header (1500×500)', width: 1500, height: 500 },
  { id: 'li-banner', group: 'Social', label: 'LinkedIn Banner (1584×396)', width: 1584, height: 396 },
  { id: 'og-card', group: 'Web & Video', label: 'Open Graph Card (1200×630)', width: 1200, height: 630 },
  { id: 'yt-thumb', group: 'Web & Video', label: 'YouTube Thumbnail (1280×720)', width: 1280, height: 720 },
  { id: 'full-hd', group: 'Web & Video', label: 'Full HD 1080p (1920×1080)', width: 1920, height: 1080 },
  { id: 'uhd-4k', group: 'Web & Video', label: '4K UHD (3840×2160)', width: 3840, height: 2160 },
  { id: 'avatar', group: 'Icons & Avatars', label: 'Avatar (512×512)', width: 512, height: 512 },
  { id: 'app-icon', group: 'Icons & Avatars', label: 'App Icon (1024×1024)', width: 1024, height: 1024 },
  { id: 'thumb-sm', group: 'Icons & Avatars', label: 'Small Thumbnail (320×240)', width: 320, height: 240 },
] as const;

export const SCALE_PRESETS: readonly number[] = [25, 50, 75, 100, 200] as const;

export const FIT_MODES: readonly { id: FitMode; label: string; hint: string }[] = [
  { id: 'cover', label: 'Cover / Crop', hint: 'Fills target size, trimming overflow' },
  { id: 'contain', label: 'Contain / Pad', hint: 'Fits inside target size with padding' },
  { id: 'fill', label: 'Stretch', hint: 'Stretches crop exactly to target size' },
] as const;

export const CROP_ANCHORS: readonly { id: CropAnchor; label: string }[] = [
  { id: 'center', label: 'Center' },
  { id: 'north', label: 'Top' },
  { id: 'south', label: 'Bottom' },
  { id: 'west', label: 'Left' },
  { id: 'east', label: 'Right' },
  { id: 'northwest', label: 'Top-Left' },
  { id: 'northeast', label: 'Top-Right' },
  { id: 'southwest', label: 'Bottom-Left' },
  { id: 'southeast', label: 'Bottom-Right' },
] as const;

export const OUTPUT_FORMATS: readonly {
  id: OutputFormat;
  label: string;
  mimeType: string;
  ext: string;
  supportsAlpha: boolean;
  lossy: boolean;
}[] = [
  { id: 'webp', label: 'WebP', mimeType: 'image/webp', ext: 'webp', supportsAlpha: true, lossy: true },
  { id: 'jpeg', label: 'JPEG', mimeType: 'image/jpeg', ext: 'jpg', supportsAlpha: false, lossy: true },
  { id: 'png', label: 'PNG', mimeType: 'image/png', ext: 'png', supportsAlpha: true, lossy: false },
  { id: 'avif', label: 'AVIF', mimeType: 'image/avif', ext: 'avif', supportsAlpha: true, lossy: true },
] as const;

export function getFormatInfo(format: OutputFormat) {
  return OUTPUT_FORMATS.find((f) => f.id === format) ?? OUTPUT_FORMATS[0]!;
}

export function findDimensionPreset(id: string): DimensionPreset | undefined {
  return DIMENSION_PRESETS.find((p) => p.id === id);
}
