// GEARWORKS boot and main loop: fixed 1/60 s steps, the renderer, the input
// tools, the challenge state machine and the staged-shot mode for screenshots.
//
// ?shot=cover|domino|gears|marble (&seed=N) stages that scene instead of the
// interactive game, paints it twice and sets window.__shotReady for a screenshot.
// ?challenge=<id> opens straight into a challenge. ?preset=<id> loads a preset.
import { STEP } from './physics.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { challengeById, starsFor } from './challenges.js';
import { stageShot, playShot } from './scenes.js';
import { WORLD_W, WORLD_H } from './parts.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const challengeParam = params.get('challenge');
const presetParam = params.get('preset');

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = WORLD_W * dpr;
  canvas.height = WORLD_H * dpr;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function runShot(name) {
  fitCanvas();
  // The toolbar and HUD are DOM, built by runGame in interactive mode — build
  // them here too (with inert hooks) so the staged screenshots show the full
  // game chrome: toolbar, challenge picker, parts counter and goal bar.
  const ui = createUI({
    onTool: () => {},
    onChallenge: () => {},
    onPreset: () => {},
    onTogglePause: () => {},
    onToggleGravity: () => {},
    onToggleWind: () => {},
    onClear: () => {},
    onToggleMute: () => {},
    onRetryChallenge: () => {},
    onFreePlay: () => {},
  });
  ui.setTool('gear');
  const scene = stageShot(name, world);
  playShot(world, scene);
  ui.updateHud({
    chain: world.chain,
    partsUsed: world.partsUsed,
    budget: Infinity,
    elapsed: world.elapsed,
    goalText: scene.label,
    paused: false,
    gravityFlipped: false,
    wind: false,
    muted: true,
  });
  document.getElementById('goal').textContent = scene.label;
  let painted = 0;
  function paint() {
    renderer.draw(world, {});
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  let paused = false;
  let challenge = null;
  let challengeWon = false;
  let challengeStart = 0;
  let goalText = 'Free play — build anything, then break it.';

  const ui = createUI({
    onTool: (id) => input.setTool(id),
    onChallenge: (id) => startChallenge(id),
    onPreset: (id) => {
      world.presets[id]?.();
      challenge = null;
      challengeWon = false;
      ui.setChallengeSelect('');
      ui.hideWin();
      goalText = 'Free play — build anything, then break it.';
      announce(`Preset loaded. ${goalText}`);
    },
    onTogglePause: () => {
      paused = !paused;
      announce(paused ? 'Paused. Press Space to resume.' : 'Playing.');
    },
    onToggleGravity: () => {
      world.engine.gravitySign *= -1;
      announce(world.engine.gravitySign < 0 ? 'Gravity flipped — up is down now.' : 'Gravity back to normal.');
    },
    onToggleWind: () => {
      world.engine.wind = world.engine.wind === 0 ? 160 : 0;
      announce(world.engine.wind ? 'Wind blowing.' : 'Wind off.');
    },
    onClear: () => {
      const keep = challenge !== null;
      world.clearAll(keep);
      if (challenge) startChallenge(challenge.id, true);
      announce('Cleared.');
    },
    onToggleMute: () => {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    },
    onStepOnce: () => {
      if (paused) world.step(STEP);
    },
    onToggleHelp: () => {},
    onRetryChallenge: () => {
      if (challenge) startChallenge(challenge.id, true);
    },
    onFreePlay: () => {
      challenge = null;
      challengeWon = false;
      world.reset('sandbox');
      world.presets.marble();
      ui.setChallengeSelect('');
      goalText = 'Free play — build anything, then break it.';
      announce('Free play.');
    },
  });

  const input = createInput(canvas, {
    world,
    audio,
    onToolChange: (id) => ui.setTool(id),
    onToast: (text) => ui.showToast(text),
    onPlaced: () => {},
    onTogglePause: () => { paused = !paused; },
    onToggleGravity: () => { world.engine.gravitySign *= -1; },
    onToggleWind: () => { world.engine.wind = world.engine.wind === 0 ? 160 : 0; },
    onClear: () => {
      world.clearAll(challenge !== null);
      if (challenge) startChallenge(challenge.id, true);
    },
    onToggleMute: () => audio.toggleMute(),
    onStepOnce: () => { if (paused) world.step(STEP); },
    onToggleHelp: () => document.getElementById('help').classList.toggle('open'),
  });

  function announce(message) {
    statusEl.textContent = message;
  }

  function startChallenge(id, retry = false) {
    const def = challengeById(id);
    if (!def) return;
    world.reset('challenge');
    world.lift = null;
    world.goldenGear = null;
    def.setup(world);
    challenge = def;
    challengeWon = false;
    challengeStart = world.elapsed;
    world.partsBudget = def.budget;
    ui.setChallengeSelect(id);
    ui.hideWin();
    goalText = `${def.icon} ${def.name}: ${def.blurb} (budget ${def.budget} parts)`;
    announce(`${def.name}. ${def.blurb}`);
    if (retry) ui.showToast('Challenge restarted');
  }

  function handleEvents() {
    for (const ev of world.engine.events) {
      if (ev.type === 'impact') {
        if (ev.mag > 0.3) audio.thud(ev.mag);
        if (ev.mag > 0.55) renderer.burst(ev.x, ev.y, '#d8c9a3', 6, 120, 3, 0.5);
      } else if (ev.type === 'explosion') {
        audio.explosion();
        renderer.burst(ev.x, ev.y, '#ff9f2e', 26, 320, 5, 0.8);
        renderer.burst(ev.x, ev.y, '#5d5d66', 18, 180, 7, 1.1);
        renderer.floatText(ev.x, ev.y - 40, 'BOOM!', '#ff9f2e');
      } else if (ev.type === 'portal') {
        audio.portal();
        renderer.burst(ev.x, ev.y, '#3ec6ff', 10, 140, 3, 0.5);
      } else if (ev.type === 'goal') {
        audio.bell();
        renderer.burst(ev.x, ev.y, '#ffd94d', 24, 260, 4, 0.9);
        renderer.floatText(ev.x, ev.y - 50, '★ GOAL ★');
      }
    }
  }

  function checkChallenge() {
    if (!challenge || challengeWon) return;
    const result = challenge.check(world);
    if (result.won) {
      challengeWon = true;
      const seconds = world.elapsed - challengeStart;
      const stars = starsFor(challenge, world.partsUsed, seconds);
      audio.fanfare();
      renderer.burst(640, 300, '#ffd94d', 60, 380, 5, 1.4);
      renderer.burst(640, 300, '#ff5d8f', 40, 320, 4, 1.2);
      ui.showWin(`${result.detail} ${challenge.name} cleared in ${Math.round(seconds)}s with ${world.partsUsed} parts.`, stars);
      announce(`${challenge.name} cleared — ${stars} stars!`);
    } else if (result.lost) {
      ui.showToast('The marble is lost — press R or Retry to try again');
    }
  }

  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (!paused) {
      while (accumulator >= STEP) {
        world.step(STEP);
        handleEvents();
        checkChallenge();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    ui.updateHud({
      chain: world.chain,
      partsUsed: world.partsUsed,
      budget: world.partsBudget,
      elapsed: world.elapsed,
      goalText,
      paused,
      gravityFlipped: world.engine.gravitySign < 0,
      wind: world.engine.wind !== 0,
      muted: audio.muted,
    });
    renderer.draw(world, { preview: input.getPreview() });
  }

  ui.setTool('ball');
  input.setTool('ball');

  if (challengeParam) startChallenge(challengeParam);
  else if (presetParam && world.presets[presetParam]) {
    world.presets[presetParam]();
    goalText = 'Free play — build anything, then break it.';
  } else {
    world.presets.marble();
  }

  announce('GEARWORKS. Pick a tool on the left, drag on the bench, and build a machine.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
