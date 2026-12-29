const WIDTH = 480;
const HEIGHT = 270;

/**
 * Sorts runs of pixels by brightness on a reduced copy of the picture. Only sorted runs are
 * opaque in the result, so the untouched parts keep their full resolution.
 */
export class PixelSorter {
  constructor(rng) {
    this.rng = rng;
    this.canvas = document.createElement('canvas');
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.output = new ImageData(WIDTH, HEIGHT);
    this.out = new Uint32Array(this.output.data.buffer);
    this.run = new Uint32Array(WIDTH);
    this.version = 0;
  }

  /** Call after drawing a new picture into `ctx`. */
  capture() {
    this.pixels = new Uint32Array(this.ctx.getImageData(0, 0, WIDTH, HEIGHT).data.buffer);
  }

  /** @param {number} amount 0..1: how many lines are hit and how long runs get */
  sort(amount, axis) {
    const { rng, pixels, out, run } = this;
    out.fill(0);
    this.version++;
    if (amount < 0.01 || !pixels) return;
    const horizontal = axis === 'x';
    const lines = horizontal ? HEIGHT : WIDTH;
    const length = horizontal ? WIDTH : HEIGHT;
    const step = horizontal ? 1 : WIDTH;
    const stride = horizontal ? WIDTH : 1;
    const longest = Math.max(12, Math.round(length * (0.12 + amount * 0.88)));
    for (let line = 0; line < lines; ) {
      // Neighbouring lines share a start, so runs form slabs with ragged ends.
      const thickness = rng.int(1, 14);
      const active = rng.chance(amount * 0.8);
      const start = rng.int(0, length - 1);
      const size = rng.int(8, longest);
      const last = Math.min(lines, line + thickness);
      if (active) {
        for (let l = line; l < last; l++) {
          const from = Math.max(0, start + rng.int(-5, 5));
          const n = Math.min(length - from, size);
          if (n > 1) this.#sortRun(l * stride + from * step, step, n, run, pixels, out);
        }
      }
      line = last;
    }
  }

  /** Puts brightness in the top byte, so a plain numeric sort orders by it. */
  #sortRun(origin, step, n, run, pixels, out) {
    for (let i = 0; i < n; i++) {
      const c = pixels[origin + i * step]; // 0xAABBGGRR
      const luma = ((c & 255) * 54 + ((c >> 8) & 255) * 183 + ((c >> 16) & 255) * 19) >> 8;
      run[i] = ((luma << 24) | (c & 0xffffff)) >>> 0;
    }
    run.subarray(0, n).sort();
    for (let i = 0; i < n; i++) out[origin + i * step] = (run[i] | 0xff000000) >>> 0;
  }
}
