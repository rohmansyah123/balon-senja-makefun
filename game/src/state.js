// Flight model and rules. A balloon is a heat engine with a basket:
// the burner warms the envelope, the vent spills hot air, and the wind
// layers do all the steering. Parcels are dropped, not landed — lead the
// target, mind the drift, and let gravity do the delivering.

import { buildLevel, windAt, roofUnder, WORLD_W, CEILING } from './world.js';
import { clamp } from './random.js';

export const BASKET_R = 17;
export const ENVELOPE_R = 34;

export function newGame(seed) {
  return {
    seed, screen: 'title', levelIndex: 0, level: null,
    score: 0, totalScore: 0, time: 0, message: '', messageT: 0,
    balloon: null, parcel: null, carrying: false, delivered: 0,
    combo: 0, bestCombo: 0, drops: 0, hits: 0, shake: 0, flash: 0,
    events: [], paused: false, muted: false, help: false,
    result: null, camX: 0, camY: 0,
  };
}

export function startLevel(game, index) {
  game.levelIndex = index;
  game.level = buildLevel(index, game.seed);
  game.balloon = {
    x: 240, y: 300, vx: 0, vy: 0, heat: 0.52, fuel: game.level.def.fuel,
    hull: 100, sandbags: 3, burner: 0, venting: 0, sway: 0, invuln: 0,
  };
  game.carrying = false;
  game.parcel = null;
  game.delivered = 0;
  game.combo = 0; game.drops = 0; game.hits = 0;
  game.time = 0; game.score = 0; game.shake = 0; game.flash = 0;
  game.screen = 'play'; game.paused = false; game.help = false;
  game.camX = 0; game.camY = 120;
  say(game, game.level.def.name + ' — fetch a satchel, drop it on the lit roof');
}

export function say(game, text) {
  game.message = text;
  game.messageT = 4.2;
}

function emit(game, kind, x, y, data) {
  game.events.push({ kind, x, y, ...(data || {}) });
}

// The current delivery target: first undelivered rooftop.
export function currentTarget(game) {
  return game.level.targets.find((t) => !t.done) || null;
}

export function step(game, input, dt) {
  const b = game.balloon;
  const level = game.level;
  if (!b || game.screen !== 'play' || game.paused) return;
  game.time += dt;
  if (game.messageT > 0) game.messageT -= dt;
  game.shake = Math.max(0, game.shake - dt * 2.4);
  game.flash = Math.max(0, game.flash - dt * 2.2);
  b.invuln = Math.max(0, b.invuln - dt);

  // --- heat: burner warms, vent and cold dawn air cool -------------------
  const burning = input.burner && b.fuel > 0;
  b.burner += ((burning ? 1 : 0) - b.burner) * Math.min(1, dt * 7);
  b.venting += ((input.vent ? 1 : 0) - b.venting) * Math.min(1, dt * 7);
  if (burning) {
    b.heat = clamp(b.heat + dt * 0.30, 0, 1);
    b.fuel = Math.max(0, b.fuel - dt * 1.55);
    if (Math.random() < dt * 22) emit(game, 'flame', b.x, b.y + 30);
  }
  if (input.vent) b.heat = clamp(b.heat - dt * 0.58, 0, 1);
  b.heat = clamp(b.heat + (0.46 - b.heat) * dt * 0.045, 0, 1); // settles neutral

  // --- buoyancy and wind --------------------------------------------------
  const lift = (b.heat - 0.46) * 46;                    // m/s^2-ish, arcade scale
  b.vy += (lift - b.vy * 0.55) * dt * 1.6;
  b.vy = clamp(b.vy, -34, 30);
  const wind = windAt(level, b.y, game.time);
  b.vx += (wind - b.vx) * Math.min(1, dt * 0.55);       // envelope drags to layer speed
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.sway += dt * (0.7 + Math.abs(b.vx) * 0.012);

  if (b.y > CEILING) { b.y = CEILING; b.vy = Math.min(b.vy, 0); }
  b.x = clamp(b.x, 60, WORLD_W - 60);
  if (b.x <= 60 || b.x >= WORLD_W - 60) b.vx *= 0.4;

  // --- rooftops: scrape, bounce, or settle -------------------------------
  const roof = roofUnder(level, b.x);
  const floorY = Math.max(roof, 8) + BASKET_R;
  if (b.y < floorY) {
    if (b.vy < -17) hurt(game, 16, 'Hard scrape on the rooftops!');
    else if (b.vy < -8) hurt(game, 6, 'Careful — basket kissed a roof');
    b.y = floorY;
    b.vy = Math.max(b.vy, 2.5);
    b.heat = clamp(b.heat + 0.05, 0, 1);
    if (b.fuel <= 0 && roof > 0) return finish(game, false, 'Out of fuel, parked on a roof. The post waits for tomorrow.');
    if (b.fuel <= 0) return finish(game, false, 'Out of fuel over the harbour. Splash — post soggy.');
  }

  // --- sandbag: instant lift, three per dawn ------------------------------
  if (input.sandbag && b.sandbags > 0 && !input.sandbagHeld) {
    b.sandbags--;
    b.vy += 13;
    emit(game, 'sand', b.x, b.y - 20);
    say(game, 'Sandbag away! ' + b.sandbags + ' left');
  }
  input.sandbagHeld = !!input.sandbag;

  // --- satchels ------------------------------------------------------------
  if (!game.carrying && !game.parcel) {
    for (const s of level.satchels) {
      if (s.taken) continue;
      const dx = s.x - b.x, dy = s.y - (b.y + 6);
      if (dx * dx + dy * dy < 52 * 52) {
        s.taken = true;
        game.carrying = true;
        emit(game, 'pickup', s.x, s.y);
        say(game, 'Satchel aboard — line up over the lit roof, press E to drop');
        break;
      }
    }
  }

  // --- dropping the parcel --------------------------------------------------
  if (input.drop && game.carrying && !input.dropHeld) {
    game.carrying = false;
    game.drops++;
    game.parcel = { x: b.x, y: b.y - 24, vx: b.vx, vy: Math.min(b.vy, 0) - 2, spin: 0 };
    emit(game, 'drop', b.x, b.y - 24);
  }
  input.dropHeld = !!input.drop;

  if (game.parcel) stepParcel(game, dt);

  // --- hazards ---------------------------------------------------------------
  for (const st of level.storms) {
    st.x += st.drift * dt;
    if (st.x < 200 || st.x > WORLD_W - 200) st.drift *= -1;
    const dx = st.x - b.x, dy = st.y - b.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < (st.r + ENVELOPE_R) ** 2) {
      b.vx += (dx > 0 ? -1 : 1) * dt * 26;               // cell shoves you out
      b.vy -= dt * 15;
      if (b.invuln <= 0) hurt(game, 13, 'Storm cell! The envelope shudders');
      if (Math.random() < dt * 9) emit(game, 'spark', b.x + dx * 0.4, b.y + dy * 0.4);
    }
  }
  for (const bird of level.birds) {
    bird.x += bird.vx * dt;
    bird.y += Math.sin(game.time * 1.7 + bird.phase) * dt * 7;
    if (bird.x < 80 || bird.x > WORLD_W - 80) bird.vx *= -1;
    const dx = bird.x - b.x, dy = bird.y - b.y;
    if (dx * dx + dy * dy < 46 * 46 && b.invuln <= 0) {
      hurt(game, 7, 'Bird strike! Feathers everywhere');
      bird.vx *= -1.4;
    }
  }

  // camera eases after the basket, looking a little into the wind
  game.camX += ((b.x + b.vx * 4.5) - game.camX) * Math.min(1, dt * 2.2);
  game.camY += ((b.y - 60) - game.camY) * Math.min(1, dt * 1.8);
}

function stepParcel(game, dt) {
  const p = game.parcel;
  const level = game.level;
  p.vy -= 30 * dt;
  p.vx += (windAt(level, p.y, game.time) * 0.55 - p.vx) * dt * 0.8;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.spin += dt * 3.2;

  const target = currentTarget(game);
  const roof = roofUnder(level, p.x);
  if (p.y <= roof + 8) {
    if (target && Math.abs(p.x - target.x) <= target.w / 2 && roof >= target.roofY - 4) {
      const centre = 1 - Math.abs(p.x - target.x) / (target.w / 2);
      game.combo++;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      game.hits++;
      const points = Math.round(300 + centre * 500 + (game.combo - 1) * 120);
      game.score += points;
      target.done = true;
      game.delivered++;
      emit(game, 'delivered', target.x, target.roofY + 30, { points, centre });
      say(game, centre > 0.8 ? 'Bullseye on the ' + target.name + ' roof! +' + points
                              : 'Delivered to ' + target.name + ' +' + points);
      game.parcel = null;
      if (game.delivered >= level.def.parcels) {
        const timeBonus = Math.max(0, Math.round((level.def.par - game.time) * 6));
        const fuelBonus = Math.round(game.balloon.fuel * 4);
        const hullBonus = Math.round(game.balloon.hull * 2);
        game.score += timeBonus + fuelBonus + hullBonus;
        finish(game, true, 'Every parcel home before the town woke.',
               { timeBonus, fuelBonus, hullBonus });
      }
    } else {
      game.combo = 0;
      emit(game, 'miss', p.x, roof + 12);
      say(game, roof > 8 ? 'It thumped onto the wrong roof — fetch another satchel'
                         : 'Splash. The harbour keeps that one — fetch another');
      game.parcel = null;
      // A fresh satchel drifts in upwind so the route never dead-ends.
      level.satchels.push({
        x: clamp(game.balloon.x - Math.sign(game.balloon.vx || 1) * 620, 180, WORLD_W - 180),
        y: 300, taken: false, bob: 0,
      });
    }
  }
}

function hurt(game, amount, why) {
  const b = game.balloon;
  if (b.invuln > 0) return;
  b.hull -= amount;
  b.invuln = 1.4;
  game.shake = Math.min(1, game.shake + 0.55);
  game.flash = 0.8;
  game.combo = 0;
  emit(game, 'hurt', b.x, b.y);
  say(game, why + '  (hull ' + Math.max(0, Math.round(b.hull)) + '%)');
  if (b.hull <= 0) finish(game, false, 'The envelope gave up and settled into the harbour.');
}

function finish(game, won, line, bonuses) {
  game.screen = won ? 'leveldone' : 'gameover';
  game.result = {
    won, line, bonuses: bonuses || null,
    score: game.score, time: game.time,
    delivered: game.delivered, parcels: game.level.def.parcels,
    accuracy: game.drops ? game.hits / game.drops : 0,
    bestCombo: game.bestCombo,
    stars: !won ? 0 : game.score > 5200 ? 3 : game.score > 3600 ? 2 : 1,
  };
  if (won) game.totalScore += game.score;
  emit(game, won ? 'win' : 'lose', game.balloon.x, game.balloon.y);
}
