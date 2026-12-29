import { StageName } from '../src/core/stage-name.js';
import { equal, ok, run, setup, test } from './harness.js';

/** Types a line, runs until its output settles and returns the visible text. */
async function terminal(name) {
  const { GLYPHS } = await import('../src/render/charset.js');
  const env = setup();
  if (name) env.scenes.setStageName(name);
  env.scenes.activate('terminal');
  env.scenes.slot.params.set('cell', 14);
  env.scenes.setFocus(true);
  run(env, 0.1, 30);
  const text = () => {
    const { buffer } = env.scenes.instance.shell;
    return Array.from({ length: buffer.count }, (_, r) => [...buffer.at(r).glyph].map((g) => GLYPHS[g]).join('').trimEnd()).join('\n');
  };
  const type = (line, seconds = 1.5) => {
    env.scenes.sendKey({ key: 'l', ctrl: true });
    for (const key of line) env.scenes.sendKey({ key });
    env.scenes.sendKey({ key: 'Enter' });
    run(env, seconds, 30);
    ok(env.scenes.instance, `scene stopped after "${line}"`);
    return text();
  };
  const screen = () => [...env.scenes.instance.grid.glyph].map((g) => GLYPHS[g]).join('');
  return { env, type, text, screen, shell: () => env.scenes.instance.shell };
}

export async function terminalTests() {
  const t = await terminal();
  const expected = {
    help: 'journalctl -f', neofetch: 'SenpaiOS', fastfetch: 'Kernel: 6.66.6-senpai', 'uname -a': 'GNU/Linux', 'ip a': 'inet 127.0.0.1/8',
    dmesg: 'smpboot: CPU7', ps: 'COMMAND', free: 'Swap:', df: '/mnt/yume', uptime: 'load average', whoami: 'senpai', 'ls -a': '.secret',
    'cat .secret': 'yume', 'cat nope': 'No such file', 'echo "hola senpai"': 'hola senpai', history: 'whoami', systemctl: 'reality.service',
    'sudo rm -rf /': 'Nothing was deleted', yume: 'inside it already', hack: 'ACCESS GRANTED', cowsay: '^__^', coffee: '418', fortune: '.',
    nonsense: 'command not found', constructor: 'command not found', __proto__: 'command not found', ':(){ :|:& };:': 'band',
  };
  for (const [line, wanted] of Object.entries(expected)) {
    await test(`terminal: "${line}"`, () => {
      const out = t.type(line);
      ok(out.includes(wanted), `output lacks "${wanted}":\n${out}`);
      ok(t.shell().ready, 'prompt did not come back');
    });
  }
  for (const line of ['htop', 'matrix', 'rave']) {
    await test(`terminal: "${line}" fills the pane and q leaves it`, () => {
      t.type(line);
      ok(t.shell().program?.fullscreen, 'program is not running');
      t.env.scenes.sendKey({ key: 'q' });
      ok(t.shell().ready, 'q did not quit');
    });
  }
  await test('terminal: "journalctl -f" streams until Ctrl+C', () => {
    t.type('journalctl -f');
    const before = t.shell().buffer.serial;
    run(t.env, 1, 30);
    ok(t.shell().buffer.serial > before, 'no new lines');
    t.env.scenes.sendKey({ key: 'c', ctrl: true });
    ok(t.shell().ready, 'Ctrl+C did not stop it');
  });
  await test('terminal: "sl" ends by itself', () => {
    t.type('sl', 9);
    ok(t.shell().ready, 'still running');
  });
  await test('terminal: tab completes, arrow up recalls, long input is capped', () => {
    for (const key of 'fast') t.env.scenes.sendKey({ key });
    t.env.scenes.sendKey({ key: 'Tab' });
    equal(t.shell().input, 'fastfetch ');
    t.env.scenes.sendKey({ key: 'ArrowUp' });
    equal(t.shell().input, 'sl');
    for (let i = 0; i < 500; i++) t.env.scenes.sendKey({ key: 'a' });
    ok(t.shell().input.length <= 200, 'input grew without limit');
    t.env.scenes.sendKey({ key: 'c', ctrl: true });
  });
  await test('terminal: resizing during a full-pane program is safe', () => {
    t.type('matrix');
    t.env.scenes.slot.params.set('cell', 30);
    run(t.env, 0.5, 30);
    t.env.scenes.slot.params.set('panels', false);
    run(t.env, 0.5, 30);
    ok(t.env.scenes.instance, 'scene stopped');
  });
  await test('stage name: capitals, spaces, accents and unusable characters', () => {
    const parts = (typed) => {
      const n = new StageName(typed);
      return [n.user, n.upper, n.title, n.shortUser, n.complete];
    };
    equal(parts('megumi'), ['megumi', 'MEGUMI', 'Megumi', 'megumi', true]);
    equal(parts('  DJ  Núñez '), ['dj-nunez', 'DJ NUNEZ', 'DJNunez', 'dj-nunez', true]);
    equal(parts('めぐみ'), ['senpai', 'SENPAI', 'Senpai', 'senpai', false]);
    equal(parts(''), ['senpai', 'SENPAI', 'Senpai', 'senpai', true]);
    equal(new StageName('$&x').rename('SENPAI senpai SenpaiOS'), '$&X $&x $&xOS');
  });
  await test('stage name: "megumi" replaces every senpai in the terminal', async () => {
    const m = await terminal('megumi');
    const clean = (what, out) => ok(!/senpai|ｾﾝﾊﾟｲ/i.test(out), `${what} still says senpai:\n${out}`);
    const wanted = { whoami: 'megumi', pwd: '/home/megumi', neofetch: 'MegumiOS', 'uname -r': '6.66.6-megumi', id: '1000(megumi)', ps: 'megumi', dmesg: 'MegumiOS', 'sudo ls': 'megumi is not in the sudoers', megumi: 'MEGUMI NOTICED YOU', 'cowsay senpai': '│ megumi │' };
    for (const [line, part] of Object.entries(wanted)) {
      const out = m.type(line, 2);
      ok(out.includes(part), `${line} lacks "${part}":\n${out}`);
      clean(line, out.replace(`$ ${line}`, '$')); // what a person types stays as typed
    }
    for (const line of ['journalctl', 'reboot', 'htop', 'wake']) {
      m.type(line, 3);
      clean(line, m.text() + m.screen());
      m.env.scenes.sendKey({ key: 'c', ctrl: true });
    }
    run(m.env, 0.1, 30);
    ok(m.screen().includes('MEGUMI//VISUALS'), 'header was not renamed');
  });
  await test('stage name: changing it restarts the terminal at once and an empty one goes back', async () => {
    const m = await terminal();
    const before = m.env.scenes.instance;
    m.env.scenes.setStageName('megumi');
    ok(m.env.scenes.instance !== before, 'was not restarted');
    ok(m.type('whoami').includes('megumi'), 'not renamed');
    m.env.scenes.setStageName('');
    ok(m.type('whoami').includes('senpai'), 'did not go back');
  });
  await test('neofetch: the portrait fits every pane without wrapping', async () => {
    const m = await terminal();
    for (const cell of [12, 14, 19, 24, 30, 40]) {
      m.env.scenes.slot.params.set('cell', cell);
      run(m.env, 0.1, 30);
      const { serial } = m.shell().buffer;
      m.type('neofetch', 2);
      const lines = m.shell().buffer.serial - serial;
      ok([33, 17, 32].includes(lines), `${lines} lines at size ${cell}`);
      ok(m.env.scenes.instance, 'scene stopped');
    }
  });
  await test('terminal: autopilot survives four minutes', () => {
    const env = setup();
    env.scenes.activate('terminal');
    env.scenes.setSeed(77);
    run(env, 240, 10, false);
    ok(env.scenes.instance.shell.history.length > 5, `only ran ${env.scenes.instance.shell.history.length} commands`);
  });
}
