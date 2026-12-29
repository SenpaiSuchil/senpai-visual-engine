const PROCESSES = [
  ['root', 'systemd'], ['root', 'kworker/u32:3'], ['root', 'sshd: /usr/bin/sshd -D'], ['senpai', 'visuald --realtime'],
  ['senpai', 'pipewire'], ['senpai', 'wireplumber'], ['senpai', 'glyphcached'], ['senpai', 'nvim manifesto.txt'],
  ['senpai', 'ffmpeg -i /dev/void'], ['root', 'irq/98-nvidia'], ['senpai', 'python3 dream.py'], ['senpai', 'zsh'],
  ['root', 'NetworkManager'], ['nobody', '???'], ['senpai', 'sc3-plugins'], ['senpai', 'btop'],
  ['root', 'udisksd'], ['senpai', 'cargo build --release'], ['senpai', 'mpv lain_layer01.mkv'], ['root', 'jbd2/nvme0n1p2'],
];
const BANDS = ['sub', 'bass', 'mid', 'highMid', 'high'];
export const NET_HISTORY = 64;

/** Entirely invented machine state. Nothing here reads the real computer. */
export class SimSystem {
  constructor(rng, stageName) {
    this.rng = rng;
    this.uptime = rng.int(4000, 900000);
    this.cores = new Float32Array(8).fill(0.2);
    this.goals = new Float32Array(8).fill(0.2);
    this.memory = { total: 31.2, used: rng.range(6, 14), swap: rng.range(0, 1.4), swapTotal: 8 };
    this.net = { rx: 0, tx: 0, history: Float32Array.from({ length: NET_HISTORY }, () => rng.next() ** 3), cursor: 0, total: rng.range(2, 90) };
    this.load = 0.8;
    this.nextGoal = 0;
    this.nextSort = 0;
    this.processes = PROCESSES.map(([user, command], i) => ({
      pid: i === 0 ? 1 : rng.int(200, 32000), user: user === 'senpai' ? stageName.shortUser : user, command, cpu: rng.range(0, 9), mem: rng.range(0.1, 6), time: rng.range(0, 4000),
    }));
  }

  step(dt, signal) {
    const { rng, cores, goals, net } = this;
    this.uptime += dt;
    if ((this.nextGoal -= dt) <= 0) {
      this.nextGoal = 0.7;
      for (let i = 0; i < goals.length; i++) goals[i] = rng.next() ** 2;
      this.memory.used = Math.min(29, Math.max(4, this.memory.used + rng.range(-0.5, 0.52)));
    }
    let sum = 0;
    for (let i = 0; i < cores.length; i++) {
      // With audio running, each core also follows one band of the music.
      const goal = Math.min(1, goals[i] * 0.75 + signal[BANDS[i % BANDS.length]] * 0.8);
      cores[i] += (goal - cores[i]) * Math.min(1, dt * 9);
      sum += cores[i];
    }
    this.load += (sum - this.load) * dt * 0.3;

    if ((this.nextSort -= dt) <= 0) {
      this.nextSort = 0.5;
      for (const p of this.processes) {
        p.cpu = Math.max(0, p.cpu * 0.8 + rng.next() ** 4 * 22);
        p.time += p.cpu * 0.01;
      }
      this.processes.sort((a, b) => b.cpu - a.cpu);
      net.rx = rng.next() ** 3 * 90 + signal.level * 60;
      net.tx = rng.next() ** 3 * 30;
      net.total += net.rx / 2048;
      net.history[net.cursor] = Math.min(1, net.rx / 90);
      net.cursor = (net.cursor + 1) % NET_HISTORY;
    }
  }

  uptimeText() {
    const minutes = Math.floor(this.uptime / 60);
    const days = Math.floor(minutes / 1440);
    return `${days ? `${days}d ` : ''}${Math.floor(minutes / 60) % 24}h ${minutes % 60}m`;
  }
}
