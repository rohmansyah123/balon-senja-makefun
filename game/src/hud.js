// Instruments and screens. The star of the HUD is the wind ribbon on the
// right edge: every layer of air with its direction and strength, and a
// marker showing which one the balloon is riding — that ribbon IS the
// steering wheel of this game.

import { VIEW_W, VIEW_H, project } from './render.js';
import { currentTarget } from './state.js';
import { windAt, layerIndex, CEILING } from './world.js';
import { clamp } from './random.js';

const INK = '#fff3dd';
const DIM = 'rgba(255,243,221,0.72)';

export function drawHud(ctx, game, now) {
  const b = game.balloon;
  const level = game.level;

  // Top bar: dawn name, parcels, score, clock against par.
  ctx.fillStyle = 'rgba(24,12,44,0.55)';
  ctx.fillRect(0, 0, VIEW_W, 52);
  ctx.fillStyle = INK;
  ctx.font = '700 21px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('🎈 ' + level.def.name, 18, 34);
  ctx.textAlign = 'center';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('✉ ' + game.delivered + ' / ' + level.def.parcels, VIEW_W / 2 - 120, 35);
  ctx.fillText(game.score.toLocaleString('en-US'), VIEW_W / 2 + 40, 35);
  const overPar = game.time > level.def.par;
  ctx.fillStyle = overPar ? '#ffb09a' : INK;
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText(fmtTime(game.time) + ' / par ' + fmtTime(level.def.par), VIEW_W / 2 + 220, 35);
  if (game.combo > 1) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText('combo ×' + game.combo, VIEW_W / 2 + 400, 35);
  }
  ctx.fillStyle = DIM;
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(game.muted ? 'M unmute' : 'M mute · P pause · H help', VIEW_W - 18, 34);

  drawGauges(ctx, game);
  drawWindRibbon(ctx, game, now);
  drawObjectiveArrow(ctx, game, now);

  if (game.messageT > 0 && game.message) {
    ctx.globalAlpha = clamp(game.messageT, 0, 1);
    ctx.fillStyle = 'rgba(24,12,44,0.62)';
    const w = ctx.measureText(game.message).width;
    roundRect(ctx, VIEW_W / 2 - Math.max(240, w / 2 + 90), 64, Math.max(480, w + 180), 40, 12);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '600 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW_W / 2, 90);
    ctx.globalAlpha = 1;
  }

  // Touch zones, faint, along the bottom.
  ctx.fillStyle = 'rgba(255,243,221,0.10)';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼ VENT', VIEW_W * 0.18, VIEW_H - 18);
  ctx.fillText('✉ DROP (E)', VIEW_W * 0.5, VIEW_H - 18);
  ctx.fillText('▲ BURNER', VIEW_W * 0.82, VIEW_H - 18);
}

function drawGauges(ctx, game) {
  const b = game.balloon;
  const x = 18, y = 70, w = 196;
  ctx.fillStyle = 'rgba(24,12,44,0.55)';
  roundRect(ctx, x - 8, y - 8, w + 16, 192, 12);
  ctx.fill();

  gauge(ctx, x, y, w, 'ENVELOPE HEAT', b.heat,
        b.heat > 0.72 ? '#ff8a5c' : b.heat < 0.3 ? '#7ab8e8' : '#ffd166',
        Math.round(b.heat * 100) + '%');
  // Neutral-heat tick: above it you climb, below it you sink.
  const nx = x + w * 0.46;
  ctx.fillStyle = '#fff3dd';
  ctx.fillRect(nx - 1, y + 14, 2, 16);

  gauge(ctx, x, y + 44, w, 'BURNER FUEL', b.fuel / game.level.def.fuel,
        b.fuel < 18 ? '#ff6b5c' : '#f2a03d', Math.round(b.fuel) + '');
  gauge(ctx, x, y + 88, w, 'HULL', b.hull / 100,
        b.hull < 35 ? '#ff6b5c' : '#7ee2a8', Math.round(Math.max(0, b.hull)) + '%');

  ctx.fillStyle = INK;
  ctx.font = '600 16px Georgia, serif';
  ctx.textAlign = 'left';
  const vs = b.vy >= 0 ? '▲' : '▼';
  ctx.fillText('alt ' + Math.round(b.y) + ' m   ' + vs + ' ' + Math.abs(b.vy).toFixed(0) + ' m/s' +
               '   sandbags ' + b.sandbags + ' (X)', x, y + 148);
  ctx.fillStyle = game.carrying ? '#ffd166' : DIM;
  ctx.fillText(game.carrying ? '✉ aboard — E to drop' : '✉ fetch a glowing satchel', x, y + 170);
}

function gauge(ctx, x, y, w, label, frac, colour, value) {
  ctx.fillStyle = DIM;
  ctx.font = '700 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.fillText(value, x + w, y + 10);
  ctx.fillStyle = 'rgba(255,243,221,0.16)';
  roundRect(ctx, x, y + 15, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y + 15, Math.max(8, w * clamp(frac, 0, 1)), 13, 6); ctx.fill();
}

function drawWindRibbon(ctx, game, now) {
  const level = game.level;
  const layers = level.def.layers;
  const x = VIEW_W - 118, top = 84, h = 470, w = 100;
  ctx.fillStyle = 'rgba(24,12,44,0.55)';
  roundRect(ctx, x - 8, top - 30, w + 16, h + 44, 12);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WIND LAYERS', x + w / 2, top - 12);

  const active = layerIndex(level, game.balloon.y);
  let prevTop = 0;
  layers.forEach(([layerTop, wind], i) => {
    const yTop = top + h - (layerTop / CEILING) * h;
    const yBot = top + h - (prevTop / CEILING) * h;
    prevTop = layerTop;
    const isActive = i === active;
    ctx.fillStyle = isActive ? 'rgba(255,190,90,0.34)' : 'rgba(255,243,221,0.07)';
    ctx.fillRect(x, yTop, w, Math.max(3, yBot - yTop));
    const midY = (yTop + yBot) / 2;
    const dir = wind >= 0 ? 1 : -1;
    const len = 14 + Math.abs(wind) * 1.5;
    ctx.strokeStyle = isActive ? '#ffd166' : DIM;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = isActive ? 3.4 : 2.2;
    const ax = x + w / 2 - dir * len / 2;
    ctx.beginPath(); ctx.moveTo(ax, midY); ctx.lineTo(ax + dir * len, midY); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax + dir * (len + 8), midY);
    ctx.lineTo(ax + dir * len, midY - 6);
    ctx.lineTo(ax + dir * len, midY + 6);
    ctx.closePath(); ctx.fill();
    ctx.font = '600 12px Georgia, serif';
    ctx.fillText(Math.abs(wind) + '', x + w / 2, midY + 22);
  });

  // Balloon marker on the ribbon.
  const by = top + h - (clamp(game.balloon.y, 0, CEILING) / CEILING) * h;
  ctx.fillStyle = '#fff3dd';
  ctx.beginPath();
  ctx.moveTo(x - 4, by);
  ctx.lineTo(x - 16, by - 7);
  ctx.lineTo(x - 16, by + 7);
  ctx.closePath(); ctx.fill();
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('🎈', x + 4, by + 5);

  const wind = windAt(level, game.balloon.y, game.time);
  ctx.fillStyle = INK;
  ctx.font = '600 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText((wind >= 0 ? '→ ' : '← ') + Math.abs(wind).toFixed(0) + ' m/s', x + w / 2, top + h + 24);
}

function drawObjectiveArrow(ctx, game, now) {
  const target = game.carrying || game.parcel ? currentTarget(game)
    : game.level.satchels.find((s) => !s.taken);
  if (!target) return;
  const [tx, ty] = project(game, target.x, target.y ?? target.roofY);
  if (tx > 60 && tx < VIEW_W - 160 && ty > 70 && ty < VIEW_H - 40) return;
  const cx = clamp(tx, 56, VIEW_W - 170);
  const cy = clamp(ty, 96, VIEW_H - 70);
  const angle = Math.atan2(ty - cy, tx - cx);
  const pulse = 1 + Math.sin(now * 4) * 0.12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = game.carrying ? '#ffb84e' : '#ffd166';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '600 14px Georgia, serif';
  ctx.textAlign = 'center';
  const dist = Math.round(Math.abs(target.x - game.balloon.x));
  ctx.fillText((game.carrying ? '✉ roof ' : '✉ satchel ') + dist + ' m', cx, cy + 34);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- full screens ----------------------------------------------------------

export function drawTitle(ctx, game, now) {
  ctx.fillStyle = 'rgba(18,8,38,0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 84px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.fillText('Balon Senja', VIEW_W / 2, 196);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = 'italic 600 30px Georgia, serif';
  ctx.fillText('— Dawn Balloon Post —', VIEW_W / 2, 242);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = DIM;
  const lines = [
    'You are the dawn postmaster of a harbour town, and your balloon has no rudder.',
    'Burn to climb, vent to sink — and steer by choosing which layer of wind to ride.',
    'Fetch each glowing satchel, lead the lit rooftop, and drop the post home.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 302 + i * 32));

  ctx.fillStyle = 'rgba(24,12,44,0.66)';
  roundRect(ctx, VIEW_W / 2 - 330, 428, 660, 128, 16); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText('SPACE / W  burner        S / ↓  vent        E  drop parcel', VIEW_W / 2, 468);
  ctx.fillText('X  sandbag (instant lift)        P  pause        M  mute', VIEW_W / 2, 502);
  ctx.fillStyle = DIM;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Watch the wind ribbon on the right — it is your steering wheel.', VIEW_W / 2, 534);

  const pulse = 0.65 + 0.35 * Math.sin(now * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('Press ENTER to lift off', VIEW_W / 2, 628);
  ctx.globalAlpha = 1;
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(18,8,38,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('How to fly a balloon', VIEW_W / 2, 130);
  ctx.fillStyle = INK;
  ctx.font = '21px Georgia, serif';
  const lines = [
    'SPACE / W — burner: heats the envelope, you climb. Burns fuel.',
    'S / ↓ — vent: spills hot air, you sink. Free, but slow to undo.',
    'Heat settles to neutral on its own; the tick on the gauge is level flight.',
    '',
    'There is no rudder. Wind layers push you east or west by altitude —',
    'climb or sink into the layer that blows where you need to go.',
    '',
    'Fly through a glowing satchel to load it. Over the lit roof, press E',
    'to drop: the dotted arc shows the drift. Centre hits and combos pay best.',
    'X drops a sandbag for instant lift (3 per dawn). Storm cells and birds',
    'hurt the hull; hard rooftop scrapes do too. Mind fuel — gliding home',
    'is not a thing balloons do.',
    '',
    'H or ENTER — back to the sky',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 196 + i * 33));
}

export function drawResult(ctx, game) {
  const r = game.result;
  ctx.fillStyle = 'rgba(18,8,38,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = r.won ? '#ffe9b8' : '#ffb09a';
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText(r.won ? game.level.def.name + ' — delivered!' : 'Down in the harbour', VIEW_W / 2, 168);
  if (r.won) {
    ctx.font = '44px Georgia, serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), VIEW_W / 2, 226);
  }
  ctx.fillStyle = INK;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(r.line, VIEW_W / 2, 272);

  ctx.font = '600 22px Georgia, serif';
  const rows = [
    ['Parcels delivered', r.delivered + ' / ' + r.parcels],
    ['Drop accuracy', Math.round(r.accuracy * 100) + '%'],
    ['Best combo', '×' + Math.max(1, r.bestCombo)],
    ['Time', fmtTime(r.time) + '  (par ' + fmtTime(game.level.def.par) + ')'],
  ];
  if (r.bonuses) {
    rows.push(['Time bonus', '+' + r.bonuses.timeBonus]);
    rows.push(['Fuel bonus', '+' + r.bonuses.fuelBonus]);
    rows.push(['Hull bonus', '+' + r.bonuses.hullBonus]);
  }
  rows.forEach(([label, value], i) => {
    const y = 330 + i * 36;
    ctx.textAlign = 'right';
    ctx.fillStyle = DIM;
    ctx.fillText(label, VIEW_W / 2 - 16, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.fillText(value, VIEW_W / 2 + 16, y);
  });
  const y = 330 + rows.length * 36 + 18;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText('Score ' + r.score.toLocaleString('en-US') +
               (game.totalScore > r.score ? '   ·   total ' + game.totalScore.toLocaleString('en-US') : ''), VIEW_W / 2, y);
  ctx.fillStyle = INK;
  ctx.font = '600 21px Georgia, serif';
  const last = game.levelIndex >= 2;
  ctx.fillText(r.won
    ? (last ? 'ENTER — fly the whole route again' : 'ENTER — next dawn')
    : 'ENTER — try this dawn again', VIEW_W / 2, y + 52);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(18,8,38,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText('Paused — kettle on', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = INK;
  ctx.font = '20px Georgia, serif';
  ctx.fillText('P or ENTER to resume · R restart dawn · H help', VIEW_W / 2, VIEW_H / 2 + 36);
}
