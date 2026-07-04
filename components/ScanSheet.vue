<script setup lang="ts">
// Reusable camera bottom-sheet: opens the camera, emits `detect` for every
// decoded code (continuous mode with same-code debounce), `close` on dismiss.
// Used by the scanner module and every document screen.
import { CameraScanner, cameraErrorMessage, secureContextError, type DecodedCode } from '~/lib/scanner/engine';

withDefaults(defineProps<{ title?: string }>(), { title: 'Наведите код' });
const emit = defineEmits<{ detect: [code: DecodedCode]; close: [] }>();

const videoEl = ref<HTMLVideoElement>();
const camError = ref('');
const flash = ref(false);
const torchAvailable = ref(false);
const torchOn = ref(false);
const cameras = ref([
  { id: 'environment', label: 'Задняя камера (авто)' },
  { id: 'user', label: 'Фронтальная (авто)' },
]);
const selectedCamera = ref('environment');

let scanner: CameraScanner | null = null;
let audioCtx: AudioContext | null = null;
let lastText = '';
let lastAt = 0;

onMounted(start);
onUnmounted(stop);

function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 880;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch {
    /* audio not available */
  }
}

function feedback() {
  beep();
  if (navigator.vibrate) navigator.vibrate(90); // Android; no-op on iOS
  flash.value = true;
  setTimeout(() => (flash.value = false), 250);
}

function onDetect(code: DecodedCode) {
  const now = Date.now();
  if (code.text === lastText && now - lastAt < 1800) return; // debounce repeats
  lastText = code.text;
  lastAt = now;
  feedback();
  emit('detect', { text: code.text, format: code.format || 'unknown' });
}

async function start() {
  camError.value = '';
  if (secureContextError()) {
    camError.value = cameraErrorMessage();
    return;
  }
  await nextTick();
  scanner = new CameraScanner({
    video: videoEl.value!,
    onDetect,
    onError: (err) => (camError.value = cameraErrorMessage(err)),
  });
  try {
    await scanner.start(selectedCamera.value);
    torchAvailable.value = scanner.torchSupported;
    const list = await scanner.listCameras();
    if (list.length) {
      cameras.value = list;
      if (!list.find((c) => c.id === selectedCamera.value)) {
        const rear = list.find((c) => /back|rear|environment|задн|основ/i.test(c.label));
        selectedCamera.value = rear ? rear.id : list[list.length - 1].id;
      }
    }
  } catch (err) {
    camError.value = cameraErrorMessage(err);
  }
}

async function stop() {
  if (scanner) {
    await scanner.stop();
    scanner = null;
  }
  torchOn.value = false;
}

async function restart() {
  await stop();
  await start();
}

async function toggleTorch() {
  if (!scanner) return;
  torchOn.value = !torchOn.value;
  await scanner.setTorch(torchOn.value);
}

async function switchCamera() {
  const idx = cameras.value.findIndex((c) => c.id === selectedCamera.value);
  selectedCamera.value = cameras.value[(idx + 1) % cameras.value.length].id;
  await restart();
}
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="card modal-scanner">
      <div class="card-header">
        <h3><Icon name="scan" /> {{ title }}</h3>
        <button class="btn-icon" @click="emit('close')"><Icon name="x" /></button>
      </div>
      <div v-if="camError" class="empty-state">
        <Icon name="alert-circle" :size="26" />
        <p>{{ camError }}</p>
      </div>
      <template v-else>
        <div class="reader">
          <video ref="videoEl" playsinline muted></video>
          <div class="reader-frame" :class="{ flash }"></div>
        </div>
        <div class="camera-controls">
          <select v-model="selectedCamera" class="camera-select" @change="restart">
            <option v-for="c in cameras" :key="c.id" :value="c.id">{{ c.label }}</option>
          </select>
          <button v-if="torchAvailable" class="btn-icon" title="Фонарик" @click="toggleTorch">
            <Icon name="zap" />
          </button>
          <button v-if="cameras.length > 1" class="btn-icon" title="Сменить камеру" @click="switchCamera">
            <Icon name="switch-camera" />
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
