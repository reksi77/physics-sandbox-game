// ui.js — the build toolbar, the contract bar and the mouse.
// One job: turn clicks and drags into parts, and show the player the
// budget, the goal and the force in the build — all legible at thumbnail size.
import { PARTS, dropBall, dropCrate, dropWheel, eraseAt, layLink, pinJoint } from './parts.js';

export function buildToolbar(game, root) {
  const bar = document.createElement('div');
  bar.id = 'toolbar';
  const title = document.createElement('div');
  title.className = 'tb-title';
  title.textContent = '🔧 TOOLBOX — klik part, lalu drag di dermaga';
  bar.appendChild(title);
  const grid = document.createElement('div');
  grid.className = 'tb-grid';
  for (const [key, part] of Object.entries(PARTS)) {
    const b = document.createElement('button');
    b.className = 'tool';
    b.dataset.part = key;
    b.innerHTML = `<span class="ic">${part.icon}</span><span class="nm">${part.name}</span><span class="cost">${part.cost === 0 ? 'FREE' : part.cost + ' pts'}</span>`;
    b.title = part.hint;
    b.addEventListener('click', () => game.selectPart(key));
    grid.appendChild(b);
  }
  bar.appendChild(grid);
  const actions = document.createElement('div');
  actions.className = 'tb-actions';
  const mkBtn = (label, fn, id) => {
    const b = document.createElement('button');
    b.className = 'act'; b.id = id; b.textContent = label;
    b.addEventListener('click', fn);
    actions.appendChild(b);
    return b;
  };
  mkBtn('↩ Undo', () => game.undo(), 'btn-undo');
  mkBtn('⌫ Hapus', () => game.selectPart('erase'), 'btn-erase');
  mkBtn('⏸ Jeda', () => game.togglePause(), 'btn-pause');
  mkBtn('💨 Angin', () => game.gust(), 'btn-wind');
  mkBtn('🧹 Bersihkan', () => game.clearBuild(), 'btn-clear');
  bar.appendChild(actions);
  const hint = document.createElement('div');
  hint.className = 'tb-hint';
  hint.id = 'hint';
  hint.textContent = 'Pilih Balok Kayu, lalu drag dari pin kuning ke pin kuning.';
  bar.appendChild(hint);
  root.appendChild(bar);
  return { bar, hint };
}

export function buildContractBar(game, root, contracts) {
  const bar = document.createElement('div');
  bar.id = 'contracts';
  for (const c of contracts) {
    const b = document.createElement('button');
    b.className = 'contract';
    b.dataset.id = c.id;
    b.innerHTML = `<b>${c.name}</b><span>${c.brief}</span>`;
    b.addEventListener('click', () => game.loadContract(c.id));
    bar.appendChild(b);
  }
  root.appendChild(bar);
  return bar;
}

export function buildHud(game, root) {
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.innerHTML = `
    <div class="hud-box"><span class="hud-label">BUDGET</span><span id="hud-budget">14</span></div>
    <div class="hud-box"><span class="hud-label">GOAL</span><span id="hud-goal">Peti sampai: 0 / 3</span></div>
    <div class="hud-box"><span class="hud-label">GAYA</span><span id="hud-force">0</span></div>
    <div class="hud-box win" id="hud-win" hidden>★ KONTRAK SELESAI ★</div>`;
  root.appendChild(hud);
  return hud;
}

// Mouse + touch on the canvas: drag lays beams/ropes/springs, click drops
// wheels, crates, balls and pins, erase removes what is under the cursor.
export function bindCanvasInput(game, canvas) {
  let dragStart = null;
  let dragNow = null;
  const toWorld = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (canvas.width / r.width), y: (ev.clientY - r.top) * (canvas.height / r.height) };
  };
  canvas.addEventListener('mousedown', (ev) => {
    const p = toWorld(ev);
    if (game.selected === 'erase') { game.erase(p.x, p.y); return; }
    if (['wood', 'steel', 'rope', 'spring'].includes(game.selected)) { dragStart = p; dragNow = p; return; }
    game.placeClick(p.x, p.y);
  });
  canvas.addEventListener('mousemove', (ev) => { if (dragStart) dragNow = toWorld(ev); });
  canvas.addEventListener('mouseup', (ev) => {
    if (!dragStart) return;
    const p = toWorld(ev);
    game.placeDrag(dragStart, p);
    dragStart = null; dragNow = null;
  });
  canvas.addEventListener('mouseleave', () => { dragStart = null; dragNow = null; });
  return {
    dragPreview() { return dragStart ? { from: dragStart, to: dragNow } : null; },
  };
}

export { dropBall, dropCrate, dropWheel, eraseAt, layLink, pinJoint };
