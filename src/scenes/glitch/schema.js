const effect = (id, label, value, random) => ({ id, group: 'Effects', label, type: 'range', min: 0, max: 1, step: 0.01, default: value, random, bypass: true });

export const SCHEMA = [
  { id: 'source', group: 'Source', label: 'Input', type: 'choice', default: 'procedural', random: false, options: [{ value: 'procedural', label: 'PROCEDURAL' }, { value: 'image', label: 'IMAGE' }] },
  { id: 'density', group: 'Source', label: 'Poster density', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, random: [0.3, 0.85] },
  { id: 'hold', group: 'Source', label: 'Poster hold (s), 30 = forever', type: 'range', min: 1, max: 30, step: 0.1, default: 8, random: [4, 14] },
  { id: 'rate', group: 'Source', label: 'Event rate', type: 'range', min: 0, max: 30, step: 0.1, default: 7, random: [3, 14] },
  { id: 'zoom', group: 'Image framing', label: 'Zoom', type: 'range', min: 0.5, max: 5, step: 0.01, default: 1, random: false },
  { id: 'x', group: 'Image framing', label: 'Position X', type: 'range', min: -1, max: 1, step: 0.01, default: 0, random: false },
  { id: 'y', group: 'Image framing', label: 'Position Y', type: 'range', min: -1, max: 1, step: 0.01, default: 0, random: false },
  { id: 'tint', group: 'Image framing', label: 'Palette tint', type: 'range', min: 0, max: 1, step: 0.01, default: 0.35, random: [0, 1] },

  effect('warp', 'Large distortion', 0.1, [0, 0.45]),
  effect('displace', 'Horizontal displacement', 0.25, [0.05, 0.6]),
  effect('tear', 'Frame tearing', 0.2, [0, 0.6]),
  effect('blocks', 'Distortion blocks', 0.15, [0, 0.5]),
  effect('fragment', 'Pixel fragmentation', 0.04, [0, 0.4]),
  effect('sort', 'Pixel sorting', 0.25, [0, 0.7]),
  effect('rgb', 'RGB separation', 0.13, [0.03, 0.45]),
  effect('aberration', 'Chromatic aberration', 0.2, [0, 0.7]),
  effect('noise', 'Digital noise', 0.15, [0, 0.45]),
  effect('dust', 'Fine noise', 0.15, [0, 0.5]),
  effect('typo', 'Type corruption', 0.2, [0, 0.7]),
  effect('scan', 'Scanlines', 0.3, [0, 0.6]),
  effect('flicker', 'Flicker', 0.08, [0, 0.3]),
  { id: 'axis', group: 'Effects', label: 'Sorting direction', type: 'choice', default: 'x', options: [{ value: 'x', label: 'HORIZONTAL' }, { value: 'y', label: 'VERTICAL' }] },
  // Shown next to the word list. Last, so that seeds keep the parameters they always gave.
  { id: 'words', panel: 'words', label: 'Small words around them', type: 'choice', default: 'mix', random: false, options: [{ value: 'mix', label: 'BUILT-IN' }, { value: 'mine', label: 'ONLY MINE' }] },
];
