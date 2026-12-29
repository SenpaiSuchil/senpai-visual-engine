import { accent, alert, bold, dim, inverse, pad } from '../ansi.js';
import { bootLines } from '../log-source.js';
import { MIKU } from '../miku.js';
import { FILES } from './files.js';
import { Htop } from '../programs/htop.js';
import { Journal } from '../programs/journal.js';
import { Matrix } from '../programs/matrix.js';
import { Ping } from '../programs/ping.js';

const FACTS_WIDTH = 38;
const GAP = 3;

function fetchInfo({ print, sim, seedText, cols }) {
  const { memory } = sim;
  const facts = [
    `${accent('senpai')}@${accent('visuals')}`, dim('─'.repeat(24)),
    ['OS', 'SenpaiOS 89.12 x86_64'], ['Kernel', '6.66.6-senpai'], ['Uptime', sim.uptimeText()], ['Shell', 'ssh 3.1 (senpai shell)'],
    ['Display', '1920x1080 @ phosphor'], ['WM', 'none, only signal'], ['CPU', 'ｾﾝﾊﾟｲ Z80000 (8) @ 5.60 GHz'], ['GPU', 'glyph rasterizer'],
    ['Memory', `${memory.used.toFixed(2)} GiB / ${memory.total} GiB`], ['Seed', seedText],
  ].map((f) => (Array.isArray(f) ? `${bold(f[0])}: ${f[1]}` : f));
  const swatches = [dim, (t) => t, bold, accent, alert, inverse].map((c) => c('███')).join('');
  const info = [...facts, '', swatches];
  const beside = MIKU.find(({ width }) => cols >= width + GAP + FACTS_WIDTH);
  if (beside) {
    const top = Math.floor((beside.lines.length - info.length) / 2);
    beside.lines.forEach((line, n) => print(`${pad(line, beside.width + GAP)}${info[n - top] ?? ''}`));
  } else for (const line of [...MIKU.at(-1).lines, '', ...info]) print(line);
  print('');
}

const HELP = [
  ['neofetch, fastfetch', 'system summary'], ['htop', 'process monitor (q quits)'], ['matrix', 'falling code (q quits)'],
  ['journalctl -f', 'follow the journal (Ctrl+C stops)'], ['dmesg', 'kernel ring buffer'], ['uname -a', 'kernel version'],
  ['ip a', 'network interfaces'], ['ps, free, df, uptime', 'machine state'], ['ls, cat, cd, pwd', 'look around'],
  ['ping HOST', 'send packets nowhere'], ['systemctl', 'unit states'], ['echo, date, whoami, id', 'the usual'],
  ['history, clear, reboot', 'session'],
];

/** Every command is a function of (args, io) that prints text. None of them can reach the host. */
export const SYSTEM = {
  help({ print }) {
    print(bold('Available commands'));
    for (const [name, about] of HELP) print(`  ${accent(pad(name, 26))}${about}`);
    print(dim('Some commands are not listed. Tab completes, up and down recall.'));
  },
  neofetch: fetchInfo,
  fastfetch: fetchInfo,
  htop: ({ run }) => run(new Htop()),
  top: ({ run }) => run(new Htop()),
  matrix: ({ run }) => run(new Matrix()),
  cmatrix: ({ run }) => run(new Matrix()),
  uname({ print, args }) {
    print(args.includes('-a') ? 'Linux visuals 6.66.6-senpai #1 SMP PREEMPT_RT Sat Dec 31 23:59:59 JST 2089 x86_64 GNU/Linux' : args.includes('-r') ? '6.66.6-senpai' : 'Linux');
  },
  ip({ print, args, sim }) {
    if (!['a', 'addr', 'address'].includes(args[0])) return print('Usage: ip a');
    const show = (n, name, flags, mac, inet) => {
      print(`${n}: ${accent(name)}: <${flags}> mtu ${n === 1 ? 65536 : 1500} state ${bold('UP')}`);
      print(dim(`    link/${n === 1 ? 'loopback' : 'ether'} ${mac}`));
      print(`    inet ${bold(inet)} scope ${n === 1 ? 'host' : 'global'} ${name}`);
    };
    show(1, 'lo', 'LOOPBACK,UP', '00:00:00:00:00:00', '127.0.0.1/8');
    show(2, 'eth0', 'BROADCAST,MULTICAST,UP', '02:5e:9a:1f:00:07', '192.0.2.27/24');
    show(3, 'wired0', 'POINTOPOINT,NOARP,UP', '02:4c:41:49:4e:00', '198.51.100.1/32');
    print(dim(`    rx ${sim.net.total.toFixed(1)} GiB`));
  },
  dmesg({ print, rng }) {
    bootLines(rng).slice(5).forEach((line) => print(line));
  },
  journalctl({ print, args, run, rng, log }) {
    if (args.includes('-f')) return run(new Journal());
    for (let i = 0; i < 20; i++) print(log(rng));
    print(dim('Use journalctl -f to follow.'));
  },
  ps({ print, sim }) {
    print(inverse(pad('  PID USER     %CPU  %MEM COMMAND', 56)));
    for (const p of sim.processes.slice(0, 16)) print(`${String(p.pid).padStart(5)} ${p.user.padEnd(8)}${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(5)} ${accent(p.command)}`);
  },
  free({ print, sim: { memory: m } }) {
    print(dim('          total      used      free'));
    print(`Mem:  ${[m.total, m.used, m.total - m.used].map((v) => `${v.toFixed(1)}Gi`.padStart(10)).join('')}`);
    print(`Swap: ${[m.swapTotal, m.swap, m.swapTotal - m.swap].map((v) => `${v.toFixed(1)}Gi`.padStart(10)).join('')}`);
  },
  df({ print }) {
    print(dim('Filesystem        Size  Used Avail Use% Mounted on'));
    print('/dev/nvme0n1p2    1.8T  1.7T   94G  95% /');
    print('tmpfs              16G   66M   16G   1% /dev/shm');
    print(`/dev/dream         ${accent('???')}   ???   ???  ???  /mnt/yume`);
  },
  uptime({ print, sim }) {
    print(` up ${sim.uptimeText()}, 1 user, load average: ${sim.load.toFixed(2)}, ${(sim.load * 0.9).toFixed(2)}, ${(sim.load * 0.8).toFixed(2)}`);
  },
  whoami: ({ print }) => print('senpai'),
  id: ({ print }) => print('uid=1000(senpai) gid=1000(senpai) groups=1000(senpai),27(sudo),89(rave)'),
  hostname: ({ print }) => print('visuals'),
  pwd: ({ print }) => print('/home/senpai'),
  date({ print, sim }) {
    print(new Date(Date.UTC(2089, 11, 31, 14) + Math.floor(sim.uptime) * 1000).toUTCString().replace('GMT', 'UTC'));
  },
  echo: ({ print, rest }) => print(rest.replace(/^(["'])(.*)\1$/, '$2')),
  ls({ print, args }) {
    const all = args.some((a) => /^-\w*a/.test(a));
    const names = Object.keys(FILES).filter((n) => all || !n.startsWith('.'));
    print(names.map((n) => (n.endsWith('.sh') ? accent(n) : n)).join('  '));
  },
  cd: ({ print, args }) => args[0] && args[0] !== '~' && print(`cd: ${args[0]}: the way is blocked by a paper wall`),
  cat({ print, args }) {
    if (!args.length) return print('cat: name a file. Try ls -a');
    for (const name of args) {
      if (Object.hasOwn(FILES, name)) FILES[name].forEach((line) => print(line));
      else print(`cat: ${name}: No such file or directory`);
    }
  },
  ping: ({ print, args, run }) => (args[0] ? run(new Ping(args[0].slice(0, 60))) : print('ping: name a host')),
  systemctl({ print, rng }) {
    for (const unit of ['pipewire', 'visuald', 'glyphcached', 'sshd', 'reality', 'sleep']) {
      const down = ['reality', 'sleep'].includes(unit);
      print(`${down ? alert('x') : bold('*')} ${pad(`${unit}.service`, 24)}${down ? alert('failed') : bold('active')} ${dim(`since ${rng.int(1, 40)}h ago`)}`);
    }
  },
  history: ({ print, history }) => history.forEach((line, i) => print(`${String(i + 1).padStart(4)}  ${line}`)),
  clear: ({ clear }) => clear(),
  reboot: ({ reboot }) => reboot(),
};
