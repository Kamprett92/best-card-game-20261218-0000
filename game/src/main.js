// main.js — Pasar Pagi's conductor: canvas setup, mouse and keyboard
// input, the animated rival turn, dawn resolution theatre (floaters,
// spice-dust particles, banners), screen flow, and the deterministic
// ?shot= states used for the entry's screenshots.

import { newMatch, playCard, rivalMove, resolveDawn, stageShowcase, MAX_DAWNS } from './engine.js';
import { drawTable, drawTitle, drawHelp, drawEnd, ui, W, H } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');

let screen = 'title';           // title | table | end
let helpOpen = false;
let campaign = true;
let state = newMatch({ rivalIndex: 0, seed });
let hover = { stall: -1 };
let timers = [];

function say(msg) { statusEl.textContent = msg; }
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

// Letterbox the fixed 1280x900 stage into any window.
function stageTransform() {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  return { scale, ox: (canvas.width - W * scale) / 2, oy: (canvas.height - H * scale) / 2 };
}
function toStage(event) {
  const rect = canvas.getBoundingClientRect();
  const { scale, ox, oy } = stageTransform();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - ox) / scale, y: (py - oy) / scale };
}

function banner(title, sub = '', ms = 1600) {
  state.banner = title; state.bannerSub = sub;
  state.bannerUntil = performance.now() + ms;
}
function floater(x, y, text, color = '#ffd54f', size = 28) {
  state.floaters.push({ x, y, text, color, size, life: 1 });
}
function burst(x, y, color, n = 22) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 130;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      r: 2 + Math.random() * 3.5, color, life: 1 });
  }
}

function startMatch(rivalIndex, isCampaign) {
  clearTimers();
  campaign = isCampaign;
  state = newMatch({ rivalIndex, seed: seed + Math.floor(Math.random() * 100000) });
  state.phase = 'play';
  screen = 'table';
  helpOpen = false;
  banner(`Dawn 1 — ${state.rivalDef.name}`, state.rivalDef.taunt, 1800);
  sfx.dawn();
  say(`Match against ${state.rivalDef.name}. Dawn 1 of ${MAX_DAWNS}.`);
}

function selectCard(index) {
  if (screen !== 'table' || state.phase !== 'play') return;
  state.selected = state.selected === index ? -1 : index;
  if (state.selected >= 0) { sfx.select(); say(`Selected ${state.player.hand[index].name}. Choose a stall.`); }
}

function placeSelected(stallIndex) {
  if (screen !== 'table' || state.phase !== 'play' || state.selected < 0) return;
  const result = playCard(state, 'player', state.selected, stallIndex);
  if (result.error) { sfx.error(); say(result.error); banner(result.error, '', 1100); return; }
  state.selected = -1;
  sfx.place();
  const stallX = 14 + stallIndex * 426 + 206;
  burst(stallX, 470, '#ffd54f', 16);
  floater(stallX, 440, result.card.name, '#fff3e0', 20);
  say(`Played ${result.card.name} on stall ${stallIndex + 1}. Coins left ${state.turnCoins}.`);
}

function endTurn() {
  if (screen !== 'table' || state.phase !== 'play') return;
  state.selected = -1;
  state.phase = 'rival';
  say(`${state.rival.name} is placing cards.`);
  const step = () => {
    const move = rivalMove(state);
    if (move && !move.error) {
      sfx.rivalPlace();
      burst(14 + move.stallIndex * 426 + 206, 320, '#ef9a9a', 14);
      floater(14 + move.stallIndex * 426 + 206, 292, move.card.name, '#ffccbc', 19);
      later(step, 620);
    } else {
      later(resolveWithTheatre, 520);
    }
  };
  later(step, 480);
}

function resolveWithTheatre() {
  state.phase = 'resolve';
  const events = resolveDawn(state);
  events.forEach((ev, i) => {
    const x = 14 + ev.stall * 426 + 206;
    later(() => {
      if (ev.winner === 'player') {
        sfx.stallWin(); burst(x, 380, '#a5d6a7', 30);
        floater(x, 350, `★ +1 · rival pays ${ev.amount}`, '#a5d6a7', 27);
      } else if (ev.winner === 'rival') {
        sfx.stallLose(); burst(x, 380, '#ef5350', 24); state.shake = 7;
        floater(x, 350, `you pay ${ev.amount}`, '#ef9a9a', 27);
      } else {
        floater(x, 350, 'split crowd', '#ffe0b2', 22);
      }
    }, i * 560);
  });
  later(() => {
    if (state.phase === 'over') {
      screen = 'end';
      if (state.winner === 'player') sfx.win(); else sfx.lose();
      say(state.winner === 'player' ? 'You win the duel.' : 'You lose the duel.');
    } else {
      state.phase = 'play';
      banner(`☀ Dawn ${state.dawn} of ${MAX_DAWNS}`, 'New contracts posted on the stalls', 1400);
      sfx.dawn();
      say(`Dawn ${state.dawn}. Your capital ${state.player.capital}, rival ${state.rival.capital}.`);
    }
  }, events.length * 560 + 650);
}

function onButton(id) {
  if (id === 'help') { helpOpen = true; sfx.select(); }
  else if (id === 'closeHelp') { helpOpen = false; sfx.select(); }
  else if (id === 'mute') { setMuted(!isMuted()); say(isMuted() ? 'Sound off.' : 'Sound on.'); }
  else if (id === 'campaign') startMatch(0, true);
  else if (id === 'quick') startMatch(1, false);
  else if (id === 'endTurn') endTurn();
  else if (id === 'rematch') startMatch(state.rivalIndex, campaign);
  else if (id === 'nextRival') startMatch(state.rivalIndex + 1, true);
  else if (id === 'menu') { clearTimers(); screen = 'title'; state = newMatch({ rivalIndex: 0, seed }); }
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = toStage(event);
  hover.stall = ui.stallRects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
});
canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = toStage(event);
  const button = [...ui.buttons].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (button) { onButton(button.id); return; }
  if (helpOpen) return;
  const hand = [...ui.handRects].reverse().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y - 18 && y <= r.y + r.h);
  if (hand) { selectCard(hand.index); return; }
  const stall = ui.stallRects.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  if (stall) placeSelected(stall.index);
});

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { helpOpen = !helpOpen; return; }
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (key === 'escape') { helpOpen = false; state.selected = -1; return; }
  if (helpOpen) return;
  if (screen === 'title' && (key === 'enter' || key === ' ')) { startMatch(0, true); return; }
  if (screen === 'end' && key === 'r') { startMatch(state.rivalIndex, campaign); return; }
  if (screen === 'end' && key === 'n' && campaign && state.winner === 'player' && state.rivalIndex < 2) {
    startMatch(state.rivalIndex + 1, true); return;
  }
  if (screen !== 'table') return;
  if (/^[1-7]$/.test(key)) selectCard(Number(key) - 1);
  else if (key === 'q') placeSelected(0);
  else if (key === 'w') placeSelected(1);
  else if (key === 'e') placeSelected(2);
  else if (key === ' ' || key === 'enter') { event.preventDefault(); endTurn(); }
});

// Deterministic screenshot states: ?shot=title|play|win|loss&seed=1
if (shot === 'title') { screen = 'title'; }
else if (shot === 'play') { state = stageShowcase(newMatch({ rivalIndex: 2, seed })); screen = 'table'; }
else if (shot === 'win' || shot === 'loss') {
  state = stageShowcase(newMatch({ rivalIndex: 2, seed }));
  state.phase = 'over'; state.dawn = 8;
  if (shot === 'win') {
    state.winner = 'player'; state.player.capital = 14; state.rival.capital = 0;
    state.player.stars = 11; state.rival.stars = 7;
    state.reason = 'Nyai Ratna’s capital is gone — the Queen of the Dawn Market bows to you.';
  } else {
    state.winner = 'rival'; state.player.capital = 0; state.rival.capital = 12;
    state.player.stars = 6; state.rival.stars = 12;
    state.reason = 'Your capital is gone — Nyai Ratna keeps her crown this dawn.';
  }
  campaign = true;
  screen = 'end';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt * 0.55; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  state.shake = Math.max(0, state.shake - dt * 22);

  const { scale, ox, oy } = stageTransform();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1a0f14'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  ctx.setTransform(scale, 0, 0, scale, ox + shakeX * scale, oy);
  const t = now / 1000;
  if (screen === 'title') drawTitle(ctx, state, t);
  else if (screen === 'end') drawEnd(ctx, state, t, campaign);
  else drawTable(ctx, state, t, hover);
  if (helpOpen) drawHelp(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless play-tests: drive real rules, read real state.
window.__pasarPagi = { get state() { return state; }, get screen() { return screen; },
  startMatch, selectCard, placeSelected, endTurn, ui };
