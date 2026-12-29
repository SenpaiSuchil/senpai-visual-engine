export const SCHEMA = [
  { id: 'autopilot', group: 'Session', label: 'Autopilot types commands', type: 'toggle', default: true, random: false },
  { id: 'panels', group: 'Session', label: 'Side panels', type: 'toggle', default: true, random: false },
  { id: 'cell', group: 'Session', label: 'Character size', type: 'range', min: 12, max: 40, step: 1, default: 19, random: [15, 26] },
  { id: 'rate', group: 'Flow', label: 'Log rate', type: 'range', min: 0, max: 40, step: 0.1, default: 7, random: [3, 18] },
  { id: 'churn', group: 'Flow', label: 'Memory churn', type: 'range', min: 0, max: 1, step: 0.01, default: 0.35, random: [0.15, 0.7] },
  { id: 'heat', group: 'Colour', label: 'New line heat', type: 'range', min: 0, max: 1, step: 0.01, default: 0.7, random: [0.4, 1] },
  { id: 'tint', group: 'Colour', label: 'Accent share', type: 'range', min: 0, max: 1, step: 0.01, default: 0.06, random: [0, 0.35] },
  { id: 'distort', group: 'Damage', label: 'Row distortion', type: 'range', min: 0, max: 1, step: 0.01, default: 0.08, random: [0, 0.35] },
  { id: 'corrupt', group: 'Damage', label: 'Character corruption', type: 'range', min: 0, max: 1, step: 0.01, default: 0.08, random: [0, 0.3] },
  { id: 'sparkle', group: 'Damage', label: 'Character sparkle', type: 'range', min: 0, max: 1, step: 0.01, default: 0.12, random: [0, 0.4] },
];
