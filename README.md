# SENPAI VISUAL ENGINE

SVE for short: a generative visual engine that runs locally in the browser. Everything on screen is computed in
real time; there are no video loops, dependencies, build steps or network requests.

**Status: all 8 milestones are done.** See [docs/PLAN.md](docs/PLAN.md) for the architecture.

## Run

Needs Python 3 and a current desktop browser. There is nothing to install or build.

**Windows**: double-click `start.bat`, or run:

    python serve.py --open

**Linux**: in the project folder, run:

    python3 serve.py --open

Most distributions include Python 3. The visuals use Japanese text, so install a Japanese font if
those characters show as empty boxes, then restart the browser:

    sudo apt install python3 fonts-noto-cjk fonts-dejavu-core     # Debian, Ubuntu, Mint
    sudo pacman -S python noto-fonts-cjk ttf-dejavu               # Arch, Manjaro

On other distributions, look for the Noto Sans CJK and DejaVu Sans Mono packages. If no browser
opens by itself, open the address below. If Glitch is slow, check that hardware acceleration is on
in the browser settings.

To react to the sound of other programs on Linux, the *System sound* button may offer only browser
tabs. Instead, choose *Mic / device*, open `pavucontrol`, and on its Recording tab switch the
browser's input to "Monitor of" your speakers. This route has not been tested yet.

On both systems the address is http://localhost:8137/, and Ctrl+C in the terminal stops the server.
Use `--port 9000` if that port is taken. The server only listens on this computer. A server is needed
because browsers refuse to load ES modules from `file://`.

## What works now

- Fixed-size stage canvas, separate from the window size, at 1080, 900, 720 or 540 lines. `AUTO`
  starts at 1080 and steps down if frames stay slow.
- **ASCII//CORE Terminal**, **ASCII//CORE Anime Faces** and **GLITCH//PROTOCOL**, see below.
- Seeds: the same seed and parameters give the same composition. The seed field takes hex or any
  word. Loading a seed keeps the current parameters; Randomize also draws new ones from the seed.
- Audio reactivity, presets, transitions and controlled randomization, see below.
- Everything you set is remembered between visits, for each module.
- Studio view, live view (interface hidden, or fullscreen), controls in their own window for shows,
  and a screensaver.
- Video recording with sound, PNG and 4K stills.
- A module that throws an error is stopped and reported, and the rest keeps running.

## Keys

| Key | Action |
| --- | --- |
| Space | Pause / resume |
| 1, 2, 3 | Select module |
| N | Next module |
| R | Randomize |
| I | Next image in Anime Faces |
| T | Type a word for Glitch |
| K | Hit the beat by hand |
| Up, Down | Reactivity master |
| F | Fullscreen |
| H | Hide / show interface |
| D | Detach the controls into their own window |
| P | Save a PNG |
| V | Start / stop recording |
| S | Start / stop the screensaver |
| Esc | Back to studio |

## Playing for an audience

**Detach controls** (or **D**) moves every menu to a window of its own. The original window then shows
only the visuals: no menus, no key hints, no messages, no mouse pointer.

1. Set the projector to *Extend* in your system's display settings, not *Duplicate*.
2. Press D, and drag the visuals window (the original one) to the projector.
3. Double-click the visuals for fullscreen. Browsers only allow this from the window itself, so F in
   the controls window cannot do it. The browser shows its own "press Esc" note for a few seconds.

The controls window has a small preview, and all shortcuts work in both windows. Nothing you press in the visuals
window brings menus back. Closing the controls window, or *Attach controls*, returns them: to a hidden bar if the
visuals are fullscreen, otherwise to the full interface.

Keep the visuals window uncovered: browsers stop drawing windows that nobody can see. If the
browser blocks the new window, allow pop-ups for this address. Reloading the page attaches the controls again.
Sound shared through *System sound* stops when the window it was started from closes.

## Recording and pictures

The **Output** tab records the visuals, never the controls, with the sound of the current source.
**V** starts and stops; pausing leaves no gap. Choose 30 or 60 frames per second, the quality and,
if you like, a length after which it stops. The file appears in your downloads when it stops.

- The list shows only formats this browser can really write: WebM, and MP4 in recent Chrome and Edge.
  MP4 opens in more editing programs. VP9 needs more computing power than VP8.
- The size is the internal resolution, which cannot change during a recording. For 1080p, choose
  1080 instead of AUTO first if your computer sometimes steps down.
- At the default quality, expect around 190 MB per minute.
- The recording is written to disk as it runs, so its length is limited by disk space, not memory.
  If the browser offers no disk storage, it stays in memory.
- If the visuals window is minimised or covered, recording pauses, and resumes when it is back.
- Sound is recorded before the speaker volume, so turning that down does not make the file quiet.

**P** saves a PNG as shown, or drawn again at 3840x2160 or a little more, with sharp characters. File names contain
the module and the seed. *Save a preset file with each export* adds a preset that brings the look back.

## Screensaver

**S** fills the screen and lets the engine play by itself: new seeds, modules and palettes at the
interval you choose, within what *Change* allows Randomize to touch. Any key (except P and V) or mouse movement ends it.
With detached controls it runs as an autopilot until you stop it. Your settings then come back, and
changes made meanwhile are lost. It can also start by itself after some minutes without input, but
then fills only the window, because browsers do not allow fullscreen without a click or key.

## ASCII//CORE Terminal

Boots, then an autopilot types commands and follows the journal. To type yourself, press Enter,
click the picture or use **Type in terminal**. While you do, keys go to the terminal instead of
the shortcuts; Esc gives them back.

`help` lists the commands: neofetch, fastfetch, htop, uname -a, ip a, dmesg, journalctl -f,
matrix and others. More are hidden; `ls -a` is a good place to start. Tab completes, up and down
recall, Ctrl+C stops, Ctrl+L clears.

**DJ name** replaces "senpai" everywhere in the terminal, and on the Glitch posters, so somebody
else can perform with their own name: `megumi` gives `megumi@visuals`, `MegumiOS` and
`MEGUMI//VISUALS`. Up to 24 Latin letters, digits, signs or half-width katakana. Applying it
restarts the module. It is remembered in this browser and is not part of presets.

`neofetch` and `fastfetch` draw Hatsune Miku with a can in ASCII, in two sizes. She is a character of Crypton Future
Media; check their licence before using her in a paid or commercial show.

Everything is simulated. Commands are functions that return text, the machine they describe is
invented from the seed, and nothing reads or runs anything on your computer.

## ASCII//CORE Anime Faces

Five original characters drawn as vectors, plus one generated from each seed, with eight
expressions or an automatic mood. They blink, look around and sway.

**Add images** (or drop several PNG or JPEG files on the window) converts your own pictures instead.
They form a bank of up to 100 that rotates like a queue and starts over after the last one:

- *Next image on*: a timer, every so many kicks of the music, or OFF to change only by hand.
- *Order*: queue, in the order you added them, or shuffle, which shows them all before repeating.
- *Change*: push (the next image slides in and pushes the old one out), fade or cut.

Click a thumbnail to show it, or point at it and press × to remove it. **I** shows the next image,
also in live view. The images are decoded in the browser tab, never leave the computer, and are
gone when the page is reloaded; the rotation settings are kept.

Portraits and images share the same controls: framing, character size, output resolution, character
mapping, random choice of character, edge lines, brightness, contrast, gamma, invert, and colour
(mono, palette, or the image's own colours reduced to 125).

## GLITCH//PROTOCOL

Works on seeded typographic posters (Procedural) or on your own PNG or JPEG (Image). Thirteen
effects can be combined, each with an amount and an ON/OFF switch that keeps the amount: large
distortion, horizontal displacement, frame tearing, distortion blocks, pixel fragmentation, pixel
sorting, RGB separation, chromatic aberration, digital noise, fine noise, type corruption,
scanlines and flicker. Palette tint pulls a loaded image toward the current palette.

**Your words** puts text of your own in the frame while you play: the DJ's name, a track, an inside
joke. Press **T**, type and press Enter. The word appears at once as the biggest one, then takes
turns with the rest of your list; click a word to bring it back. The small words around it can be
the built-in ones or only yours. Up to 60 words of 40 characters, in any script your fonts have.
They also show over a loaded image. *Type corruption* damages them like any other text; turn it off
for clean letters. With detached controls the audience does not see you type; in live view they do, because
T opens the control bar. The list is remembered in this browser and is not part of presets.

The per-pixel work runs in one WebGL2 shader. Without WebGL2 the module still runs, but only with
displacement, tearing, type corruption and scanlines. Pixel sorting works at 480x270, so sorted
streaks look coarser than the rest on purpose.

## Audio

The **Audio** tab chooses the source: microphone or any input device, an audio file, system or tab
sound through the browser's share dialog, or a built-in test loop. Files and the test loop play
through the speakers; live inputs are only analysed, to avoid feedback.

One analyser feeds every module with five bands (20-60, 60-250, 250-2000, 2000-8000 and
8000-16000 Hz, all adjustable) plus a kick detector. *Follow the loudness of the track* rescales
each band to its recent peak, so quiet and loud material both move the picture; turn it off to
work with absolute levels and Sensitivity.

The **Mapping** tab connects bands to parameters, in either direction and with any combination.
Each module has its own map. *Beat events* sets how strongly kicks trigger one-off events: log
alerts and flashes, a grimace, a burst of tears. Manual sliders and the K key work with no audio.

## Colours, randomization and transitions

Each module starts on its own palette: Terminal on PHOSPHOR, Anime Faces on CYBERNETIC, Glitch on
CORRUPTED. INDUSTRIAL is free for any of them. Colour changes fade through OKLab. **Vary colours**
turns the hues a little within the palette and leaves the alert colour and the contrast alone.

Under **Change** you choose what Randomize touches (parameters, colours, audio mapping) and how far
it goes from the defaults. Every parameter has a narrower range for randomizing than for manual
control, so results stay recognisable. Randomize replaces the parameter values you set by hand,
and with *Audio mapping* on it also replaces your map; save a preset first if you want them back.

Switching module, seed or preset plays a transition: slices, blocks, scan, crush, or a plain cut.
The outgoing picture is frozen while it leaves.

## Presets

A preset holds one module: seed, parameters, effects switched off, colours and audio map, plus the
analyser settings. It does not hold images, the audio source or the terminal's history. Presets
live in this browser's localStorage, so clearing site data deletes them; **Export** writes a JSON
file, and **Import** (or dropping the file on the window) reads it back without replacing anything.

## Known limitations

- Output is always 16:9, so other screen shapes show black bars.
- Text uses the fonts installed on the computer, so character shapes vary between systems.
- Performance has been measured on one computer only, with an RTX 3060 Ti. There every module holds
  165 FPS at 1080p with all effects up. Without WebGL2, Anime Faces is much slower with music.
- The same seed gives the same picture from the start of a scene. Live audio changes it, so a
  performance cannot be replayed from a seed.
- System sound depends on the browser: Chrome and Edge on Windows share it, Firefox and Safari do
  not. Microphone and system sound have not been tested yet, only files and the test loop.
- Detaching, fullscreen and recording were tested in Chrome with simulated input, not yet with a
  real projector, nor in Firefox or Safari.
- 4K stills leave out a transition that is running at that moment.
- Browsers analyse sound in windows, so bands follow the music with roughly 40 ms of delay.

## Tests

With the server running, open http://localhost:8137/tests/. It takes about a minute. Add
`?only=core`, `terminal`, `faces`, `glitch`, `audio`, `systems` or `export` to run one group. One console
error saying "expected by this test" is part of the core group.
http://localhost:8137/tests/sheet.html draws every portrait on one page. http://localhost:8137/tests/bench.html measures the
real frame rate of each module at 1080p; keep the page visible.
http://localhost:8137/tests/recording.html records a flash and a beep every second and measures how far
apart they are in the file. Add `?seconds=300`, `&fps=30`, `&format=mp4-aac` or `&scene=terminal`.
