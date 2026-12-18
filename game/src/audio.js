// audio.js — tiny WebAudio synth for Pasar Pagi: wooden card taps, coin
// chimes, a soft metallophone arpeggio at dawn, and win/loss stingers.
// No audio files; everything is oscillators and filtered noise, created
// lazily on the first user gesture so browsers never block it.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, when = 0, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noiseBurst({ dur = 0.08, gain = 0.06, when = 0, freq = 1800 } = {}) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ac.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

// A pentatonic-ish metallophone scale for market chimes.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const sfx = {
  select() { tone(SCALE[2], { type: 'triangle', dur: 0.09, gain: 0.05 }); noiseBurst({ freq: 2400, gain: 0.02, dur: 0.04 }); },
  place() { noiseBurst({ freq: 900, gain: 0.09 }); tone(SCALE[0], { type: 'triangle', dur: 0.14, gain: 0.07 }); },
  rivalPlace() { noiseBurst({ freq: 650, gain: 0.07 }); tone(SCALE[1] / 2, { type: 'triangle', dur: 0.16, gain: 0.06 }); },
  coin() { tone(1568, { dur: 0.12, gain: 0.05 }); tone(2093, { dur: 0.18, gain: 0.04, when: 0.05 }); },
  error() { tone(196, { type: 'square', dur: 0.12, gain: 0.035 }); },
  dawn() { SCALE.forEach((f, i) => tone(f, { type: 'triangle', dur: 0.5, gain: 0.045, when: i * 0.09 })); },
  stallWin() { [0, 2, 4].forEach((n, i) => tone(SCALE[n], { type: 'triangle', dur: 0.34, gain: 0.07, when: i * 0.08 })); sfx.coin(); },
  stallLose() { tone(392, { type: 'triangle', dur: 0.3, gain: 0.06, slide: -120 }); },
  win() { [0, 1, 2, 3, 4, 5].forEach((n, i) => tone(SCALE[n], { type: 'triangle', dur: 0.7, gain: 0.08, when: i * 0.13 })); },
  lose() { [3, 2, 1, 0].forEach((n, i) => tone(SCALE[n] / 2, { type: 'triangle', dur: 0.6, gain: 0.07, when: i * 0.17 })); },
};
