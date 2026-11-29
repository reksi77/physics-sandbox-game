// parts.js — every thing a player can bolt, tie or roll in the yard.
// One job: turn a toolbar choice into particles and constraints, with a
// price in the contract budget. Materials behave differently on purpose:
// wood is cheap and snaps, steel holds, rope sags, springs bounce.
import { Constraint, Particle } from './physics.js';

export const PARTS = {
  wood:   { name: 'Balok Kayu',  cost: 1, icon: '▬', hint: 'Drag to lay a wooden beam — cheap, snaps under load' },
  steel:  { name: 'Balok Baja',  cost: 2, icon: '▬', hint: 'Drag to lay a steel beam — holds twice the strain' },
  rope:   { name: 'Tali Tambat', cost: 1, icon: '∿', hint: 'Drag to hang a rope — pulls only, goes slack' },
  spring: { name: 'Pegas Derek', cost: 2, icon: '∿', hint: 'Drag to fit a spring — stretches and bounces back' },
  wheel:  { name: 'Roda Karet',  cost: 2, icon: '◉', hint: 'Click to drop a rubber wheel — rolls, grips the deck' },
  crate:  { name: 'Peti Muatan', cost: 0, icon: '▣', hint: 'Click to drop a cargo crate — heavy, 3 must cross' },
  ball:   { name: 'Bola Pemberat', cost: 2, icon: '●', hint: 'Click to hang a wrecking ball — swing it with ← →' },
  pin:    { name: 'Pin Jangkar', cost: 0, icon: '⚓', hint: 'Click a joint to pin it to the dock — free, holds fast' },
};

export function findNearParticle(world, x, y, maxDist = 20) {
  let best = null; let bestD = maxDist;
  for (const p of world.particles) {
    if (p.kind === 'debris') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// A two-ended part (beam / rope / spring) laid from (x1,y1) to (x2,y2).
// Endpoints snap to nearby joints so builds connect instead of floating.
export function layLink(world, kind, x1, y1, x2, y2) {
  const a = findNearParticle(world, x1, y1) ?? world.addParticle(new Particle(x1, y1, { radius: 5 }));
  const b = findNearParticle(world, x2, y2) ?? world.addParticle(new Particle(x2, y2, { radius: 5 }));
  if (a === b) return null;
  const material = kind === 'wood' ? 'wood' : kind === 'steel' ? 'steel' : kind === 'rope' ? 'rope' : 'spring';
  const type = kind === 'rope' ? 'rope' : kind === 'spring' ? 'spring' : 'beam';
  const c = new Constraint(a, b, {
    type, material,
    width: kind === 'steel' ? 6 : kind === 'rope' ? 3 : kind === 'spring' ? 4 : 8,
    stiffness: kind === 'spring' ? 0.4 : 1,
  });
  world.addConstraint(c);
  return c;
}

export function dropWheel(world, x, y) {
  const p = world.addParticle(new Particle(x, y, { radius: 16, mass: 2, kind: 'wheel' }));
  return p;
}

// A crate is four corner joints held square: it keeps its shape, tips over,
// and can be stacked — the cargo every contract counts.
export function dropCrate(world, x, y, size = 34) {
  const h = size / 2;
  const corners = [
    world.addParticle(new Particle(x - h, y - h, { radius: 5, mass: 1.2, kind: 'crate' })),
    world.addParticle(new Particle(x + h, y - h, { radius: 5, mass: 1.2, kind: 'crate' })),
    world.addParticle(new Particle(x + h, y + h, { radius: 5, mass: 1.2, kind: 'crate' })),
    world.addParticle(new Particle(x - h, y + h, { radius: 5, mass: 1.2, kind: 'crate' })),
  ];
  const links = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of links) {
    world.addConstraint(new Constraint(corners[i], corners[j], { type: 'beam', material: 'wood', breakAt: 0.3, width: 5 }));
  }
  return { corners, cx: x, cy: y, size, delivered: false };
}

export function dropBall(world, x, y) {
  return world.addParticle(new Particle(x, y, { radius: 20, mass: 6, kind: 'ball' }));
}

export function pinJoint(world, x, y) {
  const p = findNearParticle(world, x, y, 24);
  if (p) p.pinned = true;
  return p;
}

// A cart the player can drive: two wheels, a plank chassis, a crate on top.
// Arrow keys push it; on a bridge that sags, the load is what breaks it.
export function buildCart(world, x, y) {
  const w1 = dropWheel(world, x - 26, y);
  const w2 = dropWheel(world, x + 26, y);
  const c1 = world.addParticle(new Particle(x - 30, y - 22, { radius: 5, mass: 1 }));
  const c2 = world.addParticle(new Particle(x + 30, y - 22, { radius: 5, mass: 1 }));
  const links = [
    new Constraint(w1, c1, { type: 'beam', material: 'steel', width: 5 }),
    new Constraint(w2, c2, { type: 'beam', material: 'steel', width: 5 }),
    new Constraint(c1, c2, { type: 'beam', material: 'wood', width: 8 }),
    new Constraint(w1, w2, { type: 'beam', material: 'steel', width: 4 }),
  ];
  for (const l of links) world.addConstraint(l);
  const crate = dropCrate(world, x, y - 52, 30);
  return { wheels: [w1, w2], chassis: [c1, c2], crate };
}

// Push the cart's wheels sideways; called while an arrow key is held.
export function driveCart(cart, dir) {
  for (const w of cart.wheels) {
    if (w.pinned) continue;
    w.x += dir * 2.2; w.px -= dir * 0.6;
  }
}

// Remove whatever link or joint sits under the cursor.
export function eraseAt(world, x, y) {
  for (const c of world.constraints) {
    const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < 16) { world.removeConstraint(c); return 'link'; }
  }
  for (const p of world.particles) {
    if (Math.hypot(p.x - x, p.y - y) < p.radius + 6) {
      p.dead = true;
      for (const c of world.constraints) if (c.a === p || c.b === p) c.broken = true;
      return 'joint';
    }
  }
  return null;
}
