// Hollowspan: heroes, relics, tonics, events, acts and the Chronicle (story pages).
'use strict';
var HS = (typeof HS !== 'undefined' && HS) || {};

(function (HS) {
  const st = HS.st;

  // ======================= HEROES =======================
  HS.HEROES = {
    warden: {
      id: 'warden', name: 'The Warden', short: 'Warden', hp: 80, relic: 'r_hookchain',
      deck: ['w_strike', 'w_strike', 'w_strike', 'w_strike', 'w_guard', 'w_guard', 'w_guard', 'w_guard', 'w_bash', 'w_hook'],
      style: 'Control the line. Push, pull and slam enemies into walls, into each other, and over the edge.',
      blurb: 'A knight of the last Order, with a tower shield and a hooked chain. She holds her ground and makes the span itself her weapon. Pushing an enemy into a wall or another unit deals impact damage, and pushing one off the edge sends it into the Hollow.',
      epilogue: 'Your shield stays at the foot of the Keystone, where the next Warden will find it. You hope they keep the chain oiled.',
      intro: 'You are the last Warden still sworn to the Spans. Your shield is dented and your chain is old, but the bridges are falling, and somebody has to walk to the Keystone and find out why.',
    },
    duelist: {
      id: 'duelist', name: 'The Duelist', short: 'Duelist', hp: 75, relic: 'r_anklet',
      deck: ['d_strike', 'd_strike', 'd_strike', 'd_strike', 'd_guard', 'd_guard', 'd_guard', 'd_guard', 'd_lunge', 'd_vault'],
      style: 'Never stand still. Every tile you move builds Momentum, which your finishing moves spend.',
      blurb: 'A wandering blade who fights in motion. His free step covers 2 tiles. Every tile he moves builds Momentum, and his strongest attacks spend it. He vaults over enemies, dashes along the line, and dodges blows with Evasion.',
      epilogue: 'For the first time in years, you stand perfectly still. It is not so bad.',
      intro: 'You have crossed a hundred spans with nothing but a blade and good footing. Now the spans are crumbling behind you. The only way left is inward, to the Keystone.',
    },
    ember: {
      id: 'ember', name: 'The Emberwitch', short: 'Emberwitch', hp: 66, relic: 'r_boots',
      deck: ['e_spark', 'e_spark', 'e_spark', 'e_spark', 'e_guard', 'e_guard', 'e_guard', 'e_guard', 'e_firebomb', 'e_smolder'],
      style: 'Fight from range and set the span alight. Burn deals damage every turn and ignores block.',
      blurb: 'A keeper of the old lamps who turns their fire into a weapon. She strikes from range, lobs firebombs onto tiles, and burns enemies down. Her Ashwalker Boots let her stand in her own flames unharmed, but she has the least health of the three.',
      epilogue: 'The last fire of the old lamps goes into the Keystone with you. Across the world, every lamp you ever tended flickers back to life.',
      intro: 'You tended the lamps of the outer spans for twenty years. One by one they have gone out. You have taken the last of their fire with you, and you mean to carry it to the Keystone.',
    },
  };
  HS.HERO_ORDER = ['warden', 'duelist', 'ember'];

  HS.ACTS = {
    1: { name: 'The Outer Spans', intro: 'The outermost bridges are fraying into the fog. Scavengers and worse have moved onto them. Ahead, the Toll Knight guards the only way inward.' },
    2: { name: 'The Cinder Arches', intro: 'The great arches of the old city, burned black by the Pyre Cult, who think fire will save the bridges. Beneath them, something enormous is eating the span.' },
    3: { name: 'The Keystone', intro: 'At the center of the world the Keystone hangs in the dark, its light guttering. The spans here are made of glass and memory. Someone is waiting for you.' },
  };
  HS.TYPES = {
    battle: { name: 'Battle', desc: 'A fight against ordinary enemies.' },
    elite: { name: 'Elite', desc: 'A hard fight that always rewards a relic.' },
    event: { name: 'Mystery', desc: 'Something unexpected. Could be good or bad.' },
    camp: { name: 'Camp', desc: 'Rest to heal, or sharpen a card.' },
    shop: { name: 'Peddler', desc: 'Buy cards, relics and tonics, or pay to remove a card.' },
    treasure: { name: 'Cache', desc: 'A hidden cache with a relic inside.' },
    boss: { name: 'Boss', desc: 'The guardian of this part of the world.' },
  };

  // ======================= RELICS =======================
  const RL = (HS.RELICS = {});
  const relic = (d) => { RL[d.id] = d; };
  const tf = (x) => x.S.flags.turnFlags || (x.S.flags.turnFlags = {});

  relic({ id: 'r_hookchain', name: 'Hook and Chain', rarity: 'starter', hero: 'warden', text: 'The first time each turn you push, pull or swap an enemy, it takes 3 damage.',
    on: { foeMoved(x, r, u) { const f = tf(x); if (f.hookchain) return; f.hookchain = true; const l = x.hurt(u, 3, { byHero: true }); x.log(`Hook and Chain: ${u.name} takes ${l}.`, { sfx: 'hit' }); } } });
  relic({ id: 'r_anklet', name: 'Windstep Anklet', rarity: 'starter', hero: 'duelist', text: 'Your free step can move up to 2 tiles. The first time you move each turn, gain 3 block.', q: { stepRange: () => 1 },
    on: { heroMoved(x) { const f = tf(x); if (f.anklet) return; f.anklet = true; x.gainBlock(x.hero, 3, true); } } });
  relic({ id: 'r_boots', name: 'Ashwalker Boots', rarity: 'starter', hero: 'ember', text: 'Burning tiles never harm you.', q: { fireImmune: () => 1 } });

  relic({ id: 'r_whetstone', name: 'Whetstone', rarity: 'common', text: 'When you pick this up, upgrade 2 random attack cards.', onPickup(G) { HS.upgradeRandom(G, 2, 'attack'); } });
  relic({ id: 'r_oil', name: 'Lamp Oil', rarity: 'common', text: 'Gain 1 extra energy on the first turn of each battle.', on: { firstTurn(x) { x.S.energy += 1; } } });
  relic({ id: 'r_buckler', name: 'Cracked Buckler', rarity: 'common', text: 'Start each battle with 8 block.', on: { firstTurn(x) { x.gainBlock(x.hero, 8, true); } } });
  relic({ id: 'r_spikes', name: 'Climbing Spikes', rarity: 'common', text: "You take no damage at the brink, and you can't be pushed into a gap.", q: { noBrink: () => 1 } });
  relic({ id: 'r_gull', name: 'Gull Feather', rarity: 'common', text: 'The first time you move in each battle, draw 2 cards.', on: { heroMoved(x) { if (!x.S.flags.gull) { x.S.flags.gull = true; x.draw(2); } } } });
  relic({ id: 'r_bramble', name: 'Bramble Cloak', rarity: 'common', text: 'Start each battle with 3 Thorns.', on: { firstTurn(x) { x.addSt(x.hero, 'thorns', 3, true); } } });
  relic({ id: 'r_tripwire', name: 'Tripwire Pouch', rarity: 'common', text: 'At the start of each battle, every enemy becomes Exposed 1.', on: { firstTurn(x) { for (const e of x.foes()) x.addSt(e, 'exposed', 1, true); } } });
  relic({ id: 'r_moss', name: 'Mending Moss', rarity: 'common', text: 'Heal 5 HP after each battle.', afterCombat(G) { return HS.healRun(G, 5); } });
  relic({ id: 'r_emberstone', name: 'Ember Stone', rarity: 'common', text: 'At the start of each battle, every enemy gains 3 Burn.', on: { firstTurn(x) { for (const e of x.foes()) x.addSt(e, 'burn', 3, true); } } });
  relic({ id: 'r_waystone', name: 'Waystone Chip', rarity: 'common', text: 'Raise your max HP by 8.', onPickup(G) { G.maxHp += 8; G.hp += 8; } });
  relic({ id: 'r_tollcoin', name: 'Toll Coin', rarity: 'common', text: 'Gain 10 more gold from each battle.', goldBonus: 10 });
  relic({ id: 'r_flaskbelt', name: 'Flask Belt', rarity: 'common', text: 'Gain an extra tonic slot.', onPickup(G) { G.tonics.push(null); } });

  relic({ id: 'r_weight', name: 'Weighted Chain', rarity: 'uncommon', text: 'Impact you cause deals 3 more damage.', q: { impactBonus: () => 3 } });
  relic({ id: 'r_feather', name: 'Feathered Boots', rarity: 'uncommon', text: 'Your free step can move 1 more tile.', q: { stepRange: () => 1 } });
  relic({ id: 'r_hourglass', name: 'Cracked Hourglass', rarity: 'uncommon', text: 'Every third turn, gain 1 extra energy.', on: { turnStart(x) { if (x.S.turn % 3 === 0) { x.S.energy += 1; x.log('The hourglass turns: 1 extra energy.'); } } } });
  relic({ id: 'r_horn', name: "Warden's Horn", rarity: 'uncommon', text: 'Whenever an enemy falls into the Hollow, gain 1 energy and draw 1 card.', on: { enemyFell(x) { x.energy(1); x.draw(1); } } });
  relic({ id: 'r_heart', name: 'Kindled Heart', rarity: 'uncommon', text: 'Burn you apply is increased by 2.', q: { burnBonus: () => 2 } });
  relic({ id: 'r_glasseye', name: 'Glass Eye', rarity: 'uncommon', text: 'Exposed enemies take 75% more damage from attacks instead of 50%.', q: { exposeBonus: () => 0.25 } });
  relic({ id: 'r_wisp', name: 'Wisp Lantern', rarity: 'uncommon', text: 'Draw 2 more cards on the first turn of each battle.', q: { drawBonus: (x) => (x.S.turn === 1 ? 2 : 0) } });
  relic({ id: 'r_stoneheart', name: 'Stoneheart', rarity: 'uncommon', text: 'If you end your turn with no block, gain 5 block.', on: { turnEnd(x) { if (!x.hero.block) x.gainBlock(x.hero, 5); } } });
  relic({ id: 'r_hunter', name: "Hunter's Mark", rarity: 'uncommon', text: 'Your first attack in each battle deals double damage.', q: { firstAtkDouble: () => 1 } });
  relic({ id: 'r_shardknife', name: 'Shard Knife', rarity: 'uncommon', text: 'At the start of your turn, deal 3 damage to each adjacent enemy.', on: { turnStart(x) { for (const u of x.adjFoes()) { const l = x.hurt(u, 3, { byHero: true }); x.log(`Shard Knife nicks ${u.name} for ${l}.`); } x.reap(); } } });
  relic({ id: 'r_whetrune', name: 'Runed Hilt', rarity: 'uncommon', text: 'Your attacks deal 1 more damage per hit.', q: { atkBonus: () => 1 } });
  relic({ id: 'r_lens', name: 'Burning Lens', rarity: 'uncommon', text: 'Your ranged and lobbed cards deal 3 more damage.', q: { atkBonus: (x) => { const id = x.S.playing; if (!id) return 0; const t = HS.cardTarget(HS.CARDS[id], false); return /^(line|lob|tile|dir)/.test(t) ? 3 : 0; } } });

  relic({ id: 'r_phoenix', name: 'Phoenix Ash', rarity: 'rare', text: 'The first time you would die, you return with 30% of your max HP instead.' });
  relic({ id: 'r_drum', name: 'War Drum', rarity: 'rare', text: 'Whenever an enemy is defeated, gain 4 block and draw 1 card.', on: { enemyKilled(x) { if (x.S.phase !== 'player' || !x.foes().length) return; x.gainBlock(x.hero, 4, true); x.draw(1); } } });
  relic({ id: 'r_featherfall', name: 'Featherfall Cloak', rarity: 'rare', text: 'Your free step can leap over units and gaps.', q: { stepLeap: () => 1 } });
  relic({ id: 'r_bell', name: 'Tolling Bell', rarity: 'rare', text: 'At the start of each battle, every enemy becomes Weak 2.', on: { firstTurn(x) { for (const e of x.foes()) x.addSt(e, 'weak', 2, true); } } });
  relic({ id: 'r_key', name: "Keeper's Key", rarity: 'rare', text: 'Everything at the peddler costs 20% less.', shopDiscount: 0.2 });
  relic({ id: 'r_anvil', name: 'Pocket Anvil', rarity: 'rare', text: 'When you pick this up, upgrade 3 random cards.', onPickup(G) { HS.upgradeRandom(G, 3, null); } });

  relic({ id: 'b_keystone', name: 'Keystone Shard', rarity: 'boss', text: 'Gain 1 energy every turn. You can no longer rest at camps.', q: { energyBonus: () => 1 }, noRest: true });
  relic({ id: 'b_crown', name: 'Hollow Crown', rarity: 'boss', text: 'Gain 1 energy every turn. Each battle, a Vertigo starts in your hand.', q: { energyBonus: () => 1 }, on: { firstTurn(x) { x.addCard('c_vertigo', 'hand'); } } });
  relic({ id: 'b_gauntlets', name: 'Runed Gauntlets', rarity: 'boss', text: 'Draw 2 more cards every turn. You lose your free step.', q: { drawBonus: () => 2, noStep: () => 1 } });
  relic({ id: 'b_compass', name: 'Void Compass', rarity: 'boss', text: 'Gain 1 energy every turn. On open spans, the edges crumble every 3 turns.', q: { energyBonus: () => 1 } });
  relic({ id: 'b_lamp', name: 'Lamp of the First Warden', rarity: 'boss', text: 'Gain 1 energy every turn. Card rewards offer 2 cards instead of 3.', q: { energyBonus: () => 1 }, fewerCards: 1 });
  relic({ id: 'b_bloodstone', name: 'Bloodstone', rarity: 'boss', text: 'Start each battle with 2 Strength. Resting at camps heals half as much.', on: { firstTurn(x) { x.addSt(x.hero, 'strength', 2, true); } }, restMult: 0.5 });

  // ======================= TONICS =======================
  const TN = (HS.TONICS = {});
  const tonic = (d) => { TN[d.id] = d; };
  tonic({ id: 't_heal', name: 'Healing Draught', rarity: 'common', anywhere: true, text: 'Heal 20 HP. Can be drunk outside battle.', use(x) { x.healHero(20); }, useOut(G) { return `You heal ${HS.healRun(G, 20)}.`; } });
  tonic({ id: 't_iron', name: 'Iron Tonic', rarity: 'common', text: 'Gain 14 block.', use(x) { x.block(14); } });
  tonic({ id: 't_quick', name: 'Quicksilver', rarity: 'common', text: 'Gain 2 energy.', use(x) { x.energy(2); } });
  tonic({ id: 't_fire', name: 'Fire Flask', rarity: 'common', target: 'tile:4', text: 'Lob 4: any enemy on the tile takes 12 damage, and the tile catches fire.', use(x, o) { const u = x.at(o.p); if (u && u.kind === 'enemy') { const l = x.hurt(u, 12, { byHero: true }); x.log(`${u.name} takes ${l}.`, { sfx: 'hit' }); } x.ignite(o.p); } });
  tonic({ id: 't_smoke', name: 'Smoke Flask', rarity: 'common', text: 'Gain 2 Evasion.', use(x) { x.addSt(x.hero, 'evasion', 2); } });
  tonic({ id: 't_giant', name: "Giant's Brew", rarity: 'uncommon', text: 'Gain 3 Strength for the rest of this battle.', use(x) { x.addSt(x.hero, 'strength', 3); } });
  tonic({ id: 't_clarity', name: 'Clarity Draught', rarity: 'common', text: 'Draw 3 cards.', use(x) { x.draw(3); } });
  tonic({ id: 't_ghost', name: 'Ghost Vial', rarity: 'uncommon', target: 'empty:20', text: 'Teleport to any empty tile.', use(x, o) { x.moveHero(o.p, { leap: true }); } });
  tonic({ id: 't_wilt', name: 'Wilting Powder', rarity: 'common', text: 'Every enemy becomes Weak 2.', use(x) { for (const u of x.foes()) x.apply(u, 'weak', 2); } });
  tonic({ id: 't_reveal', name: 'Revealing Dust', rarity: 'common', text: 'Every enemy becomes Exposed 2.', use(x) { for (const u of x.foes()) x.apply(u, 'exposed', 2); } });
  tonic({ id: 't_anchor', name: 'Anchor Draught', rarity: 'uncommon', text: 'Gain 8 block. You cannot be moved for 3 turns.', use(x) { x.block(8); x.addSt(x.hero, 'anchored', 3); } });
  tonic({ id: 't_gale', name: 'Gale Bottle', rarity: 'uncommon', text: 'Push every enemy within 2 tiles 2 away from you.', use(x) { const t = x.foesWithin(2); if (!t.length) x.log('The gale finds no one.'); for (const u of t) x.push(u, 2); } });

  // ======================= THE CHRONICLE =======================
  HS.LORE = [
    { id: 'l1', title: 'The Shattering', text: 'Before the Shattering there was one land, and it had a name that nobody remembers. When it broke, the pieces began to fall into the dark beneath the world. They would have fallen forever, if one woman had not caught them.' },
    { id: 'l2', title: 'The First Warden', text: 'Ilsa Varn walked down into the Hollow with a lantern and came back with a light that would not go out. She set it at the center of the falling world, and called it the Keystone. Every island that could still see its light stopped falling.' },
    { id: 'l3', title: 'The Spans', text: 'The Spans were never built. They grew. Living stone reaches toward the Keystone\'s light the way a plant reaches for the sun, and where two islands both reach, a bridge forms between them. When the light weakens, the stone forgets how to hold.' },
    { id: 'l4', title: 'The Order', text: 'Ilsa chose three companions to keep the Spans: one with a shield, one with a hook, one with a blade. They became the first Wardens. Their oath was short. Hold the line. Mind the edge. Keep the light.' },
    { id: 'l5', title: 'The Hollow', text: 'Nothing that falls into the Hollow comes back. Some say it is empty. Some say it is hungry. A few of the old lamplighters say it is neither, and that if you listen at the edge on a still night, you can hear it grieving.' },
    { id: 'l6', title: 'The Toll', text: 'Warden Adric held the Toll Gate for forty years. When the outer spans began to fray, he began charging travellers to cross, first in coin and then in other things. He told himself it paid for repairs. Nobody remembers when he stopped being a Warden.' },
    { id: 'l7', title: 'The Pyre', text: 'The Pyre Cult believes the Keystone burns low because nobody feeds it. They have been feeding it: lamps, books, bridges, and lately each other. The arches of the old city are black with their devotion.' },
    { id: 'l8', title: 'The Maw', text: 'The Maw is older than the Spans. It eats what the Keystone made. For a thousand years the light kept it deep. Now it rises in the dark under the Cinder Arches, and the bridges there are full of tooth marks.' },
    { id: 'l9', title: 'The Fray', text: 'The first span to crumble was the farthest one, the bridge to an island nobody lived on anymore. Nobody worried. Then the second went, and the third. The Wardens called it the Fray, as if naming it might slow it down.' },
    { id: 'l10', title: 'A Letter, Unsent', text: '"To whoever comes after me. I have held this light for a thousand years. I do not regret it. But I am so tired, and a world that can only stand while one person burns is not a world. It is a vigil. Perhaps it is time the islands learned to fall, and to catch each other. I. V."' },
    { id: 'l11', title: 'The Keystone\'s Price', text: 'The Keystone is not a stone. It is a heart, carried down into the dark and set burning. It must always be someone\'s heart. That was the part of the story the Order stopped telling.' },
    { id: 'l12', title: 'The New Light', text: 'You set your hand against the Keystone and it takes your light, gently, the way a tired friend takes your arm. Across the world, the spans brighten. Far below, the Hollow sighs and goes quiet. A thousand years is a long time. You hope someone will come for you, too.' },
  ];

  // ======================= EVENTS =======================
  const EV = (HS.EVENTS = {});
  const ev = (d) => { EV[d.id] = d; };
  const hasTonic = (G) => G.tonics.some((t) => t);
  const curses = (G) => G.deck.filter((c) => HS.CARDS[c.id].type === 'curse');

  ev({ id: 'toll_ghost', name: "The Toll-Keeper's Ghost", acts: [1],
    text: () => 'A ghost in a rusted helmet bars the span with a pike. "Toll," it says, in a voice like wind through a keyhole. "Thirty gold, or thirty of something else."',
    choices: (G) => [
      { label: 'Pay 30 gold.', ok: () => (G.gold >= 30 ? '' : 'You need 30 gold.'), pick() { HS.gainGold(G, -30); const t = HS.giveRandomTonic(G); HS.healRun(G, 10); return { text: `The ghost bows and fades. Where it stood you find ${t ? 'a ' + HS.TONICS[t].name : 'nothing but a cold draught'}, and you feel rested: you heal 10.` }; } },
      { label: 'Refuse, and fight its servants.', pick() { return { text: 'The ghost shrieks. Two scavengers climb up from under the span.', fight: { foes: [['scavenger', 5], ['scavenger', 6]], len: 8, hero: 2, place: 'The ghost\'s toll' } }; } },
      { label: 'Slip past it. Lose 7 HP.', pick() { HS.hurtRun(G, 7); return { text: 'Its pike catches your side as you squeeze past. You lose 7 HP, but you are through.' }; } },
    ] });
  ev({ id: 'wounded', name: 'A Wounded Warden', acts: [1, 2],
    text: () => 'A Warden in a cracked breastplate sits against the railing, holding her side. "Too slow," she says. "The span went out from under me. Take my blade. It won\'t do me any good now."',
    choices: (G) => [
      { label: 'Take her blade: gain a random rare card and the curse Dread.', pick() { const c = HS.giveRandomCard(G, 'rare'); HS.addToDeck(G, 'c_dread'); return { text: `You take ${HS.CARDS[c].name}. Her eyes follow you as you go. Dread is added to your deck.` }; } },
      { label: 'Tend her wounds: lose 8 HP. She upgrades 2 random cards.', pick() { HS.hurtRun(G, 8); const n = HS.upgradeRandom(G, 2, null); return { text: `You bind her wounds with your own bandages and lose 8 HP. Grateful, she shows you an old trick or two: ${n} cards are upgraded.` }; } },
      { label: 'Leave her in peace.', pick() { return { text: 'You leave her watching the fog. She does not call after you.' }; } },
    ] });
  ev({ id: 'shrine', name: 'Shrine of the Lamp', acts: [1, 2, 3],
    text: () => 'An old roadside shrine. A lamp still burns in it, though nobody has tended it in years.',
    choices: (G) => [
      { label: 'Pray: heal 25% of your max HP.', pick() { const h = HS.healRun(G, Math.round(G.maxHp * 0.25)); return { text: `Warmth spreads through you. You heal ${h}.` }; } },
      { label: 'Take the lamp: gain a relic and the curse Dread.', pick() { const r = HS.giveRandomRelic(G, 'common'); HS.addToDeck(G, 'c_dread'); return { text: `You lift the lamp. Inside its base is ${r ? HS.RELICS[r].name : 'nothing'}. The flame goes out. Dread is added to your deck.` }; } },
      { label: 'Leave it burning.', pick() { return { text: 'You leave the lamp burning. It seems right.' }; } },
    ] });
  ev({ id: 'crows', name: 'The Crow Market', acts: [1, 2],
    text: () => 'A parliament of crows has set out stolen trinkets along the railing. One of them taps a beak against a shiny thing, and then looks pointedly at your belt.',
    choices: (G) => [
      { label: 'Trade a tonic for a relic.', ok: () => (hasTonic(G) ? '' : 'You have no tonic to trade.'), pick() { const i = G.tonics.findIndex((t) => t); const old = G.tonics[i]; G.tonics[i] = null; const r = HS.giveRandomRelic(G, 'common'); return { text: `The crows take your ${HS.TONICS[old].name} and push ${r ? HS.RELICS[r].name : 'a pebble'} toward you.` }; } },
      { label: 'Buy a secret for 40 gold: a page of the Chronicle and an upgrade.', ok: () => (G.gold >= 40 ? '' : 'You need 40 gold.'), pick() { HS.gainGold(G, -40); const l = HS.giveLore(G); return { text: `The crows lead you to a torn page${l ? ': ' + l.title + '. It is added to the Chronicle' : ''}. Choose a card to upgrade.`, pending: { op: 'upgrade' } }; } },
      { label: 'Shoo them away.', pick() { return { text: 'The crows scatter, complaining loudly.' }; } },
    ] });
  ev({ id: 'whispers', name: 'Whispers from the Fog', acts: [1, 2],
    text: () => 'The fog curls close and begins to speak in a voice you almost recognize. It knows your name. It knows a great many things.',
    choices: (G) => [
      { label: 'Listen: gain a random rare card and the curse Vertigo.', pick() { const c = HS.giveRandomCard(G, 'rare'); HS.addToDeck(G, 'c_vertigo'); return { text: `The fog teaches you ${HS.CARDS[c].name}. When it is done, the edge of the span seems very close. Vertigo is added to your deck.` }; } },
      { label: 'Answer back: lose 6 HP and upgrade a card of your choice.', pick() { HS.hurtRun(G, 6); return { text: 'You shout into the fog until your throat is raw. It flinches. You lose 6 HP. Choose a card to upgrade.', pending: { op: 'upgrade' } }; } },
      { label: 'Cover your ears and walk on.', pick() { return { text: 'You walk until the voice is gone.' }; } },
    ] });
  ev({ id: 'collapsed', name: 'The Collapsed Span', acts: [1, 2, 3],
    text: () => 'The span ahead has broken in the middle. The gap is narrow, but the drop below it goes down forever.',
    choices: (G) => [
      { label: G.hero === 'duelist' ? 'Leap across: lose 3 HP.' : 'Climb across: lose 10 HP.', pick() { const n = G.hero === 'duelist' ? 3 : 10; HS.hurtRun(G, n); return { text: `You make it across, scraped and shaking. You lose ${n} HP.` }; } },
      { label: 'Take the long way round, and fight what lives there.', pick() { return { text: 'The long way round is not empty.', fight: 'normal' }; } },
      { label: 'Throw a tonic across as a counterweight for your rope.', ok: () => (hasTonic(G) ? '' : 'You have no tonic.'), pick() { const i = G.tonics.findIndex((t) => t); G.tonics[i] = null; return { text: 'The bottle wedges in the far railing and holds your line. You cross safely, but the tonic is gone.' }; } },
    ] });
  ev({ id: 'well', name: 'The Hollow Well', acts: [1, 2, 3],
    text: () => 'A well has been cut straight down through the island, into the Hollow itself. Travellers have left offerings on its rim.',
    choices: (G) => [
      { label: 'Throw in 50 gold: raise your max HP by 8.', ok: () => (G.gold >= 50 ? '' : 'You need 50 gold.'), pick() { HS.gainGold(G, -50); G.maxHp += 8; G.hp += 8; return { text: 'The coins fall without a sound. You feel sturdier. Max HP up by 8.' }; } },
      { label: 'Throw in a card: remove a card from your deck.', pick() { return { text: 'Choose a card to give to the Hollow.', pending: { op: 'remove' } }; } },
      { label: 'Drink: heal 15 HP and gain the curse Hollow Whisper.', pick() { const h = HS.healRun(G, 15); HS.addToDeck(G, 'c_hollow'); return { text: `The water is cold and tastes of nothing. You heal ${h}. Something whispers in the back of your mind. Hollow Whisper is added to your deck.` }; } },
    ] });
  ev({ id: 'forge', name: 'The Abandoned Forge', acts: [1, 2, 3],
    text: () => 'A Warden\'s forge, its coals still faintly warm. Tools hang in neat rows, waiting for hands that are not coming back.',
    choices: () => [
      { label: 'Sharpen: upgrade a card.', pick() { return { text: 'Choose a card to upgrade.', pending: { op: 'upgrade' } }; } },
      { label: 'Reforge: transform a card into a random new one.', pick() { return { text: 'Choose a card to reforge.', pending: { op: 'transform' } }; } },
      { label: 'Leave the forge to its ghosts.', pick() { return { text: 'You leave quietly.' }; } },
    ] });
  ev({ id: 'library', name: "The Wardens' Library", acts: [1, 2, 3],
    text: () => 'A reading room built into the underside of the span, shelves of journals swaying gently over the Hollow.',
    choices: (G) => [
      { label: 'Read the journals: find a page of the Chronicle and choose a card.', pick() { const l = HS.giveLore(G); return { text: `${l ? `You find a page titled "${l.title}". It is added to the Chronicle. ` : 'You have read everything here before. '}Among the margins are notes on technique. Choose one.`, pending: { op: 'choose', cards: HS.rollCards(G, 3, 'elite') } }; } },
      { label: 'Rest among the books: heal 12 HP.', pick() { const h = HS.healRun(G, 12); return { text: `You sleep for an hour with a book on your chest. You heal ${h}.` }; } },
    ] });
  ev({ id: 'mirror', name: 'The Mirror Pool', acts: [2, 3],
    text: () => 'A still pool of black water. Your reflection in it holds the same cards you do, and smiles.',
    choices: (G) => [
      { label: 'Reach in: duplicate a card. Lose 5 max HP.', ok: () => (G.maxHp > 10 ? '' : 'You are too weak.'), pick() { G.maxHp -= 5; G.hp = Math.min(G.hp, G.maxHp); return { text: 'The water is colder than ice. You lose 5 max HP. Choose a card to copy.', pending: { op: 'duplicate' } }; } },
      { label: 'Look away.', pick() { return { text: 'When you look back, the pool is just a pool.' }; } },
    ] });
  ev({ id: 'pilgrim', name: 'The Ember Pilgrim', acts: [2],
    text: () => 'A pilgrim of the Pyre sits beside a small fire, humming. "Fire is a gift," he says. "Would you like some?"',
    choices: (G) => [
      { label: 'Accept his gift: gain Ember Stone, lose 6 HP.', ok: () => (G.relics.some((r) => r.id === 'r_emberstone') ? 'You already carry one.' : ''), pick() { HS.hurtRun(G, 6); HS.gainRelic(G, 'r_emberstone'); return { text: 'He presses a hot stone into your hand. It burns. You lose 6 HP and gain the Ember Stone.' }; } },
      { label: 'Trade a tonic for a card he knows.', ok: () => (hasTonic(G) ? '' : 'You have no tonic.'), pick() { const i = G.tonics.findIndex((t) => t); G.tonics[i] = null; const c = HS.giveRandomCard(G, 'uncommon'); return { text: `He drinks your tonic in one swallow and teaches you ${HS.CARDS[c].name}.` }; } },
      { label: 'Decline politely.', pick() { return { text: '"Another time," he says, still humming.' }; } },
    ] });
  ev({ id: 'teeth', name: 'The Bridge of Teeth', acts: [2, 3],
    text: () => 'The stones of this span are shaped like teeth, and they are moving. A mouth in the railing says, "Feed me, and pass."',
    choices: () => [
      { label: 'Feed it a card: remove a card, gain 30 gold.', pick() { return { text: 'Choose a card to feed it.', pending: { op: 'remove', gold: 30 } }; } },
      { label: 'Feed it blood: lose 12 HP, gain a relic.', pick(G) { HS.hurtRun(G, 12); const r = HS.giveRandomRelic(G, 'uncommon'); return { text: `It drinks. You lose 12 HP. When it is done, it spits out ${r ? HS.RELICS[r].name : 'a broken tooth'}.` }; } },
      { label: 'Walk on without feeding it: lose 5 HP.', pick(G) { HS.hurtRun(G, 5); return { text: 'It bites your ankle as you pass. You lose 5 HP.' }; } },
    ] });
  ev({ id: 'fallen', name: 'Echoes of the Fallen', acts: [1, 2, 3], req: (G) => !!(HS.profile && HS.profile.lastDeck && HS.profile.lastDeck.hero === G.hero && HS.profile.lastDeck.cards.length),
    text: () => 'You find the remains of someone who walked this way before you, and fell. Their pack is still here. With a chill, you recognize it. It is yours, from another life.',
    choices: (G) => [
      { label: 'Take a card from the pack.', pick() { const pool = HS.profile.lastDeck.cards.filter((id) => HS.CARDS[id] && ['basic', 'special'].indexOf(HS.CARDS[id].rarity) < 0); const ids = HS.shuffle(G.rng, pool.slice()).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3); if (!ids.length) return { text: 'The pack holds only the basics. You leave it.' }; return { text: 'Choose one of the cards your other self carried.', pending: { op: 'choose', cards: ids.map((id) => ({ id, up: true })) } }; } },
      { label: 'Bury them: heal 10 HP.', pick() { const h = HS.healRun(G, 10); return { text: `You lay your other self to rest at the edge of the span. You heal ${h}.` }; } },
    ] });
  const RIDDLES = [
    ['I have a mouth but never eat, and a bed but never sleep. What am I?', 'A river', ['A grave', 'A bell']],
    ['The more of me you take, the more of me you leave behind. What am I?', 'Footsteps', ['Breaths', 'Years']],
    ['I can fill a room, but I take up no space. What am I?', 'Light', ['Smoke', 'Sound']],
    ['Say my name and I am broken. What am I?', 'Silence', ['A promise', 'A spell']],
    ['I am always ahead of you, and I can never be seen. What am I?', 'The future', ['Your shadow', 'The wind']],
    ['What has keys but opens no lock?', 'A piano', ['A map', 'A jailer']],
  ];
  ev({ id: 'riddle', name: "The Lantern Keeper's Riddle", acts: [1, 2, 3],
    setup: (G) => { const r = HS.rint(G.rng, 0, RIDDLES.length - 1); const opts = HS.shuffle(G.rng, [RIDDLES[r][1]].concat(RIDDLES[r][2])); return { r, opts }; },
    text: (G, d) => `An old lantern keeper blocks the way, smiling. "Answer my riddle and I will make it worth your while. Answer wrong, and I will take something for my trouble." ${RIDDLES[d.r][0]}`,
    choices: (G, d) => d.opts.map((a) => ({ label: `"${a}."`, pick() {
      if (a === RIDDLES[d.r][1]) { const r = HS.giveRandomRelic(G, 'common'); if (!r) HS.gainGold(G, 60); return { text: `"Well answered!" The keeper hands you ${r ? HS.RELICS[r].name : '60 gold'}.` }; }
      HS.hurtRun(G, 5); return { text: `"No," says the keeper, and raps your knuckles with the lantern. You lose 5 HP. The answer was ${RIDDLES[d.r][1].toLowerCase()}.` };
    } })) });
  ev({ id: 'cache', name: "A Smuggler's Cache", acts: [1, 2],
    text: () => 'A loose stone in the railing. Behind it: a cloth bundle, and a scratched warning that says MINE.',
    choices: (G) => [
      { label: 'Take it: gain 40 gold and a tonic, then face its owner.', pick() { HS.gainGold(G, 40); HS.giveRandomTonic(G); return { text: 'You take the bundle: 40 gold and a tonic. Its owner is not far away.', fight: { foes: [['scavenger', 5]], len: 7, hero: 2, place: 'The smuggler returns' } }; } },
      { label: 'Leave it.', pick() { return { text: 'You put the stone back. Somebody else\'s problem.' }; } },
    ] });
  ev({ id: 'bell', name: 'The Bell Tower', acts: [3],
    text: () => 'A bell tower rises from the span, its great bell cracked. A rope hangs down within reach.',
    choices: (G) => [
      { label: 'Ring it: gain Tolling Bell and the curse Dread.', ok: () => (G.relics.some((r) => r.id === 'r_bell') ? 'You already carry its twin.' : ''), pick() { HS.gainRelic(G, 'r_bell'); HS.addToDeck(G, 'c_dread'); return { text: 'The bell rings once, terribly. Something in the dark hears it. You gain the Tolling Bell, and Dread is added to your deck.' }; } },
      { label: 'Climb up and rest: heal 15 HP.', pick() { const h = HS.healRun(G, 15); return { text: `From the top you can see the Keystone, very close. You rest and heal ${h}.` }; } },
    ] });
  ev({ id: 'traveller', name: 'A Kind Traveller', acts: [1, 2, 3],
    text: () => 'A traveller with a cooking pot waves you over. "There\'s enough for two," she says. "There always is, if you stretch it."',
    choices: (G) => [
      { label: 'Share her meal: heal 20 HP.', pick() { const h = HS.healRun(G, 20); return { text: `It is the best stew you have had in a year. You heal ${h}.` }; } },
      { label: 'Ask her to lift a curse.', ok: () => (curses(G).length ? '' : 'You carry no curse.'), pick() { return { text: 'She hums a lullaby over your pack. Choose a curse to lift.', pending: { op: 'remove', filter: 'curse' } }; } },
    ] });
})(HS);

if (typeof module !== 'undefined') module.exports = HS;
