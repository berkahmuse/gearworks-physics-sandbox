// GEARWORKS renderer: paints the inventor's workshop — a teal pegboard wall,
// a warm wood workbench floor, brass gears with teeth, chalk labels — plus the
// particles, goal markers and floating feedback. All drawing is canvas 2D;
// the toolbar and panels are DOM, in ui.js.
import { WORLD_W, WORLD_H, FLOOR_Y, MATERIALS } from './parts.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  const floats = [];

  function burst(x, y, colour, count, speed = 160, size = 4, life = 0.7) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: life * (0.6 + Math.random() * 0.4), maxLife: life,
        size: size * (0.6 + Math.random() * 0.8), colour,
      });
    }
  }

  function floatText(x, y, text, colour = '#ffe9a8') {
    floats.push({ x, y, text, colour, life: 1.4, maxLife: 1.4 });
  }

  function drawBackground() {
    // Pegboard wall.
    const wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    wall.addColorStop(0, '#274b5f');
    wall.addColorStop(1, '#1d3a4b');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, WORLD_W, FLOOR_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 32; x < WORLD_W; x += 48) {
      for (let y = 32; y < FLOOR_Y - 16; y += 48) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Pinned blueprint sketches on the wall.
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(150, 120, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(150, 74);
    ctx.lineTo(150, 166);
    ctx.moveTo(104, 120);
    ctx.lineTo(196, 120);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1050, 90);
    ctx.lineTo(1180, 150);
    ctx.lineTo(1050, 210);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    // Workbench floor.
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, WORLD_H);
    floor.addColorStop(0, '#8a5a24');
    floor.addColorStop(0.12, '#a9713a');
    floor.addColorStop(1, '#6e4519');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 0; x < WORLD_W; x += 90) ctx.fillRect(x, FLOOR_Y + 14, 2, WORLD_H - FLOOR_Y - 14);
    ctx.fillStyle = 'rgba(255,220,150,0.25)';
    ctx.fillRect(0, FLOOR_Y, WORLD_W, 3);
  }

  function drawSegment(seg) {
    ctx.save();
    ctx.lineCap = 'round';
    if (seg.kind === 'belt') {
      ctx.strokeStyle = '#3a3f4a';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 12]);
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = '#5d3a17';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.strokeStyle = '#c98f4e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBall(body) {
    const p = body.p;
    const mat = MATERIALS[body.material ?? 'steel'] ?? MATERIALS.steel;
    const grad = ctx.createRadialGradient(
      p.x - body.r * 0.35, p.y - body.r * 0.4, body.r * 0.15,
      p.x, p.y, body.r,
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, mat.fill);
    grad.addColorStop(1, mat.edge);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (body.wheel) {
      ctx.strokeStyle = 'rgba(20,20,30,0.7)';
      ctx.lineWidth = 3;
      const spin = (p.x / body.r) % (Math.PI * 2);
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * body.r * 0.85, p.y + Math.sin(a) * body.r * 0.85);
        ctx.stroke();
      }
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath();
      ctx.arc(p.x, p.y, body.r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.bomb) {
      ctx.strokeStyle = '#ffb03a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - body.r);
      ctx.quadraticCurveTo(p.x + 8, p.y - body.r - 12, p.x + 14, p.y - body.r - 8);
      ctx.stroke();
      const spark = 3 + Math.random() * 3;
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath();
      ctx.arc(p.x + 14, p.y - body.r - 8, spark, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBox(body) {
    const [a, b, c, d] = body.pts;
    const mat = MATERIALS[body.material ?? 'wood'] ?? MATERIALS.wood;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Wood grain / domino pips / crate cross.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    if (body.material === 'domino') {
      const cx = (a.x + c.x) / 2;
      const cy = (a.y + c.y) / 2;
      ctx.beginPath();
      ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.lineTo((c.x + d.x) / 2, (c.y + d.y) / 2);
      ctx.stroke();
      ctx.fillStyle = '#2b2b2b';
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 3, 0, Math.PI * 2);
      ctx.arc(cx, cy + 10, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGear(body) {
    const cx = body.center.x;
    const cy = body.center.y;
    const r = body.r;
    const gold = body.material === 'gold';
    const mat = gold ? { fill: '#ffd94d', edge: '#a87c00' } : MATERIALS.brass;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(body.angle);
    // Teeth.
    ctx.fillStyle = mat.fill;
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2;
    for (let i = 0; i < body.teeth; i++) {
      const a = (i / body.teeth) * Math.PI * 2;
      const a2 = a + (Math.PI * 2) / body.teeth / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.09) * r * 0.86, Math.sin(a - 0.09) * r * 0.86);
      ctx.lineTo(Math.cos(a - 0.05) * r * 1.04, Math.sin(a - 0.05) * r * 1.04);
      ctx.lineTo(Math.cos(a2 + 0.05) * r * 1.04, Math.sin(a2 + 0.05) * r * 1.04);
      ctx.lineTo(Math.cos(a2 + 0.09) * r * 0.86, Math.sin(a2 + 0.09) * r * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.9);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.4, mat.fill);
    grad.addColorStop(1, mat.edge);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spokes and hub.
    ctx.strokeStyle = 'rgba(90,55,0,0.55)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
      ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a3a12';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    if (body.motor) {
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPortal(mouth) {
    ctx.save();
    ctx.translate(mouth.x, mouth.y);
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, mouth.r);
    const col = mouth.colour === 'portalA' ? '62,198,255' : '255,159,46';
    grad.addColorStop(0, `rgba(${col},0.95)`);
    grad.addColorStop(0.6, `rgba(${col},0.45)`);
    grad.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, mouth.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${col},1)`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, mouth.r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, mouth.r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawGoal(goal) {
    ctx.save();
    ctx.translate(goal.x, goal.y);
    const pulse = 1 + Math.sin(Date.now() / 300) * 0.06;
    ctx.scale(pulse, pulse);
    if (goal.kind === 'bell') {
      ctx.fillStyle = goal.hit ? '#8dff9a' : '#ffd94d';
      ctx.beginPath();
      ctx.arc(0, 0, goal.r * 0.7, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-goal.r * 0.7, 0, goal.r * 1.4, 8);
      ctx.fillStyle = '#8a6d00';
      ctx.beginPath();
      ctx.arc(0, 14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d3a17';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(goal.hit ? 'RANG!' : 'BELL', 0, -goal.r - 8);
    } else if (goal.kind === 'cup') {
      ctx.strokeStyle = '#ff9f2e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-goal.r * 0.7, -goal.r * 0.5);
      ctx.lineTo(-goal.r * 0.5, goal.r * 0.6);
      ctx.lineTo(goal.r * 0.5, goal.r * 0.6);
      ctx.lineTo(goal.r * 0.7, -goal.r * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#5d3a17';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(goal.hit ? 'SCORED!' : 'CUP', 0, -goal.r - 8);
    } else if (goal.kind === 'flag') {
      ctx.strokeStyle = '#5d3a17';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, goal.r);
      ctx.lineTo(0, -goal.r);
      ctx.stroke();
      ctx.fillStyle = goal.hit ? '#8dff9a' : '#ff5d5d';
      ctx.beginPath();
      ctx.moveTo(0, -goal.r);
      ctx.lineTo(44, -goal.r + 14);
      ctx.lineTo(0, -goal.r + 28);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, goal.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawSand(world) {
    ctx.fillStyle = MATERIALS.sand.fill;
    for (const p of world.sand) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLift(world) {
    if (!world.lift) return;
    const l = world.lift;
    ctx.save();
    ctx.fillStyle = '#7d8896';
    ctx.strokeStyle = '#4a545f';
    ctx.lineWidth = 3;
    ctx.fillRect(l.x - l.w / 2, l.y - l.h / 2, l.w, l.h);
    ctx.strokeRect(l.x - l.w / 2, l.y - l.h / 2, l.w, l.h);
    ctx.strokeStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(l.x, l.y - l.h / 2);
    ctx.lineTo(l.x, 180);
    ctx.stroke();
    ctx.restore();
  }

  function drawPreview(preview) {
    if (!preview) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    if (preview.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(preview.x, preview.y, preview.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (preview.shape === 'line') {
      ctx.beginPath();
      ctx.moveTo(preview.x1, preview.y1);
      ctx.lineTo(preview.x2, preview.y2);
      ctx.stroke();
    } else if (preview.shape === 'box') {
      ctx.strokeRect(preview.x - preview.w / 2, preview.y - preview.h / 2, preview.w, preview.h);
    }
    ctx.restore();
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += 500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.life -= dt;
      if (f.life <= 0) { floats.splice(i, 1); continue; }
      f.y -= 30 * dt;
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.colour;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  /** Paint one frame. `view` carries the camera shake and the drag preview. */
  function draw(world, view = {}) {
    const shake = world.shake || 0;
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawBackground();
    for (const seg of world.engine.segments) {
      if (seg.y1 === FLOOR_Y && seg.y2 === FLOOR_Y) continue; // the bench is drawn already
      drawSegment(seg);
    }
    for (const goal of world.goals) drawGoal(goal);
    drawLift(world);
    for (const mouth of world.portalMouths) drawPortal(mouth);
    drawSand(world);
    for (const entry of world.placed) {
      const b = entry.body;
      if (!b) continue;
      if (b.kind === 'ball') drawBall(b);
      else if (b.kind === 'box') drawBox(b);
      else if (b.kind === 'gear') drawGear(b);
    }
    // Springs and ropes.
    for (const entry of world.placed) {
      if (entry.spring) {
        const c = entry.spring;
        ctx.strokeStyle = '#ffd34d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const segs = 8;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const x = c.a.x + (c.b.x - c.a.x) * t;
          const y = c.a.y + (c.b.y - c.a.y) * t + (i % 2 === 0 ? -6 : 6) * Math.sin(t * Math.PI);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      if (entry.rope) {
        const c = entry.rope;
        ctx.strokeStyle = '#e8d9b0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.a.x, c.a.y);
        ctx.quadraticCurveTo((c.a.x + c.b.x) / 2, Math.max(c.a.y, c.b.y) + 12, c.b.x, c.b.y);
        ctx.stroke();
      }
    }
    // Pins.
    ctx.fillStyle = '#ff5d5d';
    for (const pin of world.pins) {
      const b = pin.entry.body;
      if (!b) continue;
      const cx = b.kind === 'ball' ? b.p.x : b.kind === 'gear' ? b.center.x : (b.pts[0].x + b.pts[2].x) / 2;
      const cy = b.kind === 'ball' ? b.p.y : b.kind === 'gear' ? b.center.y : (b.pts[0].y + b.pts[2].y) / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📌', cx, cy + 3);
      ctx.fillStyle = '#ff5d5d';
    }
    drawPreview(view.preview);
    drawParticles(1 / 60);
    ctx.restore();
  }

  return { draw, burst, floatText, particles, floats };
}
