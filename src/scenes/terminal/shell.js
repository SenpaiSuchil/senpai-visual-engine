import { accent, bold } from './ansi.js';
import { SYSTEM } from './commands/system.js';
import { HIDDEN } from './commands/hidden.js';
import { bootLines, eventLine, logLine } from './log-source.js';
import { ScreenBuffer } from './screen-buffer.js';
import { formatSeed } from '../../core/rng.js';

const COMMANDS = new Map([...Object.entries(SYSTEM), ...Object.entries(HIDDEN)]);
const MAX_INPUT = 200;
const OUTPUT_LINES_PER_SECOND = 70;
const BOOT_LINES_PER_SECOND = 26;

/**
 * Simulated shell: a string goes in, coloured lines come out. Commands only receive the `io`
 * object built in #io, so they have no route to the browser, the network or the host.
 */
export class Shell {
  constructor({ rng, sim, stageName, seed, cols, rows, boot, onBurst }) {
    Object.assign(this, { rng, sim, stageName, seed, onBurst });
    this.time = 0;
    this.input = '';
    this.history = [];
    this.recall = 0;
    this.queue = [];
    this.queueDebt = 0;
    this.program = null;
    this.resize(cols, rows);
    this.booting = false;
    if (boot) this.reboot();
  }

  resize(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.buffer = new ScreenBuffer(cols, rows);
  }

  get ready() {
    return !this.program && !this.queue.length;
  }

  /** Everything the machine says passes through here or writeLog, which put in the stage name. */
  print = (text) => {
    this.queue.push(this.stageName.rename(String(text)));
  };

  /** Log output skips the print queue, because its pace is a scene parameter. */
  writeLog(event = false) {
    this.buffer.push(this.stageName.rename((event ? eventLine : logLine)(this.rng, this.sim.uptime)), this.time, true);
  }

  reboot() {
    this.buffer.clear();
    this.program = null;
    this.booting = true;
    this.queue = bootLines(this.rng).map(this.stageName.rename);
    this.print(`Type ${accent('help')} for commands.`);
  }

  step(dt, params) {
    this.time += dt;
    if (this.queue.length) {
      this.queueDebt += dt * (this.booting ? BOOT_LINES_PER_SECOND : OUTPUT_LINES_PER_SECOND);
      while (this.queueDebt >= 1 && this.queue.length) {
        this.queueDebt--;
        this.buffer.push(this.queue.shift(), this.time);
      }
      if (this.queue.length) return;
      this.booting = false;
      this.queueDebt = 0;
    }
    if (!this.program) return;
    this.program.step(dt, this, params);
    if (this.program?.finished) this.interrupt();
  }

  interrupt() {
    this.program?.end?.(this);
    this.program = null;
    this.queue.length = this.booting ? 0 : this.queue.length;
    this.booting = false;
  }

  key({ key, ctrl }) {
    if (ctrl) {
      const letter = key.toLowerCase();
      if (letter === 'c') {
        if (this.ready) this.buffer.push(`${this.prompt()}${this.input}^C`, this.time);
        else this.buffer.push('^C', this.time);
        this.input = '';
        this.queue.length = 0;
        this.interrupt();
      } else if (letter === 'l') this.buffer.clear();
      return;
    }
    if (this.booting) this.interrupt();
    if (this.program) {
      if (this.program.key?.(key)) this.interrupt();
      return;
    }
    if (key === 'Enter') return this.submit();
    if (key === 'Backspace') this.input = [...this.input].slice(0, -1).join('');
    else if (key === 'ArrowUp' || key === 'ArrowDown') this.#recall(key === 'ArrowUp' ? -1 : 1);
    else if (key === 'Tab') this.#complete();
    else if ([...key].length === 1 && this.input.length < MAX_INPUT) this.input += key;
  }

  prompt() {
    return `${accent(this.stageName.user)}@${accent('visuals')}:${bold('~')}$ `;
  }

  submit() {
    const line = this.input.trim();
    this.buffer.push(`${this.prompt()}${this.input}`, this.time);
    this.input = '';
    if (!line) return;
    this.history.push(line);
    if (this.history.length > 100) this.history.shift();
    this.recall = this.history.length;
    this.exec(line);
  }

  exec = (line) => {
    if (line.replace(/\s/g, '') === ':(){:|:&};:') return this.print('Forked. Then the children formed a band.');
    const [name, ...args] = line.trim().split(/\s+/);
    const { user, rename } = this.stageName;
    const command = COMMANDS.get(name.toLowerCase()) ?? (name.toLowerCase() === user ? COMMANDS.get('senpai') : undefined);
    if (!command) return this.print(`ssh: ${name}: command not found`);
    command(this.#io(args.map(rename), rename(line.trim().slice(name.length).trim())));
  };

  #io(args, rest) {
    return {
      args,
      rest,
      print: this.print,
      exec: this.exec,
      rng: this.rng,
      sim: this.sim,
      cols: this.cols,
      seedText: formatSeed(this.seed),
      history: this.history,
      log: (rng) => logLine(rng, this.sim.uptime),
      run: (program) => (this.program = program),
      clear: () => this.buffer.clear(),
      reboot: () => this.reboot(),
      burst: (strength) => this.onBurst(strength),
    };
  }

  #recall(direction) {
    if (!this.history.length) return;
    this.recall = Math.max(0, Math.min(this.history.length, this.recall + direction));
    this.input = this.history[this.recall] ?? '';
  }

  /** Completes listed commands only, so Tab does not give the hidden ones away. */
  #complete() {
    if (!this.input || this.input.includes(' ')) return;
    const matches = Object.keys(SYSTEM).filter((name) => name.startsWith(this.input));
    if (matches.length === 1) this.input = `${matches[0]} `;
    else if (matches.length) {
      this.buffer.push(`${this.prompt()}${this.input}`, this.time);
      this.print(matches.join('  '));
    }
  }
}
