import type { SourceVideo } from '../core/types';

/**
 * Probes an uploaded local video file in-browser without loading the full file into RAM.
 */
export async function probeVideoFile(file: File): Promise<SourceVideo> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.src = objectUrl;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('Unsupported or corrupt video file. Please try MP4, MOV, or WEBM.'));
  });

  const durationSec = Number(video.duration) || 0;
  if (durationSec < 2) {
    URL.revokeObjectURL(objectUrl);
    throw new Error('Video is shorter than 2 seconds. Upload a longer clip.');
  }

  const width = video.videoWidth || 1280;
  const height = video.videoHeight || 720;
  const bitrateKbps = durationSec > 0 ? Math.round((file.size * 8) / durationSec / 1000) : 0;

  return {
    id: `src_${Date.now()}`,
    fileName: file.name,
    sizeBytes: file.size,
    durationSec,
    fpsNum: 30,
    fpsDen: 1,
    isVfr: false,
    width,
    height,
    rotation: 0,
    videoCodec: file.type || 'video/mp4',
    audioCodec: 'aac / opus',
    audioChannels: 2,
    audioSampleRate: 48000,
    hasAudio: true,
    isHdr: false,
    bitrateKbps,
    hash: `${file.name}_${file.size}_${file.lastModified}`,
    isDemo: false,
    objectUrl,
  };
}

/**
 * Generates deterministic pseudo-waveform bars for fast timeline display.
 */
export function generateDeterministicWaveform(seed: string, barCount = 120): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < barCount; i++) {
    h ^= i * 37;
    h = Math.imul(h, 16777619);
    const val = ((h >>> 0) % 100) / 100;
    bars.push(0.18 + val * 0.78);
  }
  return bars;
}

/**
 * Extracts a compact mono 16kHz WAV base64 slice from an uploaded audio/video file
 * so ONLY audio bytes are sent to the server transcription endpoint (R8).
 */
export async function extractAudioWavBase64(file: File, maxSeconds = 120): Promise<string> {
  const buf = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const decoded = await ctx.decodeAudioData(buf);
  await ctx.close();

  const targetRate = 16000;
  const dur = Math.min(decoded.duration, maxSeconds);
  const offline = new OfflineAudioContext(1, Math.ceil(dur * targetRate), targetRate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0, 0, dur);
  const rendered = await offline.startRendering();
  const pcm = rendered.getChannelData(0);

  // Encode 16-bit PCM WAV
  const wavBuffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(wavBuffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcm.length * 2, true);
  let offset = 44;
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(wavBuffer);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}
