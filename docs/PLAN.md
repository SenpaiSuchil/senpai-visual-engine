# SENPAI VISUAL ENGINE: implementation plan

## Ground rules

- Vanilla ES modules, no build step, no dependencies, no network requests.
- Everything visible in the output is drawn into one stage canvas. The recorder and the PNG
  exporter only ever see that canvas, so they never need to know which scene is running.
- Dependencies point one way: the UI drives the core, the core runs scenes, and scenes use the
  render helpers. Scenes never import UI, audio
  or recording code.
- Same seed + same parameters = same composition. Scenes use `Rng`, never `Math.random()`.
- No commands reach the host OS. The terminal is a string-in, cells-out simulation.

## Contracts

**Scene definition**: `{ id, code, title, jp, stage, defaultPalette, schema, create(env) }`

**Scene instance**: `resize(w, h)`, `update(frame, params)`, `render(ctx, frame, params)`, `destroy()`

**Frame** (one reused object): `{ time, dt, wallDt, index, signal }`

**Signal** (all 0..1): `{ sub, bass, mid, highMid, high, kick, level }`. It is present from
milestone 1; the analyser fills it since milestone 5.

**Parameter schema**: `{ id, label, type: 'range'|'choice'|'toggle', min, max, step, default, random }`.
`random: [lo, hi]` is the art-directed range used by randomisation, and it is narrower than the
manual range. The modulation matrix (milestone 5) adds band offsets on top of these same
parameters, so any range parameter becomes a modulation target without scene changes.

## Module map

| Path | Responsibility | Milestone |
| --- | --- | --- |
| `src/core/` | loop, stage canvas, scene lifecycle, parameters, RNG | 1 |
| `src/render/` | glyph atlas and grid, later the glitch passes | 1, 4 |
| `src/palette/` | palette data, colour interpolation | 1, 6 |
| `src/scenes/` | one folder per module | 1 to 4 |
| `src/ui/` | dashboard, keyboard, telemetry | 1 onward |
| `src/audio/` | inputs, FFT bands, beat detection, modulation matrix | 5 |
| `src/presets/` | localStorage, JSON import/export | 6 |
| `src/export/` | recorder, PNG and high-resolution stills | 7 |

## Milestones

1. **Foundation**: loop, stage, scene manager, parameters, palettes, dashboard, live view. Each
   module slot gets a working study that exercises its renderer, labelled FOUNDATION in the UI.
2. **Terminal**: boot sequence, shell, simulated process/network/memory state, all listed
   commands, hidden commands. While the prompt has focus, typed keys go to it, not to shortcuts.
3. **Anime faces**: original vector portraits with expressions, image-to-ASCII with all
   conversion controls. Reuses the luminance-to-glyph path from milestone 1.
4. **Glitch**: ten combinable effects, procedural and image input. Channel separation,
   displacement and noise go in a WebGL2 pass, because per-pixel work at 1080p60 is too slow in
   Canvas 2D. Pixel sorting runs at reduced resolution. Its output is drawn onto the stage.
5. **Audio**: one analyser, five configurable bands, attack/release, beat detection by onsets
   in the low end, per-scene mapping matrix, manual modulation.
6. **Generative systems**: scene transitions, presets, constrained and palette randomisation.
7. **Export**: MediaRecorder with codec probing, chunks streamed to the browser's private file
   storage where present (in-memory fallback), pause/resume, PNG, hi-res stills, screensaver.
   The controls can move to their own window; the engine stays in the window with the canvas,
   because browsers slow down windows that are not visible.
8. **Hardening**: performance profile, long recordings, A/V sync measurement, bug fixing.

## Known risks

| Risk | Approach |
| --- | --- |
| Glyph count at 1080p | Pre-tinted atlas, redraw only changed cells |
| 60 FPS while encoding 1080p | Auto resolution, but locked for the length of a recording |
| Recording needs a stable frame size | Stage size never follows the window, only the resolution setting |
| Hidden tab pauses rendering | A recording must pause or warn when the tab is hidden |
| MP4 support varies | Probe with `isTypeSupported`, and name the file after the actual container |
| System audio capture varies | Offer `getDisplayMedia` audio where supported, say so where not |
