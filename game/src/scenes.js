// GEARWORKS staged shots: deterministic scenes for the screenshots. A shot
// rebuilds its scene from a seed, advances the simulation a fixed number of
// steps, and paints twice, so the same ?shot= URL always renders the same
// frame. The screenshots in screenshots/ come from these URLs.
import { FLOOR_Y } from './parts.js';
import { STEP } from './physics.js';

/**
 * Build and settle a shot scene. Returns { steps, label, cues } where cues are
 * { at, run } actions fired after that many steps, so a shot can drop fresh
 * parts in late and catch them mid-flight.
 * `world` is reset by each scene builder.
 */
export function stageShot(name, world) {
  const builders = {
    // Cover: the full workshop alive — gears meshing, a marble run in flight,
    // dominoes mid-topple, a tower mid-collapse, portals glowing.
    cover(w) {
      w.presets.marble();
      w.spawnBomb(1080, FLOOR_Y - 16);
      w.addGoal('bell', 1190, 610, 46, 'Bell');
      return {
        steps: 150,
        label: 'GEARWORKS — the workshop in motion',
        cues: [
          {
            at: 105,
            run() {
              w.spawnBall(340, 80, 20);
              w.spawnBall(700, 60, 16, 'bouncy');
              w.spawnWheel(980, 80, 26);
            },
          },
        ],
      };
    },
    // Dominoes toppling into the bell.
    domino(w) {
      w.presets.domino();
      // Tip the first domino to start the chain.
      const first = w.placed.find((e) => e.tool === 'domino');
      if (first?.body) {
        const p = first.body.pts[1];
        p.px -= 26;
      }
      w.spawnBall(660, 380, 18);
      return { steps: 130, label: 'Domino Rally — the chain is falling' };
    },
    // The gear wall, all six gears turning, a ball rolling down the ramp.
    gears(w) {
      w.presets.gears();
      w.spawnBall(900, 120, 16, 'bouncy');
      return { steps: 170, label: 'Gear Wall — every gear turning' };
    },
    // The collapse tower, a moment after the blast.
    marble(w) {
      w.presets.tower();
      const bomb = w.bombs[0];
      if (bomb) bomb.fuse = 2.0; // blow at step 120, caught mid-collapse at 165
      return { steps: 165, label: 'Collapse Tower — mid-collapse', cues: [] };
    },
  };
  const build = builders[name] ?? builders.cover;
  const scene = build(world);
  scene.cues = scene.cues ?? [];
  return scene;
}

/** Advance a staged scene its full steps, firing its cues on the way. */
export function playShot(world, scene) {
  const cues = [...(scene.cues ?? [])].sort((a, b) => a.at - b.at);
  for (let i = 0; i < scene.steps; i++) {
    while (cues.length > 0 && cues[0].at === i) cues.shift().run(world);
    world.step(STEP);
  }
}

export const SHOT_NAMES = ['cover', 'domino', 'gears', 'marble'];
