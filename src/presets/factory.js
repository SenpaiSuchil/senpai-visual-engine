/** Starting points. Anything not mentioned uses the module's defaults. */
const make = (name, module, seed, palette, params, extra = {}) => ({ name, scene: { module, seed, params, palette: { id: palette, variation: null }, ...extra } });

export const FACTORY = [
  make('Night shift', 'terminal', 'A1C0FFEE', 'industrial', { cell: 24, rate: 4, heat: 1, tint: 0.02, distort: 0, corrupt: 0.02 }),
  make('Kernel panic', 'terminal', '0BADC0DE', 'corrupted', { cell: 16, rate: 18, churn: 0.8, tint: 0.4, distort: 0.35, corrupt: 0.32, sparkle: 0.35 }),
  make('Idol unit 07', 'faces', '00000007', 'cybernetic', { character: 'mei', cell: 9, edges: 0.85, glint: 0.3, zoom: 1.75 }),
  make('Kana ghost', 'faces', 'DEAD10CC', 'phosphor', { character: 'yume', expression: 'void', charset: 'kana', cell: 15, contrast: 1.5, warp: 0.25, corrupt: 0.25, zoom: 2.4 }),
  make('Broken print', 'glitch', '5EED0451', 'industrial', { density: 0.75, sort: 0.6, axis: 'y', rgb: 0.05, noise: 0.05, scan: 0.1, displace: 0.15 }, { off: ['aberration', 'dust'] }),
  make('Signal lost', 'glitch', 'FFFF0000', 'corrupted', { density: 0.35, displace: 0.6, tear: 0.6, noise: 0.45, dust: 0.45, scan: 0.6, rgb: 0.3, flicker: 0.25 }),
];
