import { accent, dim } from '../ansi.js';

export class Ping {
  wait = 0;
  seq = 0;

  constructor(host) {
    this.host = host;
  }

  step(dt, term) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.5;
    this.seq++;
    term.print(term.rng.chance(0.12)
      ? dim(`no answer yet from ${this.host}`)
      : `64 bytes from ${accent(this.host)}: icmp_seq=${this.seq} ttl=89 time=${term.rng.range(0.2, 48).toFixed(1)} ms`);
  }

  end(term) {
    term.print(dim(`${this.seq} packets imagined, 0 packets sent`));
  }
}
