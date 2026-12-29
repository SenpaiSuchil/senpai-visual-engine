/** [command, shortest run, longest run, weight]. Times are seconds a program is left running. */
const ACTS = [
  ['journalctl -f', 16, 34, 9], ['htop', 8, 14, 3], ['matrix', 7, 13, 2], ['fastfetch', 3, 5, 3], ['dmesg', 2, 4, 2],
  ['ip a', 2, 4, 1], ['ps', 3, 4, 1], ['uname -a', 2, 3, 1], ['cat manifesto.txt', 4, 6, 1], ['rave', 6, 11, 2],
  ['hack', 2, 3, 1], ['sl', 6, 6, 1],
];
const TOTAL = ACTS.reduce((sum, act) => sum + act[3], 0);

/** Types commands into the shell while nobody else does, so the scene never sits still. */
export class Autopilot {
  constructor(rng) {
    this.rng = rng;
    this.script = [ACTS[3], ACTS[0]];
    this.wait = 0.6;
    this.typing = '';
    this.running = false;
  }

  step(dt, shell) {
    if (shell.booting || shell.queue.length || (this.wait -= dt) > 0) return;
    if (shell.program) {
      shell.interrupt();
      this.wait = 0.5;
    } else if (this.typing) {
      shell.key({ key: this.typing[0] });
      this.typing = this.typing.slice(1);
      this.wait = this.typing ? this.rng.range(0.03, 0.13) : 0.25;
      this.running = !this.typing;
    } else if (this.running) {
      this.running = false;
      shell.submit();
      this.wait = this.hold;
    } else {
      const [command, shortest, longest] = this.script.shift() ?? this.#pick();
      shell.input = '';
      this.typing = command;
      this.hold = this.rng.range(shortest, longest);
    }
  }

  #pick() {
    let roll = this.rng.next() * TOTAL;
    return ACTS.find((act) => (roll -= act[3]) < 0) ?? ACTS[0];
  }
}
