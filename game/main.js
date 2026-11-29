// main.js — boots Dermaga Tanjung Karang: the loop, the contracts, the
// keyboard, and the staged scenes (?scene=cover|wreck|bridge|storm).
// A scene is a real level stepped forward a fixed number of times from
// seed 7, then frozen — the screenshot is the game, mid-collapse.
import { STEP } from './physics.js';
import { CONTRACTS, VIEW, newLevel, sceneFor } from './levels.js';
import { PARTS, buildCart, driveCart, dropBall, dropCrate, dropWheel, eraseAt, layLink, pinJoint } from './parts.js';
import { makeRenderer } from './renderer.js';
import { bindCanvasInput, buildContractBar, buildHud, buildToolbar } from './ui.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const renderer = makeRenderer(canvas);
const params = new URLSearchParams(location.search);
const sceneName = params.get('scene');

const game = {
  level: null,
  selected: 'wood',
  paused: false,
  placements: [], // undo stack: each entry undoes one player placement
  keys: {},
  input: null,
};

function setHint(text) {
  const el = document.getElementById('hint');
  if (el) el.textContent = text;
}

function refreshHud() {
  const { level } = game;
  if (!level) return;
  const budget = document.getElementById('hud-budget');
  if (budget) budget.textContent = String(Math.max(0, level.contract.budget - level.spent));
  const goal = document.getElementById('hud-goal');
  if (goal) goal.textContent = level.contract.id === 'jembatan'
    ? `Peti sampai: ${level.delivered} / 3`
    : level.contract.id === 'silo'
      ? `Silo roboh: ${siloFallenPercent(level)}%`
      : level.contract.goal;
  const force = document.getElementById('hud-force');
  if (force) force.textContent = String(Math.round(level.world.totalEnergy() / 1000));
  document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('active', b.dataset.part === game.selected));
  document.getElementById('btn-erase')?.classList.toggle('active', game.selected === 'erase');
  document.querySelectorAll('.contract').forEach((b) => b.classList.toggle('active', b.dataset.id === level.contract.id));
}

function siloFallenPercent(level) {
  if (!level.silo) return 0;
  let low = 0, total = 0;
  for (const crate of level.silo.crates) {
    for (const p of crate.corners) { total += 1; if (p.y > 540) low += 1; }
  }
  return total ? Math.round((low / total) * 100) : 0;
}

function checkWin(level) {
  const winEl = document.getElementById('hud-win');
  let won = false;
  if (level.contract.id === 'jembatan') {
    for (const crate of level.crates) {
      if (crate.delivered) continue;
      const cx = crate.corners.reduce((s, p) => s + p.x, 0) / 4;
      const cy = crate.corners.reduce((s, p) => s + p.y, 0) / 4;
      if (cx > 880 && cx < 1210 && cy > 500) { crate.delivered = true; level.delivered += 1; }
    }
    won = level.delivered >= 3;
  } else if (level.contract.id === 'silo') {
    won = siloFallenPercent(level) >= 70;
  }
  if (winEl) winEl.hidden = !won;
  return won;
}

game.selectPart = (key) => {
  game.selected = key;
  const part = PARTS[key];
  setHint(key === 'erase' ? 'Klik bagian bangunan untuk menghapusnya.' : part ? part.hint : '');
  refreshHud();
};

game.placeDrag = (from, to) => {
  const { level } = game;
  if (Math.hypot(to.x - from.x, to.y - from.y) < 24) return;
  const part = PARTS[game.selected];
  if (level.spent + part.cost > level.contract.budget) { setHint('Budget habis — hapus bagian lain atau ganti ke Kayu.'); return; }
  const c = layLink(level.world, game.selected, from.x, from.y, to.x, to.y);
  if (c) {
    level.spent += part.cost;
    game.placements.push({ undo() { c.broken = true; level.spent -= part.cost; } });
  }
  refreshHud();
};

game.placeClick = (x, y) => {
  const { level } = game;
  const world = level.world;
  if (game.selected === 'wheel' || game.selected === 'ball') {
    const part = PARTS[game.selected];
    if (level.spent + part.cost > level.contract.budget) { setHint('Budget habis.'); return; }
    const p = game.selected === 'wheel' ? dropWheel(world, x, y) : dropBall(world, x, y);
    level.spent += part.cost;
    game.placements.push({ undo() { p.dead = true; level.spent -= part.cost; } });
  } else if (game.selected === 'crate') {
    const crate = dropCrate(world, x, y);
    level.crates.push(crate);
    game.placements.push({ undo() { for (const p of crate.corners) p.dead = true; level.crates = level.crates.filter((c) => c !== crate); } });
  } else if (game.selected === 'pin') {
    const p = pinJoint(world, x, y);
    if (p) game.placements.push({ undo() { p.pinned = false; } });
  }
  refreshHud();
};

game.erase = (x, y) => {
  const hit = eraseAt(game.level.world, x, y);
  if (hit) { game.level.spent = Math.max(0, game.level.spent - 1); refreshHud(); }
};

game.undo = () => {
  const last = game.placements.pop();
  if (last) last.undo();
  refreshHud();
};

game.clearBuild = () => {
  while (game.placements.length) game.placements.pop().undo();
  game.level.world.prune();
  refreshHud();
};

game.togglePause = () => {
  game.paused = !game.paused;
  const b = document.getElementById('btn-pause');
  if (b) b.textContent = game.paused ? '▶ Jalan' : '⏸ Jeda';
};

game.gust = () => {
  game.level.world.wind = 320;
  game.level.world.spawnDebris(640, 300, 30, '#d8c9a3');
  setTimeout(() => { game.level.world.wind = 0; }, 900);
};

game.loadContract = (id) => {
  game.level = newLevel(id);
  game.placements = [];
  game.selected = 'wood';
  game.paused = false;
  game.level.world.onBreak = () => renderer.addShake(7);
  setHint(game.level.contract.brief);
  refreshHud();
};

// Keyboard: arrows drive the cart and swing the wrecking ball; Space pauses.
window.addEventListener('keydown', (ev) => {
  game.keys[ev.key] = true;
  if (ev.key === ' ') { ev.preventDefault(); game.togglePause(); }
  if (ev.key === 'z' && (ev.ctrlKey || ev.metaKey)) game.undo();
});
window.addEventListener('keyup', (ev) => { game.keys[ev.key] = false; });

function applyKeys() {
  const { level } = game;
  if (!level) return;
  const dir = (game.keys.ArrowRight ? 1 : 0) - (game.keys.ArrowLeft ? 1 : 0);
  if (dir !== 0) {
    if (level.cart) driveCart(level.cart, dir);
    if (level.ball) { level.ball.x += dir * 1.6; level.ball.px -= dir * 0.4; }
  }
}

buildToolbar(game, document.getElementById('side'));
buildContractBar(game, document.getElementById('top'), CONTRACTS);
buildHud(game, document.getElementById('top'));
game.input = bindCanvasInput(game, canvas);

if (sceneName) {
  game.level = sceneFor(sceneName);
  game.level.world.onBreak = () => renderer.addShake(7);
  game.paused = true; // frozen frame: the collapse, caught mid-air
  document.querySelectorAll('.contract').forEach((b) => b.classList.toggle('active', b.dataset.id === game.level.contract.id));
  refreshHud();
  checkWin(game.level);
} else {
  game.loadContract('jembatan');
}

let acc = 0;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!game.paused) {
    acc += dt;
    while (acc >= STEP) {
      applyKeys();
      game.level.world.step();
      acc -= STEP;
    }
    checkWin(game.level);
    refreshHud();
  }
  renderer.draw({ world: game.level.world, level: game.level });
  const preview = game.input?.dragPreview();
  if (preview) {
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(preview.from.x, preview.from.y); ctx.lineTo(preview.to.x, preview.to.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = game;
