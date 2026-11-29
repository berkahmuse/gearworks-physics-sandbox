// GEARWORKS input: mouse tools and keyboard shortcuts. Drag to size balls,
// crates and gears; drag a line for planks, funnels and belts; click-click for
// springs and ropes; click a gear to toggle its motor. Coordinates are world
// units (the canvas is scaled to fit the window, see main.js).
import { TOOL_BY_KEY } from './parts.js';

export function createInput(canvas, hooks) {
  const state = {
    tool: 'ball',
    mouse: { x: 0, y: 0, down: false, startX: 0, startY: 0 },
    dragBody: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    linkFrom: null,
    preview: null,
    keys: new Set(),
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function setTool(id) {
    state.tool = id;
    state.linkFrom = null;
    state.preview = null;
    hooks.onToolChange?.(id);
  }

  function onDown(event) {
    const p = toWorld(event);
    state.mouse.down = true;
    state.mouse.startX = p.x;
    state.mouse.startY = p.y;
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    hooks.audio?.unlock();
    const tool = state.tool;

    if (tool === 'grab') {
      const entry = hooks.world.bodyAt(p.x, p.y);
      if (entry?.body) {
        state.dragBody = entry;
        const b = entry.body;
        const cx = b.kind === 'ball' ? b.p.x : b.kind === 'gear' ? b.center.x : (b.pts[0].x + b.pts[2].x) / 2;
        const cy = b.kind === 'ball' ? b.p.y : b.kind === 'gear' ? b.center.y : (b.pts[0].y + b.pts[2].y) / 2;
        state.dragOffsetX = cx - p.x;
        state.dragOffsetY = cy - p.y;
      }
      return;
    }
    if (tool === 'pin') {
      const entry = hooks.world.bodyAt(p.x, p.y);
      if (entry) {
        const pinned = hooks.world.togglePin(entry);
        hooks.onToast?.(pinned ? 'Pinned to the wall' : 'Unpinned');
        hooks.audio?.click();
      }
      return;
    }
    if (tool === 'eraser') {
      hooks.world.eraseAt(p.x, p.y, 40);
      hooks.audio?.click();
      return;
    }
    if (tool === 'bomb') {
      hooks.world.spawnBomb(p.x, p.y);
      hooks.audio?.place();
      hooks.onPlaced?.('bomb');
      return;
    }
    if (tool === 'sand') {
      hooks.world.spawnSand(p.x, p.y, 8);
      return;
    }
    if (tool === 'gear') {
      const entry = hooks.world.bodyAt(p.x, p.y);
      if (entry?.body?.kind === 'gear') {
        entry.body.motor = !entry.body.motor;
        entry.body.motorSpeed = entry.body.motor ? 1.8 : 0;
        entry.body.label = entry.body.motor ? 'Motor gear' : 'Gear';
        hooks.onToast?.(entry.body.motor ? 'Motor ON — this gear spins' : 'Motor OFF');
        hooks.audio?.gearClick();
        return;
      }
    }
    if (tool === 'spring' || tool === 'rope') {
      const particle = hooks.world.particleAt(p.x, p.y);
      if (!particle) {
        hooks.onToast?.('Click a part first');
        return;
      }
      if (!state.linkFrom) {
        state.linkFrom = particle;
        hooks.onToast?.('Now click the second part');
      } else {
        if (tool === 'spring') hooks.world.spawnSpring(state.linkFrom, particle);
        else hooks.world.spawnRope(state.linkFrom, particle);
        hooks.audio?.spring();
        hooks.onPlaced?.(tool);
        state.linkFrom = null;
      }
      return;
    }
    if (tool === 'portal') {
      hooks.world.spawnPortal(p.x, p.y);
      hooks.audio?.portal();
      hooks.onPlaced?.('portal');
      return;
    }
    if (tool === 'domino') {
      hooks.world.spawnDomino(p.x, p.y);
      hooks.audio?.place();
      hooks.onPlaced?.('domino');
      return;
    }
    // Drag-to-size tools: ball, bouncy, crate, wheel, gear; drag-a-line: plank, funnel, belt.
    state.preview = { tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
  }

  function onMove(event) {
    const p = toWorld(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    if (!state.mouse.down) return;
    const tool = state.tool;
    if (tool === 'grab' && state.dragBody) {
      const b = state.dragBody.body;
      const tx = p.x + state.dragOffsetX;
      const ty = p.y + state.dragOffsetY;
      const parts = b.kind === 'ball' ? [b.p] : b.kind === 'box' ? b.pts : [b.center, ...b.rim];
      const cx = b.kind === 'ball' ? b.p.x : b.kind === 'gear' ? b.center.x : (b.pts[0].x + b.pts[2].x) / 2;
      const cy = b.kind === 'ball' ? b.p.y : b.kind === 'gear' ? b.center.y : (b.pts[0].y + b.pts[2].y) / 2;
      const dx = tx - cx;
      const dy = ty - cy;
      for (const pt of parts) {
        pt.x += dx;
        pt.y += dy;
        pt.px = pt.x;
        pt.py = pt.y;
      }
      return;
    }
    if (tool === 'eraser') {
      hooks.world.eraseAt(p.x, p.y, 40);
      return;
    }
    if (tool === 'sand') {
      hooks.world.spawnSand(p.x, p.y, 8);
      return;
    }
    if (state.preview) {
      state.preview.x2 = p.x;
      state.preview.y2 = p.y;
    }
  }

  function onUp(event) {
    const p = toWorld(event);
    state.mouse.down = false;
    if (state.dragBody) {
      state.dragBody = null;
      return;
    }
    const prev = state.preview;
    if (!prev) return;
    state.preview = null;
    const { tool } = prev;
    const w = hooks.world;
    const len = Math.hypot(prev.x2 - prev.x1, prev.y2 - prev.y1);
    if (tool === 'plank') {
      if (len > 24) { w.spawnPlank(prev.x1, prev.y1, prev.x2, prev.y2); hooks.audio?.place(); hooks.onPlaced?.('plank'); }
    } else if (tool === 'funnel') {
      if (len > 30) { w.spawnFunnel(prev.x1, prev.y1, prev.x2, prev.y2); hooks.audio?.place(); hooks.onPlaced?.('funnel'); }
    } else if (tool === 'belt') {
      if (len > 40) { w.spawnBelt(prev.x1, prev.y1, prev.x2, prev.y2); hooks.audio?.place(); hooks.onPlaced?.('belt'); }
    } else if (tool === 'ball' || tool === 'bouncy') {
      const r = Math.max(10, Math.min(46, len / 2 || 18));
      w.spawnBall(prev.x1, prev.y1, r, tool);
      hooks.audio?.place();
      hooks.onPlaced?.(tool);
    } else if (tool === 'crate') {
      const size = Math.max(24, Math.min(110, len || 54));
      w.spawnCrate(prev.x1, prev.y1, size);
      hooks.audio?.place();
      hooks.onPlaced?.('crate');
    } else if (tool === 'wheel') {
      const r = Math.max(14, Math.min(48, len / 2 || 26));
      w.spawnWheel(prev.x1, prev.y1, r);
      hooks.audio?.place();
      hooks.onPlaced?.('wheel');
    } else if (tool === 'gear') {
      const r = Math.max(22, Math.min(80, len / 2 || 40));
      w.spawnGear(prev.x1, prev.y1, r, 'gear', event.shiftKey);
      hooks.audio?.place();
      hooks.onPlaced?.('gear');
    }
  }

  function onKey(event) {
    const key = event.key.toLowerCase();
    if (TOOL_BY_KEY[key]) {
      setTool(TOOL_BY_KEY[key].id);
      return;
    }
    if (key === ' ') { event.preventDefault(); hooks.onTogglePause?.(); }
    else if (key === 'g') hooks.onToggleGravity?.();
    else if (key === 'w') hooks.onToggleWind?.();
    else if (key === 'c') hooks.onClear?.();
    else if (key === 'm') hooks.onToggleMute?.();
    else if (key === '.') hooks.onStepOnce?.();
    else if (key === 'h') hooks.onToggleHelp?.();
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', () => { state.mouse.down = false; state.dragBody = null; });
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    state,
    setTool,
    /** The drag preview the renderer draws, in render.js preview shape terms. */
    getPreview() {
      const prev = state.preview;
      if (!prev) return null;
      if (prev.tool === 'plank' || prev.tool === 'funnel' || prev.tool === 'belt') {
        return { shape: 'line', x1: prev.x1, y1: prev.y1, x2: prev.x2, y2: prev.y2 };
      }
      if (prev.tool === 'crate') {
        const size = Math.max(24, Math.min(110, Math.hypot(prev.x2 - prev.x1, prev.y2 - prev.y1) || 54));
        return { shape: 'box', x: prev.x1, y: prev.y1, w: size, h: size };
      }
      const r = Math.max(10, Math.min(80, Math.hypot(prev.x2 - prev.x1, prev.y2 - prev.y1) / 2 || 18));
      return { shape: 'circle', x: prev.x1, y: prev.y1, r };
    },
  };
}
