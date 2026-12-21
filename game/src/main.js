// Balon Senja — Dawn Balloon Post. Screen flow, the frame loop, and the
// particle layer that turns state events (flame, feathers, deliveries)
// into confetti, sparks and floating score.

import { newGame, startLevel, step } from './state.js';
import { drawWorld, project, VIEW_W, VIEW_H } from './render.js';
import { drawHud, drawTitle, drawHelp, drawResult, drawPaused } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');

const game = newGame(seed);
const audio = makeAudio();
const particles = [];
startLevel(game, 0);
game.screen = 'title';
game.balloon.x = 900; game.balloon.y = 330;
game.camX = 900; game.camY = 290;
if (shot) applyShot(game, shot);

const input = makeInput(canvas, onAction);

function onAction(key) {
  audio.unlock();
  if (key === 'm') {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
    return;
  }
  if (game.help) {
    if (key === 'h' || key === 'enter' || key === 'tap') game.help = false;
    return;
  }
  if (key === 'h') { game.help = true; return; }

  if (game.screen === 'title') {
    if (key === 'enter' || key === ' ' || key === 'tap') startLevel(game, 0);
  } else if (game.screen === 'play') {
    if (key === 'p' || key === 'escape') game.paused = !game.paused;
    else if (key === 'r') startLevel(game, game.levelIndex);
    else if (key === 'enter' && game.paused) game.paused = false;
  } else if (game.screen === 'leveldone') {
    if (key === 'enter' || key === 'tap') {
      if (game.levelIndex >= 2) { game.totalScore = 0; startLevel(game, 0); }
      else startLevel(game, game.levelIndex + 1);
    }
  } else if (game.screen === 'gameover') {
    if (key === 'enter' || key === 'tap') startLevel(game, game.levelIndex);
  }
}

// --- particles ---------------------------------------------------------------

function burst(x, y, count, colours, speed, life, size, gravity) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      colour: colours[i % colours.length], size: size * (0.6 + Math.random() * 0.8),
      gravity: gravity ?? 60,
    });
  }
}

function floatText(x, y, text, colour, size) {
  particles.push({
    x, y, vx: 0, vy: -46, life: 1.7, maxLife: 1.7,
    colour, size: size || 26, text, gravity: -12,
  });
}

function handleEvents() {
  for (const e of game.events.splice(0)) {
    const [x, y] = project(game, e.x, e.y);
    switch (e.kind) {
      case 'flame':
        particles.push({
          x: x + (Math.random() - 0.5) * 16, y: y + 66,
          vx: (Math.random() - 0.5) * 22, vy: 60 + Math.random() * 50,
          life: 0.5, maxLife: 0.5, colour: '#ffb84e', size: 4.5, gravity: -160,
        });
        break;
      case 'pickup':
        burst(x, y, 22, ['#ffd166', '#fff3dd', '#f2a03d'], 130, 0.8, 4, 30);
        floatText(x, y - 34, '✉ aboard!', '#ffd166', 24);
        audio.pickup();
        break;
      case 'drop': audio.drop(); break;
      case 'delivered':
        burst(x, y, 46, ['#ffd166', '#7ee2a8', '#f2a03d', '#fff3dd'], 210, 1.25, 5, 150);
        floatText(x, y - 46, '+' + e.points + (e.centre > 0.8 ? '  BULLSEYE!' : ''),
                  e.centre > 0.8 ? '#ffe9b8' : '#ffd166', e.centre > 0.8 ? 34 : 27);
        audio.delivered(e.centre);
        break;
      case 'miss':
        burst(x, y, 18, ['#c9b18a', '#8a7a66'], 110, 0.8, 4.5, 190);
        floatText(x, y - 30, 'missed…', '#ffb09a', 24);
        audio.miss();
        break;
      case 'hurt':
        burst(x, y, 26, ['#ff8a5c', '#fff3dd', '#d64541'], 180, 0.9, 4.5, 120);
        audio.hurt();
        break;
      case 'spark':
        burst(x, y, 8, ['#fff6b8', '#ffd166'], 260, 0.35, 3, 0);
        break;
      case 'sand':
        burst(x, y + 70, 16, ['#c9b18a', '#e8dcc0'], 70, 1.0, 4, 260);
        audio.sand();
        break;
      case 'win':
        burst(VIEW_W / 2, VIEW_H * 0.4, 90, ['#ffd166', '#7ee2a8', '#f2a03d', '#e4572e'], 320, 1.8, 5.5, 170);
        audio.win();
        break;
      case 'lose': audio.lose(); break;
    }
  }
}

function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

// --- frame loop ----------------------------------------------------------------

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;

  if (game.screen === 'title') {
    // The balloon drifts over the waking town behind the title.
    game.time += dt;
    game.balloon.y = 330 + Math.sin(now * 0.5) * 16;
    game.balloon.x += dt * 14;
    if (game.balloon.x > 4600) game.balloon.x = 500;
    game.camX += (game.balloon.x - game.camX) * Math.min(1, dt * 1.6);
    game.camY += (290 - game.camY) * Math.min(1, dt * 1.6);
  } else if (!shot) {
    step(game, input, dt);
  }
  handleEvents();
  stepParticles(dt);
  audio.burner(game.screen === 'play' && !game.paused ? game.balloon.burner : 0);

  drawWorld(ctx, game, particles, now);
  if (game.screen === 'play') drawHud(ctx, game, now);
  if (game.screen === 'title') drawTitle(ctx, game, now);
  if (game.screen === 'leveldone' || game.screen === 'gameover') drawResult(ctx, game);
  if (game.paused && game.screen === 'play') drawPaused(ctx);
  if (game.help) drawHelp(ctx);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for automated play-tests.
window.__balon = { game, startLevel, step, input };
