const RELEASE_MS = 60 * 1000;

/** @param {Window} from the window that shows the browser's download notice */
export function download(file, name, from = window) {
  const url = URL.createObjectURL(file);
  Object.assign(from.document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), RELEASE_MS);
}

const two = (n) => String(n).padStart(2, '0');

/** The seed is part of every name, so a picture can be made again. */
export function exportName({ module, seed }, ext, date = new Date()) {
  const day = `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}`;
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join('');
  return `sve-${module}-${seed}-${day}-${time}.${ext}`;
}
