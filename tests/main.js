import { report } from './harness.js';
import { coreTests } from './core.test.js';
import { terminalTests } from './terminal.test.js';
import { facesTests } from './faces.test.js';
import { audioTests } from './audio.test.js';
import { glitchTests } from './glitch.test.js';
import { exportTests } from './export.test.js';
import { systemTests } from './systems.test.js';

const groups = { core: coreTests, terminal: terminalTests, faces: facesTests, glitch: glitchTests, audio: audioTests, systems: systemTests, export: exportTests };

// tests/?only=faces runs one group
const only = new URLSearchParams(location.search).get('only');
for (const [name, runGroup] of Object.entries(groups)) if (!only || only === name) await runGroup();
report();
