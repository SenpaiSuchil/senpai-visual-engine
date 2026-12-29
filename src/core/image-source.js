const MAX_SIDE = 1920;
const MAX_BYTES = 60 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg'];

/** Decodes a local PNG or JPEG into a canvas no larger than maxSide. Throws a readable Error. */
export async function decodeImage(file, maxSide, contextOptions) {
  if (!TYPES.includes(file.type)) throw new Error(`${file.name} is not a PNG or JPEG image.`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is larger than 60 MB.`);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} could not be decoded. The file may be damaged.`);
  }
  const canvas = scaled(bitmap, maxSide, contextOptions);
  bitmap.close();
  return canvas;
}

function scaled(source, maxSide, contextOptions) {
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext('2d', contextOptions);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Holds the single image a module works on. It stays in this browser tab and is never uploaded. */
export class ImageSource {
  image = null;
  name = '';
  version = 0;
  #copies = new Map();

  async load(file) {
    this.image = await decodeImage(file, MAX_SIDE);
    this.name = file.name;
    this.version++;
    this.#copies.clear();
  }

  /** Cached copy no larger than maxSide, kept in main memory for cheap per-frame sampling. */
  reduced(maxSide) {
    if (!this.image) return null;
    if (!this.#copies.has(maxSide)) this.#copies.set(maxSide, scaled(this.image, maxSide, { willReadFrequently: true }));
    return this.#copies.get(maxSide);
  }
}
