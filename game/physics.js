// physics.js — the verlet engine of Tanjung Karang Dockyard.
// One job: move particles, hold constraints, break them honestly.
// No library: every line here is ours, fixed-step and seeded so the
// same build always collapses the same way.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GRAVITY = 1500; // px/s^2, heavy enough that a crate lands with a thud
export const STEP = 1 / 60;

export class Particle {
  constructor(x, y, opts = {}) {
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.pinned = !!opts.pinned;
    this.radius = opts.radius ?? 4;
    this.mass = opts.mass ?? 1;
    this.kind = opts.kind ?? 'joint';
    this.dead = false;
  }
  velocity() { return { x: (this.x - this.px) / STEP, y: (this.y - this.py) / STEP }; }
}

// A link between two particles. Beams hold their length, ropes only pull,
// springs give. Every link knows how far it can be stretched before it snaps.
export class Constraint {
  constructor(a, b, opts = {}) {
    this.a = a; this.b = b;
    this.type = opts.type ?? 'beam'; // beam | rope | spring
    this.material = opts.material ?? 'wood'; // wood | steel | rope | spring
    this.rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.stiffness = opts.stiffness ?? (this.type === 'spring' ? 0.35 : 1);
    // strain at which the link snaps: wood gives first, steel holds longest
    this.breakAt = opts.breakAt ?? (this.material === 'steel' ? 0.22 : this.material === 'rope' ? 0.35 : 0.12);
    this.broken = false;
    this.strain = 0;
    this.width = opts.width ?? 7;
  }
  currentLength() { return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y); }
}

export class World {
  constructor(width, height, groundY) {
    this.width = width; this.height = height; this.groundY = groundY;
    this.particles = [];
    this.constraints = [];
    this.debris = []; // loose dust/spark motes, visual only
    this.wind = 0;
    this.time = 0;
    this.rng = mulberry32(7);
    this.onBreak = null; // (constraint) => void, renderer hooks dust + shake here
  }
  addParticle(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }
  removeConstraint(c) { c.broken = true; }
  prune() {
    this.constraints = this.constraints.filter((c) => !c.broken);
    this.particles = this.particles.filter((p) => !p.dead);
  }
  spawnDebris(x, y, n, color) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const sp = 40 + this.rng() * 160;
      this.debris.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.5 + this.rng() * 0.5, max: 1, color, r: 1.5 + this.rng() * 2.5 });
    }
    if (this.debris.length > 400) this.debris.splice(0, this.debris.length - 400);
  }
  // One fixed step: gravity, verlet, constraints, collisions, breaks.
  step() {
    this.time += STEP;
    const g = GRAVITY * STEP * STEP;
    for (const p of this.particles) {
      if (p.pinned || p.dead) continue;
      const nx = p.x + (p.x - p.px) * 0.985 + this.wind * STEP * STEP * 30;
      const ny = p.y + (p.y - p.py) * 0.985 + g;
      p.px = p.x; p.py = p.y; p.x = nx; p.y = ny;
    }
    for (let iter = 0; iter < 10; iter += 1) {
      for (const c of this.constraints) {
        if (c.broken) continue;
        const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - c.rest) / dist;
        // Ropes go slack instead of pushing apart; beams and springs hold both ways.
        if (c.type === 'rope' && diff < 0) continue;
        const k = c.stiffness * (c.type === 'spring' ? 0.5 : 1);
        const wa = c.a.pinned ? 0 : 1 / c.a.mass;
        const wb = c.b.pinned ? 0 : 1 / c.b.mass;
        const sum = wa + wb;
        if (sum === 0) continue;
        const ox = dx * diff * k, oy = dy * diff * k;
        if (!c.a.pinned) { c.a.x += ox * (wa / sum); c.a.y += oy * (wa / sum); }
        if (!c.b.pinned) { c.b.x -= ox * (wb / sum); c.b.y -= oy * (wb / sum); }
      }
    }
    // Break check: strain beyond the material's limit snaps the link.
    for (const c of this.constraints) {
      if (c.broken) continue;
      const len = c.currentLength();
      c.strain = Math.abs(len - c.rest) / c.rest;
      if (c.strain > c.breakAt) {
        c.broken = true;
        const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
        this.spawnDebris(mx, my, 14, c.material === 'steel' ? '#ffd34d' : '#c89b6a');
        if (this.onBreak) this.onBreak(c, mx, my);
      }
    }
    this.prune();
    // Ground, walls, and particle-vs-particle shove.
    for (const p of this.particles) {
      if (p.dead) continue;
      if (p.y + p.radius > this.groundY) {
        p.y = this.groundY - p.radius;
        // Ground friction: a crate that lands stops sliding, so piles stay put.
        p.px = p.x - (p.x - p.px) * 0.6;
      }
      if (p.y < 4) p.y = 4;
      if (p.x < p.radius) p.x = p.radius;
      if (p.x > this.width - p.radius) p.x = this.width - p.radius;
    }
    const ps = this.particles;
    for (let i = 0; i < ps.length; i += 1) {
      for (let j = i + 1; j < ps.length; j += 1) {
        const a = ps[i], b = ps[j];
        if (a.pinned && b.pinned) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / 2;
          const nx = dx / d, ny = dy / d;
          if (!a.pinned) { a.x -= nx * push; a.y -= ny * push; }
          if (!b.pinned) { b.x += nx * push; b.y += ny * push; }
        }
      }
    }
    // Debris drifts and fades.
    for (const d of this.debris) {
      d.x += d.vx * STEP; d.y += d.vy * STEP; d.vy += 300 * STEP; d.life -= STEP;
      if (d.y > this.groundY) { d.y = this.groundY; d.vy *= -0.3; d.vx *= 0.7; }
    }
    this.debris = this.debris.filter((d) => d.life > 0);
  }
  // Kinetic energy, for the HUD's "force" meter and for tests.
  totalEnergy() {
    let e = 0;
    for (const p of this.particles) {
      if (p.pinned) continue;
      const v = p.velocity();
      e += 0.5 * p.mass * (v.x * v.x + v.y * v.y);
    }
    return e;
  }
}
