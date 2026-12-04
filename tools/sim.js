// Hollowspan headless tester: a simple bot plays whole journeys to find crashes and gauge difficulty.
// Usage: node tools/sim.js [runs per hero] [depth] [hero]
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const FILES = ['core.js', 'combat.js', 'data-cards.js', 'data-enemies.js', 'data-world.js', 'run.js'];
const ctx = { console, structuredClone, Math, JSON, Date };
vm.createContext(ctx);
for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
const HS = ctx.HS;
HS.profile = HS.defaultProfile();

const RUNS = parseInt(process.argv[2] || '20', 10);
const DEPTH = parseInt(process.argv[3] || '0', 10);
const ONLY = process.argv[4] || null;

function foeHp(G) { return G.combat ? G.combat.enemies.reduce((s, e) => s + (e.hp > 0 && e.pos !== null ? e.hp + e.block * 0.5 + (e.st.evasion || 0) * 6 : 0), 0) : 0; }
function scoreState(G2, hp0) {
  if (!G2.combat) return 0;
  if (G2.combat.phase === 'won') return 1000 + G2.hp;
  if (G2.combat.phase === 'lost') return -1000;
  const fc = HS.forecast(G2);
  const foes = G2.combat.enemies.filter((e) => e.hp > 0 && e.pos !== null);
  const h = G2.combat.hero.pos;
  const near = foes.length ? Math.min(...foes.map((e) => Math.abs(e.pos - h))) : 0;
  return -foeHp(G2) - foes.length * 6 - (fc ? fc.loss * 1.6 + (fc.dead ? 500 : 0) : 0) - (hp0 - G2.hp) * 1.6 + G2.combat.energy * 0.1 - 6 * (1 - 1 / Math.max(1, near));
}
function bestAction(G) {
  const x = new HS.Combat(G);
  const hp0 = G.hp;
  let best = { score: scoreState(G, hp0), act: null };
  const S = G.combat;
  for (let i = 0; i < S.hand.length; i++) {
    if (!x.playable(i).ok) continue;
    const d = HS.CARDS[S.hand[i].id];
    const opts = HS.cardTarget(d, S.hand[i].up) === 'none' ? [null] : x.options(i);
    for (const o of opts) {
      const pv = HS.preview(G, (y) => y.play(i, o));
      const sc = scoreState(pv.G, hp0) - (d.type === 'power' ? -6 : 0);
      if (sc > best.score + 0.01) best = { score: sc, act: { t: 'card', i, o } };
    }
  }
  for (const p of x.stepTargets()) {
    const pv = HS.preview(G, (y) => y.step(p));
    let sc = scoreState(pv.G, hp0) + 0.2;
    const y = new HS.Combat(pv.G);
    const S2 = pv.G.combat;
    for (let i = 0; i < S2.hand.length; i++) {
      if (!y.playable(i).ok) continue;
      const d = HS.CARDS[S2.hand[i].id];
      const opts = HS.cardTarget(d, S2.hand[i].up) === 'none' ? [null] : y.options(i);
      for (const o of opts.slice(0, 2)) { const pv2 = HS.preview(pv.G, (z) => z.play(i, o)); sc = Math.max(sc, scoreState(pv2.G, hp0) - 0.5); }
    }
    if (sc > best.score + 0.01) best = { score: sc, act: { t: 'step', p } };
  }
  return best.act;
}
function playBattle(G, stats) {
  let actions = 0;
  const hpStart = G.hp, act = G.act, kind = G.combat.kind;
  while (G.combat && G.combat.phase === 'player') {
    const x = new HS.Combat(G);
    if (x.S.turn > 60) {
      stats.timeouts++;
      if (process.env.SHOWSTALL) { const line = []; for (let p = 0; p < x.S.len; p++) { const u = x.at(p); line.push(x.S.tiles[p].void ? '#' : u ? (u.kind === 'hero' ? 'H' : u.name.slice(0, 6) + u.hp) : '.'); } console.log('STALL', G.hero, x.S.enc, line.join(' '), 'hand', x.S.hand.map((c) => c.id).join(','), 'hp', G.hp); if (process.env.SHOWSTALL === '2') console.log(x.S.log.slice(-40).map((l) => '    ' + l.t).join('\n')); for (const e of x.foes()) console.log('  foe', e.name, 'hp', e.hp, 'block', e.block, 'st', JSON.stringify(e.st), 'intent', x.intentText(e)); x.S.hand.forEach((c, i) => console.log('  card', c.id, JSON.stringify(x.playable(i)), JSON.stringify(x.options(i)))); console.log('  stepBlock:', JSON.stringify(x.stepBlock()), 'targets', x.stepTargets(), 'relics', G.relics.map((r) => r.id).join(','), 'hero st', JSON.stringify(x.hero.st)); console.log('  base score', scoreState(G, G.hp)); x.S.hand.forEach((c, i) => { if (!x.playable(i).ok) return; const d = HS.CARDS[c.id]; const opts = HS.cardTarget(d, c.up) === 'none' ? [null] : x.options(i); for (const o of opts) { const pv = HS.preview(G, (y) => y.play(i, o)); console.log('  try', c.id, JSON.stringify(o), 'score', scoreState(pv.G, G.hp).toFixed(1), 'phase', pv.G.combat.phase, '|', pv.lines.join(' ')); } }); for (const p of x.stepTargets()) { const pv = HS.preview(G, (y) => y.step(p)); console.log('  step', p, scoreState(pv.G, G.hp), pv.lines.join(' | '), 'fc', JSON.stringify(HS.forecast(pv.G).lines)); } }
      G.hp = 0; x.S.phase = 'lost'; break;
    }
    const fc = HS.forecast(G);
    if (fc && fc.loss > 18) {
      const slot = G.tonics.findIndex((t, k) => t && x.tonicUsable(k).ok);
      if (slot >= 0) { const opts = x.tonicOptions(slot); x.useTonic(slot, opts[0] || null); continue; }
    }
    const a = actions < 25 ? bestAction(G) : null;
    if (a && a.t === 'card') { x.play(a.i, a.o); actions++; }
    else if (a && a.t === 'step') { x.step(a.p); actions++; }
    else { x.endTurn(); actions = 0; }
    if (G.combat.log.length > 300) G.combat.log.splice(0, G.combat.log.length - 150);
  }
  const key = act + kind;
  const b = (stats.battles[key] = stats.battles[key] || { n: 0, lost: 0, turns: 0 });
  b.n++; b.lost += Math.max(0, hpStart - Math.max(0, G.hp)); b.turns += G.combat.turn;
  HS.endBattle(G);
}
function handlePending(G) { while (G.pending) { const o = HS.pendingOptions(G); if (o.length) HS.resolvePending(G, o[0].k); else HS.cancelPending(G); } }
function playRun(hero, seed, stats) {
  const G = HS.newRun(hero, DEPTH, 'sim-' + hero + '-' + seed);
  let guard = 0;
  while (G.screen !== 'over' && guard++ < 500) {
    switch (G.screen) {
      case 'act': G.screen = 'map'; break;
      case 'map': { const ch = HS.mapChoices(G); const pref = ch.find((c) => c.node.type === 'camp' && G.hp < G.maxHp * 0.5) || ch[seed % ch.length] || ch[0]; HS.enterNode(G, pref.f, pref.i); break; }
      case 'battle': playBattle(G, stats); break;
      case 'reward': { HS.takeGold(G); if (G.reward.cards.length) HS.takeCard(G, (seed + G.stats.floors) % G.reward.cards.length); if (G.reward.tonic && !HS.takeTonic(G)) HS.skipTonic(G); if (G.reward.relic) HS.takeRelic(G); if (G.reward.boss) HS.takeBossRelic(G, 0); HS.leaveReward(G); break; }
      case 'shop': { const s = G.shop; const k = s.cards.findIndex((c) => !c.sold && c.price <= G.gold); if (k >= 0) HS.buy(G, 'cards', k); const r = s.relics.findIndex((c) => !c.sold && c.price <= G.gold); if (r >= 0) HS.buy(G, 'relics', r); G.screen = 'map'; break; }
      case 'camp': { if (HS.canRest(G) && G.hp < G.maxHp * 0.65) HS.campRest(G); else { G.pending = { op: 'upgrade', from: 'camp' }; handlePending(G); } G.screen = 'map'; break; }
      case 'treasure': { if (G.treasure.relic) HS.gainRelic(G, G.treasure.relic); HS.gainGold(G, G.treasure.gold); G.screen = 'map'; break; }
      case 'event': {
        if (!G.event.result) {
          const ch = HS.eventChoices(G);
          let k = ch.findIndex((c, i) => (!c.ok || !c.ok(G)) && i === (seed + G.stats.floors) % ch.length);
          if (k < 0) k = ch.findIndex((c) => !c.ok || !c.ok(G));
          const why = HS.chooseEvent(G, k);
          if (why) throw new Error('event refused ' + G.event.id + ': ' + why);
          handlePending(G);
          if (G.event.result.fight) { HS.eventFight(G); break; }
        }
        G.event = null; G.screen = 'map'; break;
      }
      default: throw new Error('unknown screen ' + G.screen);
    }
    JSON.stringify(G);
  }
  return G;
}

const heroes = ONLY ? [ONLY] : HS.HERO_ORDER;
const t0 = Date.now();
for (const hero of heroes) {
  const stats = { runs: 0, wins: 0, acts: [0, 0, 0, 0], floorSum: 0, errors: 0, timeouts: 0, deaths: {}, battles: {} };
  for (let s = 0; s < RUNS; s++) {
    try {
      const G = playRun(hero, s, stats);
      stats.runs++;
      if (G.result === 'won') stats.wins++;
      stats.acts[G.act]++;
      stats.floorSum += (G.act - 1) * 13 + (G.node ? G.node.f + 1 : 0);
      if (G.result === 'lost') stats.deaths[G.killedBy] = (stats.deaths[G.killedBy] || 0) + 1;
    } catch (e) {
      stats.errors++;
      if (stats.errors <= 3) console.log(`ERROR ${hero} seed ${s}:`, e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e);
    }
  }
  const top = Object.entries(stats.deaths).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} x${v}`).join('; ');
  console.log(`${hero}: runs ${stats.runs}, wins ${stats.wins}, reached act2 ${stats.acts[2] + stats.acts[3]}, act3 ${stats.acts[3]}, avg floor ${(stats.floorSum / Math.max(1, stats.runs)).toFixed(1)}, errors ${stats.errors}, timeouts ${stats.timeouts}`);
  console.log(`  deaths: ${top}`);
  console.log('  per battle (HP lost / turns): ' + Object.keys(stats.battles).sort().map((k) => { const v = stats.battles[k]; return `${k} ${(v.lost / v.n).toFixed(1)}/${(v.turns / v.n).toFixed(1)} (n${v.n})`; }).join(', '));
}
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
