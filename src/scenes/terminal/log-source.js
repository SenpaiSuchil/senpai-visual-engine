import { accent, alert, bold, dim } from './ansi.js';

const UNITS = ['systemd-udevd', 'dbus-broker', 'pipewire', 'NetworkManager', 'sshd', 'cron', 'polkitd', 'senpai-core', 'visuald', 'bluetoothd', 'rtkit-daemon', 'kwin_wayland'];
const DEVICES = ['nvme0n1', 'eth0', 'wlan0', 'usb 3-2', 'usb 1-7', 'card0', 'hda-intel 0000:0b:00.4', 'i2c-3'];
const KANA = ['ｶｲｾｷ', 'ｼﾝｺﾞｳ', 'ｵﾝｷｮｳ', 'ｴｲｿﾞｳ', 'ｾﾂｿﾞｸ', 'ﾎﾞｳｿｳ'];

const hex = (rng, digits) => Array.from({ length: digits }, () => rng.int(0, 15).toString(16)).join('');
const pid = (rng) => rng.int(300, 32000);

const TEMPLATES = [
  [9, (r) => `${bold('[  OK  ]')} Started ${r.pick(UNITS)}.service ${dim(`pid=${pid(r)}`)}`],
  [6, (r) => `${accent(`${r.pick(UNITS)}[${pid(r)}]:`)} buffer ${hex(r, 4)} remapped to 0x${hex(r, 8)}`],
  [6, (r) => `${dim('kernel:')} ${r.pick(DEVICES)}: link state 0x${hex(r, 2)}, queue depth ${r.int(1, 256)}`],
  [5, (r) => `${dim('kernel:')} mm: reclaimed ${r.int(12, 9000)} pages from zone ${r.pick(['DMA32', 'Normal', 'Movable'])}`],
  [5, (r) => `${accent('visuald:')} frame ${hex(r, 6)} presented, drift ${r.range(-0.9, 0.9).toFixed(3)} ms`],
  [4, (r) => `${dim('audit:')} type=${r.int(1100, 1700)} uid=${r.pick([0, 1000, 65534])} res=success`],
  [3, (r) => {
    const n = r.int(2, 26);
    return `${accent(r.pick(KANA))} ${bold('█'.repeat(n))}${dim('░'.repeat(26 - n))} ${Math.round((n / 26) * 100)}%`;
  }],
  [2, (r) => dim(Array.from({ length: 8 }, () => hex(r, 8)).join(' '))],
];
const EVENTS = [
  (r) => `${alert('[ WARN ]')} ${r.pick(DEVICES)}: unexpected signal on channel ${r.int(1, 16)}`,
  (r) => `${alert('[FAILED]')} Failed to start ${r.pick(['reality', 'silence', 'daylight', 'sleep'])}.target`,
  (r) => `${alert('kernel: BUG:')} soft lockup, CPU#${r.int(0, 7)} stuck in the groove for ${r.int(8, 64)} bars`,
  (r) => `${alert('audiod:')} transient at 0x${hex(r, 8)}, ${bold('ｷｬｯﾁ')} depth ${r.int(3, 12)} dB`,
];
const TOTAL = TEMPLATES.reduce((sum, [weight]) => sum + weight, 0);

const stamp = (time) => dim(`[${time.toFixed(6).padStart(12)}]`);

export function logLine(rng, time) {
  if (rng.chance(0.04)) return eventLine(rng, time);
  let roll = rng.next() * TOTAL;
  const [, make] = TEMPLATES.find(([weight]) => (roll -= weight) < 0) ?? TEMPLATES[0];
  return `${stamp(time)} ${make(rng)}`;
}

export const eventLine = (rng, time) => `${stamp(time)} ${rng.pick(EVENTS)(rng)}`;

export function bootLines(rng) {
  const lines = [
    dim('SENPAI BIOS v7.27  (C) 2089 ﾋﾞｼﾞｭｱﾙ ｶｲﾊﾂ'),
    dim('POST ................................ ') + bold('OK'),
    '',
    `Loading ${bold('Linux 6.66.6-senpai')} ...`,
    'Loading initial ramdisk ...',
  ];
  let t = 0;
  const say = (text) => lines.push(`${stamp((t += rng.range(0.001, 0.12)))} ${text}`);
  say(`Linux version 6.66.6-senpai (root@visuals) ${dim('#1 SMP PREEMPT_RT')}`);
  say('Command line: root=/dev/nvme0n1p2 rw quiet=never rave=1');
  say('x86/fpu: Supporting XSAVE feature 0x200: glyph registers');
  say(`Memory: ${rng.int(30000000, 32000000)}K/33554432K available`);
  for (let i = 0; i < 8; i++) say(`smpboot: CPU${i} ${bold('online')}, ${rng.range(4.2, 5.6).toFixed(2)} GHz`);
  for (let i = 0; i < 9; i++) say(`${rng.pick(DEVICES)}: registered at 0x${hex(rng, 8)}`);
  say(`EXT4-fs (nvme0n1p2): mounted ${dim(`${hex(rng, 8)}-${hex(rng, 4)}`)}`);
  say(`${accent('systemd[1]:')} Welcome to ${bold('SenpaiOS')}`);
  for (const unit of UNITS) lines.push(`${bold('[  OK  ]')} Started ${unit}.service`);
  lines.push(`${bold('[  OK  ]')} Reached target ${accent('visuals.target')}`, '');
  return lines;
}
