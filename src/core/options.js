/** Choices about how modules change, shared by all of them. */
export const OPTIONS_SCHEMA = [
  { id: 'amount', group: 'Randomize', label: 'How far from the defaults', type: 'range', min: 0, max: 1, step: 0.01, default: 1 },
  { id: 'params', group: 'Randomize', label: 'Parameters', type: 'toggle', default: true },
  { id: 'colors', group: 'Randomize', label: 'Colours, within the palette', type: 'toggle', default: true },
  { id: 'mapping', group: 'Randomize', label: 'Audio mapping', type: 'toggle', default: false },
  {
    id: 'transition', group: 'Transition', label: 'Type', type: 'choice', default: 'random',
    options: [['random', 'Random'], ['slices', 'Slices'], ['blocks', 'Blocks'], ['scan', 'Scan'], ['crush', 'Crush'], ['cut', 'Cut']].map(([value, label]) => ({ value, label })),
  },
  { id: 'seconds', group: 'Transition', label: 'Length (s)', type: 'range', min: 0.1, max: 4, step: 0.05, default: 0.8 },
];
