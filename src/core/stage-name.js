export const DEFAULT_NAME = 'senpai';
export const MAX_NAME = 24;

/** What the terminal font can show: Latin letters, digits, signs and half-width katakana. */
const UNUSABLE = /[^\x20-\x7e\uff66-\uff9f]/gu;

/**
 * The performer's name in the visuals. The texts are written with "senpai", and `rename` puts
 * the chosen name in its place with matching capitals.
 */
export class StageName {
  /** @param {string} typed accents are dropped; an empty name means the default */
  constructor(typed = '') {
    const plain = String(typed ?? '').normalize('NFD').replace(/\p{M}/gu, '');
    const clean = plain.replace(UNUSABLE, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
    /** False when characters had to be left out. */
    this.complete = !plain.match(UNUSABLE);
    this.text = clean || DEFAULT_NAME;
    this.user = this.text.toLowerCase().replaceAll(' ', '-');
    this.upper = this.text.toUpperCase();
    const joined = this.text.replaceAll(' ', '');
    this.title = joined[0].toUpperCase() + joined.slice(1);
    this.isDefault = this.user === DEFAULT_NAME;
  }

  /** User name as process lists show it: cut to eight characters. */
  get shortUser() {
    return this.user.length > 8 ? `${this.user.slice(0, 7)}+` : this.user;
  }

  rename = (text) => {
    if (this.isDefault) return text;
    return text.replace(/senpai|ｾﾝﾊﾟｲ/gi, (found) => {
      if (found === 'Senpai') return this.title;
      return found === found.toLowerCase() && found !== 'ｾﾝﾊﾟｲ' ? this.user : this.upper;
    });
  };
}
