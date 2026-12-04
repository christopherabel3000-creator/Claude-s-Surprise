// Hollowspan coverage test: every card on every legal target, every tonic, and every enemy move in every battle.
// Usage: node tools/coverage.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ctx = { console, structuredClone, Math, JSON, Date };
vm.createContext(ctx);
for (const f of ['core.js', 'combat.js', 'data-cards.js', 'data-enemies.js', 'data-world.js', 'run.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
const HS = ctx.HS;
HS.profile = HS.defaultProfile();
let errors = 0, checks = 0;
const fail = (what, e) => { errors++; if (errors <= 15) console.log('FAIL', what, '\n ', e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n  ') : e); };
const heroOf = (id) => (['warden', 'duelist', 'ember'].indexOf(HS.CARDS[id].hero) >= 0 ? HS.CARDS[id].hero : 'warden');

// 1. Every card, upgraded and not, on every option, in several battle layouts.
const encs = ['b1_fog3', 'b1_mixed', 'b1_gap', 'b2_mix', 'e3_wardens'];
for (const id of Object.keys(HS.CARDS)) {
  for (const up of [false, true]) {
    for (const encId of encs) {
      const G = HS.newRun(heroOf(id), 0, 'cov-' + id + encId);
      HS.beginBattle(G, HS.ENCOUNTERS.find((e) => e.id === encId), 'normal');
      const S = G.combat;
      S.hand = [{ uid: 'cov', id, up }];
      S.energy = 5;
      HS.st(S.hero, 'momentum');
      S.hero.st.momentum = 5;
      for (const e of S.enemies) e.st.burn = 3;
      const x = new HS.Combat(G);
      try {
        const ok = x.playable(0);
        const d = HS.CARDS[id];
        const opts = HS.cardTarget(d, up) === 'none' ? [null] : x.options(0);
        if (!ok.ok) { checks++; continue; }
        for (const o of opts) {
          const pv = HS.preview(G, (y) => y.play(0, o));
          checks++;
          HS.forecast(pv.G);
          JSON.stringify(pv.G);
          HS.cardText(d, up, x, S.hand[0]);
        }
      } catch (e) { fail(`card ${id}${up ? '+' : ''} in ${encId}`, e); }
    }
  }
}
// 2. Every tonic.
for (const id of Object.keys(HS.TONICS)) {
  const G = HS.newRun('ember', 0, 'cov-t-' + id);
  HS.beginBattle(G, HS.ENCOUNTERS.find((e) => e.id === 'b1_mixed'), 'normal');
  G.tonics = [id, null, null];
  const x = new HS.Combat(G);
  try {
    const opts = (HS.TONICS[id].target || 'none') === 'none' ? [null] : x.tonicOptions(0);
    for (const o of opts) { const pv = HS.preview(G, (y) => y.useTonic(0, o)); checks++; HS.forecast(pv.G); }
    if (HS.TONICS[id].useOut) { HS.TONICS[id].useOut(G); checks++; }
  } catch (e) { fail('tonic ' + id, e); }
}
// 3. Every move of every enemy, from several positions, in every battle layout it appears in.
for (const enc of HS.ENCOUNTERS) {
  for (let trial = 0; trial < 6; trial++) {
    const G = HS.newRun(['warden', 'duelist', 'ember'][trial % 3], 0, 'cov-e-' + enc.id + trial);
    HS.beginBattle(G, enc, enc.tier === 'easy' ? 'normal' : enc.tier);
    const x = new HS.Combat(G);
    for (const e of x.foes()) {
      const d = x.def(e);
      for (const key of Object.keys(d.moves)) {
        const G2 = HS.clone(G);
        const y = new HS.Combat(G2);
        const e2 = y.unit(e.uid);
        try {
          const m = d.moves[key];
          const it = { key, kind: m.kind };
          for (const f of ['dmg', 'hits', 'range', 'push', 'pull', 'status', 'amt', 'block', 'allies', 'str', 'all', 'unit', 'count', 'fire', 'splash', 'crumble', 'heal', 'selfBlock', 'card', 'drain', 'noMove']) if (m[f] !== undefined) it[f] = m[f];
          if (m.kind === 'lob' || m.kind === 'smash' || m.tileLock) it.tile = m.tileFn ? m.tileFn(e2, y) : y.hero.pos;
          if (m.kind === 'charge') it.dir = y.dirTo(e2, y.hero) || 1;
          e2.intent = it;
          y.intentText(e2);
          // move the hero around a little to try different geometry
          const steps = y.stepTargets();
          if (steps.length && trial % 2) y.step(steps[trial % steps.length]);
          y.endTurn();
          checks++;
          if (G2.combat.phase === 'player') { for (let t = 0; t < 3 && G2.combat.phase === 'player'; t++) y.endTurn(); }
          JSON.stringify(G2);
        } catch (er) { fail(`enemy ${e.id} move ${key} in ${enc.id}`, er); }
      }
    }
    // a whole battle of nothing but ending turns, to run the enemies' own plans for a while
    try { for (let t = 0; t < 25 && G.combat.phase === 'player'; t++) { x.endTurn(); checks++; } } catch (er) { fail('idle battle ' + enc.id, er); }
  }
}
// 4. Every event choice, with pending card choices resolved.
for (const id of Object.keys(HS.EVENTS)) {
  const ev = HS.EVENTS[id];
  for (let k = 0; k < 4; k++) {
    const G = HS.newRun('warden', 0, 'cov-ev-' + id + k);
    G.gold = 200; G.tonics = ['t_heal', null, null];
    HS.addToDeck(G, 'c_dread');
    HS.profile.lastDeck = { hero: 'warden', cards: ['w_brace', 'w_drive', 'w_ram'] };
    if (ev.req && !ev.req(G)) continue;
    G.event = { id, data: ev.setup ? ev.setup(G) : null, result: null, after: '' };
    G.screen = 'event';
    try {
      const ch = HS.eventChoices(G);
      if (!ch[k]) continue;
      const why = HS.chooseEvent(G, k);
      checks++;
      if (why) continue;
      while (G.pending) { const o = HS.pendingOptions(G); if (o.length) HS.resolvePending(G, o[0].k); else HS.cancelPending(G); }
      if (G.event.result.fight) { HS.eventFight(G); checks++; }
    } catch (e) { fail(`event ${id} choice ${k}`, e); }
  }
}
// 5. Shops, camps, caches and relic pickups.
for (let i = 0; i < 30; i++) {
  const G = HS.newRun(['warden', 'duelist', 'ember'][i % 3], i % 11 - 1, 'cov-shop-' + i);
  G.gold = 999;
  try {
    HS.genShop(G);
    for (const kind of ['cards', 'relics', 'tonics']) G.shop[kind].forEach((_, k) => HS.buy(G, kind, k));
    G.pending = { op: 'remove', from: 'shop' }; HS.resolvePending(G, 0);
    for (const id of Object.keys(HS.RELICS)) HS.gainRelic(G, id);
    G.camp = { done: false }; HS.campRest(G);
    G.pending = { op: 'upgrade', from: 'camp' }; HS.resolvePending(G, 0);
    HS.beginBattle(G, HS.pickEncounter(G, 'normal'), 'normal');
    const x = new HS.Combat(G);
    for (let t = 0; t < 8 && G.combat.phase === 'player'; t++) x.endTurn();
    checks++;
  } catch (e) { fail('shop and relics ' + i, e); }
}
console.log(`coverage: ${checks} checks, ${errors} errors`);
process.exitCode = errors ? 1 : 0;
