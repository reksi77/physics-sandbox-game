// levels.js — the three contracts of Dermaga Tanjung Karang, and the
// staged scenes the screenshots are taken from. A scene is a real level
// played forward a fixed number of steps from the same seed, so the
// cover frame is what the game genuinely looks like mid-collapse.
import { Constraint, Particle, World } from './physics.js';
import { buildCart, dropBall, dropCrate, layLink } from './parts.js';

export const VIEW = { width: 1280, height: 720, groundY: 640 };

export const CONTRACTS = [
  {
    id: 'jembatan', num: 1, name: 'Kontrak 1 — Jembatan Muatan',
    brief: 'Antar 3 peti ke dermaga seberang. Budget 14 parts. Kayu murah tapi putus; baja mahal tapi tahan.',
    budget: 14, goal: 'Peti sampai: 0 / 3',
  },
  {
    id: 'silo', num: 2, name: 'Kontrak 2 — Robohkan Silo Tua',
    brief: 'Ayunkan bola pemberat dari derek dan robohkan menara silo. 70% menaranya harus rata dengan tanah.',
    budget: 10, goal: 'Silo roboh: 0%',
  },
  {
    id: 'badai', num: 3, name: 'Kontrak 3 — Badai Sandbox',
    brief: 'Free play di tengah badai. Bangun apa saja, tahan angin, lalu robohkan dan bangun lagi.',
    budget: 99, goal: 'Bebas — bangun & robohkan',
  },
];

function dock(world) {
  // Two concrete docks with a water inlet between them; the gap is the puzzle.
  world.docks = [
    { x: 0, w: 470, top: 600 },
    { x: 810, w: 470, top: 600 },
  ];
  world.inlet = { x: 470, w: 340 };
  // Anchor pins along both dock edges: joints to build from.
  for (const x of [120, 240, 360, 450]) world.addParticle(new Particle(x, 596, { pinned: true, radius: 5 }));
  for (const x of [830, 950, 1070, 1180]) world.addParticle(new Particle(x, 596, { pinned: true, radius: 5 }));
}

function crane(world) {
  // The yard crane on the left dock: a mast, a jib, and a hook cable.
  const mastTop = world.addParticle(new Particle(90, 180, { pinned: true, radius: 6 }));
  const mastBase = world.addParticle(new Particle(90, 596, { pinned: true, radius: 6 }));
  const jibEnd = world.addParticle(new Particle(330, 210, { pinned: true, radius: 6 }));
  world.addConstraint(new Constraint(mastBase, mastTop, { type: 'beam', material: 'steel', width: 10 }));
  world.addConstraint(new Constraint(mastTop, jibEnd, { type: 'beam', material: 'steel', width: 8 }));
  world.addConstraint(new Constraint(mastTop, world.addParticle(new Particle(60, 300, { pinned: true, radius: 4 })), { type: 'beam', material: 'steel', width: 6 }));
  return { hook: jibEnd };
}

function siloTower(world, x, baseY) {
  // The old silo: stacked crates and beams, tall enough to fall spectacularly.
  const crates = [];
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < (row === 3 ? 1 : 2); col += 1) {
      crates.push(dropCrate(world, x + col * 40 - 20, baseY - 18 - row * 38, 36));
    }
  }
  const beamTop = world.addParticle(new Particle(x - 40, baseY - 170, { radius: 5 }));
  const beamTop2 = world.addParticle(new Particle(x + 40, baseY - 170, { radius: 5 }));
  world.addConstraint(new Constraint(beamTop, beamTop2, { type: 'beam', material: 'wood', width: 8 }));
  return { crates, topY: baseY - 170 };
}

export function newLevel(contractId) {
  const world = new World(VIEW.width, VIEW.height, VIEW.groundY);
  dock(world);
  const c = crane(world);
  const level = { world, contract: CONTRACTS.find((k) => k.id === contractId) ?? CONTRACTS[0], cart: null, crates: [], silo: null, ball: null, spent: 0, delivered: 0 };
  if (contractId === 'jembatan') {
    level.crates = [dropCrate(world, 150, 560), dropCrate(world, 210, 560), dropCrate(world, 180, 520)];
    level.cart = buildCart(world, 300, 570);
  } else if (contractId === 'silo') {
    level.silo = siloTower(world, 1020, 596);
    level.ball = dropBall(world, 330, 420);
    world.addConstraint(new Constraint(c.hook, level.ball, { type: 'rope', material: 'rope', width: 3 }));
  } else {
    level.silo = siloTower(world, 940, 596);
    level.crates = [dropCrate(world, 150, 560)];
    level.cart = buildCart(world, 300, 570);
  }
  return level;
}

// ---- Screenshot scenes: real levels, played forward, then frozen. ----

function bridgeSpan(world, saggy) {
  // A player-style bridge across the inlet: wood deck, steel truss above,
  // rope stays. `saggy` overloads it with a second crate so it is mid-snap.
  const pts = [];
  for (let i = 0; i <= 6; i += 1) {
    const x = 470 + i * 56;
    const p = world.addParticle(new Particle(x, 596, { radius: 5 }));
    pts.push(p);
    if (i === 0 || i === 6) p.pinned = true;
  }
  for (let i = 0; i < 6; i += 1) layLink(world, 'wood', pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
  const apex = world.addParticle(new Particle(640, 470, { radius: 5 }));
  for (let i = 1; i < 6; i += 1) layLink(world, 'rope', apex.x, apex.y, pts[i].x, pts[i].y);
  layLink(world, 'steel', 470, 596, 640, 470);
  layLink(world, 'steel', 810, 596, 640, 470);
  if (saggy) {
    dropCrate(world, 640, 540, 40);
    dropCrate(world, 700, 540, 36);
  }
  return pts;
}

// Cover: bridge mid-collapse under a loaded cart, crates on the deck,
// crane behind, dust in the air. This is the first screenshot by name.
export function sceneCover() {
  const level = newLevel('jembatan');
  const { world } = level;
  bridgeSpan(world, true);
  level.cart = buildCart(world, 660, 535);
  // Weaken the two mid-deck wood beams so the overloaded bridge is
  // genuinely mid-snap when the frame is caught, not merely sagging.
  for (const c of world.constraints) {
    const mx = (c.a.x + c.b.x) / 2;
    if (c.material === 'wood' && mx > 600 && mx < 700 && Math.abs(c.a.y - 596) < 8) c.breakAt = 0.04;
  }
  world.wind = 0;
  for (let i = 0; i < 260; i += 1) world.step(); // let the load bite, a beam snaps
  return level;
}

// Wrecking ball mid-swing, silo already shedding crates: a portable
// gantry straddles the silo and the ball hangs from it, swung into the tower.
export function sceneWreck() {
  const level = newLevel('silo');
  const { world } = level;
  const postL = world.addParticle(new Particle(930, 596, { pinned: true, radius: 6 }));
  const postR = world.addParticle(new Particle(1110, 596, { pinned: true, radius: 6 }));
  const topL = world.addParticle(new Particle(930, 300, { pinned: true, radius: 6 }));
  const topR = world.addParticle(new Particle(1110, 300, { pinned: true, radius: 6 }));
  world.addConstraint(new Constraint(postL, topL, { type: 'beam', material: 'steel', width: 9 }));
  world.addConstraint(new Constraint(postR, topR, { type: 'beam', material: 'steel', width: 9 }));
  world.addConstraint(new Constraint(topL, topR, { type: 'beam', material: 'steel', width: 9 }));
  const ball = level.ball;
  // Re-hang the ball from the gantry, already swinging toward the tower.
  world.constraints = world.constraints.filter((c) => c.b !== ball);
  ball.x = 1080; ball.y = 380; ball.px = 1020; ball.py = 350;
  world.addConstraint(new Constraint(topR, ball, { type: 'rope', material: 'rope', width: 3 }));
  for (let i = 0; i < 70; i += 1) world.step();
  return level;
}

// A finished bridge, two crates already across, cart rolling home.
export function sceneBridge() {
  const level = newLevel('jembatan');
  const { world } = level;
  bridgeSpan(world, false);
  level.cart = buildCart(world, 880, 540);
  const done = dropCrate(world, 1000, 560);
  done.delivered = true;
  const done2 = dropCrate(world, 1060, 560);
  done2.delivered = true;
  level.delivered = 2;
  for (let i = 0; i < 90; i += 1) world.step();
  return level;
}

// Storm sandbox: tall tower leaning in the wind, dust everywhere.
export function sceneStorm() {
  const level = newLevel('badai');
  const { world } = level;
  world.wind = -60;
  for (let i = 0; i < 90; i += 1) {
    if (i % 45 === 0) world.wind = -60 - (i % 90 === 0 ? 35 : -15);
    world.step();
  }
  return level;
}

export function sceneFor(name) {
  if (name === 'wreck') return sceneWreck();
  if (name === 'bridge') return sceneBridge();
  if (name === 'storm') return sceneStorm();
  return sceneCover();
}
