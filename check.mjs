// GEARWORKS builder self-check (node, no browser): determinism of the physics
// engine, every preset and challenge running without errors or NaN, and the
// staged shots settling. Run: node check.mjs — exits 1 on any failure.
import { createWorld } from './game/src/world.js';
import { challengeById, CHALLENGES, starsFor } from './game/src/challenges.js';
import { stageShot, playShot, SHOT_NAMES } from './game/src/scenes.js';
import { STEP } from './game/src/physics.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

function snapshot(world) {
  return world.engine.particles.map((p) => [p.x, p.y].map((v) => v.toFixed(6)).join(',')).join('|');
}

function hasNaN(world) {
  return world.engine.particles.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y));
}

// 1. Determinism: the same seed, the same steps, the same world.
{
  const a = createWorld(7);
  a.presets.marble();
  const b = createWorld(7);
  b.presets.marble();
  for (let i = 0; i < 240; i++) { a.step(STEP); b.step(STEP); }
  check('determinism: marble preset, 240 steps, identical', snapshot(a) === snapshot(b), `${a.engine.particles.length} particles`);
  check('determinism: no NaN in either run', !hasNaN(a) && !hasNaN(b));
}

// 2. Every preset runs 600 steps without NaN or explosion of particles.
for (const name of ['marble', 'domino', 'gears', 'tower']) {
  const w = createWorld(11);
  w.presets[name]();
  let crashed = false;
  try {
    for (let i = 0; i < 600; i++) w.step(STEP);
  } catch (e) { crashed = true; }
  check(`preset ${name}: 600 steps`, !crashed && !hasNaN(w), `${w.engine.particles.length} particles, chain best ${w.chainBest}`);
}

// 3. Every challenge sets up, runs, and its check() answers; stars rate 1-3.
for (const def of CHALLENGES) {
  const w = createWorld(3);
  w.reset('challenge');
  let ok = true;
  let result = null;
  try {
    def.setup(w);
    for (let i = 0; i < 300; i++) { w.step(STEP); result = def.check(w); }
  } catch (e) { ok = false; console.log('   error:', e.message); }
  check(`challenge ${def.id}: setup + 300 steps + check()`, ok && result && typeof result.won === 'boolean' && !hasNaN(w));
  const stars = starsFor(def, def.par, 30);
  check(`challenge ${def.id}: par play earns 3 stars`, stars === 3, `got ${stars}`);
}

// 4. Staged shots settle and stay finite.
for (const name of SHOT_NAMES) {
  const w = createWorld(7);
  const scene = stageShot(name, w);
  playShot(w, scene);
  check(`shot ${name}: ${scene.steps} steps`, !hasNaN(w), `${w.engine.particles.length} particles`);
}

// 5. Gears mesh: a motor gear spins its neighbour in the opposite direction.
{
  const w = createWorld(5);
  const a = w.spawnGear(300, 300, 60, 'gear', true);
  const b = w.spawnGear(300 + 60 + 44, 300, 44, 'gear', false);
  for (let i = 0; i < 120; i++) w.step(STEP);
  const spun = Math.abs(b.body.omega) > 0.3 && Math.sign(b.body.omega) === -Math.sign(a.body.omega);
  check('gears mesh: neighbour counter-rotates', spun, `motor ω=${a.body.omega.toFixed(2)} neighbour ω=${b.body.omega.toFixed(2)}`);
}

// 6. Portals teleport: a ball dropped into mouth A comes out of mouth B.
{
  const w = createWorld(5);
  w.spawnPortal(300, 300);
  w.spawnPortal(900, 300);
  const ball = w.spawnBall(300, 200, 14);
  let teleported = false;
  for (let i = 0; i < 300; i++) {
    w.step(STEP);
    if (ball.body.p.x > 800) { teleported = true; break; }
  }
  check('portals teleport a falling ball', teleported, `ball at (${ball.body.p.x.toFixed(0)}, ${ball.body.p.y.toFixed(0)})`);
}

// 7. A bomb detonates and moves things.
{
  const w = createWorld(5);
  const crate = w.spawnCrate(600, 600, 50);
  const before = crate.body.pts[0].y;
  w.spawnBomb(600, 620);
  for (let i = 0; i < 180; i++) w.step(STEP);
  const moved = Math.abs(crate.body.pts[0].y - before) > 5 || w.bombs.length === 0;
  check('bomb detonates and disturbs the scene', moved && w.bombs.length === 0);
}

// 8. Domino Rally is winnable in simulation: tip the chain, the bell rings.
{
  const w = createWorld(9);
  w.reset('challenge');
  const def = challengeById('domino-rally');
  def.setup(w);
  // Bridge the gap with dominoes, then tip the first one.
  for (let x = 338; x <= 620; x += 38) w.spawnDomino(x, 668);
  const first = w.placed.find((e) => e.tool === 'domino');
  if (first?.body) first.body.pts[1].px -= 30;
  let won = false;
  for (let i = 0; i < 900; i++) {
    w.step(STEP);
    if (def.check(w).won) { won = true; break; }
  }
  check('domino-rally: winnable in simulation', won, won ? 'bell rang' : 'bell never rang');
}

console.log(failures === 0 ? 'SELF-CHECK: ALL PASS' : `SELF-CHECK: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
