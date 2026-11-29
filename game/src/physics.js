// GEARWORKS physics: a from-scratch Verlet engine. Particles carry position and
// previous position (so velocity is implicit); distance constraints hold bodies
// together; static segments are the floor, ramps, funnels and conveyor belts.
// Gears are particle rings whose rim is spun by an angular velocity, and meshing
// gears trade spin with each other. Portals teleport particles. Nothing here
// touches the DOM, so node can import it for a determinism self-check.
export const STEP = 1 / 60;

export function createParticle(x, y, radius, mass = 1, fixed = false) {
  return {
    x, y, px: x, py: y,
    r: radius,
    invMass: fixed || mass <= 0 ? 0 : 1 / mass,
    fixed,
    // Portal cooldown (seconds) so a particle cannot bounce between a pair.
    portalCool: 0,
    // Scratch fields the solver writes, never read by the game logic.
    hit: 0,
  };
}

export function createConstraint(a, b, rest, stiffness = 1, type = 'rod') {
  return { a, b, rest, stiffness, type };
}

/**
 * A static segment: floor, wall, ramp, funnel wall or conveyor belt.
 * kind: 'solid' | 'belt'. A belt drags touching particles along at beltSpeed.
 */
export function createSegment(x1, y1, x2, y2, kind = 'solid', beltSpeed = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  return { x1, y1, x2, y2, kind, beltSpeed, nx: -dy / len, ny: dx / len, len };
}

export function createEngine(width, height, options = {}) {
  const engine = {
    width,
    height,
    gravity: options.gravity ?? 900,
    gravitySign: 1,
    wind: 0,
    // Damping applied to Verlet velocity each step (air drag).
    damping: 0.999,
    particles: [],
    constraints: [],
    bodies: [],
    segments: [],
    portals: [],
    // Events the game drains once per step: impacts, bells, explosions.
    events: [],
    time: 0,
    // Cap so a sand hose can never flood the solver.
    maxParticles: options.maxParticles ?? 900,
  };

  function addParticle(p) {
    if (engine.particles.length >= engine.maxParticles) return null;
    engine.particles.push(p);
    return p;
  }

  function addConstraint(c) {
    engine.constraints.push(c);
    return c;
  }

  /** A lone round body: a ball, wheel or bomb. */
  function addBall(x, y, radius, mass = 1, extra = {}) {
    const p = addParticle(createParticle(x, y, radius, mass));
    if (!p) return null;
    const body = { kind: 'ball', p, r: radius, mass, ...extra };
    engine.bodies.push(body);
    return body;
  }

  /**
   * A rectangular body: a crate, plank or domino. Four corner particles held
   * by edge rods and two diagonals, so the frame stays rigid but can flex a
   * hair on hard hits, which reads as weight.
   */
  function addBox(cx, cy, w, h, angle = 0, mass = 1, extra = {}) {
    const hw = w / 2;
    const hh = h / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const corner = (lx, ly) => {
      const x = cx + lx * cos - ly * sin;
      const y = cy + lx * sin + ly * cos;
      return addParticle(createParticle(x, y, Math.min(hw, hh) * 0.55 + 2, mass / 4));
    };
    const pts = [corner(-hw, -hh), corner(hw, -hh), corner(hw, hh), corner(-hw, hh)];
    if (pts.includes(null)) return null;
    const rod = (a, b) => addConstraint(createConstraint(a, b, Math.hypot(a.x - b.x, a.y - b.y), 1, 'rod'));
    rod(pts[0], pts[1]);
    rod(pts[1], pts[2]);
    rod(pts[2], pts[3]);
    rod(pts[3], pts[0]);
    rod(pts[0], pts[2]);
    rod(pts[1], pts[3]);
    const body = { kind: 'box', pts, w, h, angle, mass, ...extra };
    engine.bodies.push(body);
    return body;
  }

  /**
   * A gear: a centre particle plus a ring of rim particles, spokes to the
   * centre and rim rods between neighbours. `motor` gears spin at motorSpeed
   * forever; free gears are spun by meshing with a neighbour or by a push.
   * With `axle` the centre is fixed, so the gear spins in place like a machine
   * part on a shaft; without it the gear is a loose wheel that can fall.
   */
  function addGear(cx, cy, radius, teeth = 10, motor = false, motorSpeed = 1.6, axle = true) {
    const center = addParticle(createParticle(cx, cy, Math.max(6, radius * 0.28), 4, axle));
    if (!center) return null;
    const rimCount = 8;
    const rim = [];
    for (let i = 0; i < rimCount; i++) {
      const a = (i / rimCount) * Math.PI * 2;
      const p = addParticle(createParticle(
        cx + Math.cos(a) * radius * 0.82,
        cy + Math.sin(a) * radius * 0.82,
        radius * 0.16, 0.6,
      ));
      if (!p) return null;
      rim.push(p);
    }
    for (const p of rim) addConstraint(createConstraint(center, p, radius * 0.82, 1, 'rod'));
    for (let i = 0; i < rimCount; i++) {
      const a = rim[i];
      const b = rim[(i + 1) % rimCount];
      addConstraint(createConstraint(a, b, Math.hypot(a.x - b.x, a.y - b.y), 1, 'rod'));
    }
    const body = {
      kind: 'gear', center, rim, r: radius, teeth,
      motor, motorSpeed, omega: motor ? motorSpeed : 0,
      angle: 0,
    };
    engine.bodies.push(body);
    return body;
  }

  function removeBody(body) {
    const drop = new Set();
    if (body.kind === 'ball') drop.add(body.p);
    if (body.kind === 'box') for (const p of body.pts) drop.add(p);
    if (body.kind === 'gear') {
      drop.add(body.center);
      for (const p of body.rim) drop.add(p);
    }
    engine.constraints = engine.constraints.filter((c) => !drop.has(c.a) && !drop.has(c.b));
    engine.particles = engine.particles.filter((p) => !drop.has(p));
    engine.bodies = engine.bodies.filter((b) => b !== body);
  }

  function removeParticle(p) {
    engine.constraints = engine.constraints.filter((c) => c.a !== p && c.b !== p);
    engine.particles = engine.particles.filter((q) => q !== p);
    engine.bodies = engine.bodies.filter((b) => b.p !== p && !(b.pts && b.pts.includes(p)));
  }

  function integrate(dt) {
    const g = engine.gravity * engine.gravitySign;
    for (const p of engine.particles) {
      if (p.invMass === 0) continue;
      const vx = (p.x - p.px) * engine.damping;
      const vy = (p.y - p.py) * engine.damping;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + engine.wind * dt * dt;
      p.y += vy + g * dt * dt;
      if (p.portalCool > 0) p.portalCool -= dt;
    }
  }

  function solveConstraints(iterations) {
    for (let it = 0; it < iterations; it++) {
      for (const c of engine.constraints) {
        const { a, b } = c;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        if (c.type === 'rope' && dist <= c.rest) continue;
        const diff = (dist - c.rest) / dist;
        const wSum = a.invMass + b.invMass;
        if (wSum === 0) continue;
        const k = c.stiffness * (c.type === 'spring' ? 0.5 : 1);
        const offX = dx * diff * k;
        const offY = dy * diff * k;
        a.x += offX * (a.invMass / wSum);
        a.y += offY * (a.invMass / wSum);
        b.x -= offX * (b.invMass / wSum);
        b.y -= offY * (b.invMass / wSum);
      }
    }
  }

  /** Push particles out of static segments; belts drag them along. */
  function collideSegments() {
    for (const p of engine.particles) {
      if (p.invMass === 0) continue;
      for (const s of engine.segments) {
        const dx = s.x2 - s.x1;
        const dy = s.y2 - s.y1;
        const lenSq = dx * dx + dy * dy || 1;
        let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
        const cx = s.x1 + dx * t;
        const cy = s.y1 + dy * t;
        let nx = p.x - cx;
        let ny = p.y - cy;
        let dist = Math.hypot(nx, ny);
        if (dist >= p.r) continue;
        if (dist < 0.0001) {
          nx = s.nx;
          ny = s.ny;
          dist = 0.0001;
        } else {
          nx /= dist;
          ny /= dist;
        }
        const push = p.r - dist;
        p.x += nx * push;
        p.y += ny * push;
        // Friction: kill some of the tangential slide, belts add their own.
        const vx = p.x - p.px;
        const vy = p.y - p.py;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          p.px += nx * vn * 0.4;
          p.py += ny * vn * 0.4;
        }
        if (s.kind === 'belt') {
          const bx = dx / s.len;
          const by = dy / s.len;
          p.px -= bx * s.beltSpeed * STEP;
          p.py -= by * s.beltSpeed * STEP;
        }
        // Impact speed in px/s (velocity is px per step, so divide by STEP).
        const impact = Math.abs(vn) / STEP;
        if (impact > 260) {
          engine.events.push({ type: 'impact', x: p.x, y: p.y, mag: Math.min(1, impact / 900) });
          p.hit = impact;
        }
      }
    }
  }

  /** Circle-vs-circle between every particle pair that can touch. */
  function collideParticles() {
    const ps = engine.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        const minDist = a.r + b.r;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist || distSq === 0) continue;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const wSum = a.invMass + b.invMass;
        if (wSum === 0) continue;
        const push = (minDist - dist) / wSum;
        a.x -= nx * push * a.invMass;
        a.y -= ny * push * a.invMass;
        b.x += nx * push * b.invMass;
        b.y += ny * push * b.invMass;
      }
    }
  }

  /** Spin gear rims, then let meshing gears trade angular velocity. */
  function driveGears(dt) {
    const gears = engine.bodies.filter((b) => b.kind === 'gear');
    for (const g of gears) {
      if (g.motor) g.omega = g.motorSpeed;
      else g.omega *= 0.995;
      g.angle += g.omega * dt;
      if (Math.abs(g.omega) < 0.001) continue;
      const w = g.omega;
      for (const p of g.rim) {
        const rx = p.x - g.center.x;
        const ry = p.y - g.center.y;
        // Tangential velocity for angular velocity w: v = w x r.
        const vx = -w * ry;
        const vy = w * rx;
        p.px = p.x - vx * dt;
        p.py = p.y - vy * dt;
      }
    }
    // Meshing: overlapping rims exchange spin, opposite directions.
    for (let i = 0; i < gears.length; i++) {
      for (let j = i + 1; j < gears.length; j++) {
        const a = gears[i];
        const b = gears[j];
        const dx = b.center.x - a.center.x;
        const dy = b.center.y - a.center.y;
        const dist = Math.hypot(dx, dy);
        const touch = a.r + b.r + 6;
        if (dist > touch || dist < 1) continue;
        const driver = Math.abs(a.omega) >= Math.abs(b.omega) ? a : b;
        const driven = driver === a ? b : a;
        const target = -driver.omega * (driver.r / driven.r);
        driven.omega += (target - driven.omega) * 0.35;
        // Keep the rims from sinking into each other (loose gears only;
        // axled gears hold their ground).
        if (a.center.invMass > 0 && b.center.invMass > 0) {
          const overlap = touch - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          a.center.x -= nx * overlap * 0.5;
          a.center.y -= ny * overlap * 0.5;
          b.center.x += nx * overlap * 0.5;
          b.center.y += ny * overlap * 0.5;
        }
      }
    }
  }

  /** Teleport particles that fall into a portal mouth. */
  function runPortals() {
    for (let i = 0; i + 1 < engine.portals.length; i += 2) {
      const A = engine.portals[i];
      const B = engine.portals[i + 1];
      for (const pair of [[A, B], [B, A]]) {
        const from = pair[0];
        const to = pair[1];
        for (const p of engine.particles) {
          if (p.invMass === 0 || p.portalCool > 0) continue;
          const dx = p.x - from.x;
          const dy = p.y - from.y;
          if (dx * dx + dy * dy > from.r * from.r) continue;
          const turn = to.angle - from.angle + Math.PI;
          const cos = Math.cos(turn);
          const sin = Math.sin(turn);
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          const ox = dx * cos - dy * sin;
          const oy = dx * sin + dy * cos;
          p.px = to.x + ox - (vx * cos - vy * sin);
          p.py = to.y + oy - (vx * sin + vy * cos);
          p.x = to.x + ox;
          p.y = to.y + oy;
          p.portalCool = 0.35;
          engine.events.push({ type: 'portal', x: to.x, y: to.y });
        }
      }
    }
  }

  /** Radial blast: shove everything away from (x, y). */
  function explode(x, y, radius, power) {
    for (const p of engine.particles) {
      if (p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 1) continue;
      const fall = 1 - dist / radius;
      const kick = power * fall;
      const nx = dx / dist;
      const ny = dy / dist;
      p.px -= nx * kick * STEP;
      p.py -= ny * kick * STEP;
    }
    engine.events.push({ type: 'explosion', x, y, mag: 1 });
  }

  function step(dt = STEP) {
    engine.events.length = 0;
    integrate(dt);
    driveGears(dt);
    solveConstraints(3);
    collideSegments();
    collideParticles();
    solveConstraints(1);
    runPortals();
    engine.time += dt;
  }

  // Attach the methods to the engine itself and return that same object:
  // a spread copy would go stale the first time a method reassigns a list.
  Object.assign(engine, {
    addParticle,
    addConstraint,
    addBall,
    addBox,
    addGear,
    removeBody,
    removeParticle,
    explode,
    step,
  });
  return engine;
}
