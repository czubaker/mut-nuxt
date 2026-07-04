// Cross-platform barcode/QR decoding — identical strategy to the Svelte build.
//   1. Native BarcodeDetector (Android/Chrome) — hardware accelerated.
//   2. zxing-wasm fallback (iOS Safari and anywhere the native API is missing).
//
// The WASM binary is bundled and served from our own origin (no CDN): the
// scanner must start even on a network where jsdelivr is unreachable, and the
// service worker precaches it for fully offline start.
//
// Camera handling is tuned for old/slow devices (central ROI crop, frame
// downscale, throttled decode) and survives iOS Safari's habit of killing the
// video track when the app is backgrounded (visibilitychange / track-ended
// restart).

import { readBarcodes, prepareZXingModule } from 'zxing-wasm/reader';
// @ts-expect-error — Vite ?url asset import
import wasmURL from 'zxing-wasm/reader/zxing_reader.wasm?url';

// Self-hosted WASM: hashed by the bundler, precached by the service worker.
prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith('.wasm') ? (wasmURL as string) : prefix + path,
  },
});

export interface DecodedCode {
  text: string;
  format: string;
}

// Formats accepted by the native BarcodeDetector (spec naming).
const NATIVE_FORMATS = [
  'aztec', 'code_128', 'code_39', 'code_93', 'codabar', 'data_matrix',
  'ean_13', 'ean_8', 'itf', 'pdf417', 'qr_code', 'upc_a', 'upc_e',
];

const DECODE_INTERVAL_MS = 200; // throttle: ~5 decode attempts/sec
const MAX_ROI_PX = 640; // downscale cap for the decoded crop

let nativeDetector: any;
let nativeChecked = false;

async function getNativeDetector() {
  if (nativeChecked) return nativeDetector;
  nativeChecked = true;
  try {
    const BD = (globalThis as any).BarcodeDetector;
    if (BD) {
      const supported: string[] = await BD.getSupportedFormats();
      const formats = NATIVE_FORMATS.filter((f) => supported.includes(f));
      if (formats.length) nativeDetector = new BD({ formats });
    }
  } catch {
    nativeDetector = undefined;
  }
  return nativeDetector;
}

/** Which engine will be used, for display: 'native' or 'wasm'. */
export async function engineName(): Promise<'native' | 'wasm'> {
  return (await getNativeDetector()) ? 'native' : 'wasm';
}

async function decodeNative(source: any): Promise<DecodedCode | null> {
  const det = await getNativeDetector();
  if (!det) return null;
  const codes = await det.detect(source);
  if (codes && codes.length) {
    return { text: codes[0].rawValue, format: codes[0].format };
  }
  return null;
}

async function decodeZxing(input: Blob | ImageData): Promise<DecodedCode | null> {
  const results = await readBarcodes(input, {
    tryHarder: true,
    formats: [], // all supported formats
    maxNumberOfSymbols: 1,
  });
  if (results && results.length && results[0].text) {
    return { text: results[0].text, format: results[0].format };
  }
  return null;
}

/** Decode a still image file (gallery / file picker). */
export async function decodeFile(file: File): Promise<DecodedCode | null> {
  try {
    const native = await decodeNative(file);
    if (native) return native;
  } catch {
    /* fall through to wasm */
  }
  return decodeZxing(file);
}

export function secureContextError(): boolean {
  return !window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia;
}

export function cameraErrorMessage(err?: unknown): string {
  if (secureContextError()) {
    return 'Камера недоступна: нужен HTTPS (защищённое соединение) или localhost.';
  }
  const name = (err as any)?.name;
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Доступ к камере запрещён. Разрешите камеру в настройках браузера.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Камера не найдена на устройстве.';
    case 'NotReadableError':
      return 'Камера занята другим приложением.';
    default:
      return 'Ошибка камеры: ' + ((err as any)?.message || name || 'неизвестно');
  }
}

interface ScannerOptions {
  video: HTMLVideoElement;
  onDetect: (code: DecodedCode) => void;
  onError?: (err: unknown) => void;
}

/**
 * Drives a <video> element: opens the camera, runs the throttled decode loop,
 * and reports decoded codes via onDetect. Encapsulates the messy
 * cross-platform bits (including iOS backgrounding) so the UI stays simple.
 */
export class CameraScanner {
  video: HTMLVideoElement;
  onDetect: (code: DecodedCode) => void;
  onError: (err: unknown) => void;
  stream: MediaStream | null = null;
  track: MediaStreamTrack | null = null;
  running = false;

  private _raf: number | null = null;
  private _lastDecode = 0;
  private _busy = false;
  private _canvas = document.createElement('canvas');
  private _target: string = 'environment';
  private _suspended = false;
  private _onVisibility: (() => void) | null = null;

  constructor({ video, onDetect, onError }: ScannerOptions) {
    this.video = video;
    this.onDetect = onDetect;
    this.onError = onError || (() => {});
  }

  async listCameras(): Promise<Array<{ id: string; label: string }>> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, i) => ({ id: d.deviceId, label: d.label || `Камера ${i + 1}` }));
    } catch {
      return [];
    }
  }

  private _constraints(target: string): MediaStreamConstraints {
    if (target && target !== 'environment' && target !== 'user') {
      return { video: { deviceId: { exact: target } }, audio: false };
    }
    if (target === 'user') {
      return { video: { facingMode: 'user' }, audio: false };
    }
    return { video: { facingMode: { ideal: 'environment' } }, audio: false };
  }

  async start(target?: string) {
    if (secureContextError()) {
      const err = new Error('insecure context');
      err.name = 'SecurityError';
      throw err;
    }
    this._target = target || this._target;
    await this._open();
    this._bindLifecycle();
  }

  private async _open() {
    this.stream = await navigator.mediaDevices.getUserMedia(this._constraints(this._target));
    this.track = this.stream.getVideoTracks()[0];

    // iOS kills the track on incoming calls / camera contention — recover.
    this.track.onended = () => {
      if (this.running && !document.hidden) this._reopen();
    };

    this.video.setAttribute('playsinline', 'true'); // iOS: keep video inline
    this.video.muted = true;
    this.video.srcObject = this.stream;
    await this.video.play();

    this.running = true;
    this._suspended = false;
    this._lastDecode = 0;
    this._loop();
  }

  private _bindLifecycle() {
    if (this._onVisibility) return;
    // iOS Safari stops camera streams in background; restart on return.
    this._onVisibility = () => {
      if (document.hidden) {
        if (this.running) {
          this._suspended = true;
          this._stopTracks();
        }
      } else if (this._suspended) {
        this._reopen();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  private async _reopen() {
    this._stopTracks();
    try {
      await this._open();
    } catch (err) {
      this.running = false;
      this._suspended = false;
      this.onError(err);
    }
  }

  private _stopTracks() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
    }
    this.stream = null;
    this.track = null;
  }

  get torchSupported(): boolean {
    const caps: any = this.track?.getCapabilities ? this.track.getCapabilities() : null;
    return !!(caps && 'torch' in caps);
  }

  async setTorch(on: boolean): Promise<boolean> {
    if (!this.torchSupported || !this.track) return false;
    try {
      await this.track.applyConstraints({ advanced: [{ torch: on } as any] });
      return true;
    } catch {
      return false;
    }
  }

  private _grabROI(): ImageData | null {
    const v = this.video;
    const vw = v.videoWidth;
    const vh = v.videoHeight;
    if (!vw || !vh) return null;

    const side = Math.min(vw, vh) * 0.7; // central square
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;
    const target = Math.min(MAX_ROI_PX, Math.round(side));

    const c = this._canvas;
    c.width = target;
    c.height = target;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(v, sx, sy, side, side, 0, 0, target, target);
    return ctx.getImageData(0, 0, target, target);
  }

  private _loop = async () => {
    if (!this.running || this._suspended) return;
    this._raf = requestAnimationFrame(this._loop);

    const now = performance.now();
    if (this._busy || now - this._lastDecode < DECODE_INTERVAL_MS) return;
    this._lastDecode = now;
    this._busy = true;

    try {
      const det = await getNativeDetector();
      let hit: DecodedCode | null = null;
      if (det) {
        hit = await decodeNative(this.video); // native handles full frame cheaply
      } else {
        const roi = this._grabROI();
        if (roi) hit = await decodeZxing(roi);
      }
      if (hit && hit.text && this.running) {
        this._busy = false;
        this.onDetect(hit);
        return;
      }
    } catch {
      // Transient per-frame decode errors are expected; ignore.
    }
    this._busy = false;
  };

  async stop() {
    this.running = false;
    this._suspended = false;
    if (this._onVisibility) {
      document.removeEventListener('visibilitychange', this._onVisibility);
      this._onVisibility = null;
    }
    try {
      await this.setTorch(false);
    } catch {
      /* ignore */
    }
    this._stopTracks();
    if (this.video) this.video.srcObject = null;
  }
}
