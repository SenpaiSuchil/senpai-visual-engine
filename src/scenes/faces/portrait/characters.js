/**
 * Original demonstration characters. front/back name hair builders in hair.js.
 * iris: [width, height] / tilt: raises the outer corner of the eye / jaw: 0 round, 1 pointed
 */
export const CHARACTERS = {
  yume: { front: 'hime', back: 'long', hair: { v: 214 }, iris: [1, 1.05], tilt: 0, jaw: 0.45, lash: 1.1, eye: 'ring', wear: ['clip', 'collar'], backdrop: 'moon', rest: 'neutral' },
  kairo: { front: 'spikes', back: 'short', hair: { v: 84 }, iris: [0.8, 0.8], tilt: 0.12, jaw: 0.95, lash: 0.8, eye: 'round', wear: ['goggles', 'hood'], backdrop: 'bars', rest: 'smug' },
  mei: { front: 'bangs', back: 'bob', hair: { v: 176, hot: true }, iris: [1.05, 1], tilt: 0.03, jaw: 0.35, lash: 1, eye: 'target', wear: ['headphones', 'seams', 'collar'], backdrop: 'grid', rest: 'neutral' },
  rin: { front: 'parted', back: 'twin', hair: { v: 104 }, iris: [0.92, 0.95], tilt: 0.16, jaw: 0.7, lash: 1.2, eye: 'slit', wear: ['ribbons', 'choker'], backdrop: 'rays', rest: 'smug' },
  odd: { front: 'curtain', back: 'short', hair: { v: 150 }, iris: [0.88, 0.85], tilt: -0.08, jaw: 0.6, lash: 0.75, eye: 'round', wear: ['glasses', 'plaster', 'hood'], backdrop: 'moon', rest: 'sad' },
};

export const CHARACTER_IDS = Object.keys(CHARACTERS);

/** A new character from the seed, assembled from the same parts. */
export function generateCharacter(rng) {
  const wear = [rng.pick(['collar', 'hood', 'choker'])];
  if (rng.chance(0.75)) wear.push(rng.pick(['headphones', 'goggles', 'clip', 'ribbons', 'glasses']));
  if (rng.chance(0.35)) wear.push(rng.pick(['seams', 'plaster']));
  return {
    front: rng.pick(['hime', 'spikes', 'bangs', 'parted', 'curtain']),
    back: rng.pick(['long', 'short', 'bob', 'twin']),
    hair: rng.chance(0.3) ? { v: rng.int(130, 200), hot: true } : { v: rng.pick([84, 104, 150, 214]) },
    iris: [rng.range(0.82, 1.08), rng.range(0.8, 1.08)],
    tilt: rng.range(-0.1, 0.18),
    jaw: rng.range(0.3, 1),
    lash: rng.range(0.75, 1.25),
    eye: rng.pick(['round', 'round', 'ring', 'target', 'slit']),
    wear,
    backdrop: rng.pick(['moon', 'bars', 'grid', 'rays']),
    rest: rng.pick(['neutral', 'smile', 'smug', 'sad', 'angry']),
  };
}
