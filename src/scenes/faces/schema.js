const pick = (...pairs) => pairs.map(([value, label]) => ({ value, label }));

export const SCHEMA = [
  { id: 'source', group: 'Subject', label: 'Source', type: 'choice', default: 'portrait', random: false, options: pick(['portrait', 'PORTRAIT'], ['image', 'IMAGE']) },
  { id: 'character', group: 'Subject', label: 'Character', type: 'choice', default: 'mei', options: pick(['yume', 'YUME'], ['kairo', 'KAIRO'], ['mei', 'MEI-07'], ['rin', 'RIN'], ['odd', 'ODD'], ['seed', 'Generated from seed']), random: ['yume', 'kairo', 'mei', 'rin', 'odd', 'seed', 'seed', 'seed', 'seed'] },
  { id: 'expression', group: 'Subject', label: 'Expression', type: 'choice', default: 'auto', random: ['auto'], options: pick(['auto', 'Auto'], ['neutral', 'Neutral'], ['smile', 'Smile'], ['happy', 'Happy'], ['angry', 'Angry'], ['surprised', 'Surprised'], ['sad', 'Sad'], ['smug', 'Smug'], ['void', 'Void']) },
  { id: 'motion', group: 'Subject', label: 'Idle motion', type: 'range', min: 0, max: 1, step: 0.01, default: 0.7, random: [0.4, 1] },

  { id: 'zoom', group: 'Framing', label: 'Zoom', type: 'range', min: 0.5, max: 5, step: 0.01, default: 1.65, random: [1.3, 2.8] },
  { id: 'x', group: 'Framing', label: 'Position X', type: 'range', min: -1, max: 1, step: 0.01, default: 0, random: [-0.2, 0.2] },
  { id: 'y', group: 'Framing', label: 'Position Y', type: 'range', min: -1, max: 1, step: 0.01, default: 0, random: [-0.05, 0.05] },

  { id: 'cell', group: 'Characters', label: 'Character size (density)', type: 'range', min: 7, max: 36, step: 1, default: 11, random: [9, 18] },
  { id: 'detail', group: 'Characters', label: 'Output resolution %', type: 'range', min: 10, max: 100, step: 1, default: 100, random: [70, 100] },
  { id: 'charset', group: 'Characters', label: 'Character mapping', type: 'choice', default: 'ascii', options: pick(['ascii', 'ASCII'], ['code', 'Code'], ['blocks', 'Blocks'], ['kana', 'Katakana'], ['binary', 'Binary'], ['hex', 'Hex']) },
  { id: 'variety', group: 'Characters', label: 'Random choice of character', type: 'range', min: 0, max: 1, step: 0.01, default: 0.4, random: [0.1, 1] },
  { id: 'edges', group: 'Characters', label: 'Edge lines', type: 'range', min: 0, max: 1, step: 0.01, default: 0.7, random: [0, 1] },
  { id: 'ink', group: 'Characters', label: 'Ink', type: 'range', min: -1, max: 1, step: 0.01, default: 0, random: [-0.15, 0.3] },

  { id: 'color', group: 'Tone', label: 'Colour', type: 'choice', default: 'palette', random: ['palette'], options: pick(['mono', 'MONO'], ['palette', 'PALETTE'], ['source', 'IMAGE']) },
  { id: 'brightness', group: 'Tone', label: 'Brightness', type: 'range', min: -0.6, max: 0.6, step: 0.01, default: 0, random: [-0.05, 0.08] },
  { id: 'contrast', group: 'Tone', label: 'Contrast', type: 'range', min: 0.3, max: 3, step: 0.01, default: 1.15, random: [1, 1.6] },
  { id: 'gamma', group: 'Tone', label: 'Gamma', type: 'range', min: 0.3, max: 3, step: 0.01, default: 1, random: [0.8, 1.2] },
  { id: 'invert', group: 'Tone', label: 'Invert', type: 'toggle', default: false, random: false },

  { id: 'warp', group: 'Distortion', label: 'Warp', type: 'range', min: 0, max: 1, step: 0.01, default: 0.04, random: [0, 0.22] },
  { id: 'pulse', group: 'Distortion', label: 'Push in', type: 'range', min: 0, max: 1, step: 0.01, default: 0, random: [0, 0.1] },
  { id: 'scatter', group: 'Distortion', label: 'Character displacement', type: 'range', min: 0, max: 1, step: 0.01, default: 0, random: [0, 0.18] },
  { id: 'corrupt', group: 'Distortion', label: 'Character replacement', type: 'range', min: 0, max: 1, step: 0.01, default: 0.08, random: [0, 0.3] },
  { id: 'flicker', group: 'Distortion', label: 'Flicker', type: 'range', min: 0, max: 1, step: 0.01, default: 0.2, random: [0.05, 0.4] },
  { id: 'glint', group: 'Distortion', label: 'Eye highlights', type: 'range', min: 0, max: 1, step: 0.01, default: 0.05, random: [0, 0.4] },

  // Shown next to the images. Last in the list, so that seeds keep the parameters they always gave.
  { id: 'rotate', panel: 'images', label: 'Next image on', type: 'choice', default: 'timer', random: false, options: pick(['off', 'OFF'], ['timer', 'TIMER'], ['kick', 'KICK']) },
  { id: 'every', panel: 'images', label: 'Seconds per image', type: 'range', min: 1, max: 120, step: 1, default: 8, random: false },
  { id: 'kicks', panel: 'images', label: 'Kicks per image', type: 'range', min: 1, max: 64, step: 1, default: 8, random: false },
  { id: 'order', panel: 'images', label: 'Order', type: 'choice', default: 'queue', random: false, options: pick(['queue', 'QUEUE'], ['shuffle', 'SHUFFLE']) },
  { id: 'swap', panel: 'images', label: 'Change', type: 'choice', default: 'push', random: false, options: pick(['push', 'PUSH'], ['fade', 'FADE'], ['cut', 'CUT']) },
];
