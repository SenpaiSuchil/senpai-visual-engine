import { $, el } from './dom.js';
import { mountParams } from './controls.js';
import { createMeters } from './meters.js';

/** Audio tab: choosing a source, file transport, meters and analyser settings. */
export function createAudioPanel({ audio, notify }) {
  const buttons = new Map([...$('sources').querySelectorAll('button')].map((b) => [b.dataset.source, b]));
  const file = $('audio-file');
  const device = $('device');
  const seek = $('seek');

  const listDevices = async () => {
    const list = await audio.devices();
    device.replaceChildren(el('option', { value: '', textContent: 'System default input' }),
      ...list.map((d, i) => el('option', { value: d.deviceId, textContent: d.label || `Input ${i + 1}` })));
  };

  const open = {
    none: () => audio.useNone(),
    device: () => audio.useDevice(device.value),
    file: () => file.click(),
    system: () => audio.useSystem(),
    test: () => audio.useTest(),
  };
  buttons.forEach((button, id) => button.addEventListener('click', open[id]));
  file.addEventListener('change', () => {
    if (file.files[0]) audio.useFile(file.files[0]);
    file.value = '';
  });
  device.addEventListener('change', () => {
    audio.useDevice(device.value);
    device.blur();
  });
  navigator.mediaDevices?.addEventListener?.('devicechange', listDevices);

  audio.on('source', async ({ source, label }) => {
    buttons.forEach((button, id) => button.setAttribute('aria-pressed', id === source));
    $('source-label').textContent = label;
    $('transport').hidden = source !== 'file';
    $('volume-row').hidden = !['file', 'test'].includes(source);
    if (source === 'device') {
      const id = device.value;
      await listDevices(); // names are available now
      device.value = id;
    }
  });
  audio.on('error', notify);

  $('play').addEventListener('click', () => (audio.player?.paused ? audio.player.play() : audio.player?.pause()));
  seek.addEventListener('input', () => {
    if (audio.player?.duration) audio.player.currentTime = (seek.valueAsNumber / 1000) * audio.player.duration;
  });
  const volume = $('volume');
  volume.addEventListener('input', () => {
    audio.setVolume(volume.valueAsNumber);
    volume.style.setProperty('--fill', `${volume.value * 100}%`);
  });
  volume.style.setProperty('--fill', `${audio.volume * 100}%`);
  $('tap').addEventListener('click', () => audio.tap());
  $('audio-reset').addEventListener('click', () => audio.settings.reset());
  mountParams($('audio-params'), audio.settings);
  listDevices();
  audio.useNone();

  const updateMeters = createMeters($('meters'));
  return () => {
    updateMeters(audio.signal);
    const { player } = audio;
    if (!player) return;
    $('play').textContent = player.paused ? 'Play' : 'Pause';
    const share = player.duration ? player.currentTime / player.duration : 0;
    if (seek.ownerDocument.activeElement !== seek) seek.value = share * 1000;
    seek.style.setProperty('--fill', `${share * 100}%`);
  };
}
