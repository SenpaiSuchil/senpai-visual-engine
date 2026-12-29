import { accent, alert, bold, cycle, dim } from '../ansi.js';
import { Matrix } from '../programs/matrix.js';
import { Train } from '../programs/train.js';
import { Rave } from '../programs/rave.js';

const FORTUNES = [
  'A pixel out of place is a decision nobody has defended yet.',
  'You will soon meet a tall, dark process. Do not kill it.',
  'The buffer is half full. The other half is noise.',
  'Today is a good day to clear your cache.',
  'ｻｲｺｳ ﾉ ｴﾗｰ ﾊ ﾏﾀﾞ ﾃﾞﾃｲﾅｲ',
];

/** Not listed by help. `cat .secret` hints at some of them. */
export const HIDDEN = {
  sudo({ print, rest, exec }) {
    if (/sandwich/.test(rest)) return print('Okay.');
    if (/^rm\b/.test(rest)) return exec(rest);
    print(`${alert('[sudo]')} senpai is not in the sudoers file. This incident will be sampled and looped.`);
  },
  make: ({ print, rest }) => print(/sandwich/.test(rest) ? 'What? Make it yourself.' : 'make: *** No rule to make target. Improvise.'),
  rm({ print, rest, burst, rng }) {
    if (!/-\w*r/.test(rest) || !/(^|\s)[/~*]/.test(rest)) return print('rm: nothing here wants to be removed');
    for (const dir of ['bin', 'boot', 'dev', 'etc', 'home', 'lib', 'usr', 'var']) {
      print(`removed ${alert(`/${dir}`)} ${dim('#'.repeat(rng.int(6, 40)))}`);
    }
    burst(1);
    print('');
    print(bold('Nothing was deleted.') + ' This terminal has no disk.');
  },
  yume({ print, burst }) {
    burst(0.7);
    for (const line of ['▄   ▄ ▄   ▄ ▄   ▄ ▄▄▄▄▄', '▀▄ ▄▀ █   █ █▀▄▀█ █▄▄  ', '  █   █   █ █   █ █    ', '  ▀    ▀▀▀  ▀   ▀ ▀▀▀▀▀']) print(cycle(line));
    print(dim('You are inside it already.'));
  },
  senpai({ print }) {
    print(cycle('SENPAI NOTICED YOU'));
    print(accent('  (o_o)7'));
  },
  rave: ({ run }) => run(new Rave()),
  sl: ({ run }) => run(new Train()),
  hack({ print, rng }) {
    for (let i = 0; i < 24; i++) print(accent(Array.from({ length: 10 }, () => rng.int(0, 0xffff).toString(16).padStart(4, '0')).join(' ')));
    print(`${bold('ACCESS GRANTED')} to something you already owned`);
  },
  cowsay({ print, rest }) {
    const text = (rest || 'ﾓｰ').slice(0, 50);
    const edge = '─'.repeat([...text].length + 2);
    print(`┌${edge}┐`);
    print(`│ ${bold(text)} │`);
    print(`└${edge}┘`);
    for (const line of ['    \\   ^__^', '     \\  (oo)\\_______', '        (__)\\  # #  )\\/\\', '            ||----w |', '            ||     ||']) print(line);
  },
  fortune: ({ print, rng }) => print(rng.pick(FORTUNES)),
  coffee({ print }) {
    ['   ( (', '    ) )', '  ┌────┐', '  │████│┐', '  │████││', '  └────┘┘'].forEach((l) => print(accent(l)));
    print("418 I'm a teapot");
  },
  vim: ({ print }) => print('You are in. Nobody has found the way out.'),
  emacs: ({ print }) => print('emacs: still loading, started in 1985'),
  exit: ({ print }) => print('There is no outside.'),
  logout: ({ print }) => print('There is no outside.'),
  wake: ({ print, run }) => {
    print('Wake up, senpai...');
    run(new Matrix());
  },
  xyzzy: ({ print }) => print('A hollow voice says "ﾌｰﾙ".'),
};
