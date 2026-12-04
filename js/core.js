// Hollowspan: shared helpers. Every game file adds to the one HS object.
'use strict';
var HS = (typeof HS !== 'undefined' && HS) || {};

(function (HS) {
  HS.VERSION = '1.0.0';

  // Seeded random numbers. The state lives in a plain object ({ s: number }) so a whole run can be saved and resumed exactly.
  HS.rngNext = function (st) {
    let t = (st.s = (st.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  HS.rint = (st, a, b) => a + Math.floor(HS.rngNext(st) * (b - a + 1));
  HS.pick = (st, arr) => arr[Math.floor(HS.rngNext(st) * arr.length)];
  HS.shuffle = function (st, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(HS.rngNext(st) * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };
  // entries: [[item, weight], ...]
  HS.weighted = function (st, entries) {
    let total = 0;
    for (const e of entries) total += e[1];
    let r = HS.rngNext(st) * total;
    for (const e of entries) { r -= e[1]; if (r < 0) return e[0]; }
    return entries[entries.length - 1][0];
  };
  HS.seedFrom = function (text) {
    let h = 2166136261 >>> 0;
    const s = String(text);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  };
  HS.clone = function (o) {
    if (typeof structuredClone === 'function') return structuredClone(o);
    return JSON.parse(JSON.stringify(o));
  };
  HS.listWords = function (items) {
    if (!items.length) return '';
    if (items.length === 1) return items[0];
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  };
  HS.plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  HS.cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  HS.sgn = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);
  HS.st = (u, k) => (u && u.st && u.st[k]) || 0;

  // Status names and plain-language explanations (shown when inspecting a unit).
  HS.STATUS = {
    strength: { name: 'Strength', good: true, desc: (n) => `Attacks deal ${n} more damage per hit.` },
    weak: { name: 'Weak', bad: true, desc: (n) => `Deals 25% less attack damage. Lasts ${HS.plural(n, 'more turn')}.` },
    exposed: { name: 'Exposed', bad: true, desc: (n) => `Takes 50% more attack damage. Lasts ${HS.plural(n, 'more turn')}.` },
    rooted: { name: 'Rooted', bad: true, desc: (n) => `Can't move by itself. Pushes and pulls still work. Lasts ${HS.plural(n, 'more turn')}.` },
    stunned: { name: 'Stunned', bad: true, desc: () => 'Loses its next action.' },
    burn: { name: 'Burn', bad: true, desc: (n) => `Loses ${n} HP at the start of its turn, ignoring block, then Burn drops by 1.` },
    evasion: { name: 'Evasion', good: true, desc: (n) => `Dodges the next ${HS.plural(n, 'hit')}. Lost at the start of your turn.` },
    thorns: { name: 'Thorns', good: true, desc: (n) => `Melee attackers take ${n} damage per hit.` },
    anchored: { name: 'Anchored', good: true, desc: () => "Can't be pushed, pulled or swapped." },
    riposte: { name: 'Riposte', good: true, desc: (n) => `The next enemy to hit you in melee this round takes ${n} damage.` },
    momentum: { name: 'Momentum', good: true, desc: (n) => `${n} built up. Every tile you move adds 1. Some cards spend it. It fades if you end a turn without moving.` },
    flex: { name: 'Battle fury', good: true, desc: (n) => `${n} of your Strength fades at the end of this turn.` },
    marked: { name: 'Marked', bad: true, desc: (n) => `Your attacks against it deal ${n} more damage.` },
    smoke: { name: 'Smokescreen', good: true, desc: () => 'Ranged and lobbed attacks miss you this round.' },
    spearwall: { name: 'Spearwall', good: true, desc: (n) => `Enemies that move next to you this round take ${n} damage.` },
  };
  HS.statusName = (k) => (HS.STATUS[k] ? HS.STATUS[k].name : (HS.POWERS && HS.POWERS[k] ? HS.POWERS[k].name : k));
})(HS);

if (typeof module !== 'undefined') module.exports = HS;
