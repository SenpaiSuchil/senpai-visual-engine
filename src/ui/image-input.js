import { $, el } from './dom.js';
import { mountParams } from './controls.js';

const THUMB = 88;

/** A small square copy, cropped to the middle. */
function thumbnail(image) {
  const canvas = el('canvas', { width: THUMB, height: THUMB });
  const side = Math.min(image.width, image.height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, THUMB, THUMB);
  return canvas;
}

/**
 * Image unit: one image for Glitch, a bank of them for modules with `imageBank`.
 * Returns { load, next } so dropped files and shortcuts can use it too.
 */
export function createImageInput({ scenes, notify }) {
  const file = $('image-file');
  const tiles = new WeakMap();
  let unmount = () => {};

  const tile = (bank, item) => {
    if (!tiles.has(item)) {
      const show = el('button', { type: 'button', className: 'show', title: item.name }, thumbnail(item.image));
      show.setAttribute('aria-label', `Show ${item.name}`);
      show.addEventListener('click', () => bank.show(item));
      const remove = el('button', { type: 'button', className: 'remove', textContent: '×', title: 'Remove' });
      remove.setAttribute('aria-label', `Remove ${item.name}`);
      remove.addEventListener('click', () => bank.remove(item));
      tiles.set(item, el('li', {}, show, remove));
    }
    const node = tiles.get(item);
    node.firstChild.setAttribute('aria-pressed', item === bank.current);
    return node;
  };

  const show = () => {
    const { def, media } = scenes.slot;
    $('unit-image').hidden = !def.acceptsImage;
    const { image } = media;
    if (!def.imageBank) {
      $('image-name').textContent = image ? `${media.name}, ${image.width}x${image.height}` : 'No image loaded. PNG or JPEG, or drop one on the window.';
      return;
    }
    const { items, current } = media;
    $('image-name').textContent = image ? `${items.indexOf(current) + 1} of ${items.length}: ${current.name}` : 'No images yet. Add several PNG or JPEG files, or drop them on the window.';
    const wanted = items.map((item) => tile(media, item));
    const list = $('image-list');
    // Moving nodes drops keyboard focus, so leave the list alone when only the shown image changed.
    if (wanted.length !== list.children.length || wanted.some((node, i) => node !== list.children[i])) list.replaceChildren(...wanted);
    $('image-next').disabled = items.length < 2;
    $('image-clear').disabled = !items.length;
  };

  const mount = ({ def, params }) => {
    unmount();
    const bank = Boolean(def.imageBank);
    file.multiple = bank;
    $('image-pick').textContent = bank ? 'Add images' : 'Load image';
    $('image-bank').hidden = !bank;
    unmount = mountParams($('image-params'), params, 'images');
    show();
  };

  const load = async (files) => {
    const { slot } = scenes;
    const { def, media, params } = slot;
    if (!files.length) return;
    if (!def.acceptsImage) return notify('This module has no image mode. Choose Anime Faces or Glitch first.');
    const fresh = !media.image || params.target.source !== 'image';
    const problems = [];
    if (def.imageBank) problems.push(...await media.add(files));
    else {
      await media.load(files[0]).catch((error) => problems.push(error.message));
      if (files.length > 1) problems.push('This module uses one image, so only the first file was read.');
    }
    if (problems.length) notify(problems.length > 1 ? `${problems.length} files were not added. ${problems[0]}` : problems[0]);
    if (slot === scenes.slot) show();
    // A single image always starts whole. A bank keeps the framing once it is on show.
    if (!media.image || (def.imageBank && !fresh)) return;
    params.set('source', 'image');
    params.set('zoom', 1);
    params.set('x', 0);
    params.set('y', 0);
  };

  const next = () => {
    const { def, media } = scenes.slot;
    if (def.imageBank && media.items.length > 1) media.advance();
    else notify('Add two or more images to Anime Faces first.');
  };

  $('image-pick').addEventListener('click', () => file.click());
  $('image-next').addEventListener('click', next);
  $('image-clear').addEventListener('click', () => scenes.slot.media.clear());
  file.addEventListener('change', () => {
    load([...file.files]);
    file.value = ''; // so the same file can be chosen again
  });
  for (const slot of scenes.slots) if (slot.def.imageBank) slot.media.on('change', () => slot === scenes.slot && show());
  scenes.on('scene', mount);
  return { load, next };
}
