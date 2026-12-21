// Canvas renderer: a painted dawn, three parallax bands, a lit harbour
// town and one very round balloon. Everything is drawn in code —
// gradients, silhouettes and window-light — so the game ships no assets.

import { WORLD_W, CEILING } from './world.js';
import { currentTarget } from './state.js';
import { clamp, lerp, makeRng, TAU } from './random.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const S = 1.12; // pixels per metre

export function project(game, x, y) {
  return [
    (x - game.camX) * S + VIEW_W / 2,
    VIEW_H - (y - (game.camY - 150)) * S,
  ];
}

export function drawWorld(ctx, game, particles, now) {
  const level = game.level;
  const def = level.def;
  const shakeX = game.shake ? (Math.random() - 0.5) * 14 * game.shake : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * 10 * game.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  drawSky(ctx, game, now);
  drawCloudBand(ctx, game, 0, 0.35, 0.35, now);
  drawFarTown(ctx, game);
  drawCloudBand(ctx, game, 1, 0.6, 0.55, now);
  drawTown(ctx, game, now);
  drawTargets(ctx, game, now);
  drawSatchels(ctx, game, now);
  drawStorms(ctx, game, now);
  drawBirds(ctx, game, now);
  if (game.parcel) drawParcel(ctx, game, game.parcel.x, game.parcel.y, game.parcel.spin);
  drawBalloon(ctx, game, now);
  drawParticles(ctx, particles);
  drawCloudBand(ctx, game, 2, 1.25, 0.20, now);

  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(255,70,50,' + (game.flash * 0.20).toFixed(3) + ')';
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
  }
  ctx.restore();
}

function drawSky(ctx, game, now) {
  const def = game.level.def;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, def.sky[0]);
  g.addColorStop(0.42, def.sky[1]);
  g.addColorStop(0.72, def.sky[2]);
  g.addColorStop(1, def.sky[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars fade as the sun climbs.
  const starAlpha = clamp(1 - def.sun * 2.6, 0, 0.9);
  if (starAlpha > 0.02) {
    for (const s of game.level.stars) {
      const a = starAlpha * (0.45 + 0.55 * Math.abs(Math.sin(now * 0.7 + s.tw)));
      ctx.fillStyle = 'rgba(255,246,220,' + a.toFixed(3) + ')';
      ctx.fillRect(s.x * VIEW_W, s.y * VIEW_H, 2, 2);
    }
  }

  // Sun low over the harbour, with a soft halo.
  const sunX = VIEW_W * 0.78 - game.camX * 0.02;
  const sunY = VIEW_H * (0.86 - def.sun * 0.55);
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 300);
  halo.addColorStop(0, 'rgba(255,214,140,0.85)');
  halo.addColorStop(0.25, 'rgba(255,160,90,0.35)');
  halo.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 300, sunY - 300, 600, 600);
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, TAU); ctx.fill();
}

function drawCloudBand(ctx, game, band, parallax, alpha, now) {
  ctx.save();
  for (const c of game.level.clouds) {
    if (c.band !== band) continue;
    const x = (c.x - game.camX * parallax) * S + VIEW_W / 2 + Math.sin(now * 0.05 + c.x) * 6;
    const y = VIEW_H - (c.y - (game.camY * parallax - 150)) * S;
    if (x < -260 || x > VIEW_W + 260 || y < -140 || y > VIEW_H + 80) continue;
    const warm = c.warm;
    ctx.fillStyle = 'rgba(' + Math.round(lerp(90, 255, warm)) + ',' +
      Math.round(lerp(70, 190, warm)) + ',' + Math.round(lerp(130, 150, warm)) + ',' + alpha + ')';
    puff(ctx, x, y, 58 * c.s);
    puff(ctx, x + 52 * c.s, y + 8 * c.s, 42 * c.s);
    puff(ctx, x - 54 * c.s, y + 10 * c.s, 38 * c.s);
  }
  ctx.restore();
}

function puff(ctx, x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU);
  ctx.fill();
}

function drawFarTown(ctx, game) {
  const def = game.level.def;
  ctx.fillStyle = def.townFar;
  ctx.globalAlpha = 0.75;
  const baseY = VIEW_H - (0 - (game.camY * 0.55 - 150)) * S;
  const rng = makeRng(4242 + game.levelIndex);
  let x = -((game.camX * 0.55 * S) % 150) - 150;
  const heights = [];
  for (let i = 0; i < 16; i++) heights.push(90 + rng() * 190);
  for (let i = 0; x < VIEW_W + 160; i++, x += 118) {
    const h = heights[i % heights.length];
    ctx.fillRect(x, baseY - h, 104, h + 200);
    ctx.beginPath(); // little dome or spire
    if (i % 3 === 0) ctx.arc(x + 52, baseY - h, 30, Math.PI, 0);
    else { ctx.moveTo(x + 22, baseY - h); ctx.lineTo(x + 52, baseY - h - 44); ctx.lineTo(x + 82, baseY - h); }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTown(ctx, game, now) {
  const level = game.level;
  // Harbour water along the bottom, catching the dawn.
  const [, waterY] = project(game, 0, 0);
  if (waterY < VIEW_H + 40) {
    const g = ctx.createLinearGradient(0, waterY, 0, VIEW_H);
    g.addColorStop(0, '#7a4a72');
    g.addColorStop(1, '#241238');
    ctx.fillStyle = g;
    ctx.fillRect(0, waterY, VIEW_W, VIEW_H - waterY);
    ctx.strokeStyle = 'rgba(255,196,120,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const wx = ((i * 173 + Math.sin(now * 1.3 + i) * 14 - game.camX * S * 0.9) % (VIEW_W + 120) + VIEW_W + 120) % (VIEW_W + 120) - 60;
      const wy = waterY + 12 + (i % 5) * 16;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 34 + (i % 3) * 16, wy); ctx.stroke();
    }
  }

  for (const b of level.buildings) {
    const [x, roofY] = project(game, b.x, b.h);
    const w = b.w * S;
    if (x + w < -40 || x > VIEW_W + 40) continue;
    const [, groundY] = project(game, b.x, 0);
    ctx.fillStyle = shade(level.def.town, b.hue);
    ctx.fillRect(x, roofY, w, Math.max(0, groundY - roofY));
    ctx.fillStyle = 'rgba(255,190,120,0.85)';       // dawn catches the roof edge
    ctx.fillRect(x, roofY, w, 3);
    // Windows: a seeded grid, some already lit for breakfast.
    const rng = makeRng(b.seed);
    const cols = Math.max(2, Math.floor(b.w / 26));
    const rows = Math.max(2, Math.floor(b.h / 30));
    for (let cx = 0; cx < cols; cx++) {
      for (let ry = 0; ry < rows; ry++) {
        const lit = rng() < b.lit;
        if (!lit && rng() < 0.6) continue;
        ctx.fillStyle = lit ? 'rgba(255,205,110,0.92)' : 'rgba(20,14,40,0.55)';
        ctx.fillRect(x + 9 + cx * (w - 16) / cols, roofY + 12 + ry * 27, 8, 11);
      }
    }
    if (b.word && b.w > 110) {
      ctx.fillStyle = 'rgba(255,220,170,0.9)';
      ctx.font = '700 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.word, x + w / 2, roofY - 8);
    }
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function drawTargets(ctx, game, now) {
  const active = currentTarget(game);
  for (const t of game.level.targets) {
    const [x, y] = project(game, t.x, t.roofY);
    if (x < -160 || x > VIEW_W + 160) continue;
    const w = t.w * S;
    if (t.done) {
      ctx.fillStyle = 'rgba(120,255,170,0.9)';
      ctx.font = '700 20px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('✓ ' + t.name, x, y - 16);
      continue;
    }
    const isActive = t === active;
    // Landing pad: striped deck, corner lamps, and a beacon of light.
    ctx.fillStyle = isActive ? '#ffb84e' : 'rgba(200,170,150,0.55)';
    ctx.fillRect(x - w / 2, y - 7, w, 7);
    ctx.fillStyle = 'rgba(60,30,20,0.85)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * w / 5 - 3, y - 7, 6, 7);
    if (isActive) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 3.4);
      const beam = ctx.createLinearGradient(0, y - 340, 0, y);
      beam.addColorStop(0, 'rgba(255,200,90,0)');
      beam.addColorStop(1, 'rgba(255,200,90,' + (0.16 + pulse * 0.14).toFixed(3) + ')');
      ctx.fillStyle = beam;
      ctx.fillRect(x - w / 2, y - 340, w, 340);
      ctx.fillStyle = '#fff3cf';
      ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('▼ ' + t.name + ' ▼', x, y - 30 - pulse * 6);
      // Drop guide: where a parcel released now would drift (rough arc).
      if (game.carrying) drawDropGuide(ctx, game);
    }
  }
}

function drawDropGuide(ctx, game) {
  const b = game.balloon;
  let x = b.x, y = b.y - 24, vx = b.vx, vy = Math.min(b.vy, 0) - 2;
  ctx.fillStyle = 'rgba(255,240,200,0.75)';
  for (let i = 0; i < 26; i++) {
    const dt = 0.16;
    vy -= 30 * dt;
    x += vx * dt; y += vy * dt;
    if (y < 0) break;
    const [sx, sy] = project(game, x, y);
    ctx.beginPath(); ctx.arc(sx, sy, 3.2 - i * 0.07, 0, TAU); ctx.fill();
  }
}

function drawSatchels(ctx, game, now) {
  for (const s of game.level.satchels) {
    if (s.taken) continue;
    const bobY = s.y + Math.sin(now * 1.6 + s.bob) * 7;
    const [x, y] = project(game, s.x, bobY);
    if (x < -80 || x > VIEW_W + 80) continue;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 54);
    glow.addColorStop(0, 'rgba(255,220,130,0.55)');
    glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 54, y - 54, 108, 108);
    // Little parachute canopy over a mail satchel.
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(x, y - 16, 24, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f2a03d';
    ctx.beginPath(); ctx.arc(x, y - 16, 24, Math.PI * 1.25, Math.PI * 1.75); ctx.lineTo(x, y - 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,0.9)'; ctx.lineWidth = 1.6;
    for (const dx of [-22, 0, 22]) {
      ctx.beginPath(); ctx.moveTo(x + dx, y - 16); ctx.lineTo(x, y + 8); ctx.stroke();
    }
    drawParcelShape(ctx, x, y + 18, 0);
  }
}

function drawParcelShape(ctx, x, y, spin) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(spin);
  ctx.fillStyle = '#c98d4b';
  ctx.fillRect(-15, -11, 30, 22);
  ctx.fillStyle = '#a96f33';
  ctx.fillRect(-15, -2, 30, 4);
  ctx.fillRect(-2, -11, 4, 22);
  ctx.fillStyle = '#fff6e0';
  ctx.fillRect(4, -8, 8, 6);
  ctx.restore();
}

function drawParcel(ctx, game, wx, wy, spin) {
  const [x, y] = project(game, wx, wy);
  // Tiny chute opens as it falls — charming, and slows the eye's panic.
  ctx.fillStyle = 'rgba(228,87,46,0.92)';
  ctx.beginPath(); ctx.arc(x, y - 20, 17, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.85)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x - 16, y - 20); ctx.lineTo(x, y - 4);
  ctx.moveTo(x + 16, y - 20); ctx.lineTo(x, y - 4); ctx.stroke();
  drawParcelShape(ctx, x, y + 4, Math.sin(spin) * 0.35);
}

function drawStorms(ctx, game, now) {
  for (const st of game.level.storms) {
    const [x, y] = project(game, st.x, st.y);
    const r = st.r * S;
    if (x < -r - 60 || x > VIEW_W + r + 60) continue;
    const rng = makeRng(Math.floor(st.seed * 1000));
    for (let i = 0; i < 9; i++) {
      const px = x + (rng() - 0.5) * r * 1.5;
      const py = y + (rng() - 0.5) * r * 0.62;
      ctx.fillStyle = i % 2 ? 'rgba(38,30,62,0.92)' : 'rgba(52,42,82,0.92)';
      puff(ctx, px, py, r * (0.42 + rng() * 0.3));
    }
    // Rain streaks under the cell.
    ctx.strokeStyle = 'rgba(170,190,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const rx = x - r * 0.8 + ((i * 47 + now * 260) % (r * 1.6));
      const ry = y + r * 0.3 + ((i * 61 + now * 420) % 110);
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17); ctx.stroke();
    }
    // Occasional lightning fork.
    if (Math.sin(now * 2.1 + st.seed * 9) > 0.93) {
      ctx.strokeStyle = 'rgba(255,246,180,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      let lx = x, ly = y + r * 0.25;
      ctx.moveTo(lx, ly);
      for (let i = 0; i < 4; i++) { lx += (rng() - 0.5) * 36; ly += 34; ctx.lineTo(lx, ly); }
      ctx.stroke();
    }
  }
}

function drawBirds(ctx, game, now) {
  ctx.strokeStyle = 'rgba(30,20,50,0.9)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const bird of game.level.birds) {
    for (let i = 0; i < bird.n; i++) {
      const off = i * 26 * Math.sign(bird.vx);
      const [x, y] = project(game, bird.x - off, bird.y + Math.abs(i - 1) * 9);
      if (x < -40 || x > VIEW_W + 40) continue;
      const flap = Math.sin(now * 9 + bird.phase + i) * 6;
      ctx.beginPath();
      ctx.moveTo(x - 11, y - flap);
      ctx.quadraticCurveTo(x - 3, y + 3, x, y);
      ctx.quadraticCurveTo(x + 3, y + 3, x + 11, y - flap);
      ctx.stroke();
    }
  }
}

function drawBalloon(ctx, game, now) {
  const b = game.balloon;
  const [x, y] = project(game, b.x, b.y);
  const tilt = clamp(b.vx * 0.006, -0.16, 0.16) + Math.sin(b.sway) * 0.02;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (b.invuln > 0 && Math.floor(now * 12) % 2 === 0) ctx.globalAlpha = 0.55;

  // Envelope: striped gores in dawn colours, lit from the sun side.
  const R = 56;
  const stripes = ['#d64541', '#f2a03d', '#f7d154', '#2a9d8f', '#38618c', '#7a3b7d'];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, -R - 8);
  ctx.bezierCurveTo(R * 1.08, -R - 6, R * 1.12, R * 0.30, 16, R * 0.80);
  ctx.lineTo(-16, R * 0.80);
  ctx.bezierCurveTo(-R * 1.12, R * 0.30, -R * 1.08, -R - 6, 0, -R - 8);
  ctx.clip();
  const goreW = (R * 2.3) / stripes.length;
  stripes.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.fillRect(-R * 1.15 + i * goreW, -R - 20, goreW + 1, R * 2 + 24);
  });
  const sheen = ctx.createLinearGradient(-R, 0, R, 0);
  sheen.addColorStop(0, 'rgba(20,10,50,0.42)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(255,190,110,0.38)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-R, -R - 20, R * 2, R * 2 + 24);
  // Heat shimmer glow inside when the burner roars.
  if (b.burner > 0.05) {
    const glow = ctx.createRadialGradient(0, R * 0.7, 4, 0, R * 0.7, R);
    glow.addColorStop(0, 'rgba(255,170,60,' + (0.55 * b.burner).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-R, -R - 20, R * 2, R * 2 + 24);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(40,20,50,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -R - 8);
  ctx.bezierCurveTo(R * 1.08, -R - 6, R * 1.12, R * 0.30, 16, R * 0.80);
  ctx.lineTo(-16, R * 0.80);
  ctx.bezierCurveTo(-R * 1.12, R * 0.30, -R * 1.08, -R - 6, 0, -R - 8);
  ctx.stroke();

  // Ropes, burner block and flame.
  ctx.strokeStyle = 'rgba(50,32,24,0.9)';
  ctx.lineWidth = 2;
  for (const dx of [-14, 14]) {
    ctx.beginPath(); ctx.moveTo(dx, R * 0.78); ctx.lineTo(dx * 1.25, R + 26); ctx.stroke();
  }
  if (b.burner > 0.05) {
    const fh = 26 + b.burner * 30 + Math.sin(now * 31) * 5;
    const flame = ctx.createLinearGradient(0, R + 24, 0, R + 24 - fh);
    flame.addColorStop(0, 'rgba(255,120,30,0.95)');
    flame.addColorStop(0.6, 'rgba(255,190,70,0.9)');
    flame.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-8, R + 24);
    ctx.quadraticCurveTo(0, R + 24 - fh, 8, R + 24);
    ctx.fill();
  }
  ctx.fillStyle = '#4a3226';
  ctx.fillRect(-7, R + 20, 14, 9);

  // Wicker basket with the postmaster's silhouette and mail sacks.
  const basketY = R + 29;
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(-24, basketY); ctx.lineTo(24, basketY);
  ctx.lineTo(18, basketY + 30); ctx.lineTo(-18, basketY + 30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,42,20,0.8)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-24 + i * 1.5, basketY + i * 7.5);
    ctx.lineTo(24 - i * 1.5, basketY + i * 7.5);
    ctx.stroke();
  }
  // Pilot: cap, scarf streaming with the wind.
  ctx.fillStyle = '#2c2138';
  ctx.beginPath(); ctx.arc(0, basketY - 12, 9, 0, TAU); ctx.fill();
  ctx.fillRect(-11, basketY - 16, 22, 5);
  ctx.strokeStyle = '#e4572e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-4, basketY - 6);
  ctx.quadraticCurveTo(-22 - b.vx * 0.7, basketY - 2 + Math.sin(now * 6) * 3,
                       -36 - b.vx * 1.1, basketY + 4 + Math.sin(now * 6 + 1) * 4);
  ctx.stroke();
  if (game.carrying) drawParcelShape(ctx, 15, basketY + 8, 0.12);
  // Sandbags slung on the basket rim.
  ctx.fillStyle = '#c9b18a';
  for (let i = 0; i < b.sandbags; i++) {
    ctx.beginPath();
    ctx.ellipse(-20 + i * 9, basketY + 34, 5, 7, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.colour;
    if (p.text) {
      ctx.font = '700 ' + p.size + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.6, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
