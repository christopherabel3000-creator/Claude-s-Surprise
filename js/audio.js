// Hollowspan: small synthesized sound effects (no audio files). Off when the player turns sound off.
'use strict';
var HS = (typeof HS !== 'undefined' && HS) || {};

(function (HS) {
  const A = (HS.Audio = { ctx: null, on: true, vol: 0.6 });
  A.unlock = function () {
    if (!A.on) return;
    try {
      if (!A.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A.ctx = new C(); }
      if (A.ctx.state === 'suspended') A.ctx.resume();
    } catch (e) { A.ctx = null; }
  };
  function env(g, t, vol, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * A.vol), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(freq, dur, type, vol, when, slideTo) {
    const c = A.ctx, t = c.currentTime + (when || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    env(g, t, vol || 0.15, dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(dur, vol, freq, when, ftype, sweep) {
    const c = A.ctx, t = c.currentTime + (when || 0);
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf;
    f.type = ftype || 'lowpass';
    f.frequency.setValueAtTime(freq || 1000, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    env(g, t, vol || 0.15, dur);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t); s.stop(t + dur + 0.05);
  }
  const SFX = {
    card: () => tone(660, 0.05, 'triangle', 0.08),
    select: () => tone(990, 0.03, 'square', 0.03),
    hit: () => { noise(0.12, 0.22, 1400); tone(150, 0.1, 'square', 0.07); },
    hurt: () => { tone(240, 0.2, 'sawtooth', 0.11, 0, 110); noise(0.1, 0.12, 900); },
    block: () => { tone(880, 0.08, 'triangle', 0.09); tone(1320, 0.1, 'sine', 0.05, 0.03); },
    push: () => noise(0.25, 0.14, 500, 0, 'bandpass', 2600),
    impact: () => { tone(90, 0.22, 'square', 0.16, 0, 45); noise(0.15, 0.2, 380); },
    fall: () => { tone(760, 0.95, 'sine', 0.12, 0, 70); noise(0.85, 0.07, 900, 0.1, 'lowpass', 150); },
    kill: () => { tone(330, 0.12, 'triangle', 0.09); tone(247, 0.22, 'triangle', 0.09, 0.1); },
    burn: () => noise(0.3, 0.1, 2600, 0, 'highpass'),
    heal: () => { tone(523, 0.15, 'sine', 0.09); tone(784, 0.22, 'sine', 0.09, 0.1); },
    step: () => noise(0.05, 0.09, 1600),
    enemy: () => tone(196, 0.16, 'triangle', 0.07),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, i * 0.11)),
    lose: () => [392, 311, 262, 196].forEach((f, i) => tone(f, 0.45, 'sine', 0.1, i * 0.22)),
    gold: () => { tone(1568, 0.06, 'triangle', 0.06); tone(2093, 0.12, 'triangle', 0.06, 0.05); },
    power: () => tone(392, 0.3, 'sine', 0.09, 0, 784),
    summon: () => tone(150, 0.45, 'sawtooth', 0.05, 0, 320),
    crumble: () => noise(0.6, 0.2, 320, 0, 'lowpass', 90),
    boss: () => { tone(98, 0.9, 'sawtooth', 0.1); tone(147, 0.9, 'sawtooth', 0.06, 0.05); },
  };
  A.play = function (name) {
    if (!A.on || !A.ctx || !SFX[name]) return;
    try { SFX[name](); } catch (e) { /* ignore */ }
  };
})(HS);
