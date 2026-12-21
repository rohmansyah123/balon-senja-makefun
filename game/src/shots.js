// Deterministic screenshot states (?shot=start|flight|drop|result&seed=1):
// the balloon is posed mid-route with a satchel aboard so every frame
// shows the real game — wind ribbon, lit roof, drop arc and all.

import { startLevel, currentTarget } from './state.js';

export function applyShot(game, name) {
  if (name === 'start') {
    startLevel(game, 0);
    game.screen = 'title';
    pose(game, 900, 330);
    return;
  }
  if (name === 'flight') {
    startLevel(game, 0);
    const satchel = game.level.satchels[0];
    pose(game, Math.max(500, satchel.x - 430), 315);
    game.camY = 205;
    game.balloon.burner = 0.9;
    game.balloon.heat = 0.78;
    game.balloon.vx = 13;
    game.message = 'Riding the east layer — satchel ahead';
    game.messageT = 9;
    return;
  }
  if (name === 'drop') {
    startLevel(game, 1);
    const target = currentTarget(game);
    game.carrying = true;
    game.delivered = 2;
    game.score = 1740;
    game.combo = 2;
    game.time = 74;
    pose(game, target.x - 175, target.roofY + 205);
    game.camY = target.roofY + 55;
    game.balloon.vx = 15;
    game.balloon.heat = 0.5;
    game.message = 'Lead the roof — press E to drop';
    game.messageT = 9;
    return;
  }
  if (name === 'result') {
    startLevel(game, 0);
    pose(game, 2600, 340);
    game.delivered = game.level.def.parcels;
    game.score = 4680;
    game.totalScore = 4680;
    game.screen = 'leveldone';
    game.result = {
      won: true, line: 'Every parcel home before the town woke.',
      bonuses: { timeBonus: 420, fuelBonus: 168, hullBonus: 184 },
      score: 4680, time: 132, delivered: 6, parcels: 6,
      accuracy: 0.86, bestCombo: 4, stars: 2,
    };
  }
}

function pose(game, x, y) {
  game.balloon.x = x;
  game.balloon.y = y;
  game.camX = x;
  game.camY = y - 40;
}
