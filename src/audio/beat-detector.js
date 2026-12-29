const AVERAGE_SECONDS = 0.7;
const FLOOR = 0.004;
const PEAK_SECONDS = 4;
const PEAK_SHARE = 0.45;

/**
 * Finds onsets in the low end: loudness must jump above its own recent average while rising.
 * It must also come near the loudest recent hit, so notes between the kicks do not count.
 * A held bass note raises the average and stops counting, which a fixed threshold cannot do.
 */
export class BeatDetector {
  average = 0;
  previous = 0;
  peak = 0;
  sinceBeat = 10;

  /** @returns {number} strength 0..1 on the frame of a beat, otherwise 0 */
  update(loudness, dt, sensitivity, gapSeconds) {
    this.sinceBeat += dt;
    const ratio = loudness / Math.max(FLOOR, this.average);
    const rising = loudness > this.previous * 1.08;
    const needed = 2.3 - sensitivity * 1.15;
    this.peak = Math.max(loudness, this.peak * Math.exp(-dt / PEAK_SECONDS));
    const hit = loudness > Math.max(FLOOR * 2, this.peak * PEAK_SHARE) && rising && ratio > needed && this.sinceBeat >= gapSeconds;
    this.average += (loudness - this.average) * (1 - Math.exp(-dt / AVERAGE_SECONDS));
    this.previous = loudness;
    if (!hit) return 0;
    this.sinceBeat = 0;
    return Math.min(1, 0.4 + (ratio - needed) * 0.3);
  }
}
