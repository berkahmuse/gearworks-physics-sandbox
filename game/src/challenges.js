// GEARWORKS challenges: four build-and-break puzzles with a parts budget and a
// star rating. Each one sets up its furniture and goals, then watches the world
// and reports 'won' (with stars) or 'playing'. The sandbox never uses this.
import { FLOOR_Y } from './parts.js';

export const CHALLENGES = [
  {
    id: 'domino-rally',
    name: 'Domino Rally',
    icon: '🁢',
    blurb: 'Bridge the gap with dominoes and ring the bell.',
    budget: 12,
    par: 9,
    setup(world) {
      world.addFurniture('ramp', 80, 560, 260, 620);
      world.spawnDomino(300, FLOOR_Y);
      world.addGoal('bell', 690, 612, 50, 'Bell');
      world.spawnBall(120, 470, 18);
      world.partsUsed = 0; // the starter pieces are free
    },
    check(world) {
      const bell = world.goals.find((g) => g.kind === 'bell');
      if (bell?.hit) return { won: true, detail: 'The bell rang!' };
      // A toppling domino that lands on the bell wins too, even if it is slow.
      if (bell) {
        for (const entry of world.placed) {
          const b = entry.body;
          if (!b) continue;
          const cx = b.kind === 'ball' ? b.p.x : b.kind === 'gear' ? b.center.x : (b.pts[0].x + b.pts[2].x) / 2;
          const cy = b.kind === 'ball' ? b.p.y : b.kind === 'gear' ? b.center.y : (b.pts[0].y + b.pts[2].y) / 2;
          if (Math.hypot(cx - bell.x, cy - bell.y) < bell.r + 12) {
            bell.hit = true;
            return { won: true, detail: 'The bell rang!' };
          }
        }
      }
      return { won: false };
    },
  },
  {
    id: 'gear-train',
    name: 'Gear Train',
    icon: '⚙️',
    blurb: 'Mesh gears from the motor to the lift and raise the ball to the flag.',
    budget: 8,
    par: 4,
    setup(world) {
      // Motor gear on the left, lift gear on the right, a gap to bridge.
      world.spawnGear(220, 300, 64, 'gear', true);
      world.spawnGear(1020, 300, 64, 'gear', false);
      world.addFurniture('rail', 1020, 360, 1020, FLOOR_Y);
      world.addFurniture('shelf', 940, 560, 1100, 560);
      world.spawnBall(1020, 520, 18);
      world.addGoal('flag', 1020, 180, 56, 'Flag');
      world.partsUsed = 0;
      // The lift: a platform that rises while the lift gear spins.
      world.lift = { x: 1020, y: 560, w: 160, h: 16, risen: 0 };
    },
    check(world) {
      const liftGear = world.placed
        .map((e) => e.body)
        .find((b) => b?.kind === 'gear' && !b.motor && Math.abs(b.center.x - 1020) < 5);
      if (liftGear && Math.abs(liftGear.omega) > 0.4 && world.lift) {
        world.lift.risen = Math.min(1, world.lift.risen + 0.004);
        world.lift.y = 560 - world.lift.risen * 340;
        const ball = world.placed.map((e) => e.body).find((b) => b?.kind === 'ball');
        if (ball && world.lift.risen > 0.15) {
          // Carry the ball up on the platform.
          const dx = ball.p.x - world.lift.x;
          if (Math.abs(dx) < world.lift.w / 2 && ball.p.y < world.lift.y + 30 && ball.p.y > world.lift.y - 60) {
            ball.p.y = world.lift.y - 20;
            ball.p.py = ball.p.y;
          }
        }
      }
      const flag = world.goals.find((g) => g.kind === 'flag');
      if (flag) {
        const ball = world.placed.map((e) => e.body).find((b) => b?.kind === 'ball');
        if (ball && Math.hypot(ball.p.x - flag.x, ball.p.y - flag.y) < flag.r) {
          flag.hit = true;
          return { won: true, detail: 'The ball reached the flag!' };
        }
      }
      return { won: false };
    },
  },
  {
    id: 'marble-maze',
    name: 'Marble Maze',
    icon: '🔻',
    blurb: 'Guide the marble through funnels and portals into the cup.',
    budget: 8,
    par: 5,
    setup(world) {
      world.addFurniture('ramp', 80, 220, 360, 300);
      world.addFurniture('wall', 420, 300, 420, 480);
      world.addFurniture('wall', 860, 200, 860, 420);
      world.addFurniture('ramp', 920, 420, 1200, 500);
      world.spawnBall(140, 160, 16);
      world.addGoal('cup', 1120, 620, 52, 'Cup');
      world.partsUsed = 0;
    },
    check(world) {
      const cup = world.goals.find((g) => g.kind === 'cup');
      if (cup) {
        const ball = world.placed.map((e) => e.body).find((b) => b?.kind === 'ball');
        if (ball && Math.hypot(ball.p.x - cup.x, ball.p.y - cup.y) < cup.r) {
          cup.hit = true;
          return { won: true, detail: 'Marble in the cup!' };
        }
        if (ball && ball.p.y > FLOOR_Y - 30 && ball.p.x < 700) {
          // The marble rolled out on the floor, far from the cup: it is lost.
          return { won: false, lost: ball.p.x < 500 && world.elapsed > 6 };
        }
      }
      return { won: false };
    },
  },
  {
    id: 'tower-takedown',
    name: 'Tower Takedown',
    icon: '💥',
    blurb: 'Knock the golden gear off its pedestal. Bombs and balls only.',
    budget: 6,
    par: 3,
    setup(world) {
      const bx = 820;
      for (let row = 0; row < 4; row++) {
        const y = FLOOR_Y - 27 - row * 54;
        const n = 3 - Math.floor(row / 2);
        for (let i = 0; i < n; i++) {
          world.spawnCrate(bx + (i - (n - 1) / 2) * 58, y, 54);
        }
      }
      const golden = world.spawnGear(bx, FLOOR_Y - 4 * 54 - 40, 34, 'gear', false, false);
      if (golden) {
        golden.body.material = 'gold';
        golden.body.label = 'Golden gear';
        world.goldenGear = golden.body;
      }
      world.addFurniture('ramp', 120, 560, 420, 640);
      world.addGoal('ground', bx, FLOOR_Y - 20, 120, 'Ground');
      world.partsUsed = 0;
    },
    check(world) {
      const g = world.goldenGear;
      if (g && g.center.y > FLOOR_Y - 60) {
        return { won: true, detail: 'The golden gear hit the ground!' };
      }
      return { won: false };
    },
  },
];

/** Stars for a win: 3 when the player beats par on parts and time, else 2, else 1. */
export function starsFor(challenge, partsUsed, seconds) {
  if (partsUsed <= challenge.par && seconds <= 45) return 3;
  if (partsUsed <= challenge.budget) return 2;
  return 1;
}

export function challengeById(id) {
  return CHALLENGES.find((c) => c.id === id) ?? null;
}
