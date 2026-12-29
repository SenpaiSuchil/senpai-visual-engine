/** The page, and after it the controls window while there is one. */
const docs = [document];
const setups = [];

export const $ = (id) => {
  for (const doc of docs) {
    const node = doc.getElementById(id);
    if (node) return node;
  }
  return null;
};

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/** Runs `setup(doc)` for the page and for every controls window opened later. */
export function eachDocument(setup) {
  setups.push(setup);
  docs.forEach(setup);
}

export function addDocument(doc) {
  docs.push(doc);
  setups.forEach((setup) => setup(doc));
}

export function removeDocument(doc) {
  docs.splice(docs.indexOf(doc), 1);
}

/** Where the controls are. Dialogs and downloads belong there, away from the audience. */
export const controlsWindow = () => docs.at(-1).defaultView ?? window;

export const setRootStyle = (name, value) => docs.forEach((doc) => doc.documentElement.style.setProperty(name, value));
