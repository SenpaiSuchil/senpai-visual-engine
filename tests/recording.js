import { AudioEngine } from '../src/audio/audio-engine.js';
import { FORMATS } from '../src/export/formats.js';
import { Recorder } from '../src/export/recorder.js';
import { run, setup } from './harness.js';

/*
 * Records a real scene at 1080p with a white flash and a beep at the same moment every second,
 * then measures in the finished file how far apart they are, and whether that grows.
 */
const query = new URLSearchParams(location.search);
const seconds = Number(query.get('seconds') ?? 20);
const format = FORMATS.find((f) => f.id === query.get('format')) ?? FORMATS[0];
const fps = Number(query.get('fps') ?? 60);
const out = document.getElementById('out');
const FLASH = 0.1;
const SPOT = 200;

async function record() {
  const env = setup();
  env.renderer.setMode('1080');
  env.scenes.activate(query.get('scene') ?? 'glitch');
  const audio = new AudioEngine();
  const track = await audio.recordingTrack();
  if (!track) throw new Error('Sound was not allowed. Click the page and reload.');
  const { context } = audio;
  const tone = new OscillatorNode(context, { frequency: 1000 });
  const gate = new GainNode(context, { gain: 0 });
  tone.connect(gate).connect(audio.tape);
  tone.start();

  const recorder = new Recorder();
  const errors = [];
  recorder.on('error', (e) => errors.push(e));
  const done = new Promise((resolve) => recorder.on('done', resolve));
  const { ctx } = env.renderer;
  let frames = 0;
  let next = context.currentTime + 1;
  let shown = -1;
  let request = 0;
  const tick = () => {
    request = requestAnimationFrame(tick);
    run(env, 1 / 60, 60);
    const now = context.currentTime;
    if (now > next - 0.2 && shown !== next) {
      gate.gain.setValueAtTime(1, next);
      gate.gain.setValueAtTime(0, next + FLASH);
      shown = next;
    }
    ctx.fillStyle = now >= next && now < next + FLASH ? '#fff' : '#000';
    ctx.fillRect(0, 0, SPOT, SPOT);
    if (now >= next + FLASH) next += 1;
    if (++frames % 30 === 0) out.textContent = `recording ${recorder.seconds.toFixed(0)} of ${seconds} s, ${(recorder.bytes / 1e6).toFixed(1)} MB`;
  };
  tick(); // the encoder starts with the first frame drawn
  await recorder.start({ canvas: env.renderer.canvas, sound: track, format, fps, mbps: 20, limit: seconds, name: `sync-check.${format.ext}` });
  if (errors.length) throw new Error(errors[0]);
  const storage = recorder.sink.kind;
  const memory = performance.memory?.usedJSHeapSize;
  frames = 0;
  const result = await done;
  cancelAnimationFrame(request);
  const grown = memory ? (performance.memory.usedJSHeapSize - memory) / 1e6 : NaN;
  return { ...result, frames, storage, grown, context };
}

/** Times in the file at which the corner turns white. */
async function flashes(file) {
  const video = Object.assign(document.createElement('video'), { muted: true, src: URL.createObjectURL(file) });
  video.style.cssText = 'width:320px';
  document.body.append(video);
  const small = Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
  const ctx = small.getContext('2d', { willReadFrequently: true });
  const times = [];
  let white = false;
  let seen = 0;
  const look = (_, { mediaTime }) => {
    seen++;
    ctx.drawImage(video, 40, 40, 100, 100, 0, 0, 8, 8);
    const now = ctx.getImageData(4, 4, 1, 1).data[1] > 128;
    if (now && !white) times.push(mediaTime);
    white = now;
    video.requestVideoFrameCallback(look);
  };
  video.requestVideoFrameCallback(look);
  await video.play();
  await new Promise((resolve) => (video.onended = resolve));
  return { times, seen, duration: video.duration, total: video.getVideoPlaybackQuality().totalVideoFrames };
}

async function beeps(file, context) {
  const buffer = await context.decodeAudioData(await file.arrayBuffer());
  const data = buffer.getChannelData(0);
  const times = [];
  let last = -1;
  data.forEach((v, i) => {
    const t = i / buffer.sampleRate;
    if (Math.abs(v) > 0.2) {
      if (t - last > 0.3) times.push(t);
      last = t;
    }
  });
  return times;
}

async function main() {
  const { file, frames, storage, grown, seconds: length, problem, context } = await record();
  out.textContent = 'recorded, now playing it back to measure';
  const seen = await flashes(file);
  const heard = seconds <= 900 ? await beeps(file, context) : [];
  const offsets = seen.times.map((t) => (heard.length ? t - heard.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)) : NaN) * 1000)
    .filter((ms) => Math.abs(ms) < 500); // the end of the file can fall between a flash and its beep
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const third = Math.max(1, Math.floor(offsets.length / 3));
  const lines = [
    `format        ${format.id}, ${fps} FPS asked, kept in ${storage}`,
    `problem       ${problem ?? 'none'}`,
    `length        ${length.toFixed(2)} s recorded, ${seen.duration.toFixed(2)} s in the file`,
    `size          ${(file.size / 1e6).toFixed(1)} MB, JS memory grew ${grown.toFixed(1)} MB`,
    `drawn         ${(frames / length).toFixed(1)} frames per second while recording`,
    `in the file   ${(seen.total / seen.duration).toFixed(1)} frames per second`,
    `flashes       ${seen.times.length}, beeps ${heard.length}`,
    `picture after sound  ${mean(offsets).toFixed(0)} ms mean, ${Math.min(...offsets).toFixed(0)} to ${Math.max(...offsets).toFixed(0)} ms`,
    `drift         ${(mean(offsets.slice(-third)) - mean(offsets.slice(0, third))).toFixed(0)} ms from first to last third`,
  ];
  out.textContent = lines.join('\n');
  document.title = 'RECORDING CHECK DONE';
}

const start = () => main().catch((error) => {
  out.textContent = `FAILED: ${error.message}`;
  document.title = 'RECORDING CHECK FAILED';
});
if (navigator.userActivation?.hasBeenActive) start();
else document.addEventListener('pointerdown', start, { once: true });
