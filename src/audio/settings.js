import { BANDS } from './signal.js';

const RANGES = { sub: [20, 60], bass: [60, 250], mid: [250, 2000], highMid: [2000, 8000], high: [8000, 16000] };
const NAMES = { sub: 'Sub-bass', bass: 'Bass', mid: 'Mid', highMid: 'High-mid', high: 'High' };

const range = (group, id, label, min, max, step, value) => ({ group, id, label, type: 'range', min, max, step, default: value });
const hertz = (id, label, value) => ({ group: 'Frequency ranges (Hz)', id, label, type: 'range', min: 10, max: 22000, step: 1, default: value, widget: 'number' });

/** Schema of the analyser settings. They apply to all scenes; the mapping is per scene. */
export const AUDIO_SCHEMA = [
  range('Response', 'master', 'Reactivity master', 0, 2, 0.01, 1),
  range('Response', 'sensitivity', 'Sensitivity (dB)', -24, 24, 0.5, 0),
  { group: 'Response', id: 'autoLevel', label: 'Follow the loudness of the track', type: 'toggle', default: true },
  range('Response', 'threshold', 'Threshold', 0, 0.9, 0.01, 0.1),
  range('Response', 'attack', 'Attack (ms)', 1, 300, 1, 12),
  range('Response', 'release', 'Release (ms)', 20, 2000, 1, 190),
  range('Response', 'smoothing', 'Smoothing', 0, 0.95, 0.01, 0.2),
  { group: 'Beat detection', id: 'beats', label: 'Detect beats', type: 'toggle', default: true },
  range('Beat detection', 'beatSensitivity', 'Beat sensitivity', 0, 1, 0.01, 0.5),
  range('Beat detection', 'beatGap', 'Shortest gap (ms)', 80, 800, 1, 180),
  ...BANDS.map((b) => range('Band gain', `gain_${b}`, NAMES[b], 0, 3, 0.01, 1)),
  ...BANDS.map((b) => range('Manual modulation', `manual_${b}`, NAMES[b], 0, 1, 0.01, 0)),
  ...BANDS.flatMap((b) => [hertz(`lo_${b}`, `${NAMES[b]} from`, RANGES[b][0]), hertz(`hi_${b}`, `${NAMES[b]} to`, RANGES[b][1])]),
];
