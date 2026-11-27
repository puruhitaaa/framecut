import type { ClientSession, EditState, OutputMeta } from '../types.ts';

export class SessionManager {
  private current: ClientSession | null = null;

  get(): ClientSession | null {
    return this.current;
  }

  set(session: ClientSession): void {
    if (this.current && this.current.id !== session.id) {
      this.revokeUrls(this.current);
    }
    this.current = session;
  }

  updateStage(stageUrl: string, stageWidth: number, stageHeight: number): ClientSession {
    if (!this.current) {
      throw new Error('No active session.');
    }
    if (this.current.stageUrl && this.current.stageUrl !== stageUrl) {
      URL.revokeObjectURL(this.current.stageUrl);
    }
    this.current.stageUrl = stageUrl;
    this.current.stageWidth = stageWidth;
    this.current.stageHeight = stageHeight;
    this.current.stageRev += 1;
    return this.current;
  }

  updateOutput(outputUrl: string, outputMeta: OutputMeta, state: EditState): ClientSession {
    if (!this.current) {
      throw new Error('No active session.');
    }
    if (this.current.outputUrl && this.current.outputUrl !== outputUrl) {
      URL.revokeObjectURL(this.current.outputUrl);
    }
    this.current.outputUrl = outputUrl;
    this.current.outputMeta = outputMeta;
    this.current.state = state;
    this.current.outputRev += 1;
    return this.current;
  }

  clear(): void {
    if (this.current) {
      this.revokeUrls(this.current);
      this.current = null;
    }
  }

  private revokeUrls(session: ClientSession): void {
    if (session.stageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(session.stageUrl);
    }
    if (session.outputUrl.startsWith('blob:')) {
      URL.revokeObjectURL(session.outputUrl);
    }
  }
}

export function createInitialEditState(
  width: number,
  height: number,
  originalMimeType: string,
): EditState {
  const defaultFormat =
    originalMimeType === 'image/png'
      ? 'png'
      : originalMimeType === 'image/jpeg'
        ? 'jpeg'
        : 'webp';

  return {
    rotate: 0,
    flipH: false,
    flipV: false,
    aspectPreset: 'free',
    customRatioW: 16,
    customRatioH: 9,
    crop: { x: 0, y: 0, width, height },
    outW: width,
    outH: height,
    lockOutputRatio: true,
    fitMode: 'cover',
    anchor: 'center',
    padColor: '#0f172a',
    padTransparent: originalMimeType === 'image/png' || originalMimeType === 'image/webp',
    format: defaultFormat,
    quality: 85,
    showGrid: true,
  };
}
