// Hollowspan: a journey from the outer spans to the Keystone. Map, rewards, peddler, camp, events, saving, progress.
'use strict';
var HS = (typeof HS !== 'undefined' && HS) || {};

(function (HS) {
  const RUN_KEY = 'hollowspan.run';
  const PROFILE_KEY = 'hollowspan.profile';
  const FLOORS = 12; // plus the boss

  // ---------- storage (wrapped: some browsers refuse it) ----------
  function store(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function fetchKey(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function dropKey(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  HS.defaultProfile = function () {
    const heroes = {};
    for (const h of HS.HERO_ORDER) heroes[h] = { runs: 0, wins: 0, maxDepth: 0, bestWinDepth: null };
    return {
      v: 1, runs: 0, wins: 0, heroes, seen: { cards: {}, relics: {}, enemies: {} }, lore: {}, lastDeck: null, history: [],
      settings: { sound: true, volume: 0.6, detail: 'brief', size: 'normal', confirmEnd: false, map: 'list' },
    };
  };
  HS.loadProfile = function () {
    let P = null;
    try { P = JSON.parse(fetchKey(PROFILE_KEY) || 'null'); } catch (e) { P = null; }
    const D = HS.defaultProfile();
    if (!P || typeof P !== 'object') P = D;
    for (const k in D) if (P[k] === undefined) P[k] = D[k];
    for (const h of HS.HERO_ORDER) if (!P.heroes[h]) P.heroes[h] = D.heroes[h];
    for (const k in D.settings) if (P.settings[k] === undefined) P.settings[k] = D.settings[k];
    for (const k in D.seen) if (!P.seen[k]) P.seen[k] = {};
    HS.profile = P;
    return P;
  };
  HS.saveProfile = function () { if (HS.profile) store(PROFILE_KEY, JSON.stringify(HS.profile)); };
  HS.save = function (G) { if (G && G.screen !== 'over') store(RUN_KEY, JSON.stringify(G)); };
  HS.loadRun = function () {
    try {
      const G = JSON.parse(fetchKey(RUN_KEY) || 'null');
      if (!G || G.v !== 1 || !HS.HEROES[G.hero]) return null;
      return G;
    } catch (e) { return null; }
  };
  HS.clearRun = function () { dropKey(RUN_KEY); };
  HS.resetEverything = function () {
    dropKey(RUN_KEY);
    dropKey(PROFILE_KEY);
    const P = HS.profile || HS.loadProfile();
    for (const k of Object.keys(P)) delete P[k];
    Object.assign(P, HS.defaultProfile());
    HS.profile = P;
    HS.saveProfile();
  };
  const seen = (kind, id) => { if (HS.profile && id) HS.profile.seen[kind][id] = 1; };
  HS.markSeen = seen;

  // ---------- small run helpers used by events and relics ----------
  HS.relicSum = (G, key) => G.relics.reduce((s, r) => s + ((HS.RELICS[r.id] && HS.RELICS[r.id][key]) || 0), 0);
  HS.relicFlag = (G, key) => G.relics.some((r) => HS.RELICS[r.id] && HS.RELICS[r.id][key]);
  HS.restMult = (G) => G.relics.reduce((m, r) => m * ((HS.RELICS[r.id] && HS.RELICS[r.id].restMult) || 1), 1);
  HS.healRun = function (G, n) { const b = G.hp; G.hp = Math.min(G.maxHp, G.hp + Math.max(0, Math.round(n))); return G.hp - b; };
  HS.hurtRun = function (G, n) { const b = G.hp; G.hp = Math.max(1, G.hp - n); return b - G.hp; };
  HS.gainGold = function (G, n) { G.gold = Math.max(0, G.gold + n); if (n > 0) G.stats.gold += n; return true; };
  HS.addToDeck = function (G, id, up) { const c = { uid: 'd' + G.cuid++, id, up: !!up }; G.deck.push(c); seen('cards', id); return c; };
  HS.gainRelic = function (G, id) {
    if (!HS.RELICS[id] || G.relics.some((r) => r.id === id)) return false;
    G.relics.push({ id });
    seen('relics', id);
    const d = HS.RELICS[id];
    if (d.onPickup) d.onPickup(G);
    return true;
  };
  HS.gainTonic = function (G, id) { const i = G.tonics.indexOf(null); if (i < 0) return false; G.tonics[i] = id; return true; };
  HS.randomTonicId = (G) => HS.weighted(G.rng, Object.keys(HS.TONICS).map((k) => [k, HS.TONICS[k].rarity === 'common' ? 3 : 2]));
  HS.giveRandomTonic = function (G) { const id = HS.randomTonicId(G); return HS.gainTonic(G, id) ? id : null; };
  HS.upgradeRandom = function (G, n, type) {
    const c = G.deck.filter((k) => HS.canUpgrade(k) && (!type || HS.CARDS[k.id].type === type));
    HS.shuffle(G.rng, c);
    let k = 0;
    for (const card of c.slice(0, n)) { card.up = true; k++; }
    return k;
  };
  HS.rollRarity = (G, kind) => HS.weighted(G.rng, kind === 'elite' ? [['common', 45], ['uncommon', 40], ['rare', 15]] : [['common', 60], ['uncommon', 34], ['rare', 6]]);
  HS.rollCards = function (G, n, kind) {
    const out = [];
    const pool = HS.POOL[G.hero];
    const any = HS.POOL.any;
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 12; tries++) {
        const rar = kind === 'boss' ? 'rare' : HS.rollRarity(G, kind);
        const src = HS.rngNext(G.rng) < 0.1 && any[rar] && any[rar].length ? any[rar] : pool[rar];
        const id = HS.pick(G.rng, src);
        if (out.some((c) => c.id === id)) continue;
        const up = rar !== 'rare' && HS.rngNext(G.rng) < (G.act === 2 ? 0.12 : G.act === 3 ? 0.25 : 0);
        out.push({ id, up });
        break;
      }
    }
    out.forEach((c) => seen('cards', c.id));
    return out;
  };
  HS.giveRandomCard = function (G, rarity) {
    const pool = HS.POOL[G.hero][rarity] || HS.POOL[G.hero].common;
    const id = HS.pick(G.rng, pool);
    HS.addToDeck(G, id);
    return id;
  };
  HS.randomRelicId = function (G, rarity) {
    const order = [rarity, 'uncommon', 'common', 'rare'];
    for (const r of order) {
      const pool = Object.keys(HS.RELICS).filter((k) => { const d = HS.RELICS[k]; return d.rarity === r && !G.relics.some((x) => x.id === k) && (!d.hero || d.hero === G.hero); });
      if (pool.length) return HS.pick(G.rng, pool);
    }
    return null;
  };
  HS.rollRelicRarity = (G) => HS.weighted(G.rng, [['common', 50], ['uncommon', 33], ['rare', 17]]);
  HS.giveRandomRelic = function (G, rarity) { const id = HS.randomRelicId(G, rarity || HS.rollRelicRarity(G)); if (id) HS.gainRelic(G, id); return id; };
  HS.giveLore = function (G) {
    const P = HS.profile;
    const pages = HS.LORE.slice(0, 11).filter((l) => !(P && P.lore[l.id]) && G.lore.indexOf(l.id) < 0);
    if (!pages.length) return null;
    const l = pages[0];
    G.lore.push(l.id);
    if (P) { P.lore[l.id] = 1; HS.saveProfile(); }
    return l;
  };
  HS.giveLoreId = function (G, id) {
    const l = HS.LORE.find((x) => x.id === id);
    if (!l) return null;
    const fresh = !(HS.profile && HS.profile.lore[id]);
    if (G.lore.indexOf(id) < 0) G.lore.push(id);
    if (HS.profile) { HS.profile.lore[id] = 1; HS.saveProfile(); }
    return fresh ? l : null;
  };

  // ---------- starting a journey ----------
  HS.newRun = function (hero, depth, seedText) {
    const seed = seedText ? HS.seedFrom(seedText) : (Math.floor(Math.random() * 4294967295) >>> 0);
    const H = HS.HEROES[hero];
    const G = {
      v: 1, seed, seedText: seedText || '', rng: { s: seed }, hero, depth: depth || 0, hp: H.hp, maxHp: H.hp, gold: 99,
      deck: [], cuid: 1, relics: [], tonics: [null, null, null], act: 1, map: null, node: null, screen: 'act',
      combat: null, reward: null, shop: null, event: null, camp: null, treasure: null, pending: null, result: null,
      stats: { floors: 0, kills: 0, falls: 0, dealt: 0, taken: 0, cards: 0, tonics: 0, elites: 0, bosses: 0, gold: 0, start: Date.now() },
      flags: {}, recentEnc: [], eventsSeen: [], removeCost: 75, lore: [], actFights: 0, tonicChance: 0.4, killedBy: null,
    };
    if (G.depth >= 3) { G.maxHp = Math.round(G.maxHp * 0.9); G.hp = G.maxHp; }
    for (const id of H.deck) HS.addToDeck(G, id);
    if (G.depth >= 6) HS.addToDeck(G, 'c_vertigo');
    HS.gainRelic(G, H.relic);
    G.map = HS.genMap(G, 1);
    return G;
  };
  HS.depthRules = [
    { d: -1, name: 'Gentle', text: 'Enemies have 20% less health and deal 20% less damage. For learning the ropes.' },
    { d: 0, name: 'Depth 0', text: 'The journey as intended.' },
    { d: 1, name: 'Depth 1', text: 'Elite battles appear more often.' },
    { d: 2, name: 'Depth 2', text: 'Ordinary enemies have 10% more health.' },
    { d: 3, name: 'Depth 3', text: 'You start with 10% less max HP.' },
    { d: 4, name: 'Depth 4', text: 'Bosses have 15% more health.' },
    { d: 5, name: 'Depth 5', text: 'Resting at camp heals 20% instead of 30%.' },
    { d: 6, name: 'Depth 6', text: 'You start with the curse Vertigo.' },
    { d: 7, name: 'Depth 7', text: 'Enemies deal 10% more damage.' },
    { d: 8, name: 'Depth 8', text: 'Elites have 15% more health.' },
    { d: 9, name: 'Depth 9', text: 'On open spans, the edges crumble every 4 turns.' },
    { d: 10, name: 'Depth 10', text: 'Peddlers charge 20% more.' },
  ];
  HS.depthSummary = (d) => HS.depthRules.filter((r) => r.d >= 1 && r.d <= d).map((r) => r.text);

  // ---------- the map ----------
  HS.genMap = function (G, act) {
    const rng = G.rng;
    const floors = [];
    for (let f = 0; f < FLOORS; f++) {
      const count = f === 0 ? 3 : f === FLOORS - 1 ? HS.rint(rng, 2, 3) : HS.rint(rng, 2, 4);
      const lanes = HS.shuffle(rng, [0, 1, 2, 3]).slice(0, count).sort((a, b) => a - b);
      floors.push(lanes.map((lane, i) => ({ i, lane, type: null, next: [] })));
    }
    floors.push([{ i: 0, lane: 1.5, type: 'boss', next: [] }]);
    const nearest = (list, lane) => list.reduce((b, n) => (Math.abs(n.lane - lane) < Math.abs(b.lane - lane) ? n : b));
    for (let f = 0; f < FLOORS - 1; f++) {
      const A = floors[f], B = floors[f + 1];
      for (const a of A) {
        const near = B.filter((b) => Math.abs(b.lane - a.lane) <= 1);
        const pool = HS.shuffle(rng, near.length ? near.slice() : [nearest(B, a.lane)]);
        const k = Math.min(pool.length, HS.rngNext(rng) < 0.45 ? 2 : 1);
        for (let j = 0; j < k; j++) if (a.next.indexOf(pool[j].i) < 0) a.next.push(pool[j].i);
      }
      for (const b of B) if (!A.some((a) => a.next.indexOf(b.i) >= 0)) nearest(A, b.lane).next.push(b.i);
      for (const a of A) a.next.sort((x, y) => x - y);
    }
    for (const a of floors[FLOORS - 1]) a.next = [0];
    const eliteW = G.depth >= 1 ? 16 : 11;
    for (let f = 0; f < FLOORS; f++) {
      for (const n of floors[f]) {
        if (f === 0) n.type = 'battle';
        else if (f === 6) n.type = 'treasure';
        else if (f === FLOORS - 1) n.type = 'camp';
        else {
          const w = [['battle', 45], ['event', 22]];
          if (f >= 4) w.push(['elite', eliteW]);
          if (f >= 3 && f !== FLOORS - 2 && f !== 5 && f !== 7) w.push(['camp', 10]);
          if (f >= 2) w.push(['shop', 8]);
          n.type = HS.weighted(rng, w);
        }
      }
    }
    const ensure = (type, lo, hi) => {
      const all = [];
      for (let f = lo; f <= hi; f++) for (const n of floors[f]) all.push(n);
      if (all.some((n) => n.type === type)) return;
      const c = all.filter((n) => n.type === 'battle' || n.type === 'event');
      if (c.length) HS.pick(rng, c).type = type;
    };
    ensure('shop', 3, 9);
    ensure('elite', 5, 10);
    ensure('camp', 3, 9);
    return { act, floors };
  };
  HS.nodeAt = (G, f, i) => G.map.floors[f] && G.map.floors[f][i];
  HS.mapChoices = function (G) {
    if (!G.node) return G.map.floors[0].map((n) => ({ f: 0, i: n.i, node: n }));
    const cur = HS.nodeAt(G, G.node.f, G.node.i);
    return cur.next.map((i) => ({ f: G.node.f + 1, i, node: HS.nodeAt(G, G.node.f + 1, i) }));
  };
  HS.floorLabel = (f) => (f === FLOORS ? 'the boss' : `floor ${f + 1}`);
  HS.FLOORS = FLOORS;

  HS.enterNode = function (G, f, i) {
    const n = HS.nodeAt(G, f, i);
    G.node = { f, i };
    n.visited = true;
    G.stats.floors++;
    G.reward = null; G.shop = null; G.event = null; G.camp = null; G.treasure = null; G.pending = null;
    switch (n.type) {
      case 'battle': HS.beginBattle(G, HS.pickEncounter(G, G.act === 1 && G.actFights < 2 ? 'easy' : 'normal'), 'normal'); break;
      case 'elite': HS.beginBattle(G, HS.pickEncounter(G, 'elite'), 'elite'); break;
      case 'boss': HS.beginBattle(G, HS.pickEncounter(G, 'boss'), 'boss'); break;
      case 'event': HS.startEvent(G); break;
      case 'camp': G.camp = { done: false, did: '' }; G.screen = 'camp'; break;
      case 'shop': HS.genShop(G); G.screen = 'shop'; break;
      case 'treasure': G.treasure = { relic: HS.randomRelicId(G, HS.rollRelicRarity(G)), taken: false, gold: HS.rint(G.rng, 20, 40) }; if (G.treasure.relic) seen('relics', G.treasure.relic); G.screen = 'treasure'; break;
      default: G.screen = 'map';
    }
  };
  HS.pickEncounter = function (G, tier) {
    let pool = HS.ENCOUNTERS.filter((e) => e.act === G.act && e.tier === tier && G.recentEnc.indexOf(e.id) < 0);
    if (!pool.length) pool = HS.ENCOUNTERS.filter((e) => e.act === G.act && e.tier === tier);
    const enc = HS.pick(G.rng, pool);
    G.recentEnc.push(enc.id);
    if (G.recentEnc.length > 5) G.recentEnc.shift();
    return enc;
  };
  HS.beginBattle = function (G, enc, kind) {
    G.actFights++;
    G.battleKind = kind;
    HS.startCombat(G, enc, kind);
    for (const e of G.combat.enemies) seen('enemies', e.id);
    G.screen = 'battle';
  };
  // Called when the battle phase becomes won or lost.
  HS.endBattle = function (G) {
    const S = G.combat;
    if (S.phase === 'lost') {
      const names = S.enemies.filter((e) => e.hp > 0 && e.pos !== null).map((e) => e.name);
      G.killedBy = names.length ? HS.listWords(names) : S.place;
      HS.endRun(G, false);
      return;
    }
    const kind = S.kind;
    let notes = [];
    for (const r of G.relics) { const d = HS.RELICS[r.id]; if (d && d.afterCombat) { const h = d.afterCombat(G); if (h) notes.push(`${d.name}: you heal ${h}.`); } }
    if (kind === 'elite') G.stats.elites++;
    if (kind === 'boss') {
      G.stats.bosses++;
      const lore = HS.giveLoreId(G, G.act === 1 ? 'l6' : G.act === 2 ? 'l8' : 'l11');
      if (lore) notes.push(`A page of the Chronicle is revealed: ${lore.title}.`);
      if (G.act === 3) { G.combat = null; HS.endRun(G, true); return; }
    }
    G.reward = HS.makeReward(G, G.event && G.event.fightKind ? G.event.fightKind : kind);
    G.reward.notes = notes;
    G.combat = null;
    G.screen = 'reward';
  };
  HS.makeReward = function (G, kind) {
    const rng = G.rng;
    const r = { kind, gold: 0, goldTaken: false, cards: null, cardDone: false, tonic: null, tonicTaken: false, relic: null, relicTaken: false, boss: null, bossTaken: false, notes: [] };
    const bonus = HS.relicSum(G, 'goldBonus');
    r.gold = (kind === 'elite' ? HS.rint(rng, 28, 36) : kind === 'boss' ? HS.rint(rng, 90, 100) : HS.rint(rng, 12, 18)) + bonus;
    r.cards = HS.rollCards(G, Math.max(1, 3 - HS.relicSum(G, 'fewerCards')), kind);
    const chance = kind === 'elite' ? 0.6 : kind === 'boss' ? 0 : G.tonicChance;
    if (HS.rngNext(rng) < chance) { r.tonic = HS.randomTonicId(G); if (kind === 'normal') G.tonicChance = Math.max(0.2, G.tonicChance - 0.1); }
    else if (kind === 'normal') G.tonicChance = Math.min(0.7, G.tonicChance + 0.1);
    if (kind === 'elite') { r.relic = HS.randomRelicId(G, HS.rollRelicRarity(G)); seen('relics', r.relic); }
    if (kind === 'boss' && G.act < 3) {
      const pool = HS.shuffle(rng, Object.keys(HS.RELICS).filter((k) => HS.RELICS[k].rarity === 'boss' && !G.relics.some((x) => x.id === k)));
      r.boss = pool.slice(0, 3);
      r.boss.forEach((k) => seen('relics', k));
    }
    return r;
  };
  HS.rewardDone = (G) => {
    const r = G.reward;
    return r.goldTaken && r.cardDone && (!r.tonic || r.tonicTaken) && (!r.relic || r.relicTaken) && (!r.boss || r.bossTaken);
  };
  HS.takeGold = function (G) { if (G.reward.goldTaken) return 0; G.reward.goldTaken = true; HS.gainGold(G, G.reward.gold); return G.reward.gold; };
  HS.takeCard = function (G, k) { const r = G.reward; if (r.cardDone || !r.cards[k]) return null; r.cardDone = true; const c = r.cards[k]; HS.addToDeck(G, c.id, c.up); return c; };
  HS.skipCards = function (G) { G.reward.cardDone = true; };
  HS.takeTonic = function (G) { const r = G.reward; if (!r.tonic || r.tonicTaken) return false; if (!HS.gainTonic(G, r.tonic)) return false; r.tonicTaken = true; return true; };
  HS.skipTonic = function (G) { G.reward.tonicTaken = true; };
  HS.takeRelic = function (G) { const r = G.reward; if (!r.relic || r.relicTaken) return false; r.relicTaken = true; HS.gainRelic(G, r.relic); return true; };
  HS.takeBossRelic = function (G, k) { const r = G.reward; if (!r.boss || r.bossTaken) return null; r.bossTaken = true; HS.gainRelic(G, r.boss[k]); return r.boss[k]; };
  HS.leaveReward = function (G) {
    const r = G.reward;
    if (!r.goldTaken) HS.takeGold(G);
    const wasBoss = r.kind === 'boss';
    G.reward = null;
    G.event = null;
    if (wasBoss) HS.nextAct(G);
    else G.screen = 'map';
  };
  HS.nextAct = function (G) {
    G.act++;
    G.hp += Math.round((G.maxHp - G.hp) * 0.75);
    G.map = HS.genMap(G, G.act);
    G.node = null;
    G.actFights = 0;
    G.recentEnc = [];
    G.screen = 'act';
    if (G.act === 3) HS.giveLoreId(G, 'l9');
  };

  // ---------- peddler ----------
  HS.genShop = function (G) {
    const rng = G.rng;
    const mult = (1 - HS.relicSum(G, 'shopDiscount')) * (G.depth >= 10 ? 1.2 : 1);
    const price = (base) => Math.max(1, Math.round(base * (0.9 + HS.rngNext(rng) * 0.2) * mult));
    const cards = [];
    const add = (pool, rar, base) => {
      for (let t = 0; t < 12; t++) { const id = HS.pick(rng, pool[rar]); if (!cards.some((c) => c.id === id)) { cards.push({ id, up: false, price: price(base), sold: false }); seen('cards', id); return; } }
    };
    const P = HS.POOL[G.hero];
    add(P, 'common', 50); add(P, 'common', 50); add(P, 'uncommon', 75); add(P, 'uncommon', 75); add(P, 'rare', 150);
    add(HS.POOL.any, 'common', 60); add(HS.POOL.any, 'uncommon', 90);
    const sale = HS.rint(rng, 0, 4);
    cards[sale].price = Math.max(1, Math.round(cards[sale].price / 2));
    cards[sale].sale = true;
    const relics = [];
    for (const [rar, base] of [['common', 150], ['uncommon', 210], ['rare', 280]]) {
      const pool = Object.keys(HS.RELICS).filter((k) => HS.RELICS[k].rarity === rar && !G.relics.some((x) => x.id === k) && !relics.some((x) => x.id === k));
      if (pool.length) { const id = HS.pick(rng, pool); relics.push({ id, price: price(base), sold: false }); seen('relics', id); }
    }
    const tonics = [];
    for (let i = 0; i < 3; i++) { const id = HS.randomTonicId(G); tonics.push({ id, price: price(HS.TONICS[id].rarity === 'common' ? 50 : 70), sold: false }); }
    G.shop = { cards, relics, tonics, removeCost: price(G.removeCost), removed: false };
  };
  HS.buy = function (G, kind, k) {
    const s = G.shop;
    const item = s[kind][k];
    if (!item || item.sold) return 'Already sold.';
    if (G.gold < item.price) return `You need ${item.price} gold. You have ${G.gold}.`;
    if (kind === 'tonics' && G.tonics.indexOf(null) < 0) return 'Your tonic slots are full.';
    G.gold -= item.price;
    item.sold = true;
    if (kind === 'cards') HS.addToDeck(G, item.id, item.up);
    if (kind === 'relics') HS.gainRelic(G, item.id);
    if (kind === 'tonics') HS.gainTonic(G, item.id);
    return '';
  };

  // ---------- camp ----------
  HS.restAmount = (G) => Math.round(G.maxHp * (G.depth >= 5 ? 0.2 : 0.3) * HS.restMult(G));
  HS.canRest = (G) => !HS.relicFlag(G, 'noRest');
  HS.campRest = function (G) { const h = HS.healRun(G, HS.restAmount(G)); G.camp.done = true; G.camp.did = `You rest by the fire and heal ${h}.`; return h; };

  // ---------- events ----------
  HS.startEvent = function (G) {
    const pool = Object.keys(HS.EVENTS).filter((k) => {
      const d = HS.EVENTS[k];
      return d.acts.indexOf(G.act) >= 0 && G.eventsSeen.indexOf(k) < 0 && (!d.req || d.req(G));
    });
    const id = pool.length ? HS.pick(G.rng, pool) : 'traveller';
    G.eventsSeen.push(id);
    const d = HS.EVENTS[id];
    G.event = { id, data: d.setup ? d.setup(G) : null, result: null, after: '' };
    G.screen = 'event';
  };
  HS.eventChoices = function (G) { const d = HS.EVENTS[G.event.id]; return d.choices(G, G.event.data); };
  HS.chooseEvent = function (G, k) {
    const ch = HS.eventChoices(G)[k];
    if (!ch) return;
    const why = ch.ok ? ch.ok(G) : '';
    if (why) return why;
    const res = ch.pick(G, G.event.data) || { text: '' };
    G.event.result = res;
    if (res.pending) G.pending = Object.assign({ from: 'event' }, res.pending);
    return '';
  };
  HS.eventFight = function (G) {
    const f = G.event.result.fight;
    let enc;
    if (f === 'normal') enc = HS.pickEncounter(G, G.act === 1 ? 'easy' : 'normal');
    else enc = { id: 'event', act: G.act, tier: 'normal', len: f.len || 8, ends: ['void', 'void'], hero: f.hero || 2, foes: f.foes, place: f.place || 'An ambush' };
    G.event.fightKind = 'normal';
    HS.beginBattle(G, enc, 'normal');
  };

  // ---------- choosing cards from the deck ----------
  HS.pendingOptions = function (G) {
    const p = G.pending;
    if (!p) return [];
    if (p.op === 'choose') return p.cards.map((c, k) => ({ k, id: c.id, up: c.up }));
    return G.deck.map((c, k) => ({ k, uid: c.uid, id: c.id, up: c.up })).filter((o) => {
      const d = HS.CARDS[o.id];
      if (p.op === 'upgrade') return HS.canUpgrade(o);
      if (p.filter === 'curse') return d.type === 'curse';
      if (p.op === 'duplicate') return d.type !== 'curse';
      return true;
    });
  };
  HS.resolvePending = function (G, k) {
    const p = G.pending;
    if (!p) return '';
    let text = '';
    if (p.op === 'choose') {
      const c = p.cards[k];
      HS.addToDeck(G, c.id, c.up);
      text = `${HS.CARDS[c.id].name}${c.up ? '+' : ''} is added to your deck.`;
    } else {
      const card = G.deck[k];
      if (!card) return '';
      const name = HS.cardName(card);
      if (p.op === 'upgrade') { card.up = true; text = `${name} becomes ${HS.cardName(card)}.`; }
      else if (p.op === 'remove') {
        G.deck.splice(k, 1);
        text = `${name} is removed from your deck.`;
        if (p.from === 'shop') { G.gold -= G.shop.removeCost; G.shop.removed = true; G.removeCost += 25; }
        if (p.gold) { HS.gainGold(G, p.gold); text += ` You gain ${p.gold} gold.`; }
      } else if (p.op === 'transform') {
        const d = HS.CARDS[card.id];
        G.deck.splice(k, 1);
        const rar = ['common', 'uncommon', 'rare'].indexOf(d.rarity) >= 0 ? d.rarity : 'common';
        let id = card.id;
        for (let t = 0; t < 10 && id === card.id; t++) id = HS.pick(G.rng, HS.POOL[G.hero][rar]);
        HS.addToDeck(G, id, false);
        text = `${name} is reforged into ${HS.CARDS[id].name}.`;
      } else if (p.op === 'duplicate') { HS.addToDeck(G, card.id, card.up); text = `A copy of ${name} is added to your deck.`; }
    }
    if (p.from === 'camp') { G.camp.done = true; G.camp.did = text; }
    if (p.from === 'event' && G.event) G.event.after = text;
    G.pending = null;
    return text;
  };
  HS.cancelPending = function (G) {
    const p = G.pending;
    G.pending = null;
    if (p && p.from === 'event' && G.event) G.event.after = p.op === 'choose' ? 'You take nothing.' : 'You change your mind.';
  };

  // ---------- the end ----------
  HS.score = function (G, won) {
    const s = G.stats;
    return s.floors * 5 + s.kills * 2 + s.elites * 25 + s.bosses * 100 + (won ? 300 + Math.max(0, G.depth) * 60 : 0);
  };
  HS.endRun = function (G, won) {
    G.screen = 'over';
    G.result = won ? 'won' : 'lost';
    const P = HS.profile;
    if (won) HS.giveLoreId(G, 'l12');
    if (P) {
      P.runs++;
      const h = P.heroes[G.hero];
      h.runs++;
      if (won) {
        P.wins++;
        h.wins++;
        h.bestWinDepth = h.bestWinDepth === null ? G.depth : Math.max(h.bestWinDepth, G.depth);
        if (G.depth >= h.maxDepth && G.depth < 10) h.maxDepth = Math.max(h.maxDepth, G.depth + 1);
      }
      P.lastDeck = { hero: G.hero, cards: G.deck.map((c) => c.id) };
      P.history.unshift({ hero: G.hero, depth: G.depth, won, act: G.act, floor: G.node ? G.node.f + 1 : 0, kills: G.stats.kills, score: HS.score(G, won), date: Date.now(), killedBy: won ? '' : G.killedBy || '', seed: G.seedText || '' });
      if (P.history.length > 30) P.history.length = 30;
      HS.saveProfile();
    }
    HS.clearRun();
  };
})(HS);

if (typeof module !== 'undefined') module.exports = HS;
