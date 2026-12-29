import { AudioEngine } from './audio/audio-engine.js';
import { Engine } from './core/engine.js';
import { Renderer } from './core/renderer.js';
import { SceneManager } from './core/scene-manager.js';
import { PaletteManager } from './palette/palette-manager.js';
import { SCENES } from './scenes/index.js';
import { PresetStore } from './presets/preset-store.js';
import { restoreSession, watchSession } from './presets/session.js';
import { createAudioPanel } from './ui/audio-panel.js';
import { bindDrop } from './ui/drop.js';
import { createImageInput } from './ui/image-input.js';
import { bindKeyboard } from './ui/keyboard.js';
import { createLiveHud } from './ui/live-hud.js';
import { createMappingPanel } from './ui/mapping-panel.js';
import { createNamePanel } from './ui/name-panel.js';
import { createPresetsPanel } from './ui/presets-panel.js';
import { createNotifier, createStudio } from './ui/studio.js';
import { createTabs } from './ui/tabs.js';
import { startTelemetry } from './ui/telemetry.js';
import { createSceneInput } from './ui/scene-input.js';
import { createViewMode } from './ui/view-mode.js';

const palettes = new PaletteManager();
const renderer = new Renderer(document.getElementById('stage'));
const scenes = new SceneManager(SCENES, { renderer, palettes });
const audio = new AudioEngine();
const engine = new Engine({ renderer, scenes, palettes, audio });

const notify = createNotifier();
const view = createViewMode(notify);
createStudio({ engine, scenes, palettes, renderer, notify });
createTabs();
const images = createImageInput({ scenes, notify });
createNamePanel({ scenes, notify });
createMappingPanel({ scenes });
const app = { audio, engine, scenes, palettes, renderer };
const presets = createPresetsPanel({ app, store: new PresetStore(), notify });
bindDrop({ onImages: images.load, onAudio: (file) => audio.useFile(file), onPreset: presets.importFile, notify });
const updateHud = createLiveHud({ scenes, audio });
const updateAudioPanel = createAudioPanel({ audio, notify });
engine.on('frame', () => (document.body.dataset.mode === 'live' ? updateHud(audio.signal) : updateAudioPanel()));
const sceneInput = createSceneInput({ scenes, notify });
startTelemetry({ engine, renderer });

const reactivity = (change) => () => {
  audio.settings.set('master', audio.settings.target.master + change);
  view.wake();
};
const module = (index) => () => scenes.activate(SCENES[index].id);
bindKeyboard({
  Space: () => engine.setPaused(!engine.paused),
  Digit1: module(0),
  Digit2: module(1),
  Digit3: module(2),
  Numpad1: module(0),
  Numpad2: module(1),
  Numpad3: module(2),
  KeyN: () => scenes.next(),
  KeyR: () => scenes.randomize(),
  KeyI: images.next,
  KeyK: () => audio.tap(),
  ArrowUp: reactivity(0.05),
  ArrowDown: reactivity(-0.05),
  KeyF: view.toggleFullscreen,
  KeyH: view.toggleInterface,
  Escape: view.escape,
  Enter: sceneInput.begin,
  NumpadEnter: sceneInput.begin,
  KeyP: () => notify('PNG export arrives in milestone 7.'),
  KeyV: () => notify('Video recording arrives in milestone 7.'),
}, sceneInput);

scenes.on('scene', () => renderer.retryAuto());
if (!restoreSession(app)) scenes.activate(SCENES[0].id);
watchSession(app);
engine.start();

// Console access for debugging and for the checks in tests/.
window.senpai = app;
