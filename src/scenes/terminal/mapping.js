/** Share of each parameter's range that a full-scale band adds. */
export const MAPPING = {
  distort: { sub: 0.4, kick: 0.1 },
  churn: { sub: 0.2, bass: 0.4 },
  rate: { bass: 0.55 },
  heat: { mid: 0.3, kick: 0.3 },
  tint: { mid: 0.45, highMid: 0.08 },
  corrupt: { highMid: 0.55, high: 0.12 },
  sparkle: { high: 0.7 },
};
