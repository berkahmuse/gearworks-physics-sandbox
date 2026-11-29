// GEARWORKS UI: the DOM toolbar, top bar and challenge panel. The game itself
// is drawn on canvas; these are the buttons and readouts around it.
import { TOOLS, TOOL_BY_ID } from './parts.js';
import { CHALLENGES } from './challenges.js';

export function createUI(hooks) {
  const toolbar = document.getElementById('toolbar');
  const challengeSelect = document.getElementById('challenge-select');
  const presetSelect = document.getElementById('preset-select');
  const hint = document.getElementById('hint');
  const toast = document.getElementById('toast');
  const chainEl = document.getElementById('chain');
  const partsEl = document.getElementById('parts');
  const timerEl = document.getElementById('timer');
  const goalEl = document.getElementById('goal');
  const pauseBtn = document.getElementById('btn-pause');
  const gravityBtn = document.getElementById('btn-gravity');
  const windBtn = document.getElementById('btn-wind');
  const clearBtn = document.getElementById('btn-clear');
  const soundBtn = document.getElementById('btn-sound');
  const helpBtn = document.getElementById('btn-help');
  const helpPanel = document.getElementById('help');
  const winPanel = document.getElementById('win');
  const winText = document.getElementById('win-text');
  const winStars = document.getElementById('win-stars');
  const winAgain = document.getElementById('win-again');
  const winFree = document.getElementById('win-free');

  let toastTimer = null;
  let activeTool = 'ball';

  function showToast(text, ms = 2200) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
  }

  function setTool(id) {
    activeTool = id;
    for (const btn of toolbar.querySelectorAll('button')) {
      btn.classList.toggle('active', btn.dataset.tool === id);
    }
    const tool = TOOL_BY_ID[id];
    hint.textContent = tool ? `${tool.name} — ${tool.hint}` : '';
  }

  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.tool = tool.id;
    btn.title = `${tool.name} (${tool.key.toUpperCase()}) — ${tool.hint}`;
    btn.innerHTML = `<span class="tool-icon">${tool.icon}</span><span class="tool-name">${tool.name}</span><span class="tool-key">${tool.key.toUpperCase()}</span>`;
    btn.addEventListener('click', () => {
      setTool(tool.id);
      hooks.onTool?.(tool.id);
    });
    toolbar.appendChild(btn);
  }

  for (const c of CHALLENGES) {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `${c.icon} ${c.name} — ${c.blurb}`;
    challengeSelect.appendChild(opt);
  }
  challengeSelect.addEventListener('change', () => {
    const id = challengeSelect.value;
    if (id) hooks.onChallenge?.(id);
  });

  const PRESETS = [
    { id: 'marble', name: '🎢 Marble Run' },
    { id: 'domino', name: '🁢 Domino Field' },
    { id: 'gears', name: '⚙️ Gear Wall' },
    { id: 'tower', name: '🏰 Collapse Tower' },
  ];
  for (const p of PRESETS) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    presetSelect.appendChild(opt);
  }
  presetSelect.addEventListener('change', () => {
    const id = presetSelect.value;
    if (id) hooks.onPreset?.(id);
    presetSelect.value = '';
  });

  pauseBtn.addEventListener('click', () => hooks.onTogglePause?.());
  gravityBtn.addEventListener('click', () => hooks.onToggleGravity?.());
  windBtn.addEventListener('click', () => hooks.onToggleWind?.());
  clearBtn.addEventListener('click', () => hooks.onClear?.());
  soundBtn.addEventListener('click', () => hooks.onToggleMute?.());
  helpBtn.addEventListener('click', () => helpPanel.classList.toggle('open'));
  winAgain.addEventListener('click', () => {
    winPanel.classList.remove('show');
    hooks.onRetryChallenge?.();
  });
  winFree.addEventListener('click', () => {
    winPanel.classList.remove('show');
    hooks.onFreePlay?.();
  });

  function updateHud(state) {
    chainEl.textContent = state.chain > 1 ? `🔗 Chain x${state.chain}` : '';
    chainEl.classList.toggle('hot', state.chain >= 5);
    partsEl.textContent = state.budget === Infinity
      ? `Parts: ${state.partsUsed}`
      : `Parts: ${state.partsUsed}/${state.budget}`;
    partsEl.classList.toggle('over', state.partsUsed > state.budget);
    const s = Math.floor(state.elapsed);
    timerEl.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    goalEl.textContent = state.goalText ?? '';
    pauseBtn.textContent = state.paused ? '▶️ Play' : '⏸️ Pause';
    gravityBtn.textContent = state.gravityFlipped ? '⬆️ Gravity up' : '⬇️ Gravity down';
    windBtn.textContent = state.wind ? '💨 Wind on' : '🍃 Wind off';
    soundBtn.textContent = state.muted ? '🔇 Muted' : '🔊 Sound';
  }

  function showWin(detail, stars) {
    winText.textContent = detail;
    winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    winPanel.classList.add('show');
  }

  function hideWin() {
    winPanel.classList.remove('show');
  }

  function setChallengeSelect(id) {
    challengeSelect.value = id ?? '';
  }

  return {
    setTool,
    showToast,
    updateHud,
    showWin,
    hideWin,
    setChallengeSelect,
  };
}
