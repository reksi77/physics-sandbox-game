// renderer.js — everything the player sees, drawn on one canvas.
// One job: make weight, force and material read at a glance, even when
// the screenshot is shrunk to a thumbnail: big shapes, hard contrast,
// wood grain, steel rivets, rope twist, dust where things break.
export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let shake = 0;

  function woodBeam(a, b, width) {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#c89b6a';
    ctx.lineWidth = Math.max(2, width - 4);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // grain: a darker line along the beam
    ctx.strokeStyle = 'rgba(90,50,15,0.55)';
    ctx.lineWidth = 1.5;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    ctx.beginPath(); ctx.moveTo(a.x + (mx - a.x) * 0.2, a.y + (my - a.y) * 0.2);
    ctx.lineTo(a.x + (mx - a.x) * 0.8, a.y + (my - a.y) * 0.8); ctx.stroke();
  }
  function steelBeam(a, b, width) {
    ctx.strokeStyle = '#3d4a57';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#9fb2c3';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // rivets at both ends
    for (const p of [a, b]) {
      ctx.fillStyle = '#d7e2ec';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  function ropeLine(a, b) {
    ctx.strokeStyle = '#b98d4f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#e8c98a';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  function springLine(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.strokeStyle = '#c94f4f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const coils = 8;
    for (let i = 0; i <= coils * 2; i += 1) {
      const t = i / (coils * 2);
      const off = (i % 2 === 0 ? 0 : 7) * (i === 0 || i === coils * 2 ? 0 : 1);
      const x = a.x + dx * t + nx * off, y = a.y + dy * t + ny * off;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawConstraint(c) {
    // strain shows: a beam near its limit glows red-hot before it snaps
    if (c.type === 'spring') { springLine(c.a, c.b); return; }
    if (c.type === 'rope') { ropeLine(c.a, c.b); return; }
    if (c.material === 'steel') steelBeam(c.a, c.b, c.width);
    else woodBeam(c.a, c.b, c.width);
    if (c.strain > 0.06) {
      ctx.strokeStyle = `rgba(255,60,30,${Math.min(0.9, c.strain * 6)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    }
  }

  function drawParticle(p) {
    if (p.kind === 'wheel') {
      ctx.fillStyle = '#22262b';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a636d';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius - 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d7dee6';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2 + p.x * 0.01;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.radius - 4), p.y + Math.sin(a) * (p.radius - 4)); ctx.stroke();
      }
    } else if (p.kind === 'ball') {
      ctx.fillStyle = '#2b2f36';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a545f';
      ctx.beginPath(); ctx.arc(p.x - 6, p.y - 6, p.radius - 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius - 2, 0, Math.PI * 2); ctx.stroke();
    } else if (p.pinned) {
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCrate(corners) {
    const pts = corners;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = '#b5762e';
    ctx.fill();
    ctx.strokeStyle = '#6e4212';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function draw(state) {
    const { world, level } = state;
    ctx.save();
    if (shake > 0.5) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // Sky, sun, clouds, sea.
    const sky = ctx.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, '#7ec3e8'); sky.addColorStop(0.6, '#cfeef7'); sky.addColorStop(1, '#f7e8c8');
    ctx.fillStyle = sky; ctx.fillRect(-20, -20, 1320, 760);
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(1120, 110, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[220, 90, 1], [640, 60, 1.3], [980, 150, 0.8]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40 * s, cy + 6, 46 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Water in the inlet.
    ctx.fillStyle = '#2e7fa8';
    ctx.fillRect(470, 600, 340, 120);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i += 1) {
      const y = 622 + i * 16;
      ctx.fillRect(486 + ((i * 53 + Math.floor(world.time * 20)) % 300), y, 42, 3);
    }
    // Docks: concrete with hazard stripes at the edge.
    for (const d of world.docks ?? []) {
      ctx.fillStyle = '#8d8578';
      ctx.fillRect(d.x, d.top, d.w, 120);
      ctx.fillStyle = '#7a7264';
      ctx.fillRect(d.x, d.top, d.w, 8);
      ctx.fillStyle = '#e8b93b';
      for (let x = d.x + 6; x < d.x + d.w - 14; x += 28) {
        ctx.save();
        ctx.beginPath(); ctx.rect(x, d.top + 2, 14, 6); ctx.clip();
        ctx.fillStyle = '#222';
        ctx.fillRect(x, d.top + 2, 14, 6);
        ctx.restore();
        ctx.fillStyle = '#e8b93b';
        ctx.fillRect(x, d.top + 2, 14, 6);
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.moveTo(x + 4, d.top + 8); ctx.lineTo(x + 10, d.top + 2); ctx.lineTo(x + 14, d.top + 2); ctx.lineTo(x + 8, d.top + 8); ctx.closePath(); ctx.fill();
      }
    }
    // Distant containers and the yard sign.
    ctx.fillStyle = '#a34d3d'; ctx.fillRect(40, 520, 90, 76);
    ctx.fillStyle = '#3d6ea3'; ctx.fillRect(140, 540, 90, 56);
    ctx.fillStyle = '#3d8a4d'; ctx.fillRect(1010, 528, 90, 68);
    ctx.fillStyle = '#222';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('DERMAGA TANJUNG KARANG', 1000, 470);
    // Constraints first, then joints, then crates on top.
    for (const c of world.constraints) drawConstraint(c);
    for (const p of world.particles) drawParticle(p);
    for (const crate of level.crates) drawCrate(crate.corners);
    if (level.cart) drawCrate(level.cart.crate.corners);
    if (level.silo) for (const crate of level.silo.crates) drawCrate(crate.corners);
    // Delivery zone on the right dock.
    ctx.strokeStyle = '#2fae5f';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(880, 520, 330, 76);
    ctx.setLineDash([]);
    ctx.fillStyle = '#1e7d43';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('▼ ZONA MUATAN ▼', 950, 512);
    // Dust and sparks.
    for (const d of world.debris) {
      ctx.globalAlpha = Math.max(0, d.life);
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (shake > 0) shake *= 0.85;
  }

  return {
    draw,
    addShake(amount) { shake = Math.min(14, shake + amount); },
  };
}
