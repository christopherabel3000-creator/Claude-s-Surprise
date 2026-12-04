// Hollowspan: enemies, their plans, and the battles they appear in.
// Move kinds: melee, reach, shot (first unit in its line), pierce (every unit in its line), hook (drags you),
// lob and smash (strike a tile chosen when the plan is made), charge, block, buff, debuff, summon, heal, move, special.
'use strict';
var HS = (typeof HS !== 'undefined' && HS) || {};

(function (HS) {
  const E = (HS.ENEMIES = {});
  const foe = (d) => { E[d.id] = d; };
  const st = HS.st;

  // Leap next to the hero (over anything) and attack.
  function leapAttack(e, x, it, pre, reach) {
    const h = x.hero.pos;
    if (x.dist(e, x.hero) > 1 && !st(e, 'rooted')) {
      const c = [h - 1, h + 1].filter((p) => x.free(p) && Math.abs(p - e.pos) <= reach).sort((a, b) => Math.abs(a - e.pos) - Math.abs(b - e.pos));
      if (c.length) { x.log(`${e.name} leaps to ${x.tname(c[0])}.`); x.walk(e, c[0], { leap: true }); }
    }
    if (x.alive(e) && x.inMelee(e, x.hero)) x.hit(e, x.hero, it.dmg, it.hits || 1, { pre, melee: true });
    else if (x.alive(e)) x.log(`${pre} It can't reach you.`);
  }
  function outerTile(x, side, avoid) {
    if (side < 0) { for (let p = 0; p < x.S.len; p++) if (x.solid(p)) return p === avoid ? null : p; }
    else { for (let p = x.S.len - 1; p >= 0; p--) if (x.solid(p)) return p === avoid ? null : p; }
    return null;
  }

  // ======================= ACT 1: THE OUTER SPANS =======================
  foe({ id: 'fogling', name: 'Fogling', act: 1, hp: [11, 14], speed: 1, move: 'approach', desc: 'A scrap of hungry fog with too many teeth.',
    moves: { nip: { name: 'Nip', kind: 'melee', dmg: 6 }, hiss: { name: 'Hiss', kind: 'block', block: 5 } },
    ai: (e, x) => (x.last(e) === 'hiss' ? 'nip' : x.chance(0.8) ? 'nip' : 'hiss') });
  foe({ id: 'scavenger', name: 'Span Scavenger', act: 1, hp: [20, 24], speed: 1, move: 'approach', desc: 'A bridge-thief who knows exactly where the edge is, and likes to shove travellers toward it.',
    moves: { stab: { name: 'Stab', kind: 'melee', dmg: 8 }, shove: { name: 'Shove', kind: 'melee', dmg: 5, push: 2 } },
    ai: (e, x) => {
      if (x.last(e) === 'shove') return 'stab';
      const d = x.dirTo(e, x.hero);
      const edge = !x.solid(x.hero.pos + d) || !x.solid(x.hero.pos + 2 * d);
      return (edge && x.dist(e, x.hero) <= 2) || x.chance(0.25) ? 'shove' : 'stab';
    } });
  foe({ id: 'crow', name: 'Carrion Crow', act: 1, hp: [12, 15], speed: 3, move: 'approach', traits: ['flying'], desc: 'Rides the updrafts of the Hollow. Flies over anything and cannot fall.',
    moves: { peck: { name: 'Peck', kind: 'melee', dmg: 4, hits: 2 }, circle: { name: 'Circle', kind: 'block', block: 5 } },
    ai: (e, x) => (x.last(e) === 'peck' && x.chance(0.35) ? 'circle' : 'peck') });
  foe({ id: 'archer', name: 'Rust Archer', act: 1, hp: [15, 18], speed: 1, move: 'kite', desc: 'Keeps its distance. Its arrows hit the first unit in their line, friend or foe. With no clear shot, it arcs a volley onto your tile instead.',
    moves: { shoot: { name: 'Shoot', kind: 'shot', dmg: 7, range: 5 }, volley: { name: 'Volley', kind: 'lob', dmg: 6 } },
    ai: (e, x) => (x.clearShot(e, 5) ? 'shoot' : 'volley') });
  foe({ id: 'shieldbearer', name: 'Shieldbearer', act: 1, hp: [26, 30], speed: 1, move: 'approach', traits: ['steadfast'], desc: 'A wall of rusted iron. It cannot be pushed, pulled or swapped, and its body blocks attacks aimed past it.',
    moves: { wall: { name: 'Shield Up', kind: 'block', block: 9, allies: 4 }, bash: { name: 'Bash', kind: 'melee', dmg: 8, push: 1 } },
    pattern: ['wall', 'bash'] });
  foe({ id: 'hound', name: 'Hollow Hound', act: 1, hp: [17, 20], speed: 2, move: 'approach', desc: 'Fast and low. From a distance it pounces, leaping over anything in its way.',
    moves: { bite: { name: 'Bite', kind: 'melee', dmg: 7 }, pounce: { name: 'Pounce', kind: 'special', dmg: 9, desc: (e, x, dm) => `Pounce: leaps up to 4 tiles over anything to land beside you, and bites for ${dm}.` } },
    ai: (e, x) => (x.dist(e, x.hero) >= 3 && x.last(e) !== 'pounce' ? 'pounce' : 'bite'),
    special: { pounce(e, x, it, pre) { leapAttack(e, x, it, pre, 4); } } });
  foe({ id: 'tosser', name: 'Ash Tosser', act: 1, hp: [14, 17], speed: 1, move: 'kite', desc: 'Lobs pots of burning pitch onto the tile you stand on. Step off before they land.',
    moves: { pot: { name: 'Firepot', kind: 'lob', dmg: 8, fire: 2 }, scurry: { name: 'Scurry', kind: 'block', block: 6 } },
    pattern: ['pot', 'pot', 'scurry'] });
  foe({ id: 'hookman', name: 'Hookman', act: 1, hp: [22, 25], speed: 1, move: 'hold', desc: 'Stands its ground and drags travellers in with a long iron hook, up to 4 tiles.',
    moves: { hook: { name: 'Hook', kind: 'hook', dmg: 3, pull: 2, range: 4 }, gut: { name: 'Gut', kind: 'melee', dmg: 10 }, brace: { name: 'Brace', kind: 'block', block: 7 } },
    ai: (e, x) => (x.inMelee(e, x.hero) ? 'gut' : x.clearShot(e, 4) ? 'hook' : 'brace') });

  foe({ id: 'ogre', name: 'Gorran the Toll-Ogre', tier: 'elite', act: 1, hp: [74, 78], speed: 1, move: 'approach', traits: ['heavy'], desc: 'Heavy: pushes and pulls move it one tile less. Its club smashes the tile you stand on and splashes the tiles beside it.',
    moves: { swat: { name: 'Swat', kind: 'melee', dmg: 9, push: 2 }, smash: { name: 'Club Smash', kind: 'smash', dmg: 18, splash: 6 }, bellow: { name: 'Bellow', kind: 'buff', str: 3, block: 10 }, lumber: { name: 'Lumber Forward', kind: 'block', block: 8 } },
    ai: (e, x) => { if (x.dist(e, x.hero) > 2) return 'lumber'; const pat = ['swat', 'smash', 'bellow', 'smash']; const n = e.mem.n || 0; e.mem.n = n + 1; return pat[n % pat.length]; } });
  foe({ id: 'fogmother', name: 'The Fogmother', tier: 'elite', act: 1, hp: [60, 64], speed: 1, move: 'hold', traits: ['flying'], desc: 'A drifting mass of fog that gives birth to Foglings. She cannot fall.',
    moves: { birth: { name: 'Birth', kind: 'summon', unit: 'fogling', count: 2 }, mist: { name: 'Shrouding Mist', kind: 'block', block: 8, allies: 6 }, lash: { name: 'Lash', kind: 'reach', dmg: 11, range: 2 }, wail: { name: 'Wail', kind: 'debuff', status: 'weak', amt: 2 } },
    ai: (e, x) => { if (x.foes().length < 3 && x.last(e) !== 'birth') return 'birth'; if (x.dist(e, x.hero) <= 2) return 'lash'; return x.last(e) === 'mist' ? 'wail' : 'mist'; } });
  foe({ id: 'sentinel', name: 'Twin Sentinel', tier: 'elite', act: 1, hp: [36, 40], speed: 1, move: 'hold', traits: ['steadfast'], desc: 'Ancient guardians bolted to either end of the gate. Their beams strike every unit in a line, up to 4 tiles, so the middle of the gate is covered by both.',
    moves: { beam: { name: 'Beam', kind: 'pierce', dmg: 9, range: 4 }, charge: { name: 'Recharge', kind: 'block', block: 10 } },
    ai: (e, x) => x.cycle(e, e.letter === 'B' ? ['charge', 'beam', 'beam'] : ['beam', 'charge', 'beam']) });

  foe({ id: 'tollknight', name: 'The Toll Knight', tier: 'boss', act: 1, hp: [150, 150], speed: 1, move: 'approach', traits: ['heavy'], desc: 'A fallen Warden who collects a toll in blood. Heavy. When badly wounded, he calls his debtors.',
    moves: { charge: { name: 'Lance Charge', kind: 'charge', dmg: 12, push: 2 }, shield: { name: 'Raise Shield', kind: 'block', block: 16 }, drag: { name: 'Hook and Drag', kind: 'hook', dmg: 6, pull: 3, range: 6 }, toll: { name: 'Exact the Toll', kind: 'smash', dmg: 24 }, debtors: { name: 'Call the Debtors', kind: 'summon', unit: 'scavenger', count: 2 }, stand: { name: 'Last Stand', kind: 'buff', str: 3, block: 12 } },
    ai: (e, x) => {
      if (e.hp < e.maxHp / 2 && !e.mem.called) { e.mem.called = true; return 'debtors'; }
      if (e.mem.called && !e.mem.stood) { e.mem.stood = true; return 'stand'; }
      const n = e.mem.n || 0; e.mem.n = n + 1;
      const pat = x.dist(e, x.hero) <= 1 ? ['toll', 'shield', 'charge'] : ['drag', 'charge', 'shield'];
      return pat[n % 3];
    } });

  // ======================= ACT 2: THE CINDER ARCHES =======================
  foe({ id: 'cultist', name: 'Pyre Cultist', act: 2, hp: [28, 32], speed: 1, move: 'kite', traits: ['fireproof'], desc: 'Believes fire will save the bridges. Fireproof: burning tiles do not hurt it.',
    moves: { bolt: { name: 'Cinder Bolt', kind: 'shot', dmg: 8, range: 5, status: 'burn', amt: 2 }, chant: { name: 'Chant of Ash', kind: 'buff', str: 1, all: true }, kindle: { name: 'Kindle the Path', kind: 'lob', dmg: 4, fire: 3 } },
    ai: (e, x) => { if (x.last(e) !== 'chant' && x.chance(0.25)) return 'chant'; return x.clearShot(e, 5) ? 'bolt' : 'kindle'; } });
  foe({ id: 'lancer', name: 'Bone Lancer', act: 2, hp: [34, 38], speed: 1, move: 'approach', traits: ['heavy'], desc: 'Its lance reaches 2 tiles, even past an ally. Heavy.',
    moves: { lance: { name: 'Lance', kind: 'reach', dmg: 11, range: 2 }, brace: { name: 'Brace', kind: 'block', block: 12 } },
    ai: (e, x) => (x.last(e) === 'lance' && x.chance(0.45) ? 'brace' : 'lance') });
  foe({ id: 'wraith', name: 'Ash Wraith', act: 2, hp: [26, 30], speed: 2, move: 'approach', traits: ['flying'], desc: 'Drifts over anything and cannot fall. It can fade so that your next hits pass through it.',
    moves: { touch: { name: 'Chill Touch', kind: 'melee', dmg: 7, status: 'weak', amt: 1 }, fade: { name: 'Fade', kind: 'special', desc: () => 'Fade: drifts next to you and will dodge the next hit.' }, wail: { name: 'Wail', kind: 'debuff', status: 'exposed', amt: 1 } },
    ai: (e, x) => { const l = x.last(e); if (l !== 'fade' && x.chance(0.25)) return 'fade'; if (l === 'touch' && x.chance(0.3)) return 'wail'; return 'touch'; },
    special: { fade(e, x, it, pre) { x.approach(e, 1); e.st.evasion = Math.max(st(e, 'evasion'), 1); x.log(`${pre} It fades, and will dodge the next hit.`); } } });
  foe({ id: 'sentry', name: 'Clockwork Sentry', act: 2, hp: [40, 44], speed: 1, move: 'hold', traits: ['steadfast'], desc: 'A bolted-down turret. Its beam hits every unit in its line, up to 6 tiles, friend or foe.',
    moves: { beam: { name: 'Arc Beam', kind: 'pierce', dmg: 7, range: 6 }, overclock: { name: 'Overclock', kind: 'buff', str: 2 }, reset: { name: 'Reset', kind: 'block', block: 12 } },
    pattern: ['beam', 'overclock', 'beam', 'reset'] });
  foe({ id: 'leech', name: 'Mire Leech', act: 2, hp: [26, 30], speed: 2, move: 'approach', desc: 'Latches on and roots you in place, then drinks.',
    moves: { latch: { name: 'Latch', kind: 'melee', dmg: 5, status: 'rooted', amt: 1 }, drain: { name: 'Drain', kind: 'melee', dmg: 7, drain: true } },
    ai: (e, x) => (x.last(e) === 'latch' ? 'drain' : 'latch') });
  foe({ id: 'golem', name: 'Ash Golem', act: 2, hp: [52, 58], speed: 1, move: 'approach', traits: ['heavy'], desc: 'Slow and brutal. Heavy. When destroyed it bursts, dealing 10 damage to anything beside it.',
    moves: { slam: { name: 'Slam', kind: 'smash', dmg: 16, splash: 5 }, stomp: { name: 'Stomp', kind: 'melee', dmg: 9, push: 1 }, lumber: { name: 'Lumber', kind: 'block', block: 8 } },
    ai: (e, x) => { if (x.dist(e, x.hero) > 2) return 'lumber'; return x.last(e) === 'slam' ? 'stomp' : 'slam'; },
    onDeath(e, x, p, fell) {
      if (fell) return;
      x.log(`${e.name} bursts apart!`, { sfx: 'impact' });
      for (const q of [p - 1, p + 1]) { const u = x.at(q); if (u) { const l = x.hurt(u, 10, {}); x.log(`The blast hits ${x.nm(u)} for ${l}.`); } }
    } });
  foe({ id: 'shade', name: 'Shade Duelist', act: 2, hp: [34, 38], speed: 2, move: 'approach', desc: 'Swaps places with you to leave you somewhere bad.',
    moves: { cuts: { name: 'Double Cut', kind: 'melee', dmg: 6, hits: 2 }, switch: { name: 'Switchstep', kind: 'special', desc: () => 'Switchstep: comes next to you, swaps places with you, and leaves you Exposed 1.' }, parry: { name: 'Parry', kind: 'block', block: 10 } },
    ai: (e, x) => { const l = x.last(e); if (x.dist(e, x.hero) <= 3 && l !== 'switch' && x.chance(0.35)) return 'switch'; return l === 'cuts' && x.chance(0.4) ? 'parry' : 'cuts'; },
    special: { switch(e, x, it, pre) { x.approach(e, 1); if (x.alive(e) && x.dist(e, x.hero) <= 1) { x.log(pre); if (x.swap(e, x.hero)) x.addSt(x.hero, 'exposed', 1); } else if (x.alive(e)) x.log(`${pre} It can't reach you.`); } } });
  foe({ id: 'cinderhound', name: 'Cinder Hound', act: 2, hp: [24, 28], speed: 2, move: 'approach', traits: ['fireproof'], desc: 'Fireproof. The tile it ends its turn on catches fire.',
    moves: { bite: { name: 'Searing Bite', kind: 'melee', dmg: 7, status: 'burn', amt: 2 }, howl: { name: 'Howl', kind: 'buff', str: 2 } },
    ai: (e, x) => (x.last(e) === 'bite' && x.chance(0.3) ? 'howl' : 'bite'),
    afterAct(e, x) { const t = x.tile(e.pos); if (t && !t.fire) x.ignite(e.pos, 2); } });
  foe({ id: 'grub', name: 'Hollow Grub', act: 2, hp: [8, 10], speed: 1, move: 'approach', desc: 'A pale, biting larva of the Maw.',
    moves: { bite: { name: 'Nibble', kind: 'melee', dmg: 4 } }, pattern: ['bite'] });

  foe({ id: 'chainwarden', name: 'The Chainwarden', tier: 'elite', act: 2, hp: [92, 98], speed: 1, move: 'approach', traits: ['heavy'], desc: 'A renegade Warden who knows every trick you do. Heavy.',
    moves: { hook: { name: 'Chain Hook', kind: 'hook', dmg: 6, pull: 3, range: 5 }, slam: { name: 'Slam', kind: 'melee', dmg: 12, push: 2 }, anchor: { name: 'Anchor', kind: 'special', desc: () => 'Anchor: gains 14 block and cannot be moved until after its next turn.' }, whirl: { name: 'Chain Whirl', kind: 'special', dmg: 8, desc: (e, x, dm) => `Chain Whirl: ${dm} damage to everything beside it, and flings them back 1.` } },
    ai: (e, x) => { const l = x.last(e); if (x.dist(e, x.hero) > 1) return l === 'hook' ? 'anchor' : 'hook'; return l === 'slam' ? 'whirl' : 'slam'; },
    special: {
      anchor(e, x, it, pre) { x.gainBlock(e, 14, true); x.addSt(e, 'anchored', 2, true); x.log(`${pre} It gains 14 block and plants its feet.`); },
      whirl(e, x, it, pre) { x.log(pre); let any = false; for (const q of [e.pos - 1, e.pos + 1]) { const u = x.at(q); if (u) { any = true; x.hit(e, u, it.dmg, 1, { melee: true }); if (x.alive(u) && x.alive(e)) x.forceMove(u, HS.sgn(q - e.pos), 1, { verb: 'flung' }); } } if (!any) x.log('The chains whip through empty air.'); },
    } });
  foe({ id: 'matron', name: 'The Pyre Matron', tier: 'elite', act: 2, hp: [84, 90], speed: 1, move: 'kite', traits: ['fireproof'], desc: 'High priestess of the pyre cult. Fireproof. She sets whole stretches of the span alight.',
    moves: { storm: { name: 'Firestorm', kind: 'special', dmg: 10, tileLock: true, desc: (e, x, dm) => `Firestorm on ${x.tname(e.intent.tile)}: ${dm} damage to whoever stands there, and that tile and both tiles beside it catch fire.` }, wave: { name: 'Flame Wave', kind: 'pierce', dmg: 9, range: 4, status: 'burn', amt: 3 }, anoint: { name: 'Anoint', kind: 'buff', str: 2, all: true, block: 8 }, call: { name: 'Call the Faithful', kind: 'summon', unit: 'cultist', count: 1 } },
    ai: (e, x) => { const n = e.mem.n || 0; e.mem.n = n + 1; return ['storm', 'wave', 'anoint', 'storm', 'call'][n % 5]; },
    special: { storm(e, x, it, pre) {
      const p = it.tile; const u = x.at(p);
      if (u === x.hero) x.hit(e, u, it.dmg, 1, { pre: `${pre} On ${x.tname(p)}.`, melee: false });
      else { x.log(`${pre} On ${x.tname(p)}.`); if (u) x.hit(e, u, it.dmg, 1, { melee: false }); }
      for (const q of [p - 1, p, p + 1]) x.ignite(q, 3);
    } } });
  foe({ id: 'mirrorknight', name: 'The Mirror Knight', tier: 'elite', act: 2, hp: [80, 86], speed: 1, move: 'approach', desc: 'Its polished armour returns your last attack to you, blow for blow.',
    moves: { mirror: { name: 'Mirror', kind: 'melee', dmgFn: (e, x) => Math.max(6, x.S.lastAtk || 0) }, reflect: { name: 'Mirror Stance', kind: 'special', desc: () => 'Mirror Stance: gains 10 block and 5 Thorns until its next turn.' }, cleave: { name: 'Cleave', kind: 'melee', dmg: 14 } },
    pattern: ['cleave', 'reflect', 'mirror'],
    special: { reflect(e, x, it, pre) { x.gainBlock(e, 10, true); e.st.thorns = 5; e.mem.tempThorns = true; x.log(`${pre} It gains 10 block and bristles with 5 Thorns.`); } } });

  const mawTile = (e, x) => { if (x.solidCount() <= 5) return null; return outerTile(x, e.pos > (x.S.len - 1) / 2 ? -1 : 1, e.pos); };
  foe({ id: 'maw', name: 'The Gnawing Maw', tier: 'boss', act: 2, hp: [230, 230], speed: 1, move: 'hold', traits: ['flying', 'steadfast'], desc: 'A worm of the Hollow as long as the span is wide. It cannot be moved and cannot fall, and it eats the far end of the bridge to drive you toward its jaws.',
    moves: {
      lunge: { name: 'Lunge', kind: 'reach', dmg: 16, range: 3 },
      thrash: { name: 'Thrash', kind: 'melee', dmg: 9, hits: 2 },
      gnaw: { name: 'Gnaw the Span', kind: 'special', desc: (e, x) => { const p = mawTile(e, x); return p === null ? 'Gnaw the Span: the span is too short to eat.' : `Gnaw the Span: the far end of the span, ${x.tname(p)}, is eaten away.`; } },
      grubs: { name: 'Spit Grubs', kind: 'summon', unit: 'grub', count: 2 },
      roar: { name: 'Roar', kind: 'debuff', status: 'weak', amt: 2 },
      burrow: { name: 'Burrow', kind: 'special', desc: () => 'Burrow: dives under the span and surfaces at the other end.' },
    },
    ai: (e, x) => { const n = e.mem.n || 0; e.mem.n = n + 1; let k = ['lunge', 'gnaw', 'grubs', 'lunge', 'roar', 'gnaw', 'burrow'][n % 7]; if (k === 'lunge' && x.dist(e, x.hero) <= 1) k = 'thrash'; return k; },
    special: {
      gnaw(e, x, it, pre) { const p = mawTile(e, x); if (p === null) { x.log(`${pre} The span is too short to eat.`); return; } x.log(pre); x.crumble(p); },
      burrow(e, x, it, pre) {
        const toLeft = e.pos > (x.S.len - 1) / 2;
        let dest = null;
        if (toLeft) { for (let p = 0; p < x.S.len; p++) if (x.free(p)) { dest = p; break; } }
        else { for (let p = x.S.len - 1; p >= 0; p--) if (x.free(p)) { dest = p; break; } }
        if (dest === null) { x.log(`${pre} It finds no room to surface.`); return; }
        e.pos = dest;
        x.log(`${pre} It surfaces at ${x.tname(dest)}.`, { sfx: 'crumble' });
      },
    } });

  // ======================= ACT 3: THE KEYSTONE =======================
  foe({ id: 'husk', name: 'Unmade Husk', act: 3, hp: [44, 48], speed: 1, move: 'approach', desc: 'What the Hollow leaves of a person. When it is destroyed, the tile beneath it falls away.',
    moves: { claw: { name: 'Claw', kind: 'melee', dmg: 12 }, grasp: { name: 'Grasp', kind: 'melee', dmg: 7, status: 'rooted', amt: 1 } },
    ai: (e, x) => (x.last(e) === 'claw' && x.chance(0.4) ? 'grasp' : 'claw'),
    onDeath(e, x, p, fell) {
      if (fell || !x.solid(p) || x.at(p) || x.solidCount() <= 5 || x.wouldIsolate(p)) return;
      const t = x.S.tiles[p]; t.void = true; t.fire = 0; t.feat = null; t.trap = null;
      x.log(`The tile beneath it, ${x.tname(p)}, falls away into the Hollow.`, { sfx: 'crumble' });
    } });
  foe({ id: 'seraph', name: 'Glass Seraph', act: 3, hp: [38, 42], speed: 2, move: 'kite', traits: ['flying'], desc: 'A winged shard of the Keystone. It cannot fall, and its light lances through every unit in a line.',
    moves: { lance: { name: 'Prism Lance', kind: 'pierce', dmg: 9, range: 5 }, refract: { name: 'Refract', kind: 'block', block: 6, allies: 6 } },
    ai: (e, x) => (x.last(e) === 'lance' && x.chance(0.45) ? 'refract' : 'lance') });
  foe({ id: 'shard', name: 'Keystone Shard', act: 3, hp: [30, 34], speed: 1, move: 'hold', traits: ['steadfast'], desc: 'A humming crystal that shields and mends its allies and fires splinters.',
    moves: { pulse: { name: 'Pulse', kind: 'special', desc: () => 'Pulse: every other enemy gains 7 block and heals 4.' }, splinter: { name: 'Splinter', kind: 'shot', dmg: 8, range: 6 } },
    pattern: ['pulse', 'splinter'],
    special: { pulse(e, x, it, pre) { let n = 0; for (const a of x.foes()) if (a !== e) { x.gainBlock(a, 7, true); x.heal(a, 4); n++; } x.log(n ? `${pre} Its allies gain 7 block and heal 4.` : `${pre} It hums alone.`); } } });
  foe({ id: 'stalker', name: 'Fray Stalker', act: 3, hp: [40, 44], speed: 3, move: 'approach', desc: 'It steps through the gaps in the world and appears beside you.',
    moves: { blink: { name: 'Blink Strike', kind: 'special', dmg: 9, desc: (e, x, dm) => `Blink Strike: appears beside you and strikes for ${dm}.` }, rend: { name: 'Rend', kind: 'melee', dmg: 6, hits: 2 }, vanish: { name: 'Vanish', kind: 'special', desc: () => 'Vanish: will dodge the next 2 hits.' } },
    ai: (e, x) => { const l = x.last(e); if (x.dist(e, x.hero) > 1 && l !== 'blink') return 'blink'; if (l !== 'vanish' && x.chance(0.25)) return 'vanish'; return 'rend'; },
    special: {
      blink(e, x, it, pre) { leapAttack(e, x, it, pre, 99); },
      vanish(e, x, it, pre) { e.st.evasion = Math.max(st(e, 'evasion'), 2); x.log(`${pre} It flickers out of sight and will dodge the next 2 hits.`); },
    } });
  foe({ id: 'echo', name: 'Hollow Echo', act: 3, hp: [50, 55], speed: 2, move: 'approach', desc: 'A Warden who walked this way before you, worn hollow.',
    moves: { strike: { name: 'Echo Strike', kind: 'melee', dmg: 11 }, shove: { name: 'Echo Shove', kind: 'melee', dmg: 6, push: 2 }, guard: { name: 'Echo Guard', kind: 'block', block: 12 } },
    ai: (e, x) => x.cycle(e, ['strike', 'shove', 'guard']) });
  const priestTile = (e, x) => { if (x.solidCount() <= 5) return null; const p = x.hero.pos + (HS.sgn(x.hero.pos - e.pos) || 1); return x.free(p) ? p : null; };
  foe({ id: 'priest', name: 'Void Priest', act: 3, hp: [38, 42], speed: 1, move: 'kite', desc: 'Unmakes the span itself to trap you, and mends its allies.',
    moves: { unmake: { name: 'Unmake', kind: 'special', tileLock: true, tileFn: (e, x) => priestTile(e, x), desc: (e, x) => (e.intent.tile == null ? 'Unmake: finds no tile to break.' : `Unmake: breaks ${x.tname(e.intent.tile)}, beside you, into a gap.`) }, mend: { name: 'Mend', kind: 'heal', heal: 8, all: true }, curse: { name: 'Hollow Whisper', kind: 'debuff', card: 'c_hollow' } },
    ai: (e, x) => { const l = x.last(e); if (l !== 'unmake' && priestTile(e, x) !== null && x.chance(0.55)) return 'unmake'; if (l !== 'curse' && x.chance(0.35)) return 'curse'; return 'mend'; },
    special: { unmake(e, x, it, pre) { const p = it.tile; if (p == null || !x.solid(p)) { x.log(`${pre} Nothing breaks.`); return; } x.log(pre); if (!x.crumble(p)) x.log('The span holds.'); } } });

  foe({ id: 'titan', name: 'The Hollow Titan', tier: 'elite', act: 3, hp: [132, 140], speed: 1, move: 'approach', traits: ['steadfast'], desc: 'A giant of the deep. It cannot be moved, and its blows break the span.',
    moves: { quake: { name: 'Earthbreaker', kind: 'smash', dmg: 24, splash: 8, crumble: true }, grind: { name: 'Grind', kind: 'melee', dmg: 14 }, roar: { name: 'Bellow', kind: 'buff', str: 3, block: 12 }, stride: { name: 'Stride', kind: 'block', block: 10 } },
    ai: (e, x) => { if (x.dist(e, x.hero) > 2) return 'stride'; return x.cycle(e, ['grind', 'quake', 'roar', 'quake']); } });
  foe({ id: 'g_shield', name: 'Ghost of the Shield', tier: 'elite', act: 3, hp: [44, 48], speed: 1, move: 'approach', traits: ['steadfast'], desc: 'One of the three first Wardens. It cannot be moved, and it shields its companions.',
    moves: { wall: { name: 'Shield Wall', kind: 'block', block: 12, allies: 8 }, bash: { name: 'Bash', kind: 'melee', dmg: 10, push: 2 } }, pattern: ['wall', 'bash'] });
  foe({ id: 'g_hook', name: 'Ghost of the Hook', tier: 'elite', act: 3, hp: [42, 46], speed: 1, move: 'hold', desc: 'One of the three first Wardens. It drags you in from 6 tiles away.',
    moves: { hook: { name: 'Drag', kind: 'hook', dmg: 5, pull: 3, range: 6 }, gut: { name: 'Gut', kind: 'melee', dmg: 12 }, wait: { name: 'Bide', kind: 'block', block: 10 } },
    ai: (e, x) => (x.inMelee(e, x.hero) ? 'gut' : x.clearShot(e, 6) ? 'hook' : 'wait') });
  foe({ id: 'g_blade', name: 'Ghost of the Blade', tier: 'elite', act: 3, hp: [40, 44], speed: 2, move: 'approach', desc: 'One of the three first Wardens. Quick and relentless.',
    moves: { flurry: { name: 'Flurry', kind: 'melee', dmg: 5, hits: 3 }, lunge: { name: 'Lunge', kind: 'melee', dmg: 13 } }, pattern: ['flurry', 'lunge'] });

  foe({ id: 'lamplighter', name: 'The Last Lamplighter', tier: 'boss', act: 3, hp: [180, 180], speed: 1, move: 'approach', desc: 'The First Warden, who lit the Keystone a thousand years ago. She has decided to let it go out.',
    moves: {
      swing: { name: 'Lantern Swing', kind: 'melee', dmg: 13, push: 2 },
      light: { name: 'Light the Way', kind: 'lob', dmg: 16, splash: 5, fire: 3 },
      word: { name: 'A Gentle Word', kind: 'debuff', status: 'weak', amt: 2, card: 'c_vertigo' },
      hold: { name: 'Hold the Line', kind: 'special', desc: () => 'Hold the Line: gains 16 block and raises a Keystone Shard.' },
    },
    ai: (e, x) => { const n = e.mem.n || 0; e.mem.n = n + 1; let k = ['light', 'swing', 'word', 'light', 'swing', 'hold'][n % 6]; if (k === 'swing' && x.dist(e, x.hero) > 2) k = 'light'; return k; },
    special: { hold(e, x, it, pre) { x.gainBlock(e, 16, true); const n = x.summon(e, 'shard', 1); x.log(`${pre} She gains 16 block${n ? ', and a Keystone Shard rises from the span' : ''}.`, { sfx: 'summon' }); } },
    phases: [null, {
      name: 'The Hollow Heart', hp: [210, 210], speed: 1, move: 'hold', traits: ['steadfast'],
      desc: 'What is left when the last light goes out. It cannot be moved, and it drags the whole span toward itself.',
      phaseText: 'The lantern gutters out. In the dark, something vast opens its eyes. The Hollow Heart rises.',
      moves: {
        blast: { name: 'Hollow Blast', kind: 'pierce', dmg: 15, range: 9 },
        embrace: { name: 'Embrace the Dark', kind: 'special', desc: () => 'Embrace the Dark: drags every unit 2 tiles toward it.' },
        beat: { name: 'Heartbeat', kind: 'buff', str: 2, block: 12 },
        unmake: { name: 'Unmake', kind: 'special', desc: () => 'Unmake: both ends of the span crumble.' },
        crush: { name: 'Crush', kind: 'melee', dmg: 14 },
      },
      ai: (e, x) => { const n = e.mem.n2 || 0; e.mem.n2 = n + 1; let k = ['blast', 'embrace', 'beat', 'blast', 'unmake'][n % 5]; if (k === 'blast' && x.dist(e, x.hero) <= 1 && n % 2) k = 'crush'; return k; },
      special: {
        embrace(e, x, it, pre) { x.log(pre); const us = x.units().filter((u) => u !== e).sort((a, b) => x.dist(a, e) - x.dist(b, e)); for (const u of us) if (x.alive(u)) x.forceMove(u, x.dirTo(u, e), 2, { verb: 'dragged', source: e }); },
        unmake(e, x, it, pre) { x.log(pre); let n = 0; for (const side of [-1, 1]) { const p = outerTile(x, side, e.pos); if (p !== null && x.solidCount() > 5 && x.crumble(p)) n++; } if (!n) x.log('The span holds.'); },
      },
    }] });

  // ======================= BATTLES =======================
  const ENC = (HS.ENCOUNTERS = []);
  const enc = (o) => ENC.push(o);
  const V = ['void', 'void'], VW = ['void', 'wall'], WV = ['wall', 'void'], WW = ['wall', 'wall'];
  // act 1
  enc({ id: 'a1_fog', act: 1, tier: 'easy', len: 7, ends: V, hero: 2, foes: [['fogling', 4], ['fogling', 5]], place: 'A fog-choked span' });
  enc({ id: 'a1_scav', act: 1, tier: 'easy', len: 7, ends: VW, hero: 2, foes: [['scavenger', 5]], place: 'The outer toll road' });
  enc({ id: 'a1_crows', act: 1, tier: 'easy', len: 7, ends: V, hero: 3, foes: [['crow', 5], ['crow', 6]], place: 'A span where the crows nest' });
  enc({ id: 'a1_arch', act: 1, tier: 'easy', len: 7, ends: WV, hero: 2, foes: [['fogling', 4], ['archer', 6]], place: 'Below a ruined watchtower' });
  enc({ id: 'b1_fog3', act: 1, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['fogling', 0], ['fogling', 5], ['fogling', 6]], place: 'A span lost in the fog' });
  enc({ id: 'b1_scavarch', act: 1, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['scavenger', 5], ['archer', 7]], place: 'A bandit ambush' });
  enc({ id: 'b1_shield', act: 1, tier: 'normal', len: 8, ends: WV, hero: 2, foes: [['shieldbearer', 4], ['archer', 6]], place: 'A barricaded span' });
  enc({ id: 'b1_hounds', act: 1, tier: 'normal', len: 8, ends: V, hero: 4, foes: [['hound', 0], ['hound', 7]], place: 'Hounds on both sides' });
  enc({ id: 'b1_hook', act: 1, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['fogling', 5], ['hookman', 7]], place: 'The hookman\'s crossing' });
  enc({ id: 'b1_tosser', act: 1, tier: 'normal', len: 8, ends: WV, hero: 2, foes: [['scavenger', 5], ['tosser', 7]], place: 'A span strewn with pitch' });
  enc({ id: 'b1_crows3', act: 1, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['crow', 0], ['crow', 6], ['crow', 7]], place: 'A storm of crows' });
  enc({ id: 'b1_shieldhook', act: 1, tier: 'normal', len: 8, ends: V, hero: 2, foes: [['shieldbearer', 5], ['hookman', 7]], place: 'A guarded gate' });
  enc({ id: 'b1_mixed', act: 1, tier: 'normal', len: 8, ends: V, hero: 4, foes: [['fogling', 1], ['hound', 6], ['archer', 7]], place: 'A broken waystation' });
  enc({ id: 'b1_gap', act: 1, tier: 'normal', len: 8, ends: V, hero: 2, gaps: [4], foes: [['archer', 7], ['fogling', 6]], place: 'A span with a hole in it' });
  enc({ id: 'e1_ogre', act: 1, tier: 'elite', len: 8, ends: V, hero: 2, foes: [['ogre', 5]], place: 'The toll-ogre\'s bridge' });
  enc({ id: 'e1_fogmother', act: 1, tier: 'elite', len: 8, ends: V, hero: 2, foes: [['fogling', 5], ['fogmother', 7]], place: 'The heart of the fog' });
  enc({ id: 'e1_sentinels', act: 1, tier: 'elite', len: 9, ends: WW, hero: 4, foes: [['sentinel', 0], ['sentinel', 8]], place: 'The Sentinel Gate', fixed: true });
  enc({ id: 'x1_toll', act: 1, tier: 'boss', len: 9, ends: V, hero: 2, foes: [['tollknight', 6]], place: 'The Toll Gate', fixed: true });
  // act 2
  enc({ id: 'b2_cult', act: 2, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['cultist', 6], ['cultist', 7]], place: 'A scorched arch' });
  enc({ id: 'b2_lancer', act: 2, tier: 'normal', len: 8, ends: WV, hero: 2, foes: [['lancer', 4], ['cultist', 7]], place: 'A bone-strewn arch' });
  enc({ id: 'b2_wraiths', act: 2, tier: 'normal', len: 8, ends: V, hero: 4, foes: [['wraith', 1], ['wraith', 7]], place: 'Where the ash drifts' });
  enc({ id: 'b2_sentry', act: 2, tier: 'normal', len: 8, ends: VW, hero: 2, foes: [['leech', 5], ['sentry', 7]], place: 'A clockwork checkpoint' });
  enc({ id: 'b2_golem', act: 2, tier: 'normal', len: 8, ends: V, hero: 2, foes: [['golem', 5], ['cultist', 7]], place: 'A collapsed foundry' });
  enc({ id: 'b2_shade', act: 2, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['cinderhound', 0], ['shade', 6]], place: 'A dueling ground' });
  enc({ id: 'b2_hounds', act: 2, tier: 'normal', len: 8, ends: V, hero: 4, foes: [['cinderhound', 0], ['cinderhound', 7]], place: 'The burning kennels' });
  enc({ id: 'b2_lancesentry', act: 2, tier: 'normal', len: 9, ends: WV, hero: 3, foes: [['lancer', 5], ['sentry', 8]], place: 'A fortified arch' });
  enc({ id: 'b2_gap', act: 2, tier: 'normal', len: 9, ends: V, hero: 2, gaps: [4], foes: [['leech', 6], ['cultist', 8]], place: 'A broken viaduct' });
  enc({ id: 'b2_mix', act: 2, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['wraith', 0], ['lancer', 5], ['cultist', 7]], place: 'An ash-choked crossing' });
  enc({ id: 'e2_chain', act: 2, tier: 'elite', len: 8, ends: WV, hero: 3, foes: [['chainwarden', 6]], place: 'The renegade\'s post' });
  enc({ id: 'e2_matron', act: 2, tier: 'elite', len: 9, ends: V, hero: 2, foes: [['cultist', 5], ['matron', 8]], place: 'The pyre temple' });
  enc({ id: 'e2_mirror', act: 2, tier: 'elite', len: 8, ends: V, hero: 2, foes: [['mirrorknight', 5]], place: 'The hall of mirrors' });
  enc({ id: 'x2_maw', act: 2, tier: 'boss', len: 9, ends: V, hero: 3, foes: [['maw', 8]], place: 'The Gnawed Span', fixed: true });
  // act 3
  enc({ id: 'b3_husks', act: 3, tier: 'normal', len: 8, ends: V, hero: 2, foes: [['husk', 5], ['husk', 6]], place: 'Among the unmade' });
  enc({ id: 'b3_seraph', act: 3, tier: 'normal', len: 8, ends: V, hero: 2, foes: [['husk', 5], ['seraph', 7]], place: 'Under the glass wings' });
  enc({ id: 'b3_shard', act: 3, tier: 'normal', len: 8, ends: VW, hero: 2, foes: [['stalker', 5], ['shard', 7]], place: 'A humming crystal span' });
  enc({ id: 'b3_echo', act: 3, tier: 'normal', len: 8, ends: V, hero: 2, foes: [['echo', 5], ['shard', 7]], place: 'Where the echoes walk' });
  enc({ id: 'b3_priest', act: 3, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['husk', 5], ['priest', 7]], place: 'The unmaking rite' });
  enc({ id: 'b3_stalkers', act: 3, tier: 'normal', len: 8, ends: V, hero: 4, foes: [['stalker', 0], ['stalker', 7]], place: 'A span full of gaps' });
  enc({ id: 'b3_seraphs', act: 3, tier: 'normal', len: 8, ends: V, hero: 3, foes: [['seraph', 0], ['seraph', 7]], place: 'Between two seraphs' });
  enc({ id: 'b3_mix', act: 3, tier: 'normal', len: 9, ends: V, hero: 4, foes: [['husk', 1], ['priest', 8], ['echo', 6]], place: 'The last waystation' });
  enc({ id: 'e3_titan', act: 3, tier: 'elite', len: 9, ends: V, hero: 2, foes: [['titan', 6]], place: 'The Titan\'s stair' });
  enc({ id: 'e3_wardens', act: 3, tier: 'elite', len: 9, ends: V, hero: 4, foes: [['g_blade', 1], ['g_shield', 6], ['g_hook', 8]], place: 'The Hall of the First Wardens' });
  enc({ id: 'x3_lamp', act: 3, tier: 'boss', len: 9, ends: V, hero: 2, foes: [['lamplighter', 6]], place: 'The Keystone', fixed: true });
})(HS);

if (typeof module !== 'undefined') module.exports = HS;
