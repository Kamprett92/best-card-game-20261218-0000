// render.js — all canvas drawing for Pasar Pagi: the dawn sky over the
// market, awnings and string lights, merchant portraits, the readable
// spice cards, the three contract stalls, and the title / win / loss
// screens. It also records the clickable rectangles (buttons, hand cards,
// stalls) into `ui` so main.js hit-tests exactly what was drawn.

import { SUITS, CARD_POOL, RIVALS } from './cards.js';
import { MAX_DAWNS, stallPower, cardPower, effectiveCost } from './engine.js';

export const W = 1280, H = 900;
export const ui = { buttons: [], handRects: [], stallRects: [] };

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(26,13,20,0.82)', stroke = 'rgba(255,183,77,0.35)') {
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, { size = 16, color = '#fff3e0', bold = false, align = 'left', font = FONT, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${bold ? '700 ' : ''}${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}
function wrap(ctx, str, x, y, maxWidth, lineHeight, opts = {}) {
  const words = String(str).split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    ctx.font = `${opts.bold ? '700 ' : ''}${opts.size || 14}px ${opts.font || FONT}`;
    if (ctx.measureText(trial).width > maxWidth && line) { text(ctx, line, x, yy, opts); line = word; yy += lineHeight; }
    else line = trial;
  }
  if (line) text(ctx, line, x, yy, opts);
  return yy + lineHeight;
}

// ---- backdrop: dawn sky, sun, rooftops, awnings, string lights -----------
export function drawBackdrop(ctx, state, t) {
  const dawnMix = Math.min(1, (state ? state.dawn : 1) / MAX_DAWNS);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b1055');
  sky.addColorStop(0.38, dawnMix > 0.6 ? '#7b2d5b' : '#93386b');
  sky.addColorStop(0.62, '#e2603f');
  sky.addColorStop(0.8, '#f6a83b');
  sky.addColorStop(1, '#3a1c22');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  // rising sun with rays, higher as dawns pass
  const sunX = W / 2, sunY = 430 - dawnMix * 190;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)');
  glow.addColorStop(0.35, 'rgba(255,160,70,0.35)');
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(t * 0.01);
  ctx.fillStyle = 'rgba(255,190,90,0.20)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(300, -14); ctx.lineTo(300, 14); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd873'; ctx.fill();
  ctx.beginPath(); ctx.arc(sunX, sunY, 50, 0, Math.PI * 2);
  ctx.fillStyle = '#fff0b3'; ctx.fill();

  // distant rooftops and a minaret-like market tower silhouette
  ctx.fillStyle = 'rgba(43,16,45,0.88)';
  const roofs = [[0, 470, 190], [150, 440, 160], [900, 445, 190], [1060, 475, 220], [330, 492, 130], [820, 495, 120]];
  for (const [x, y, w] of roofs) {
    ctx.fillRect(x, y, w, H - y);
    ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + w / 2, y - 52); ctx.lineTo(x + w + 12, y); ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(96, 300, 26, 220);
  ctx.beginPath(); ctx.moveTo(84, 302); ctx.lineTo(109, 252); ctx.lineTo(134, 302); ctx.closePath(); ctx.fill();
  ctx.fillRect(1152, 318, 24, 205);
  ctx.beginPath(); ctx.moveTo(1141, 320); ctx.lineTo(1164, 272); ctx.lineTo(1187, 320); ctx.closePath(); ctx.fill();

  // string lights sagging across the market
  for (const [y0, sag] of [[92, 46], [150, 60]]) {
    ctx.strokeStyle = 'rgba(30,12,24,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, y0);
    ctx.quadraticCurveTo(W / 2, y0 + sag * 2, W + 10, y0 - 8); ctx.stroke();
    for (let i = 0; i <= 22; i++) {
      const u = i / 22;
      const x = (1 - u) * (1 - u) * -10 + 2 * (1 - u) * u * (W / 2) + u * u * (W + 10);
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (y0 + sag * 2) + u * u * (y0 - 8);
      const tw = 0.65 + 0.35 * Math.sin(t * 2.4 + i * 1.7);
      ctx.beginPath(); ctx.arc(x, y + 7, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,${190 + Math.floor(40 * tw)},110,${0.55 + 0.45 * tw})`; ctx.fill();
    }
  }

  // woven mat table the duel is played on
  const mat = ctx.createLinearGradient(0, 560, 0, H);
  mat.addColorStop(0, 'rgba(74,32,28,0.92)');
  mat.addColorStop(1, 'rgba(38,16,20,0.97)');
  ctx.fillStyle = mat; ctx.fillRect(0, 556, W, H - 556);
  ctx.strokeStyle = 'rgba(255,183,77,0.14)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 556); ctx.lineTo(x - 60, H); ctx.stroke(); }
  for (let y = 580; y < H; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

// Striped market awning, scalloped edge.
export function drawAwning(ctx, x, y, w, colors = ['#c62828', '#fff3e0']) {
  const stripe = w / 10;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = colors[i % 2];
    ctx.beginPath();
    ctx.moveTo(x + i * stripe, y + 26);
    ctx.lineTo(x + i * stripe + 8, y);
    ctx.lineTo(x + (i + 1) * stripe - 8, y);
    ctx.lineTo(x + (i + 1) * stripe, y + 26);
    ctx.arc(x + (i + 0.5) * stripe, y + 26, stripe / 2, 0, Math.PI);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, y + 34, w, 5);
}

// ---- suit shapes ------------------------------------------------------------
export function drawSuitShape(ctx, suitId, cx, cy, r, color) {
  const suit = SUITS[suitId];
  ctx.save();
  ctx.fillStyle = color || suit.color;
  ctx.strokeStyle = color || suit.color;
  if (suit.shape === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.52, r * 0.34, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3e0'; ctx.fill();
  } else if (suit.shape === 'seed') {
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.78, r, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.16);
    ctx.strokeStyle = 'rgba(74,36,0,0.65)';
    ctx.beginPath(); ctx.moveTo(cx - r * 0.3, cy - r * 0.8);
    ctx.quadraticCurveTo(cx + r * 0.25, cy, cx - r * 0.15, cy + r * 0.85); ctx.stroke();
  } else if (suit.shape === 'triangle') {
    for (const [dx, dy, s] of [[0, -0.45, 0.62], [-0.5, 0.42, 0.55], [0.5, 0.42, 0.55]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * r, cy + (dy - s) * r);
      ctx.lineTo(cx + (dx - s * 0.8) * r, cy + (dy + s * 0.7) * r);
      ctx.lineTo(cx + (dx + s * 0.8) * r, cy + (dy + s * 0.7) * r);
      ctx.closePath(); ctx.fill();
    }
  } else { // scroll: cinnamon quill spiral
    ctx.lineWidth = Math.max(2, r * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 4.4; a += 0.25) {
      const rad = r * (0.12 + a / (Math.PI * 4.4) * 0.82);
      const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ---- one spice card ---------------------------------------------------------
// Big cost coin (top-left), big power (top-right), suit shape in a medallion,
// name, local name, trick text. Readable from a contact-sheet thumbnail.
export function drawCard(ctx, x, y, w, h, card, opts = {}) {
  const suit = SUITS[card.suit];
  const lift = opts.selected ? -16 : 0;
  y += lift;
  ctx.save();
  if (opts.angle) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opts.angle); ctx.translate(-w / 2, -h / 2); x = 0; y = 0; }
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.selected ? 22 : 10;
  ctx.shadowOffsetY = opts.selected ? 12 : 5;
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#fff8ec');
  body.addColorStop(0.55, '#fdeed3');
  body.addColorStop(1, '#f3d9ae');
  rr(ctx, x, y, w, h, Math.min(14, w * 0.1));
  ctx.fillStyle = body; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 4 : 2.5;
  ctx.strokeStyle = opts.selected ? '#ffd54f' : suit.deep;
  ctx.stroke();
  // suit banner across the top
  ctx.save();
  rr(ctx, x, y, w, h, Math.min(14, w * 0.1)); ctx.clip();
  const banner = ctx.createLinearGradient(x, y, x + w, y);
  banner.addColorStop(0, suit.deep); banner.addColorStop(1, suit.color);
  ctx.fillStyle = banner; ctx.fillRect(x, y, w, h * 0.30);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + w * (0.16 + i * 0.18), y + h * 0.15, w * 0.055, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // medallion with the suit shape
  const cx = x + w / 2, cy = y + h * 0.15, r = Math.min(w, h) * 0.145;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2);
  ctx.fillStyle = '#fff8ec'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = suit.deep; ctx.stroke();
  drawSuitShape(ctx, card.suit, cx, cy, r, suit.deep);
  // cost coin
  const coinR = Math.max(11, w * 0.115);
  ctx.beginPath(); ctx.arc(x + coinR + 4, y + coinR + 4, coinR, 0, Math.PI * 2);
  ctx.fillStyle = opts.unaffordable ? '#8d6e63' : '#ffb300'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#e65100'; ctx.stroke();
  text(ctx, String(opts.costShown ?? card.cost), x + coinR + 4, y + coinR + 5,
    { size: coinR * 1.15, bold: true, color: '#4a2400', align: 'center' });
  // power shield
  const pw = Math.max(24, w * 0.24), ph = pw * 1.12;
  const px = x + w - pw - 4, py = y + 4;
  ctx.beginPath();
  ctx.moveTo(px, py); ctx.lineTo(px + pw, py); ctx.lineTo(px + pw, py + ph * 0.62);
  ctx.lineTo(px + pw / 2, py + ph); ctx.lineTo(px, py + ph * 0.62); ctx.closePath();
  ctx.fillStyle = opts.contractMatch ? '#2e7d32' : '#37474f'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#fff8ec'; ctx.stroke();
  text(ctx, String(opts.powerShown ?? card.power), px + pw / 2, py + ph * 0.42,
    { size: pw * 0.72, bold: true, color: '#ffffff', align: 'center' });
  if (opts.contractMatch) text(ctx, '+2', px + pw / 2, py + ph + 9, { size: 13, bold: true, color: '#a5d6a7', align: 'center' });
  // names and trick
  const nameSize = Math.max(11, Math.min(17, w * 0.115));
  wrap(ctx, card.name, cx, y + h * 0.40, w - 14, nameSize * 1.12,
    { size: nameSize, bold: true, color: suit.ink, align: 'center', font: SERIF });
  if (w > 92) {
    const localLine = `${card.local} · ${suit.name}`;
    text(ctx, localLine, cx, y + h * 0.60,
      { size: Math.min(w * 0.072, (w - 12) / localLine.length * 1.72), color: suit.deep, align: 'center', bold: true });
  }
  else text(ctx, suit.name, cx, y + h * 0.66,
    { size: 10.5, color: suit.deep, align: 'center', bold: true });
  if (card.effect !== 'none' && w > 92) {
    const label = { harvest: 'Panen: draw 1', bargain: 'Tawar: next −1', vault: 'Simpan: shield +3',
      fresh: 'Segar: +2 capital', bold: 'Berani: +3 if behind', gossip: 'Gosip: rival discards' }[card.effect];
    rr(ctx, x + 7, y + h * 0.67, w - 14, h * 0.13, 7);
    ctx.fillStyle = 'rgba(255,183,77,0.35)'; ctx.fill();
    text(ctx, label, cx, y + h * 0.735, { size: Math.max(9, w * 0.074), bold: true, color: '#5d3410', align: 'center' });
  }
  if (w > 118) wrap(ctx, card.flavour, cx, y + h * 0.87, w - 18, 13,
    { size: 11, color: '#7a5a34', align: 'center', font: SERIF });
  if (opts.unaffordable) {
    rr(ctx, x, y, w, h, Math.min(14, w * 0.1));
    ctx.fillStyle = 'rgba(40,20,26,0.45)'; ctx.fill();
  }
  ctx.restore();
}

// Stylised merchant portrait: headscarf / cap in the rival's colour, gold
// earring, woven collar. `mood` shifts the mouth for win and loss screens.
export function drawPortrait(ctx, cx, cy, r, hue, mood = 'calm', variant = 0) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const bg = ctx.createRadialGradient(cx, cy - r * 0.4, r * 0.2, cx, cy, r);
  bg.addColorStop(0, '#ffe0b2'); bg.addColorStop(1, hue);
  ctx.fillStyle = bg; ctx.fill();
  ctx.clip();
  // shoulders / kebaya
  ctx.fillStyle = hue;
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 1.15, r * 0.95, r * 0.72, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,248,236,0.85)';
  ctx.beginPath(); ctx.moveTo(cx - r * 0.34, cy + r * 0.52); ctx.lineTo(cx, cy + r * 0.95);
  ctx.lineTo(cx + r * 0.34, cy + r * 0.52); ctx.lineTo(cx + r * 0.18, cy + r * 0.46);
  ctx.lineTo(cx, cy + r * 0.78); ctx.lineTo(cx - r * 0.18, cy + r * 0.46); ctx.closePath(); ctx.fill();
  // face
  ctx.fillStyle = '#c68642';
  ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.08, r * 0.42, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
  // headscarf or cap
  ctx.fillStyle = hue;
  ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.42, r * 0.5, r * 0.34, 0, Math.PI, Math.PI * 2); ctx.fill();
  if (variant === 1) { ctx.fillRect(cx - r * 0.5, cy - r * 0.48, r, r * 0.14); }
  else {
    ctx.beginPath(); ctx.ellipse(cx + r * 0.44, cy - r * 0.1, r * 0.16, r * 0.42, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.62, r * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd54f'; ctx.fill();
  }
  // eyes, brows, nose, mouth
  ctx.fillStyle = '#2b1608';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(cx + s * r * 0.17, cy - r * 0.14, r * 0.045, r * 0.065, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b1608'; ctx.lineWidth = Math.max(1.6, r * 0.035); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + s * r * 0.09, cy - r * 0.27);
    ctx.quadraticCurveTo(cx + s * r * 0.18, cy - r * (mood === 'stern' ? 0.24 : 0.31), cx + s * r * 0.26, cy - r * 0.26); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,50,20,0.8)'; ctx.lineWidth = Math.max(1.4, r * 0.03);
  ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.08); ctx.lineTo(cx - r * 0.04, cy + r * 0.08); ctx.stroke();
  ctx.strokeStyle = '#7b2d26'; ctx.lineWidth = Math.max(2, r * 0.045);
  ctx.beginPath();
  if (mood === 'happy') ctx.arc(cx, cy + r * 0.14, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 'sad') ctx.arc(cx, cy + r * 0.34, r * 0.14, 1.15 * Math.PI, 1.85 * Math.PI);
  else { ctx.moveTo(cx - r * 0.12, cy + r * 0.24); ctx.lineTo(cx + r * 0.12, cy + r * 0.24); }
  ctx.stroke();
  // gold earring
  ctx.beginPath(); ctx.arc(cx + r * 0.44, cy + r * 0.16, r * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd54f'; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,213,79,0.9)'; ctx.stroke();
}

export function drawButton(ctx, id, x, y, w, h, label, opts = {}) {
  ui.buttons.push({ id, x, y, w, h });
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (opts.primary) { grad.addColorStop(0, '#ffb300'); grad.addColorStop(1, '#e65100'); }
  else { grad.addColorStop(0, 'rgba(62,32,44,0.95)'); grad.addColorStop(1, 'rgba(38,18,28,0.95)'); }
  rr(ctx, x, y, w, h, 13);
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.primary ? '#ffe082' : 'rgba(255,183,77,0.55)';
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1,
    { size: opts.size || 19, bold: true, color: opts.primary ? '#3a1a00' : '#ffe0b2', align: 'center' });
}

export function drawCapitalBar(ctx, x, y, w, who, label) {
  text(ctx, label, x, y, { size: 14, bold: true, color: '#ffe0b2' });
  const frac = Math.max(0, who.capital / who.maxCapital);
  rr(ctx, x, y + 12, w, 18, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  if (frac > 0) {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, frac > 0.35 ? '#66bb6a' : '#ef5350');
    grad.addColorStop(1, frac > 0.35 ? '#ffd54f' : '#ff9800');
    rr(ctx, x + 2, y + 14, (w - 4) * frac, 14, 7);
    ctx.fillStyle = grad; ctx.fill();
  }
  text(ctx, `${Math.max(0, who.capital)} / ${who.maxCapital}`, x + w / 2, y + 21,
    { size: 14, bold: true, color: '#ffffff', align: 'center' });
  if (who.shield > 0) text(ctx, `🛡 shield ${who.shield}`, x + w, y, { size: 13, bold: true, color: '#90caf9', align: 'right' });
}

export function drawStars(ctx, x, y, count, align = 'left') {
  const label = '★'.repeat(Math.min(count, 12)) || '—';
  text(ctx, `${label} ${count}`, x, y, { size: 17, bold: true, color: '#ffd54f', align });
}

// ---- the duel table -----------------------------------------------------------
export function drawTable(ctx, state, t, hover = {}) {
  ui.buttons = []; ui.handRects = []; ui.stallRects = [];
  drawBackdrop(ctx, state, t);
  const p = state.player, r = state.rival;

  // header ribbon
  panel(ctx, 0, 0, W, 54, 'rgba(24,10,22,0.88)', 'rgba(255,183,77,0.4)');
  text(ctx, 'PASAR PAGI', 22, 28, { size: 25, bold: true, color: '#ffd54f', font: SERIF });
  text(ctx, 'Dawn Spice Market Duel — open hands, three stalls, nine dawns', 212, 29, { size: 15, color: '#ffe0b2' });
  text(ctx, `☀ Dawn ${state.dawn} / ${MAX_DAWNS}`, W - 300, 28, { size: 19, bold: true, color: '#fff3e0', align: 'center' });
  drawButton(ctx, 'help', W - 196, 9, 84, 36, '? Help', { size: 15 });
  drawButton(ctx, 'mute', W - 100, 9, 84, 36, '♪ Sound', { size: 15 });

  // rival strip: portrait, capital, open hand, stars
  panel(ctx, 14, 62, 252, 138);
  drawPortrait(ctx, 66, 118, 44, state.rivalDef.hue, state.phase === 'over' ? (state.winner === 'player' ? 'sad' : 'happy') : 'stern', state.rivalIndex);
  text(ctx, `${r.name}`, 122, 88, { size: 22, bold: true, color: '#ffffff', font: SERIF });
  text(ctx, state.rivalDef.title, 122, 110, { size: 12, color: '#ffccbc' });
  drawCapitalBar(ctx, 122, 136, 132, r, 'Capital');
  panel(ctx, 1014, 62, 252, 138);
  text(ctx, 'Reputation', 1140, 86, { size: 14, bold: true, color: '#ffe0b2', align: 'center' });
  drawStars(ctx, 1140, 112, r.stars, 'center');
  text(ctx, `Deck ${r.deck.length} · Coins ${state.rivalCoins}`, 1140, 142, { size: 15, color: '#fff3e0', align: 'center' });
  text(ctx, '“' + state.rivalDef.taunt + '”', 1140, 172, { size: 12.5, color: '#ffccbc', align: 'center', font: SERIF });
  text(ctx, `${r.name}’s open hand — the market hides nothing`, 640, 76,
    { size: 14, bold: true, color: '#ffe0b2', align: 'center' });
  drawHandRow(ctx, state, 'rival', 282, 88, 716, 104, hover);

  // three contract stalls
  for (const stall of state.stalls) drawStall(ctx, state, stall, t, hover);

  // player strip: stats + log on the left, hand centre, actions right
  panel(ctx, 14, 572, 252, 314);
  drawPortrait(ctx, 58, 622, 34, '#4db6ac', 'calm', 2);
  text(ctx, 'You', 104, 606, { size: 22, bold: true, color: '#ffffff', font: SERIF });
  text(ctx, 'new spice merchant', 104, 630, { size: 13, color: '#b2dfdb' });
  drawCapitalBar(ctx, 30, 668, 220, p, 'Your capital (life)');
  text(ctx, 'Reputation', 30, 716, { size: 14, bold: true, color: '#ffe0b2' });
  drawStars(ctx, 250, 716, p.stars, 'right');
  text(ctx, `🪙 Coins this dawn: ${state.turnCoins}`, 30, 746, { size: 17, bold: true, color: '#ffd54f' });
  if (p.discount) text(ctx, 'Tawar: next card −1 coin', 30, 772, { size: 14, bold: true, color: '#a5d6a7' });
  text(ctx, 'Market gossip (log)', 30, 800, { size: 13, bold: true, color: '#ffccbc' });
  let logY = 822;
  for (const line of state.log.slice(0, 2)) {
    logY = wrap(ctx, '• ' + line, 30, logY, 222, 15, { size: 12, color: '#ffe0b2' }) + 3;
    if (logY > 872) break;
  }

  text(ctx, state.phase === 'play'
    ? (state.selected >= 0 ? 'Now click a stall (or press Q / W / E) to place the glowing card'
      : 'Your open hand — click a card, then a stall. Keys 1–7 select.')
    : state.phase === 'rival' ? `${r.name} is placing cards…`
    : state.phase === 'resolve' ? 'The crowd decides each stall…'
    : '', 640, 588, { size: 15.5, bold: true, color: '#fff3e0', align: 'center' });
  drawHandRow(ctx, state, 'player', 282, 606, 716, 252, hover);

  panel(ctx, 1014, 572, 252, 314);
  const sel = state.selected >= 0 ? p.hand[state.selected] : null;
  if (sel) {
    const suit = SUITS[sel.suit];
    text(ctx, sel.name, 1140, 600, { size: 18, bold: true, color: '#ffffff', align: 'center', font: SERIF });
    text(ctx, `${sel.local} · ${suit.name}`, 1140, 622, { size: 14, color: suit.color, align: 'center', bold: true });
    text(ctx, `cost ${effectiveCost(p, sel)} coins · power ${sel.power}`, 1140, 644, { size: 14, color: '#ffe0b2', align: 'center', bold: true });
    wrap(ctx, sel.flavour + ' Matching a stall’s contract adds +2 power there.',
      1032, 674, 216, 18, { size: 13.5, color: '#ffe0b2' });
  } else {
    text(ctx, 'How a dawn works', 1140, 600, { size: 18, bold: true, color: '#ffd54f', align: 'center', font: SERIF });
    wrap(ctx, 'Place up to 2 cards per stall. Matching the contract suit sells at +2. Higher stall power wins a ★ and the loser pays the difference from capital.',
      1032, 632, 216, 19, { size: 13.5, color: '#ffe0b2' });
  }
  if (state.phase === 'play') drawButton(ctx, 'endTurn', 1034, 762, 212, 58, 'End dawn  ⏎', { primary: true, size: 21 });
  else text(ctx, state.phase === 'over' ? '' : '…', 1140, 790, { size: 26, color: '#ffd54f', align: 'center' });
  text(ctx, 'Space = end · H = help · M = mute', 1140, 848, { size: 12.5, color: '#ffccbc', align: 'center' });

  drawFloaters(ctx, state);
  if (state.banner && performance.now() < state.bannerUntil) drawBanner(ctx, state);
}

function drawHandRow(ctx, state, side, x, y, w, h, hover) {
  const who = side === 'player' ? state.player : state.rival;
  const n = who.hand.length;
  if (!n) { text(ctx, '(no cards)', x + w / 2, y + h / 2, { size: 15, color: '#ffe0b2', align: 'center', alpha: 0.7 }); return; }
  const maxW = side === 'player' ? 152 : 78;
  const cardW = Math.min(maxW, (w - (n - 1) * 12) / n);
  const cardH = cardW / 0.71;
  const gap = Math.min(14, Math.max(-cardW * 0.32, (w - n * cardW) / Math.max(1, n - 1)));
  const total = n * cardW + (n - 1) * gap;
  let cx = x + (w - total) / 2;
  who.hand.forEach((card, i) => {
    const selected = side === 'player' && state.selected === i;
    const affordable = side !== 'player' || effectiveCost(who, card) <= state.turnCoins;
    const rect = { x: cx, y: y + (selected ? -16 : 0), w: cardW, h: cardH, index: i };
    if (side === 'player') ui.handRects.push(rect);
    drawCard(ctx, cx, y, cardW, cardH, card, {
      selected, unaffordable: side === 'player' && !affordable,
      costShown: side === 'player' ? effectiveCost(who, card) : card.cost,
      angle: side === 'player' ? (i - (n - 1) / 2) * 0.018 : (i - (n - 1) / 2) * 0.012,
    });
    if (side === 'player') text(ctx, String(i + 1), cx + cardW / 2, y + cardH + 16,
      { size: 13, bold: true, color: selected ? '#ffd54f' : 'rgba(255,224,178,0.75)', align: 'center' });
    cx += cardW + gap;
  });
}

function drawStall(ctx, state, stall, t, hover) {
  const x = 14 + stall.index * 426, y = 208, w = 412, h = 352;
  ui.stallRects.push({ x, y, w, h, index: stall.index });
  const suit = SUITS[stall.contract];
  const highlighted = state.phase === 'play' && state.selected >= 0 && hover.stall === stall.index;
  panel(ctx, x, y, w, h, highlighted ? 'rgba(62,39,35,0.92)' : 'rgba(26,13,20,0.78)',
    highlighted ? '#ffd54f' : suit.color);
  drawAwning(ctx, x + 18, y + 8, w - 36, [suit.deep, '#fff3e0']);
  text(ctx, `Stall ${stall.index + 1} [${['Q', 'W', 'E'][stall.index]}]`, x + 22, y + 62,
    { size: 15, bold: true, color: '#ffe0b2' });
  drawSuitShape(ctx, stall.contract, x + 138, y + 62, 14, suit.color);
  text(ctx, `${suit.name} contract +2`, x + w - 22, y + 62,
    { size: 18, bold: true, color: suit.color, align: 'right' });

  const pPow = stallPower(state, 'player', stall);
  const rPow = stallPower(state, 'rival', stall);
  drawStallCards(ctx, state, stall, 'rival', x, y + 82, w);
  // versus ribbon with live power totals
  const midY = y + 196;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + 16, midY - 17, w - 32, 34);
  text(ctx, `${state.rival.name} ${rPow}`, x + 30, midY, { size: 19, bold: true, color: rPow > pPow ? '#ef9a9a' : '#ffe0b2' });
  text(ctx, 'VS', x + w / 2, midY, { size: 17, bold: true, color: '#ffd54f', align: 'center', font: SERIF });
  text(ctx, `${pPow} You`, x + w - 30, midY, { size: 19, bold: true, color: pPow > rPow ? '#a5d6a7' : '#ffe0b2', align: 'right' });
  drawStallCards(ctx, state, stall, 'player', x, y + 222, w);
  if (stall.verdict) text(ctx, stall.verdict, x + w / 2, y + h - 14,
    { size: 12.5, bold: true, color: '#ffd54f', align: 'center' });
  else if (state.phase === 'play' && state.selected >= 0 && stall.player.length < 2)
    text(ctx, 'click to place here', x + w / 2, y + h - 14, { size: 13, color: '#a5d6a7', align: 'center', alpha: 0.85 });
}

function drawStallCards(ctx, state, stall, side, x, y, w) {
  const cards = stall[side];
  const cardH = 104, cardW = 74;
  if (!cards.length) {
    for (let i = 0; i < 2; i++) {
      const sx = x + w / 2 + (i === 0 ? -cardW - 10 : 10);
      rr(ctx, sx, y, cardW, cardH, 10);
      ctx.strokeStyle = 'rgba(255,224,178,0.35)'; ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, side === 'player' ? 'your card' : 'rival card', sx + cardW / 2, y + cardH / 2,
        { size: 11.5, color: 'rgba(255,224,178,0.55)', align: 'center' });
    }
    return;
  }
  const total = cards.length * cardW + (cards.length - 1) * 16;
  let cx = x + (w - total) / 2;
  for (const card of cards) {
    const who = side === 'player' ? state.player : state.rival;
    drawCard(ctx, cx, y, cardW, cardH, card, {
      contractMatch: card.suit === stall.contract,
      powerShown: cardPower(state, who, card, stall),
    });
    cx += cardW + 16;
  }
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    text(ctx, f.text, f.x, f.y, { size: f.size || 26, bold: true, color: f.color, align: 'center', alpha: Math.max(0, f.life) });
  }
  for (const pt of state.particles) {
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fillStyle = pt.color; ctx.globalAlpha = Math.max(0, pt.life); ctx.fill(); ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx, state) {
  ctx.fillStyle = 'rgba(20,8,18,0.55)'; ctx.fillRect(0, 330, W, 150);
  text(ctx, state.banner, W / 2, 392, { size: 54, bold: true, color: '#ffd54f', align: 'center', font: SERIF });
  if (state.bannerSub) text(ctx, state.bannerSub, W / 2, 440, { size: 21, color: '#fff3e0', align: 'center' });
}

// ---- title, help, win and loss screens ---------------------------------------
export function drawTitle(ctx, state, t) {
  ui.buttons = []; ui.handRects = []; ui.stallRects = [];
  drawBackdrop(ctx, state, t);
  drawAwning(ctx, 190, 8, 900, ['#b71c1c', '#fff3e0']);
  text(ctx, 'PASAR PAGI', W / 2, 140, { size: 96, bold: true, color: '#fff3e0', align: 'center', font: SERIF });
  text(ctx, 'D A W N   S P I C E   M A R K E T   D U E L', W / 2, 198,
    { size: 24, bold: true, color: '#ffd54f', align: 'center' });
  text(ctx, 'Open hands. Three stalls. Nine dawns. Out-sell the merchants who hold the market —',
    W / 2, 234, { size: 19, color: '#ffe0b2', align: 'center' });
  text(ctx, 'match each stall’s spice contract for +2 power, win ★ reputation, and guard your capital.',
    W / 2, 260, { size: 19, color: '#ffe0b2', align: 'center' });

  // fanned showcase cards, one per suit plus a queen of the market
  const fan = [CARD_POOL[3], CARD_POOL[8], CARD_POOL[13], CARD_POOL[18], CARD_POOL[6]];
  fan.forEach((card, i) => {
    const angle = (i - 2) * 0.16;
    drawCard(ctx, W / 2 - 92 + (i - 2) * 138, 300 + Math.abs(i - 2) * 16, 184, 258, card, { angle });
  });

  // the three rivals of the campaign
  RIVALS.forEach((rival, i) => {
    const cx = W / 2 + (i - 1) * 300;
    drawPortrait(ctx, cx - 86, 628, 40, rival.hue, 'stern', i);
    text(ctx, `${i + 1}. ${rival.name}`, cx - 34, 612, { size: 21, bold: true, color: '#ffffff', font: SERIF });
    text(ctx, rival.title, cx - 34, 638, { size: 14, color: '#ffccbc' });
    text(ctx, `capital ${rival.capital}`, cx - 34, 660, { size: 13, color: '#ffe0b2' });
  });

  drawButton(ctx, 'campaign', W / 2 - 330, 706, 300, 64, '▶  Campaign — 3 rivals', { primary: true, size: 21 });
  drawButton(ctx, 'quick', W / 2 + 30, 706, 300, 64, 'Quick duel vs Bimo', { size: 21 });
  drawButton(ctx, 'help', W / 2 - 150, 788, 300, 52, '?  How to play', { size: 18 });
  text(ctx, 'Mouse or keys 1–7 + Q/W/E · Space ends the dawn · sound on M',
    W / 2, 866, { size: 14.5, color: '#ffe0b2', align: 'center' });
}

export function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(16,6,16,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 96, 700, 708, 'rgba(30,14,26,0.97)', '#ffd54f');
  drawAwning(ctx, 340, 112, 600, ['#00695c', '#fff3e0']);
  text(ctx, 'How to play Pasar Pagi', W / 2, 178, { size: 36, bold: true, color: '#ffd54f', align: 'center', font: SERIF });
  const lines = [
    ['The duel', 'You and a rival merchant sell from three market stalls over 9 dawns. Both hands lie face up — the dawn market hides nothing, so every card you place is a move your rival can read and answer.'],
    ['Each dawn', 'Every stall posts a spice contract (Clove ✿, Nutmeg ●, Pepper ▲, Cinnamon ◎). You get coins to spend (3, growing to 6). Place up to 2 cards per stall; a card matching the contract sells at +2 power. Card tricks (Panen draw, Tawar discount, Simpan shield, Segar heal, Berani comeback, Gosip discard) fire when placed.'],
    ['Resolution', 'After you end the dawn, the rival places, then each stall compares power. The winner takes a ★ reputation star; the loser pays the power difference from capital — your life total. Shield absorbs payment first.'],
    ['Winning', 'Break the rival’s capital, or lead on capital (then stars) after dawn 9. Campaign chains three rivals: Laras, Bimo, then Nyai Ratna, Queen of the Dawn Market.'],
    ['Controls', 'Click a card then a stall, or keys 1–7 to select and Q / W / E for stalls 1–3. Space or Enter ends the dawn. H help, M mute, Esc closes panels.'],
  ];
  let y = 226;
  for (const [head, body] of lines) {
    text(ctx, head, 340, y, { size: 19, bold: true, color: '#ffb74d', font: SERIF });
    y = wrap(ctx, body, 340, y + 26, 600, 20, { size: 15.5, color: '#fff3e0' }) + 14;
  }
  drawButton(ctx, 'closeHelp', W / 2 - 110, 726, 220, 52, 'Back to market', { primary: true, size: 18 });
}

export function drawEnd(ctx, state, t, campaign) {
  ui.buttons = []; ui.handRects = []; ui.stallRects = [];
  drawBackdrop(ctx, state, t);
  const won = state.winner === 'player';
  const p = state.player, r = state.rival;
  if (won) { // spice-dust celebration arcs
    for (let i = 0; i < 70; i++) {
      const x = (i * 173) % W, y = 120 + ((i * 97 + Math.floor(t * 40)) % 420);
      ctx.beginPath(); ctx.arc(x, y, 3 + (i % 4), 0, Math.PI * 2);
      ctx.fillStyle = ['#ffd54f', '#b388ff', '#4db6ac', '#ef5350'][i % 4];
      ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  drawAwning(ctx, 290, 10, 700, won ? ['#2e7d32', '#fff3e0'] : ['#37474f', '#eceff1']);
  text(ctx, won ? 'MENANG!  YOU WIN' : 'KALAH  ·  YOU LOSE', W / 2, 118,
    { size: 72, bold: true, color: won ? '#ffd54f' : '#b0bec5', align: 'center', font: SERIF });
  panel(ctx, W / 2 - 430, 158, 860, 84, 'rgba(24,10,22,0.72)', 'rgba(255,183,77,0.3)');
  text(ctx, won ? `The dawn market is yours — ${r.name} bows out.` : `${r.name} keeps the market this dawn.`,
    W / 2, 186, { size: 23, color: '#fff3e0', align: 'center' });
  text(ctx, state.reason, W / 2, 218, { size: 17, color: '#ffe0b2', align: 'center' });

  drawPortrait(ctx, W / 2 - 250, 356, 84, '#4db6ac', won ? 'happy' : 'sad', 2);
  text(ctx, 'You', W / 2 - 250, 466, { size: 24, bold: true, color: '#ffffff', align: 'center', font: SERIF });
  drawPortrait(ctx, W / 2 + 250, 356, 84, state.rivalDef.hue, won ? 'sad' : 'happy', state.rivalIndex);
  text(ctx, r.name, W / 2 + 250, 466, { size: 24, bold: true, color: '#ffffff', align: 'center', font: SERIF });
  text(ctx, '“' + (won ? state.rivalDef.beaten : state.rivalDef.taunt) + '”', W / 2 + 250, 496,
    { size: 15, color: '#ffccbc', align: 'center', font: SERIF });
  text(ctx, 'VS', W / 2, 356, { size: 40, bold: true, color: '#ffd54f', align: 'center', font: SERIF });

  panel(ctx, W / 2 - 330, 528, 660, 150);
  const rows = [
    ['Capital left', `${Math.max(0, p.capital)}`, `${Math.max(0, r.capital)}`],
    ['Reputation ★', `${p.stars}`, `${r.stars}`],
    ['Dawns played', `${state.dawn}`, `${state.dawn}`],
  ];
  rows.forEach(([label, a, b], i) => {
    const y = 566 + i * 40;
    text(ctx, label, W / 2, y, { size: 18, bold: true, color: '#ffe0b2', align: 'center' });
    text(ctx, a, W / 2 - 250, y, { size: 22, bold: true, color: '#a5d6a7', align: 'center' });
    text(ctx, b, W / 2 + 250, y, { size: 22, bold: true, color: '#ef9a9a', align: 'center' });
  });

  const hasNext = campaign && won && state.rivalIndex < RIVALS.length - 1;
  const champion = campaign && won && state.rivalIndex === RIVALS.length - 1;
  if (champion) text(ctx, '👑 You beat all three merchants — Queen/King of the Dawn Market!',
    W / 2, 706, { size: 21, bold: true, color: '#ffd54f', align: 'center' });
  if (hasNext) drawButton(ctx, 'nextRival', W / 2 - 330, 730, 300, 62,
    `Next rival: ${RIVALS[state.rivalIndex + 1].name} ▶`, { primary: true, size: 20 });
  drawButton(ctx, 'rematch', hasNext ? W / 2 + 30 : W / 2 - 330, 730, 300, 62,
    won ? 'Rematch' : 'Try again', { primary: !hasNext, size: 20 });
  drawButton(ctx, 'menu', hasNext ? W / 2 - 150 : W / 2 + 30, hasNext ? 810 : 730, 300, hasNext ? 52 : 62,
    'Back to title', { size: 18 });
}
