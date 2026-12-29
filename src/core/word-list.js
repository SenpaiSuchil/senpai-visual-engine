import { Emitter } from './emitter.js';

export const MAX_WORD = 40;
export const MAX_WORDS = 60;

/** Words the performer adds. `cued` is the one that should be on screen now. */
export class WordList extends Emitter {
  items = [];
  cued = null;
  /** Changes whenever scenes must look again. */
  version = 0;
  /** How many times a word was asked for. */
  cues = 0;

  /** Adds a word and cues it; one that is already there is only cued. Returns false if refused. */
  add(typed) {
    const word = clean(typed);
    if (!word) return false;
    if (!this.items.includes(word)) {
      if (this.items.length >= MAX_WORDS) return false;
      this.items.push(word);
    }
    this.cue(word);
    return true;
  }

  cue(word) {
    if (!this.items.includes(word)) return;
    this.cued = word;
    this.cues++;
    this.#changed();
  }

  remove(word) {
    this.items = this.items.filter((item) => item !== word);
    if (this.cued === word) this.cued = null;
    this.#changed();
  }

  clear() {
    this.load([]);
  }

  load(words) {
    this.items = [...new Set((Array.isArray(words) ? words : []).map(clean).filter(Boolean))].slice(0, MAX_WORDS);
    this.cued = null;
    this.#changed();
  }

  #changed() {
    this.version++;
    this.emit('change');
  }
}

const clean = (typed) => (typeof typed === 'string' ? [...typed.replace(/[\s\p{Cc}]+/gu, ' ').trim()].slice(0, MAX_WORD).join('').trim() : '');
