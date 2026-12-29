const FOLDER = 'recordings';
const KEEP_MS = 10 * 60 * 1000;

/**
 * Where a recording goes while it runs. Normally a private file of this site on disk, so its
 * length does not depend on memory. Both kinds have write, patch, finish and discard.
 */
export async function openSink(name, type) {
  try {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle(FOLDER, { create: true });
    await removeOld(folder);
    const handle = await folder.getFileHandle(name, { create: true });
    return new DiskSink(folder, handle, await handle.createWritable());
  } catch (error) {
    console.warn('[export] no disk storage here, recording in memory:', error);
    return new MemorySink(type);
  }
}

/** The finished file stays a while, because the browser is still copying it to Downloads. */
async function removeOld(folder) {
  for await (const [name, handle] of folder.entries()) {
    try {
      const { lastModified } = await handle.getFile();
      if (Date.now() - lastModified > KEEP_MS) await folder.removeEntry(name);
    } catch { /* another tab is writing it */ }
  }
}

class DiskSink {
  kind = 'disk';

  constructor(folder, handle, writable) {
    Object.assign(this, { folder, handle, writable });
  }

  write(data) {
    return this.writable.write(data);
  }

  patch(position, data) {
    return this.writable.write({ type: 'write', position, data });
  }

  async finish() {
    await this.writable.close();
    return this.handle.getFile();
  }

  async discard() {
    await this.writable.abort().catch(() => {});
    await this.folder.removeEntry(this.handle.name).catch(() => {});
  }
}

export class MemorySink {
  kind = 'memory';
  parts = [];

  constructor(type) {
    this.type = type;
  }

  async write(data) {
    this.parts.push(data);
  }

  /** Only positions in the first piece, which is kept as bytes. */
  async patch(position, data) {
    this.parts[0].set(data, position);
  }

  async finish() {
    return new Blob(this.parts, { type: this.type });
  }

  async discard() {
    this.parts = [];
  }
}
