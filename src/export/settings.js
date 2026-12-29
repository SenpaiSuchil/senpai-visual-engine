import { FORMATS } from './formats.js';

const formats = FORMATS.length ? FORMATS.map(({ id, label }) => ({ value: id, label })) : [{ value: 'none', label: 'Not available here' }];
const pick = (...pairs) => pairs.map(([value, label]) => ({ value, label }));

/** `panel` says which unit of the Output tab shows each one. */
export const EXPORT_SCHEMA = [
  { id: 'format', panel: 'video', label: 'Format', type: 'choice', widget: 'select', default: formats[0].value, options: formats },
  { id: 'fps', panel: 'video', label: 'Frames per second', type: 'choice', default: '60', options: pick(['30', '30'], ['60', '60']) },
  { id: 'mbps', panel: 'video', label: 'Quality (Mbit/s)', type: 'range', min: 4, max: 60, step: 1, default: 20 },
  { id: 'limit', panel: 'video', label: 'Stop after (s), 0 = never', type: 'range', widget: 'number', min: 0, max: 21600, step: 1, default: 0 },
  { id: 'sound', panel: 'video', label: 'Record the sound', type: 'toggle', default: true },
  { id: 'still', panel: 'image', label: 'Size', type: 'choice', default: 'screen', options: pick(['screen', 'AS SHOWN'], ['4k', '4K']) },
  { id: 'sidecar', panel: 'image', label: 'Save a preset file with each export', type: 'toggle', default: false },
];
