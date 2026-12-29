import { eachDocument } from './dom.js';

/** Files dropped anywhere on the window go to whatever handles their type. */
export function bindDrop({ onImages, onAudio, onPreset, notify }) {
  const drop = (event) => {
    event.preventDefault();
    const files = [...event.dataTransfer.files];
    const [file] = files;
    if (!file) return;
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (images.length) onImages(images);
    else if (file.type.startsWith('audio/')) onAudio(file);
    else if (/\.json$/i.test(file.name)) onPreset(file);
    else notify(`${file.name} is not an image, an audio file or a preset.`);
  };
  eachDocument((doc) => {
    doc.addEventListener('dragover', (event) => event.preventDefault());
    doc.addEventListener('drop', drop);
  });
}
