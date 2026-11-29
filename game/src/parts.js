// GEARWORKS parts: every tool the player can place, its defaults and what it
// costs in a challenge's parts budget. Sizes are in world units (1280 x 720).
export const WORLD_W = 1280;
export const WORLD_H = 720;
export const FLOOR_Y = 668;

export const TOOLS = [
  { id: 'grab', name: 'Grab', key: '1', icon: '✋', hint: 'Drag parts around. Hold Shift to pin a part in place.' },
  { id: 'ball', name: 'Steel Ball', key: '2', icon: '⚫', hint: 'Drag to set the size, release to drop it.' },
  { id: 'bouncy', name: 'Bouncy Ball', key: '3', icon: '🔴', hint: 'A light, springy ball that bounces high.' },
  { id: 'crate', name: 'Crate', key: '4', icon: '📦', hint: 'Drag to set the size of a wooden crate.' },
  { id: 'plank', name: 'Plank', key: '5', icon: '🪵', hint: 'Drag a line: a plank appears along it.' },
  { id: 'gear', name: 'Gear', key: '6', icon: '⚙️', hint: 'A toothed wheel. Click again on a gear to toggle its motor.' },
  { id: 'domino', name: 'Domino', key: '7', icon: '🁢', hint: 'A standing domino. Line them up, then tip the first.' },
  { id: 'wheel', name: 'Wheel', key: '8', icon: '🛞', hint: 'A rolling wheel with spokes — great for carts.' },
  { id: 'funnel', name: 'Funnel', key: '9', icon: '🔻', hint: 'Drag a line: two angled walls that guide falling balls.' },
  { id: 'belt', name: 'Conveyor', key: '0', icon: '➡️', hint: 'Drag a line: a belt that carries anything resting on it.' },
  { id: 'portal', name: 'Portal', key: 'P', icon: '🌀', hint: 'Place two portals: things falling into one pop out of the other.' },
  { id: 'spring', name: 'Spring', key: 'S', icon: '〰️', hint: 'Click two parts (or a part and the wall) to link them with a spring.' },
  { id: 'rope', name: 'Rope', key: 'R', icon: '🪢', hint: 'Click two parts to tie them together with a rope.' },
  { id: 'bomb', name: 'Bomb', key: 'B', icon: '💣', hint: 'Click to plant a bomb. It blows after a short fuse.' },
  { id: 'sand', name: 'Sand', key: 'N', icon: '⏳', hint: 'Hold and drag to pour sand. Piles up, flows, buries things.' },
  { id: 'pin', name: 'Pin', key: 'X', icon: '📌', hint: 'Click a part to pin it to the wall. Click again to unpin.' },
  { id: 'eraser', name: 'Eraser', key: 'E', icon: '🧽', hint: 'Click a part to remove it. Drag to sweep many away.' },
];

export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]));
export const TOOL_BY_KEY = Object.fromEntries(TOOLS.map((t) => [t.key.toLowerCase(), t]));

/** How many budget points one placed part costs inside a challenge. */
export const PART_COST = {
  ball: 1, bouncy: 1, crate: 1, plank: 1, gear: 2, domino: 1, wheel: 1,
  funnel: 1, belt: 2, portal: 2, spring: 1, rope: 1, bomb: 2, sand: 1,
};

/** Colours per material, kept in one place so the renderer and UI agree. */
export const MATERIALS = {
  steel: { fill: '#9aa7b8', edge: '#5d6b7d', name: 'Steel' },
  bouncy: { fill: '#ff5d5d', edge: '#b32e2e', name: 'Rubber' },
  wood: { fill: '#c98f4e', edge: '#8a5a24', name: 'Wood' },
  brass: { fill: '#e0a83c', edge: '#9a6f14', name: 'Brass' },
  iron: { fill: '#7d8896', edge: '#4a545f', name: 'Iron' },
  domino: { fill: '#f2ead8', edge: '#2b2b2b', name: 'Domino' },
  bomb: { fill: '#23232b', edge: '#000000', name: 'Bomb' },
  sand: { fill: '#e8c97a', edge: '#b8933f', name: 'Sand' },
  portalA: { fill: '#3ec6ff', edge: '#0b6fa8', name: 'Portal' },
  portalB: { fill: '#ff9f2e', edge: '#b25e00', name: 'Portal' },
};
