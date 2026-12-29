import { $ } from './dom.js';
import { mountParams } from './controls.js';
import { FORMATS, hasContainer } from '../export/formats.js';

const two = (n) => String(Math.floor(n)).padStart(2, '0');
export const clock = (s) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${two((s / 60) % 60)}:${two(s % 60)}`;

/** Output tab: recording and still pictures. */
export function createExportPanel({ exporter }) {
  const { recorder, settings } = exporter;
  const record = $('record');
  const pause = $('record-pause');

  const show = () => {
    const { state, seconds, bytes } = recorder;
    const time = clock(seconds) + (recorder.limit ? ` / ${clock(recorder.limit)}` : '');
    const busy = ['recording', 'paused'].includes(state);
    const text = busy ? `${state === 'paused' ? 'PAUSED' : 'REC'} ${time}` : state === 'saving' ? 'SAVING' : '';
    $('rec').textContent = $('hud-rec').textContent = text;
    $('record-time').textContent = busy ? `${time}, ${(bytes / 1e6).toFixed(1)} MB` : state === 'idle' ? '00:00' : 'Please wait';
  };
  recorder.on('time', show);
  recorder.on('state', (state) => {
    const busy = ['recording', 'paused'].includes(state);
    record.textContent = busy ? 'Stop and save (V)' : 'Record (V)';
    record.setAttribute('aria-pressed', busy);
    record.disabled = state === 'starting' || state === 'saving';
    pause.disabled = !busy;
    pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
    for (const button of $('resolution').querySelectorAll('button')) button.disabled = state !== 'idle';
    show();
  });
  record.addEventListener('click', () => exporter.toggleRecording());
  pause.addEventListener('click', () => exporter.togglePause());
  $('save-image').addEventListener('click', () => exporter.still());
  window.addEventListener('beforeunload', (event) => {
    if (recorder.state !== 'idle') event.preventDefault();
  });

  record.disabled = !FORMATS.length;
  if (!FORMATS.length) $('record-note').textContent = 'This browser cannot record video.';
  else if (!hasContainer('mp4')) $('record-note').textContent = 'This browser records WebM only, not MP4.';
  mountParams($('video-params'), settings, 'video');
  mountParams($('still-params'), settings, 'image');
  show();
}
