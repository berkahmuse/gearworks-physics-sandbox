// GEARWORKS world: owns the engine, spawns and removes parts, runs bombs and
// sand, keeps the challenge goal zones, and builds the preset scenes. The
// renderer and the input layer only ever talk to this module, never the engine.
import { createEngine, createSegment, createConstraint, createParticle, STEP } from './physics.js';
import { WORLD_W, WORLD_H, FLOOR_Y, PART_COST } from './parts.js';
import { createRandom } from './random.js';

export function createWorld(seed = 1) {
  const random = createRandom(seed);
  const engine = createEngine(WORLD_W, WORLD_H);
  const world = {
    engine,
    random,
    /** Every placed thing, in placement order, for the eraser and pins. */
    placed: [],
    /** Loose sand grains (single particles with a sand flag). */
    sand: [],
    /** Bombs waiting on their fuse: {body, fuse}. */
    bombs: [],
    /** Pinned particles (held fixed until unpinned). */
    pins: [],
    /** Portal mouths come in pairs: [{x, y, angle, r, colour}]. */
    portalMouths: [],
    /** Goal zones the challenges watch: {kind, x, y, r, label}. */
    goals: [],
    /** Static furniture that is not a goal: ramps, walls, pedestals. */
    furniture: [],
    partsUsed: 0,
    partsBudget: Infinity,
    chain: 0,
    chainBest: 0,
    chainTimer: 0,
    shake: 0,
    /** Seconds since the scene started (challenge timing). */
    elapsed: 0,
    /** 'sandbox' | challenge id. */
    mode: 'sandbox',
  };

  function baseSegments() {
    engine.segments.length = 0;
    engine.segments.push(createSegment(-40, FLOOR_Y, WORLD_W + 40, FLOOR_Y));
    engine.segments.push(createSegment(-40, -40, -40, WORLD_H + 40));
    engine.segments.push(createSegment(WORLD_W + 40, -40, WORLD_W + 40, WORLD_H + 40));
    engine.segments.push(createSegment(-40, -40, WORLD_W + 40, -40));
  }

  function addFurniture(kind, x1, y1, x2, y2, extra = {}) {
    const seg = createSegment(x1, y1, x2, y2, extra.belt ? 'belt' : 'solid', extra.beltSpeed ?? 0);
    engine.segments.push(seg);
    world.furniture.push({ kind, seg, ...extra });
    return seg;
  }

  function addGoal(kind, x, y, r, label) {
    const goal = { kind, x, y, r, label, hit: false, hitAt: 0 };
    world.goals.push(goal);
    return goal;
  }

  function track(body, toolId, extra = {}) {
    if (!body) return null;
    const entry = { body, tool: toolId, cost: PART_COST[toolId] ?? 1, ...extra };
    world.placed.push(entry);
    world.partsUsed += entry.cost;
    return entry;
  }

  function spawnBall(x, y, radius, toolId = 'ball') {
    const bouncy = toolId === 'bouncy';
    const body = engine.addBall(x, y, radius, bouncy ? 0.6 : 1.4, {
      material: bouncy ? 'bouncy' : 'steel',
      restitution: bouncy ? 0.9 : 0.35,
      label: bouncy ? 'Bouncy ball' : 'Steel ball',
    });
    return track(body, toolId);
  }

  function spawnCrate(x, y, size, toolId = 'crate') {
    const body = engine.addBox(x, y, size, size, 0, 2, { material: 'wood', label: 'Crate' });
    return track(body, toolId);
  }

  function spawnPlank(x1, y1, x2, y2, toolId = 'plank') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 24) return null;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const body = engine.addBox((x1 + x2) / 2, (y1 + y2) / 2, len, 14, angle, 1.2, { material: 'wood', label: 'Plank' });
    return track(body, toolId);
  }

  function spawnGear(x, y, radius, toolId = 'gear', motor = false, axle = true) {
    const body = engine.addGear(x, y, radius, Math.max(8, Math.round(radius / 5)), motor, motor ? 1.8 : 0, axle);
    if (!body) return null;
    body.material = 'brass';
    body.label = motor ? 'Motor gear' : 'Gear';
    return track(body, toolId);
  }

  function spawnDomino(x, y, toolId = 'domino') {
    const body = engine.addBox(x, y - 26, 14, 52, 0, 0.5, { material: 'domino', label: 'Domino' });
    return track(body, toolId);
  }

  function spawnWheel(x, y, radius, toolId = 'wheel') {
    const body = engine.addBall(x, y, radius, 1.2, { material: 'iron', label: 'Wheel', wheel: true });
    return track(body, toolId);
  }

  function spawnFunnel(x1, y1, x2, y2, toolId = 'funnel') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 30) return null;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const gap = 26;
    addFurniture('funnel', x1, y1, mx + nx * gap * 0.4, my + ny * gap * 0.4);
    addFurniture('funnel', mx - nx * gap * 0.4, my - ny * gap * 0.4, x2, y2);
    // A funnel is two static walls; track it as one placed part.
    const entry = { body: null, tool: toolId, cost: PART_COST.funnel, funnel: true };
    world.placed.push(entry);
    world.partsUsed += entry.cost;
    return entry;
  }

  function spawnBelt(x1, y1, x2, y2, toolId = 'belt') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 40) return null;
    addFurniture('belt', x1, y1, x2, y2, { belt: true, beltSpeed: 140 });
    const entry = { body: null, tool: toolId, cost: PART_COST.belt, belt: true };
    world.placed.push(entry);
    world.partsUsed += entry.cost;
    return entry;
  }

  function spawnPortal(x, y, toolId = 'portal') {
    const colour = world.portalMouths.length % 2 === 0 ? 'portalA' : 'portalB';
    const mouth = { x, y, angle: -Math.PI / 2, r: 30, colour };
    world.portalMouths.push(mouth);
    engine.portals.push(mouth);
    if (world.portalMouths.length % 2 === 0) {
      const entry = { body: null, tool: toolId, cost: PART_COST.portal, portal: true };
      world.placed.push(entry);
      world.partsUsed += entry.cost;
      return entry;
    }
    return { body: null, tool: toolId, cost: 0, portalHalf: true };
  }

  function spawnBomb(x, y, toolId = 'bomb') {
    const body = engine.addBall(x, y, 16, 1, { material: 'bomb', label: 'Bomb', bomb: true });
    if (!body) return null;
    world.bombs.push({ body, fuse: 2.2 });
    return track(body, toolId);
  }

  function spawnSand(x, y, amount = 6) {
    let made = 0;
    for (let i = 0; i < amount; i++) {
      const p = createParticle(
        x + random.range(-8, 8), y + random.range(-8, 8),
        random.range(2.5, 4), 0.08,
      );
      if (!engine.addParticle(p)) break;
      p.sand = true;
      world.sand.push(p);
      made++;
    }
    return made;
  }

  function spawnSpring(pa, pb, anchor = null) {
    const c = createConstraint(pa, pb, Math.hypot(pb.x - pa.x, pb.y - pa.y), 0.35, 'spring');
    engine.addConstraint(c);
    const entry = { body: null, tool: 'spring', cost: PART_COST.spring, spring: c, anchor };
    world.placed.push(entry);
    world.partsUsed += entry.cost;
    return entry;
  }

  function spawnRope(pa, pb) {
    const c = createConstraint(pa, pb, Math.hypot(pb.x - pa.x, pb.y - pa.y), 1, 'rope');
    engine.addConstraint(c);
    const entry = { body: null, tool: 'rope', cost: PART_COST.rope, rope: c };
    world.placed.push(entry);
    world.partsUsed += entry.cost;
    return entry;
  }

  /** Pin a body in place (freeze its particles) or release it. Returns true if pinned. */
  function togglePin(entry) {
    if (!entry || !entry.body) return false;
    const parts = entry.body.kind === 'ball' ? [entry.body.p]
      : entry.body.kind === 'box' ? entry.body.pts
        : [entry.body.center, ...entry.body.rim];
    const pinned = world.pins.some((pin) => pin.entry === entry);
    for (const p of parts) {
      p.invMass = pinned ? 1 / (entry.body.mass || 1) : 0;
      p.fixed = !pinned;
    }
    if (pinned) world.pins = world.pins.filter((pin) => pin.entry !== entry);
    else world.pins.push({ entry });
    return !pinned;
  }

  function eraseAt(x, y, radius = 34) {
    let removed = 0;
    for (const entry of [...world.placed]) {
      if (!entry.body) continue;
      const pts = entry.body.kind === 'ball' ? [entry.body.p]
        : entry.body.kind === 'box' ? entry.body.pts
          : [entry.body.center];
      const hit = pts.some((p) => Math.hypot(p.x - x, p.y - y) < radius + (entry.body.r ?? 30));
      if (!hit) continue;
      if (entry.body.bomb) world.bombs = world.bombs.filter((b) => b.body !== entry.body);
      engine.removeBody(entry.body);
      world.placed = world.placed.filter((e) => e !== entry);
      world.partsUsed = Math.max(0, world.partsUsed - entry.cost);
      removed++;
    }
    // Sweep loose sand too.
    for (const p of [...world.sand]) {
      if (Math.hypot(p.x - x, p.y - y) < radius) {
        engine.removeParticle(p);
        world.sand = world.sand.filter((q) => q !== p);
        removed++;
      }
    }
    return removed;
  }

  /** The body (if any) whose shape contains point (x, y). */
  function bodyAt(x, y) {
    for (let i = world.placed.length - 1; i >= 0; i--) {
      const entry = world.placed[i];
      if (!entry.body) continue;
      const b = entry.body;
      if (b.kind === 'ball' && Math.hypot(b.p.x - x, b.p.y - y) < b.r + 6) return entry;
      if (b.kind === 'gear' && Math.hypot(b.center.x - x, b.center.y - y) < b.r + 6) return entry;
      if (b.kind === 'box') {
        const cx = (b.pts[0].x + b.pts[2].x) / 2;
        const cy = (b.pts[0].y + b.pts[2].y) / 2;
        if (Math.hypot(cx - x, cy - y) < Math.max(b.w, b.h) * 0.7) return entry;
      }
    }
    return null;
  }

  /** A particle of the body at (x, y), for springs and ropes. */
  function particleAt(x, y) {
    const entry = bodyAt(x, y);
    if (!entry) return null;
    const b = entry.body;
    if (b.kind === 'ball') return b.p;
    if (b.kind === 'gear') return b.center;
    let best = b.pts[0];
    let bestD = Infinity;
    for (const p of b.pts) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function detonate(bomb) {
    const { body } = bomb;
    engine.explode(body.p.x, body.p.y, 190, 26000);
    world.shake = 14;
    engine.removeBody(body);
    world.placed = world.placed.filter((e) => e.body !== body);
    world.bombs = world.bombs.filter((b) => b !== bomb);
  }

  function clearAll(keepFurniture = false) {
    for (const entry of [...world.placed]) {
      if (entry.body) engine.removeBody(entry.body);
    }
    for (const p of [...world.sand]) engine.removeParticle(p);
    for (const mouth of [...world.portalMouths]) {
      engine.portals = engine.portals.filter((m) => m !== mouth);
    }
    world.placed = [];
    world.sand = [];
    world.bombs = [];
    world.pins = [];
    world.portalMouths = [];
    world.partsUsed = 0;
    world.chain = 0;
    world.chainTimer = 0;
    if (!keepFurniture) {
      world.goals = [];
      world.furniture = [];
      baseSegments();
    }
  }

  function reset(mode = 'sandbox') {
    clearAll();
    world.mode = mode;
    world.elapsed = 0;
  }

  // ---- preset scenes -------------------------------------------------
  function presetMarbleRun() {
    reset('sandbox');
    addFurniture('ramp', 120, 300, 420, 380);
    addFurniture('ramp', 860, 300, 560, 380);
    addFurniture('ramp', 300, 470, 620, 540);
    addFurniture('ramp', 980, 470, 660, 540);
    spawnGear(640, 200, 46, 'gear', true);
    spawnGear(724, 228, 34, 'gear', false);
    spawnBall(180, 180, 18);
    spawnBall(240, 140, 14, 'bouncy');
    spawnBall(1100, 160, 18);
    spawnCrate(640, 620, 54);
    spawnPlank(420, 600, 620, 640);
    spawnWheel(860, 620, 30);
    for (let i = 0; i < 9; i++) spawnDomino(180 + i * 26, FLOOR_Y);
    spawnPortal(150, 520);
    spawnPortal(1130, 520);
  }

  function presetDominoField() {
    reset('sandbox');
    for (let i = 0; i < 16; i++) spawnDomino(120 + i * 30, FLOOR_Y);
    for (let i = 0; i < 10; i++) spawnDomino(120 + i * 30, FLOOR_Y - 120);
    spawnCrate(700, 620, 60);
    spawnCrate(700, 560, 60);
    spawnCrate(700, 500, 60);
    spawnBall(660, 420, 20);
    spawnGear(1080, 560, 60, 'gear', true);
    spawnGear(1080, 660, 40, 'gear', false);
    addGoal('bell', 1180, 560, 46, 'Bell');
  }

  function presetGearWall() {
    reset('sandbox');
    spawnGear(300, 300, 70, 'gear', true);
    spawnGear(424, 330, 52, 'gear', false);
    spawnGear(520, 250, 40, 'gear', false);
    spawnGear(620, 330, 52, 'gear', false);
    spawnGear(744, 300, 70, 'gear', false);
    spawnGear(880, 420, 46, 'gear', false);
    addFurniture('ramp', 180, 560, 480, 620);
    spawnBall(240, 480, 18);
    spawnBall(1000, 200, 16, 'bouncy');
    spawnCrate(1000, 620, 56);
    spawnPlank(820, 600, 1060, 640);
    addGoal('bell', 1120, 620, 40, 'Bell');
  }

  function presetCollapseTower() {
    reset('sandbox');
    const bx = 640;
    for (let row = 0; row < 6; row++) {
      const y = FLOOR_Y - 27 - row * 54;
      const n = 5 - Math.floor(row / 2);
      for (let i = 0; i < n; i++) {
        spawnCrate(bx + (i - (n - 1) / 2) * 58, y, 54);
      }
    }
    spawnBall(bx - 260, 300, 26);
    spawnBall(bx + 260, 220, 20, 'bouncy');
    spawnBomb(bx - 180, FLOOR_Y - 16);
    spawnGear(180, 560, 56, 'gear', true);
  }

  const presets = {
    marble: presetMarbleRun,
    domino: presetDominoField,
    gears: presetGearWall,
    tower: presetCollapseTower,
  };

  function step(dt = STEP) {
    engine.step(dt);
    world.elapsed += dt;
    // Bomb fuses tick down and blow.
    for (const bomb of [...world.bombs]) {
      bomb.fuse -= dt;
      if (bomb.fuse <= 0) detonate(bomb);
    }
    // Chain-reaction meter: an impact refreshes it, silence lets it fade.
    let loud = false;
    for (const ev of engine.events) {
      if (ev.type === 'impact' && ev.mag > 0.45) loud = true;
      if (ev.type === 'explosion') world.shake = Math.max(world.shake, 12);
    }
    if (loud) {
      world.chain += 1;
      world.chainTimer = 1.2;
      world.chainBest = Math.max(world.chainBest, world.chain);
    } else if (world.chainTimer > 0) {
      world.chainTimer -= dt;
      if (world.chainTimer <= 0) world.chain = 0;
    }
    if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
    // Goal zones: a fast body inside one rings it.
    for (const goal of world.goals) {
      if (goal.hit) continue;
      for (const entry of world.placed) {
        if (!entry.body) continue;
        const b = entry.body;
        const cx = b.kind === 'ball' ? b.p.x : b.kind === 'gear' ? b.center.x : (b.pts[0].x + b.pts[2].x) / 2;
        const cy = b.kind === 'ball' ? b.p.y : b.kind === 'gear' ? b.center.y : (b.pts[0].y + b.pts[2].y) / 2;
        const vx = b.kind === 'ball' ? b.p.x - b.p.px : 0;
        const vy = b.kind === 'ball' ? b.p.y - b.p.py : 0;
        const speed = Math.hypot(vx, vy) / STEP;
        if (Math.hypot(cx - goal.x, cy - goal.y) < goal.r && speed > 60) {
          goal.hit = true;
          goal.hitAt = world.elapsed;
          engine.events.push({ type: 'goal', x: goal.x, y: goal.y, kind: goal.kind });
        }
      }
    }
  }

  baseSegments();

  // Attach the methods to the world itself and return that same object: a
  // spread copy would go stale the first time a method reassigns a list.
  Object.assign(world, {
    baseSegments,
    addFurniture,
    addGoal,
    spawnBall,
    spawnCrate,
    spawnPlank,
    spawnGear,
    spawnDomino,
    spawnWheel,
    spawnFunnel,
    spawnBelt,
    spawnPortal,
    spawnBomb,
    spawnSand,
    spawnSpring,
    spawnRope,
    togglePin,
    eraseAt,
    bodyAt,
    particleAt,
    clearAll,
    reset,
    presets,
    step,
  });
  return world;
}
