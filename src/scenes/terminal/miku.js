import { accent, alert, bold } from './ansi.js';

/** Miku with a can, converted from the owner's line drawing by matching character shapes. */
const LARGE = [
  '                                            \\',
  '                                            / /  ___.__,',
  '                                             /~"`       ``"<,   _>""_',
  '                                            /               )  /     `_',
  '           _.~""``````````",    / (        __"               \\"        \\_',
  '         ,"`     =#"     _./\\  / /         /                 )          \\',
  '        , "~<<...>>>>~""`    \\( /          \\                  \\_        )',
  '      )"                     `=(         ;  (                   \\        (',
  '     )                        (         /   ",          \\        (       (',
  '     |                        (     \\#_      ),    _/``_/\\       \\       (',
  '     (  _.,.__>;~~\\_____     )       "#\\      /\\ _/ _##"  "      )       (',
  '     (    ) )  )  )  ) )     )      ,(#)        \\/  (##)|    (   (       (',
  '     (     ()  )  )  ) )     )     ) (#)            \\#/ |   )   )        |',
  '    ,(     ()  )  |  ) )     |    /                     (   (   )        |',
  ' _>"`` ``"=_|   ( (   (|     |   /        \\_/\\_/    ;) ((  )    (        |',
  ')`          `\\  ()    ||     (  )  (;        __.~"" "  `=`\\(    |        (',
  ' \\__,       _/  (|    )(   ;"\\_ )   |/  ~=""`, /                (        (',
  ' _~   ````````"_((         (  ", (      _(>"````>_             )        )',
  '|              )#         )   .( (>~~~"`          "~._____,    )        |',
  '`=_         __>`          /=/`   |_                        \\   |        (',
  '  _/````"``` `\\             (      "<_                      (  |       )',
  ' /             (            (         ``"~~~~._    _.>~""`` )  )       )',
  ' \\           ,^             (                  `""`          " )       (',
  '  )"""""="""(_             _(                                  )      )',
  ' )            (       _.>"`                      _>~""=__/  )  )     ;\\',
  '  `=._____>~"\\.___.~"`                         ,"           )  )    )\\',
  '                                              ,`          ,~`  )    (',
  '                                             )`          )     )  )_(',
  '                                             (           (      ;/ )(',
  '                                             )          _(      (',
  '                                             /__.>~="```',
];

/** Same layout as the art: f lines, h hair, t logo on the can and blush. */
const LARGE_PARTS = [
  '                                            h',
  '                                            h h  hhhhhhh',
  '                                             hhhh       hhhhh   hhhhh',
  '                                            h               h  h     hh',
  '           fffffffffffffffff    f f        hhh               hh        hh',
  '         fff     fff     ffff  f f         h                 h          h',
  '        f fffffffffffffff    ff f          h                  hh        h',
  '      ff                     fff         f  h                   h        h',
  '     f                        f         f   hh          f        h       h',
  '     f                        f     fff      hh    fffffff       h       h',
  '     f  tttttttttttttttt     f       fff      hh ff ffff  h      h       h',
  '     f    t t  t  t  t t     f      ffff        hf  fffff    h   h       h',
  '     f     tt  t  t  t t     f     f fff            fff f   h   h        h',
  '    ff     ff  t  t  t t     f    f                     h   h   h        h',
  ' fffff ffffff   t t   tt     f   f        ffffff    tt th  h    h        h',
  'ff          ff  tt    tt     f  f  tt        ffffff t  thhhh    h        h',
  ' ffff       ff  tt    tt   ffff f   tt  ffffff f                h        h',
  ' ff   fffffffftttt         f  ff f      ffffffffff             h        h',
  'f              tt         f   ff fffffff          fffffffff    h        h',
  'fff         ffff          ffff   ff                        f   h        h',
  '  ffffffffff ff             f      fff                      f  h       h',
  ' f             f            f         fffffffff    ffffffff f  h       h',
  ' f           ff             f                  ffff          f h       h',
  '  ffffffffffff             ff                                  h      h',
  ' f            f       fffff                      fffffffff  f  h     hh',
  '  ffffffffffffffffffff                         ff           f  h    hh',
  '                                              ff          fff  h    h',
  '                                             ff          f     h  hhh',
  '                                             f           f      hh hh',
  '                                             f          ff      h',
  '                                             fffffffffff',
];

const SMALL = [
  '                     ), __,',
  '                     ,"`   `"(_<`\\_',
  '    _>"`)(``_\\_//    /       )`   `_',
  '   )(`""""``  |/    _\\        ",   |',
  '  )           )  \\_( /( _>;)   )   |',
  '  | "(()`(\\\\  |  _#\\   \\()#; ; )   |',
  '  |__|() ())  | ,``  __  ,_( ( |   )',
  '/`   `\\/) )(  ( ((, /_.>~"">=  (   |',
  ',""""""\\/  ` (`/(,__>="\\_      (   (',
  '".____./     \\" (_       ```"_)    (',
  ')`     |     )    `"~~<__>~""\\)   )',
  ' /""""(    __/          ____ ,)   (',
  ' "~<~~"<>=`           _(   `_/)  (',
  '                     _(     (  _\\(',
  '                      (__../   \\',
];

const SMALL_PARTS = [
  '                     hh hhh',
  '                     hhh   hhhhhhhh',
  '    fffffffffffff    h       hh   hh',
  '   fffffffff  ff    fh        hh   h',
  '  f           f  fff hh ffff   h   h',
  '  f tttttttt  f  fff   hffff h h   h',
  '  ffffft ttt  f fff  ff  tth h h   h',
  'ff   fftt tt  f ttt ffffftthh  h   h',
  'ffffffftt  t ffffffffffff      h   h',
  'ffffffff     ff ff       fffffh    h',
  'ff     f     f    ffffffffffffh   h',
  ' ffffff    fff          ffff fh   h',
  ' ffffffffff           ff   fffh  h',
  '                     ff     f  hhh',
  '                      ffffff   h',
];

const COLOR = { h: accent, f: bold, t: alert };

const paint = (art, parts) => art.map((line, r) => {
  let out = '';
  for (let c = 0; c < line.length; ) {
    const part = parts[r][c];
    let end = c + 1;
    while (end < line.length && parts[r][end] === part) end++;
    const text = line.slice(c, end);
    out += COLOR[part] ? COLOR[part](text) : text;
    c = end;
  }
  return out;
});
const picture = (art, parts) => ({ lines: paint(art, parts), width: Math.max(...art.map((line) => line.length)) });

/** Largest first. */
export const MIKU = [picture(LARGE, LARGE_PARTS), picture(SMALL, SMALL_PARTS)];
