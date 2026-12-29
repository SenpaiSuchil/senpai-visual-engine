import { accent, alert, bold, dim } from '../ansi.js';

/** The whole simulated home directory. */
export const FILES = {
  'manifesto.txt': [
    bold('// ｾﾝｹﾞﾝ'),
    'The machine does not play the picture back.',
    'The machine decides the picture, every frame, and forgets it.',
    'Noise is material. Error is a brush.',
  ],
  'setlist.md': ['01  warmup, 126 bpm', '02  concrete, 134 bpm', '03  ｿｳｵﾝ, 148 bpm', `04  ${accent('(the last track has no kick)')}`],
  'dream.py': [dim('# do not run while awake'), 'while asleep:', '    signal = listen()', '    draw(signal)'],
  'start.sh': [dim('#!/bin/ssh'), 'exec visuald --realtime --no-loops'],
  '.secret': [alert('ACCESS LOGGED'), `The word you want is ${bold('yume')}.`, dim('Other doors: rave, sl, cowsay, hack, fortune, coffee')],
};
