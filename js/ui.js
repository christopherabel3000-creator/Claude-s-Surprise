// Hollowspan: every screen. Built for VoiceOver and other screen readers first: each tile and card is one
// swipe stop with a full spoken description, results are read from a focused news line, and every target
// button says what will happen before you commit.
'use strict';

(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const app = $('#app');
  const live = $('#live');
  const P = HS.loadProfile();
  HS.Audio.on = P.settings.sound;
  HS.Audio.vol = P.settings.volume;
  let G = HS.loadRun();
  const UI = { mode: 'title', view: null, sel: null, news: '', focus: null, lastLog: 0, prep: null, endNews: '', rewardInfo: '', screenKey: '' };

  // ---------- helpers ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function say(t) { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 60); }
  function save() { if (G && G.screen !== 'over') HS.save(G); }
  function sfx(n) { HS.Audio.play(n); }
  function btn(act, label, o) {
    o = o || {};
    let data = '';
    for (const k in o.data || {}) data += ` data-${k}="${esc(o.data[k])}"`;
    const fk = o.fk || act + Object.values(o.data || {}).join('-');
    return `<button type="button" class="${o.cls || ''}" data-act="${act}"${data} data-fk="${esc(fk)}"${o.aria ? ` aria-label="${esc(o.aria)}"` : ''}${o.disabled ? ' aria-disabled="true"' : ''}${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ''}>${o.html ? label : esc(label)}</button>`;
  }
  const li = (s) => `<li>${s}</li>`;
  const heroName = () => HS.HEROES[G.hero].name;
  const heroMid = () => HS.HEROES[G.hero].name.replace(/^The /, 'the ');
  function runBar() {
    const tonics = G.tonics.filter((t) => t).map((t) => HS.TONICS[t].name);
    return `<p class="runbar">${esc(HS.HEROES[G.hero].short)}. ${G.hp} of ${G.maxHp} HP. ${G.gold} gold. Deck of ${G.deck.length} cards. ${HS.plural(G.relics.length, 'relic')}.${tonics.length ? ' Tonics: ' + esc(tonics.join(', ')) + '.' : ''}</p>`;
  }
  function navRow(extra) {
    return `<div class="row nav">${btn('deck', `Deck (${G.deck.length})`)}${btn('relics', `Relics (${G.relics.length})`)}${btn('tonics', 'Tonics')}${extra || ''}${btn('menu', 'Menu')}</div>`;
  }
  function cardInfo(c, x) {
    const d = HS.CARDS[c.id];
    const name = d.name + (c.up ? '+' : '');
    let cost;
    if (d.unplayable) cost = 'Unplayable';
    else if (x) { const k = x.cost(c); cost = k === 'X' ? 'X energy' : `${k} energy`; } else cost = HS.costText(d, c.up);
    const type = HS.typeName[d.type];
    const text = HS.cardText(d, c.up, x || null, c);
    return { name, cost, type, text, rarity: d.rarity, d };
  }
  function cardSpoken(c, x, extra) {
    const k = cardInfo(c, x);
    const r = ['common', 'uncommon', 'rare'].indexOf(k.rarity) >= 0 ? `, ${k.rarity}` : '';
    return d2s(`${k.name}. ${k.d.unplayable ? '' : k.cost + '. '}${k.type}${extra ? r : ''}. ${k.text}`);
  }
  const d2s = (s) => s.replace(/\.\./g, '.').replace(/\s+/g, ' ').trim();
  function cardFace(c, x) {
    const k = cardInfo(c, x);
    return `<span class="c-top"><span class="c-name">${esc(k.name)}</span><span class="c-cost">${esc(k.d.unplayable ? '-' : k.cost.replace(' energy', ''))}</span></span><span class="c-type">${esc(k.type)}${['common', 'uncommon', 'rare'].indexOf(k.rarity) >= 0 ? ' · ' + k.rarity : ''}</span><span class="c-text">${esc(k.text)}</span>`;
  }
  const typeCls = (id) => 't-' + HS.CARDS[id].type;

  // ---------- rendering and focus ----------
  const SCREENS = {};
  function render() {
    document.body.classList.toggle('large', P.settings.size === 'large');
    const active = document.activeElement;
    const prevFk = active && active.dataset ? active.dataset.fk : null;
    let html, key;
    if (UI.view) { html = renderView(); key = 'view:' + UI.view.name; }
    else if (UI.mode === 'title') { html = renderTitle(); key = 'title'; }
    else if (UI.mode === 'newrun') { html = renderNewRun(); key = 'newrun:' + (UI.prep && UI.prep.hero ? 'prep' : 'pick'); }
    else if (G.pending) { html = renderPicker(); key = 'picker'; }
    else { html = SCREENS[G.screen](); key = 'game:' + G.screen + (G.screen === 'battle' ? (UI.sel ? ':sel' : '') : ''); }
    app.innerHTML = html;
    let fk = UI.focus;
    UI.focus = null;
    if (!fk && key === UI.screenKey && prevFk) fk = prevFk;
    UI.screenKey = key;
    let el = fk ? app.querySelector(`[data-fk="${CSS.escape(fk)}"]`) : null;
    if (!el) el = app.querySelector('h1');
    if (el) {
      if (!el.matches('button, a, input, select, textarea') && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus();
    }
  }
  function go(focus) { UI.focus = focus || null; save(); render(); }
  function openView(name, extra) {
    const a = document.activeElement;
    UI.view = Object.assign({ name, from: a && a.dataset ? a.dataset.fk : null }, extra || {});
    render();
  }
  function closeView() { const f = UI.view && UI.view.from; UI.view = null; UI.focus = f; render(); }

  // ---------- title ----------
  function renderTitle() {
    const found = HS.LORE.filter((l) => P.lore[l.id]).length;
    const art = '<div class="art" aria-hidden="true">' + [0, 1, 1, 0, 1, 2, 1, 1, 0].map((k) => `<span class="a${k}"></span>`).join('') + '</div>';
    let s = `<main class="title">${art}<h1 tabindex="-1">Hollowspan</h1>
      <p class="tag">A tactical card game fought on a single line of tiles, at the edge of a falling world.</p>`;
    s += '<div class="col">';
    if (G && G.screen !== 'over') s += btn('continue', `Continue: ${HS.HEROES[G.hero].name}, act ${G.act}, ${G.hp} of ${G.maxHp} HP`, { cls: 'primary' });
    s += btn('newrun', 'New journey', { cls: G ? '' : 'primary' });
    s += btn('help', 'How to play');
    s += btn('chronicle', `The Chronicle (${found} of ${HS.LORE.length} pages)`);
    s += btn('codex', 'Compendium');
    s += btn('records', 'Records');
    s += btn('settings', 'Settings');
    s += '</div><p class="fine">Version ' + HS.VERSION + '. A playbyear game.</p></main>';
    return s;
  }

  // ---------- choosing a hero ----------
  function renderNewRun() {
    const p = UI.prep;
    if (!p.hero) {
      let s = '<main><h1 tabindex="-1">Choose your hero</h1><p>All three fight on the same line of tiles, in very different ways.</p>';
      for (const id of HS.HERO_ORDER) {
        const H = HS.HEROES[id];
        const R = HS.RELICS[H.relic];
        const rec = P.heroes[id];
        const counts = {};
        H.deck.forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
        const deck = Object.keys(counts).map((c) => `${counts[c] > 1 ? counts[c] + ' ' : ''}${HS.CARDS[c].name}`).join(', ');
        s += `<section class="hero-card"><h2>${esc(H.name)}</h2><p class="style">${esc(H.style)}</p><p>${esc(H.blurb)}</p>
          <p>${H.hp} HP. Starting relic: ${esc(R.name)}. ${esc(R.text)}</p><p>Starting deck: ${esc(deck)}.</p>
          <p class="fine">${rec.runs ? `${HS.plural(rec.runs, 'journey')}, ${rec.wins} won.` : 'Not yet played.'}${rec.maxDepth ? ` Depths unlocked up to ${rec.maxDepth}.` : ''}</p>
          ${btn('pickhero', `Choose ${H.name}`, { data: { h: id }, cls: 'primary' })}</section>`;
      }
      s += `<div class="row">${btn('totitle', 'Back to title')}</div></main>`;
      return s;
    }
    const H = HS.HEROES[p.hero];
    const max = P.heroes[p.hero].maxDepth;
    let s = `<main><h1 tabindex="-1">${esc(H.name)}</h1><p>${esc(H.style)}</p><h2>Depth</h2><p>Depth adds challenge. Win a journey at your highest depth to unlock the next one. Each depth keeps the rules of the ones below it.</p><ul class="list">`;
    for (const r of HS.depthRules) if (r.d <= max) s += li(btn('depth', `${r.name}: ${r.text}`, { data: { d: r.d }, pressed: p.depth === r.d }));
    s += '</ul>';
    if (p.depth > 0) s += `<p>Rules in play: ${esc(HS.depthSummary(p.depth).join(' '))}</p>`;
    s += `<h2>Seed</h2><p>Optional. Two journeys with the same seed have the same maps, battles and rewards, so you can share a challenge with a friend.</p>
      <label class="field" for="seed">Seed <input id="seed" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(p.seed)}"></label>
      <div class="row">${btn('daily', "Use today's seed")}</div>
      <div class="row">${btn('begin', 'Begin the journey', { cls: 'primary' })}${btn('unpick', 'Choose a different hero')}</div></main>`;
    return s;
  }

  // ---------- act intro ----------
  SCREENS.act = function () {
    const A = HS.ACTS[G.act];
    let s = `<main><h1 tabindex="-1">Act ${G.act}: ${esc(A.name)}</h1>`;
    if (G.act === 1) s += `<p>${esc(HS.HEROES[G.hero].intro)}</p>`;
    else s += `<p>You rest before going on. You are at ${G.hp} of ${G.maxHp} HP.</p>`;
    s += `<p>${esc(A.intro)}</p>`;
    if (G.act === 1 && P.runs === 0) {
      s += `<h2>Before you set out</h2><ul class="list tips">
        <li>Battles happen on a single line of tiles. You stand on one tile; enemies stand on others. Tile 1 is the far left.</li>
        <li>Each turn you get 3 energy, 5 cards, and one free step of 1 tile. Cards say how far they reach: Adjacent means the tile right next to you.</li>
        <li>Every enemy shows its next move. The Incoming number tells you how much damage you will take if you end your turn now. Move, block or push enemies to bring it down.</li>
        <li>Pushing an enemy into a wall or another unit deals impact damage. Pushing it off the end of the span drops it into the Hollow for good.</li>
        <li>Swipe through the tiles under The span to hear where everything is. Select an enemy to hear everything about it.</li>
      </ul><p>The full rules are under Menu, How to play.</p>`;
    }
    s += `<div class="row">${btn('setout', 'Set out', { cls: 'primary' })}${btn('menu', 'Menu')}</div></main>`;
    return s;
  };

  // ---------- map ----------
  function nextTypes(f, n) {
    if (f + 1 > HS.FLOORS) return '';
    const t = n.next.map((i) => HS.TYPES[HS.nodeAt(G, f + 1, i).type].name);
    const u = t.filter((v, i) => t.indexOf(v) === i);
    return u.length ? ` Then ${HS.listWords(u).replace(' and ', ' or ')}.` : '';
  }
  SCREENS.map = function () {
    const ch = HS.mapChoices(G);
    const f = ch[0].f;
    const where = f === HS.FLOORS ? 'Only the boss lies ahead.' : `Floor ${f + 1} of ${HS.FLOORS + 1}. Where next?`;
    let s = `<main><h1 tabindex="-1">Act ${G.act}: ${esc(HS.ACTS[G.act].name)}</h1>${runBar()}<p>${where}</p><ul class="list choices">`;
    ch.forEach((c, k) => {
      const T = HS.TYPES[c.node.type];
      const label = `${T.name}.${c.node.type === 'boss' ? ' ' + T.desc : ''}${nextTypes(c.f, c.node)}`;
      s += li(btn('go', label, { data: { f: c.f, i: c.i }, fk: 'go' + k, cls: 'node n-' + c.node.type }));
    });
    s += '</ul>' + navRow(btn('fullmap', 'Full map')) + '</main>';
    return s;
  };

  // ---------- battle ----------
  const X = () => new HS.Combat(G);
  const featName = { might: 'a rune of might', ward: 'a ward rune', spikes: 'spikes' };
  const featLong = { might: 'a rune of might: attacks from this tile deal 3 more damage', ward: 'a ward rune: whoever starts a turn here gains 5 block', spikes: 'spikes: entering this tile deals 4 damage' };
  function endsText(S) {
    const L = S.ends.L === 'void' ? 'the Hollow' : 'a wall', R = S.ends.R === 'void' ? 'the Hollow' : 'a wall';
    if (L === R) return L === 'a wall' ? 'Walls close both ends.' : 'The Hollow lies beyond both ends.';
    return `Left end: ${L}. Right end: ${R}.`;
  }
  function statusText(u) {
    const out = [];
    for (const k of Object.keys(u.st)) { if (HS.POWERS[k] && u.kind === 'hero') continue; if (k === 'flex') continue; out.push(`${HS.statusName(k)} ${u.st[k]}`); }
    return out.join(', ');
  }
  function powersText(u) { return Object.keys(u.st).filter((k) => HS.POWERS[k]).map((k) => `${HS.POWERS[k].name}${u.st[k] > 1 ? ' ' + u.st[k] : ''}`).join(', '); }
  function fcText(fc) { if (!fc) return ''; if (fc.dead) return `Incoming: ${fc.loss}. That would kill you!`; return fc.loss ? `Incoming: ${fc.loss}.` : 'Incoming: none.'; }
  function threat(fc, e) {
    if (!fc) return '';
    const f = fc.per[e.uid];
    if (f && f.loss > 0) return `Will hit you for ${f.loss}${f.blocked ? ` after ${f.blocked} block` : ''}.`;
    if (f && f.blocked > 0) return 'Your block will stop it.';
    if (f && f.others.length) return `Will hit ${HS.listWords(f.others)}.`;
    const mine = fc.entries.filter((l) => l.a === e.uid).map((l) => l.t).join(' ');
    if (/can't reach|out of range|hits nothing|misses/.test(mine)) return "Won't reach you.";
    return '';
  }
  function featureText(x, p) {
    const t = x.S.tiles[p];
    const out = [];
    if (t.fire) out.push(`On fire for ${HS.plural(t.fire, 'more round')}.`);
    if (t.feat) out.push(`${HS.cap(featName[t.feat])} here.`);
    if (t.trap) out.push('Your snare is hidden here.');
    return out.join(' ');
  }
  function shortName(u) { if (u.kind === 'hero') return 'You'; const base = HS.ENEMIES[u.id].name.replace(/^The /, '').split(' '); const w = base[base.length - 1]; return (w.length > 7 ? w.slice(0, 6) + '.' : w) + (u.letter ? ' ' + u.letter : ''); }
  const GLYPH = { melee: '⚔', reach: '⚔', charge: '⚔', shot: '➶', pierce: '➶', hook: '↩', lob: '◎', smash: '◎', block: '⛨', buff: '▲', debuff: '▼', summon: '✚', heal: '♥', special: '✦', move: '↔', stunned: 'z' };
  function tileSpoken(x, p, fc) {
    const S = x.S, h = x.hero, t = S.tiles[p];
    const u = x.at(p);
    let s = `Tile ${p + 1}${p === h.pos ? '' : ', ' + x.rel(p)}: `;
    if (!u) s += t.void ? 'a gap into the Hollow' : 'empty';
    else if (u === h) {
      const sts = statusText(h);
      s += `you. ${G.hp} of ${G.maxHp} HP${h.block ? `, ${h.block} block` : ''}${sts ? '. ' + sts : ''}`;
    } else {
      const sts = statusText(u);
      s += `${u.name}${t.void ? ', hovering over a gap' : ''}. ${u.hp} of ${u.maxHp} HP${u.block ? `, ${u.block} block` : ''}${sts ? '. ' + sts : ''}. ${x.intentText(u)} ${threat(fc, u)}`;
    }
    const f = !t.void ? featureText(x, p) : '';
    if (f) s += `. ${f}`;
    if (p === 0) s += `. Left end, ${S.ends.L === 'void' ? 'the Hollow beyond' : 'a wall beyond'}`;
    if (p === S.len - 1) s += `. Right end, ${S.ends.R === 'void' ? 'the Hollow beyond' : 'a wall beyond'}`;
    return d2s(s + '.');
  }
  function tileFace(x, p) {
    const S = x.S, t = S.tiles[p], u = x.at(p);
    let unit = '', hp = '', it = '';
    if (u) {
      unit = shortName(u);
      hp = u === x.hero ? `${G.hp}` : `${u.hp}`;
      if (u.kind === 'enemy' && u.intent) { const m = u.intent.key ? x.def(u).moves[u.intent.key] : null; const dm = m && (u.intent.dmg || m.dmgFn) ? x.intentDmg(u) : ''; it = (HS.st(u, 'stunned') ? 'z' : GLYPH[u.intent.kind] || '') + (dm || ''); }
    }
    const feat = t.void ? '' : (t.fire ? '🔥' : '') + (t.feat === 'might' ? '✧' : t.feat === 'ward' ? '⛨' : t.feat === 'spikes' ? '▴' : '') + (t.trap ? '⌖' : '');
    return `<span class="tn">${p + 1}</span><span class="tu">${esc(unit)}</span><span class="th">${esc(hp)}</span><span class="ti">${esc(it)}${feat}</span>`;
  }
  function frayWarning(x) {
    const f = x.S.fray;
    if (!f) return '';
    if (x.S.turn >= f.next) { const p = x.frayTile(); return p === null ? '' : `The span frays at the end of this round: tile ${p + 1} will crumble.`; }
    return `The span frays every ${f.every} rounds. Next in ${f.next - x.S.turn + 1} rounds.`;
  }
  function battleIntro(x) {
    const S = x.S;
    const foes = x.foes().map((e) => `${e.name} on tile ${e.pos + 1}, ${x.rel(e.pos)}`);
    const gaps = []; const feats = [];
    for (let p = 0; p < S.len; p++) { if (S.tiles[p].void) gaps.push(p + 1); else if (S.tiles[p].feat) feats.push(`tile ${p + 1} has ${featLong[S.tiles[p].feat]}`); }
    let s = `${S.place}. ${S.len} tiles. ${endsText(S)} You stand on tile ${x.hero.pos + 1}. ${foes.join('. ')}.`;
    if (gaps.length) s += ` Gap at tile ${HS.listWords(gaps.map(String))}.`;
    if (feats.length) s += ' ' + HS.cap(feats.join('. ')) + '.';
    const fw = frayWarning(x);
    if (fw) s += ' ' + fw;
    s += ` ${fcText(HS.forecast(G))}`;
    return d2s(s);
  }
  function newEntries() {
    const S = G.combat;
    const out = S.log.filter((e) => e.i > UI.lastLog);
    if (S.log.length) UI.lastLog = S.log[S.log.length - 1].i;
    return out;
  }
  function trimLog() { const S = G.combat; if (S && S.log.length > 240) S.log.splice(0, S.log.length - 160); }
  function playSfx(es) {
    const names = [];
    for (const e of es) if (e.sfx && names.indexOf(e.sfx) < 0) names.push(e.sfx);
    names.slice(0, 4).forEach((n, k) => setTimeout(() => sfx(n), k * 120));
  }
  function linesOf(es) { const full = P.settings.detail === 'full'; return es.filter((e) => (full || !e.minor) && !e.mark).map((e) => e.t); }
  function startBattleUI() {
    UI.sel = null;
    const S = G.combat;
    UI.lastLog = S.log.length ? S.log[S.log.length - 1].i : 0;
    if (S.kind === 'boss') sfx('boss');
    UI.news = battleIntro(X());
    UI.focus = 'news';
  }
  function finishBattle(text) {
    const S = G.combat;
    const won = S.phase === 'won';
    UI.endNews = text;
    HS.endBattle(G);
    UI.sel = null;
    if (won && G.screen === 'reward') {
      const r = G.reward;
      const parts = [];
      const gold = HS.takeGold(G);
      if (gold) parts.push(`You gain ${gold} gold.`);
      if (r.relic && HS.takeRelic(G)) parts.push(`You gain a relic: ${HS.RELICS[r.relic].name}. ${HS.RELICS[r.relic].text}`);
      UI.rewardInfo = parts.concat(r.notes || []).join(' ');
      setTimeout(() => sfx('gold'), 500);
    }
    go(null);
  }
  function afterAction(prefix) {
    const S = G.combat;
    const es = newEntries();
    playSfx(es);
    const lines = linesOf(es);
    const text = d2s((prefix ? prefix + ' ' : '') + lines.join(' '));
    if (S.phase !== 'player') return finishBattle(text);
    trimLog();
    UI.news = d2s(`${text} Energy ${S.energy}. ${fcText(HS.forecast(G))}`);
    go('news');
  }
  SCREENS.battle = function () {
    const x = X();
    const S = x.S, h = x.hero;
    const fc = HS.forecast(G);
    let s = `<main class="battle"><h1 tabindex="-1" class="bh">Turn ${S.turn}. ${esc(S.place)}</h1>`;
    s += `<p id="news" class="news" tabindex="-1" data-fk="news">${esc(UI.news)}</p>`;
    s += `<p class="vitals" aria-hidden="true"><span>♥ ${G.hp}/${G.maxHp}</span><span>⛨ ${h.block}</span><span>⚡ ${S.energy}</span>${S.mom ? `<span>➤ ${HS.st(h, 'momentum')}</span>` : ''}<span class="inc">Incoming ${fc ? fc.loss : 0}${fc && fc.dead ? '!' : ''}</span></p>`;
    if (UI.sel) s += renderTargets(x);
    else s += renderHand(x, fc);
    // the span
    s += `<section aria-labelledby="span-h"><h2 id="span-h">The span</h2><p class="fine">${esc(endsText(S))} ${esc(frayWarning(x))}</p><ol class="span">`;
    for (let p = 0; p < S.len; p++) {
      const u = x.at(p);
      const t = S.tiles[p];
      const cls = ['tile', t.void ? 'void' : '', t.fire ? 'fire' : '', u === h ? 'me' : u ? 'foe' : ''].join(' ');
      s += `<li>${btn('tile', tileFace(x, p), { html: true, data: { p }, fk: 't' + p, aria: tileSpoken(x, p, fc), cls })}</li>`;
    }
    s += '</ol></section>';
    // you
    const sts = statusText(h), pw = powersText(h);
    const steps = x.stepsMax() - S.stepsUsed;
    s += `<section aria-labelledby="you-h"><h2 id="you-h">You</h2><p>${esc(heroName())} on tile ${h.pos + 1}. ${G.hp} of ${G.maxHp} HP. Block ${h.block}. Energy ${S.energy}.${S.mom ? ` Momentum ${HS.st(h, 'momentum')}.` : ''} ${steps > 0 && !x.stepBlock() ? `Free step ready${x.stepRange() > 1 ? `, up to ${x.stepRange()} tiles` : ''}.` : 'Free step used.'}</p>`;
    if (sts) s += `<p>Statuses: ${esc(sts)}.</p>`;
    if (pw) s += `<p>Powers: ${esc(pw)}.</p>`;
    s += '</section>';
    s += `<section aria-labelledby="more-h"><h2 id="more-h">Piles and more</h2><div class="row">${btn('pile', `Draw pile, ${S.draw.length}`, { data: { w: 'draw' } })}${btn('pile', `Discard pile, ${S.discard.length}`, { data: { w: 'discard' } })}${btn('pile', `Exhausted, ${S.exhaust.length}`, { data: { w: 'exhaust' } })}${btn('blog', 'Battle log')}${btn('relics', 'Relics')}${btn('menu', 'Menu')}</div></section>`;
    return s + '</main>';
  };
  function renderHand(x, fc) {
    const S = x.S;
    let s = `<section aria-labelledby="hand-h"><h2 id="hand-h">Hand: ${HS.plural(S.hand.length, 'card')}, ${S.energy} energy</h2><ul class="hand">`;
    S.hand.forEach((c, i) => {
      const ok = x.playable(i);
      const aria = cardSpoken(c, x) + (ok.ok ? '' : ` Can't play: ${ok.why}`);
      s += li(btn('card', cardFace(c, x), { html: true, data: { i }, fk: 'c' + i, aria, disabled: !ok.ok, cls: 'card ' + typeCls(c.id) + (ok.ok ? '' : ' off') }));
    });
    if (!S.hand.length) s += '<li class="fine">Your hand is empty.</li>';
    s += '</ul><div class="row acts">';
    const steps = x.stepTargets();
    for (const p of steps) {
      const pv = HS.preview(G, (y) => y.step(p));
      const f2 = HS.forecast(pv.G);
      const hop = x.S.tiles[x.hero.pos + Math.sign(p - x.hero.pos)].void;
      s += btn('step', `${hop ? 'Leap the gap' : 'Step'} ${p < x.hero.pos ? 'left' : 'right'} to tile ${p + 1}. ${fcText(f2)}`, { data: { p }, fk: 'step' + p, cls: 'step' });
    }
    if (!steps.length && x.stepBlock() && x.stepBlock() !== 'You have already stepped this turn.') s += `<p class="fine">${esc(x.stepBlock())}</p>`;
    G.tonics.forEach((t, k) => { if (t) { const T = HS.TONICS[t]; s += btn('tonic', `Tonic: ${T.name}. ${T.text}`, { data: { s: k }, fk: 'tonic' + k, cls: 'tonic' }); } });
    s += btn('end', `End turn. ${fcText(fc)}`, { cls: 'end primary', fk: 'end' });
    return s + '</div></section>';
  }
  function optionLabel(x, mode, o) {
    const u = o.u ? x.unit(o.u) : null;
    const [kind] = String(mode).split(':');
    if (kind === 'dir') {
      const who = x.unitsInDir(x.hero.pos, o.d, 99).filter((v) => v.kind === 'enemy').map((v) => v.name);
      return `${o.d < 0 ? 'Left' : 'Right'}${who.length ? ': ' + HS.listWords(who) : ''}`;
    }
    if (kind === 'move' || kind === 'vault' || kind === 'vaultfoe' || kind === 'empty' || (kind === 'tile' && !u)) return `Tile ${o.p + 1}, ${x.rel(o.p)}${kind === 'tile' || kind === 'empty' ? (x.S.tiles[o.p].fire ? ', on fire' : ', empty') : ''}${u && kind.indexOf('vault') === 0 ? `, over ${u.name}` : ''}`;
    if (u) return `${u.name} on tile ${u.pos + 1}, ${x.rel(u.pos)}, ${u.hp} HP`;
    return `Tile ${o.p + 1}`;
  }
  function renderTargets(x) {
    const sel = UI.sel;
    let title, text, opts, mode, run;
    if (sel.kind === 'card') {
      const c = x.S.hand[sel.i];
      const d = HS.CARDS[c.id];
      title = d.name + (c.up ? '+' : '');
      text = HS.cardText(d, c.up, x, c);
      mode = HS.cardTarget(d, c.up);
      opts = x.options(sel.i);
      run = (o) => (y) => y.play(sel.i, o);
    } else {
      const T = HS.TONICS[G.tonics[sel.s]];
      title = T.name; text = T.text; mode = T.target;
      opts = x.tonicOptions(sel.s);
      run = (o) => (y) => y.useTonic(sel.s, o);
    }
    let s = `<section aria-labelledby="pick-h" class="targets"><h2 id="pick-h" tabindex="-1" data-fk="pick">${esc(title)}: choose ${/^(move|vault|empty|tile)/.test(mode) ? 'a tile' : mode === 'dir' ? 'a direction' : 'a target'}</h2><p>${esc(text)}</p><ul class="list">`;
    opts.forEach((o, k) => {
      const pv = HS.preview(G, run(o));
      const f2 = pv.G.combat.phase === 'won' ? null : HS.forecast(pv.G);
      const result = pv.lines.join(' ');
      const ph = pv.G.combat.phase;
      const tail = ph === 'won' ? ' This wins the battle.' : ph === 'lost' ? ' This would kill you.' : f2 ? ' Then ' + fcText(f2).charAt(0).toLowerCase() + fcText(f2).slice(1) : '';
      const label = d2s(`${optionLabel(x, mode, o)}. ${result}${tail}`);
      s += li(btn('opt', label, { data: { k }, fk: 'opt' + k }));
    });
    return s + `</ul><div class="row">${btn('cancel', 'Cancel', { fk: 'cancel' })}</div></section>`;
  }

  // ---------- reward ----------
  SCREENS.reward = function () {
    const r = G.reward;
    let s = `<main><h1 tabindex="-1">${r.kind === 'boss' ? 'The boss falls' : 'Victory'}</h1>`;
    if (UI.endNews) s += `<p class="news">${esc(UI.endNews)}</p>`;
    if (UI.rewardInfo) s += `<p>${esc(UI.rewardInfo)}</p>`;
    s += runBar();
    if (!r.cardDone) {
      s += '<h2>Choose a card for your deck</h2><ul class="list">';
      r.cards.forEach((c, k) => { s += li(btn('rcard', cardFace(c), { html: true, data: { k }, fk: 'rcard' + k, aria: `Take ${cardSpoken(c, null, true)}`, cls: 'card ' + typeCls(c.id) })); });
      s += li(btn('rskip', 'Skip the cards', { fk: 'rskip' })) + '</ul>';
    }
    if (r.tonic && !r.tonicTaken) {
      const T = HS.TONICS[r.tonic];
      s += `<h2>Tonic: ${esc(T.name)}</h2><p>${esc(T.text)}</p><div class="row">`;
      if (G.tonics.indexOf(null) >= 0) s += btn('rtonic', `Take ${T.name}`, { cls: 'primary' });
      else G.tonics.forEach((t, k) => { s += btn('rswap', `Drop ${HS.TONICS[t].name} and take ${T.name}`, { data: { s: k } }); });
      s += btn('rleave', 'Leave it') + '</div>';
    }
    if (r.boss && !r.bossTaken) {
      s += '<h2>Choose a boss relic</h2><p>Boss relics are powerful, but most come with a cost.</p><ul class="list">';
      r.boss.forEach((id, k) => { s += li(btn('rboss', `${HS.RELICS[id].name}: ${HS.RELICS[id].text}`, { data: { k }, fk: 'rboss' + k })); });
      s += li(btn('rbossskip', 'Take none')) + '</ul>';
    }
    const left = !r.cardDone || (r.tonic && !r.tonicTaken) || (r.boss && !r.bossTaken);
    s += `<div class="row">${btn('rnext', left ? 'Continue, leaving the rest' : r.kind === 'boss' ? `Continue to act ${G.act + 1}` : 'Continue', { cls: left ? '' : 'primary', fk: 'rnext' })}${btn('deck', `Deck (${G.deck.length})`)}</div></main>`;
    return s;
  };

  // ---------- peddler ----------
  SCREENS.shop = function () {
    const sh = G.shop;
    let s = `<main><h1 tabindex="-1">The Peddler</h1><p>A hunched peddler has spread a blanket across the span. "Everything must go," she says. "Before the bridge does."</p>${runBar()}`;
    s += '<h2>Cards</h2><ul class="list">';
    sh.cards.forEach((c, k) => {
      const lab = c.sold ? `Sold: ${HS.CARDS[c.id].name}` : `Buy for ${c.price} gold${c.sale ? ', on sale' : ''}: ${cardSpoken(c, null, true)}`;
      s += li(btn('buy', c.sold ? esc(lab) : `<span class="price">${c.price}g${c.sale ? ' sale' : ''}</span>${cardFace(c)}`, { html: true, data: { kind: 'cards', k }, aria: lab, disabled: c.sold, cls: 'card ' + typeCls(c.id) + (c.sold ? ' off' : '') }));
    });
    s += '</ul><h2>Relics</h2><ul class="list">';
    sh.relics.forEach((c, k) => { const R = HS.RELICS[c.id]; s += li(btn('buy', c.sold ? `Sold: ${R.name}` : `Buy for ${c.price} gold: ${R.name}. ${R.text}`, { data: { kind: 'relics', k }, disabled: c.sold })); });
    s += '</ul><h2>Tonics</h2><ul class="list">';
    sh.tonics.forEach((c, k) => { const T = HS.TONICS[c.id]; s += li(btn('buy', c.sold ? `Sold: ${T.name}` : `Buy for ${c.price} gold: ${T.name}. ${T.text}`, { data: { kind: 'tonics', k }, disabled: c.sold })); });
    s += `</ul><h2>Services</h2><ul class="list">${li(btn('shopremove', sh.removed ? 'Card removal: already used here' : `Remove a card from your deck for ${sh.removeCost} gold`, { disabled: sh.removed }))}</ul>`;
    s += `<div class="row">${btn('leave', 'Leave the peddler', { cls: 'primary' })}${btn('deck', `Deck (${G.deck.length})`)}${btn('relics', 'Relics')}</div></main>`;
    return s;
  };

  // ---------- camp ----------
  SCREENS.camp = function () {
    const c = G.camp;
    let s = `<main><h1 tabindex="-1">Camp</h1><p>A sheltered hollow in the rock, out of the wind. You build a small fire.</p>${runBar()}`;
    if (!c.done) {
      s += '<ul class="list">';
      if (HS.canRest(G)) s += li(btn('rest', `Rest: heal ${Math.min(HS.restAmount(G), G.maxHp - G.hp)} HP`, { cls: 'primary' }));
      else s += li('<p class="fine">Your Keystone Shard will not let you rest.</p>');
      s += li(btn('sharpen', 'Sharpen: upgrade a card'));
      if (G.deck.some((k) => HS.CARDS[k.id].type === 'curse')) s += li(btn('lift', 'Meditate: remove a curse from your deck'));
      s += '</ul>';
    } else s += `<p class="news">${esc(c.did)}</p>`;
    s += `<div class="row">${btn('leave', c.done ? 'Break camp and go on' : 'Leave without resting', { cls: c.done ? 'primary' : '' })}${btn('deck', `Deck (${G.deck.length})`)}</div></main>`;
    return s;
  };

  // ---------- events ----------
  SCREENS.event = function () {
    const E = G.event, d = HS.EVENTS[E.id];
    let s = `<main><h1 tabindex="-1">${esc(d.name)}</h1><p>${esc(d.text(G, E.data))}</p>`;
    if (!E.result) {
      s += runBar() + '<ul class="list">';
      HS.eventChoices(G).forEach((ch, k) => {
        const why = ch.ok ? ch.ok(G) : '';
        s += li(btn('echoice', ch.label + (why ? ` Not possible: ${why}` : ''), { data: { k }, disabled: !!why, fk: 'ech' + k }));
      });
      s += '</ul>';
    } else {
      s += `<p class="news" tabindex="-1" data-fk="eres">${esc(E.result.text)}${E.after ? ' ' + esc(E.after) : ''}</p>${runBar()}`;
      s += `<div class="row">${E.result.fight ? btn('efight', 'Fight', { cls: 'primary' }) : btn('econt', 'Continue', { cls: 'primary' })}</div>`;
    }
    return s + '</main>';
  };

  // ---------- cache ----------
  SCREENS.treasure = function () {
    const t = G.treasure;
    const R = t.relic ? HS.RELICS[t.relic] : null;
    return `<main><h1 tabindex="-1">A hidden cache</h1><p>Under a loose stone you find ${t.gold} gold${R ? ` and a relic: ${esc(R.name)}. ${esc(R.text)}` : '.'}</p>${runBar()}<div class="row">${btn('ttake', 'Take it all and go on', { cls: 'primary' })}</div></main>`;
  };

  // ---------- the end ----------
  SCREENS.over = function () {
    const won = G.result === 'won';
    const st = G.stats;
    let s = `<main><h1 tabindex="-1">${won ? 'The light holds' : 'You have fallen'}</h1>`;
    if (UI.endNews) s += `<p class="news">${esc(UI.endNews)}</p>`;
    if (won) {
      const l = HS.LORE.find((k) => k.id === 'l12');
      s += `<p>${esc(l.text)}</p><p>${esc(HS.HEROES[G.hero].epilogue)}</p><p>You have won the journey as ${esc(heroMid())}${G.depth > 0 ? ` at depth ${G.depth}` : G.depth < 0 ? ' on Gentle' : ''}.${G.depth >= 0 && G.depth < 10 ? ` Depth ${Math.min(10, G.depth + 1)} is now open for this hero.` : ''}</p>`;
    } else s += `<p>You fell in act ${G.act} to ${esc(G.killedBy || 'the Hollow')}.</p>`;
    s += `<h2>Your journey</h2><ul class="list stats">${li(`Score: ${HS.score(G, won)}`)}${li(`Floors crossed: ${st.floors}`)}${li(`Enemies defeated: ${st.kills}, of which ${st.falls} fell into the Hollow`)}${li(`Elites defeated: ${st.elites}. Bosses defeated: ${st.bosses}`)}${li(`Damage dealt: ${st.dealt}. Damage taken: ${st.taken}`)}${li(`Cards played: ${st.cards}. Tonics drunk: ${st.tonics}`)}${li(`Final deck: ${G.deck.length} cards. Relics: ${G.relics.map((r) => HS.RELICS[r.id].name).join(', ')}`)}</ul>`;
    if (G.lore.length) s += `<p>Chronicle pages found on this journey: ${esc(G.lore.map((id) => HS.LORE.find((l) => l.id === id).title).join(', '))}.</p>`;
    s += `<div class="row">${btn('newrun', 'New journey', { cls: 'primary' })}${btn('totitle', 'Title screen')}</div></main>`;
    return s;
  };

  // ---------- choosing a card from the deck ----------
  function groupDeck(opts) {
    const groups = [];
    for (const o of opts) {
      const key = o.id + (o.up ? '+' : '');
      const g = groups.find((x) => x.key === key);
      if (g) g.n++; else groups.push({ key, o, n: 1 });
    }
    return groups;
  }
  function renderPicker() {
    const p = G.pending;
    const opts = HS.pendingOptions(G);
    const titles = { upgrade: 'Choose a card to upgrade', remove: p.filter === 'curse' ? 'Choose a curse to remove' : p.from === 'shop' ? `Choose a card to remove for ${G.shop.removeCost} gold` : 'Choose a card to remove', transform: 'Choose a card to reforge into a random card', duplicate: 'Choose a card to copy', choose: 'Choose a card to add to your deck' };
    let s = `<main><h1 tabindex="-1">${esc(titles[p.op])}</h1>`;
    if (p.from === 'event' && G.event && G.event.result) s += `<p>${esc(G.event.result.text)}</p>`;
    s += '<ul class="list">';
    if (!opts.length) s += li('<p>There is nothing to choose.</p>');
    if (p.op === 'choose') opts.forEach((o) => { s += li(btn('pk', cardFace(o), { html: true, data: { k: o.k }, aria: cardSpoken(o, null, true), cls: 'card ' + typeCls(o.id) })); });
    else {
      for (const g of groupDeck(opts)) {
        const c = g.o;
        let lab = `${cardSpoken(c)}${g.n > 1 ? ` You have ${g.n}.` : ''}`;
        if (p.op === 'upgrade') lab += ` Upgraded: ${HS.cardText(HS.CARDS[c.id], true)}${HS.cardCost(HS.CARDS[c.id], true) !== HS.cardCost(HS.CARDS[c.id], false) ? ` Costs ${HS.cardCost(HS.CARDS[c.id], true)}.` : ''}`;
        s += li(btn('pk', lab, { data: { k: c.k }, fk: 'pk' + g.key }));
      }
    }
    s += `</ul><div class="row">${btn('pkcancel', p.op === 'choose' ? 'Take nothing' : 'Cancel')}</div></main>`;
    return s;
  }

  // ---------- overlays ----------
  function renderView() {
    const v = UI.view;
    const back = (label) => `<div class="row">${btn('back', label || 'Back', { cls: 'primary', fk: 'back' })}</div>`;
    switch (v.name) {
      case 'deck': {
        const groups = groupDeck(G.deck.map((c, k) => ({ k, id: c.id, up: c.up })));
        groups.sort((a, b) => HS.CARDS[a.o.id].name.localeCompare(HS.CARDS[b.o.id].name));
        let s = `<main><h1 tabindex="-1">Your deck: ${HS.plural(G.deck.length, 'card')}</h1><ul class="list deck">`;
        for (const g of groups) s += li(`${g.n > 1 ? g.n + ' times ' : ''}${esc(cardSpoken(g.o, null, true))}`);
        return s + '</ul>' + back() + '</main>';
      }
      case 'relics': {
        let s = `<main><h1 tabindex="-1">Your relics</h1><ul class="list">`;
        for (const r of G.relics) { const d = HS.RELICS[r.id]; s += li(`<strong>${esc(d.name)}.</strong> ${esc(d.text)}`); }
        return s + '</ul>' + back() + '</main>';
      }
      case 'tonics': {
        let s = `<main><h1 tabindex="-1">Your tonics</h1><p>You can carry ${G.tonics.length}. Most tonics can only be drunk in battle, from the battle screen.</p><ul class="list">`;
        G.tonics.forEach((t, k) => {
          if (!t) { s += li('Empty slot.'); return; }
          const T = HS.TONICS[t];
          s += li(`<strong>${esc(T.name)}.</strong> ${esc(T.text)} <span class="row">${T.anywhere && G.screen !== 'battle' ? btn('drink', `Drink ${T.name}`, { data: { s: k } }) : ''}${G.screen !== 'battle' ? btn('discard', `Throw away ${T.name}`, { data: { s: k } }) : ''}</span>`);
        });
        return s + '</ul>' + back() + '</main>';
      }
      case 'fullmap': {
        let s = `<main><h1 tabindex="-1">Map of act ${G.act}</h1><p>Paths are marked A to D from left to right on each floor.${G.node ? ` You are on floor ${G.node.f + 1}, path ${String.fromCharCode(65 + G.node.i)}.` : ' You have not set out yet.'}</p><ul class="list">`;
        const from = G.node ? G.node.f + 1 : 0;
        for (let f = from; f <= HS.FLOORS; f++) {
          const nodes = G.map.floors[f];
          const parts = nodes.map((n) => `${f === HS.FLOORS ? '' : String.fromCharCode(65 + n.i) + ' '}${HS.TYPES[n.type].name}${f < HS.FLOORS && n.next.length && f + 1 < HS.FLOORS ? ` leads to ${n.next.map((i) => String.fromCharCode(65 + i)).join(' and ')}` : ''}`);
          s += li(`${f === HS.FLOORS ? 'The boss' : `Floor ${f + 1}`}: ${esc(parts.join('. '))}.`);
        }
        return s + '</ul>' + back() + '</main>';
      }
      case 'menu': {
        let s = '<main><h1 tabindex="-1">Menu</h1><div class="col">';
        s += btn('back', 'Return to the game', { cls: 'primary', fk: 'back' });
        s += btn('help', 'How to play') + btn('settings', 'Settings') + btn('chronicle', 'The Chronicle');
        if (G) s += btn('savequit', 'Save and return to the title screen') + btn('abandon', 'Abandon this journey');
        return s + '</div></main>';
      }
      case 'confirm': return `<main><h1 tabindex="-1">${esc(v.title)}</h1><p>${esc(v.text)}</p><div class="row">${btn(v.yes, v.yesLabel, { cls: 'danger' })}${btn('back', 'Cancel', { fk: 'back' })}</div></main>`;
      case 'inspect': return renderInspect(v);
      case 'pile': {
        const S = G.combat;
        const list = (S[v.w] || []).slice();
        if (v.w === 'draw') list.sort((a, b) => HS.CARDS[a.id].name.localeCompare(HS.CARDS[b.id].name));
        const names = { draw: 'Draw pile', discard: 'Discard pile', exhaust: 'Exhausted cards' };
        let s = `<main><h1 tabindex="-1">${names[v.w]}: ${HS.plural(list.length, 'card')}</h1>${v.w === 'draw' ? '<p>Shown in alphabetical order, not the order you will draw them.</p>' : ''}<ul class="list">`;
        for (const c of list) s += li(esc(cardSpoken(c, X())));
        return s + '</ul>' + back('Back to battle') + '</main>';
      }
      case 'blog': {
        const S = G.combat;
        const lines = S.log.slice(-120).filter((l) => !l.minor || P.settings.detail === 'full');
        let s = '<main><h1 tabindex="-1">Battle log, newest first</h1><ol class="list log">';
        for (let i = lines.length - 1; i >= 0; i--) s += li(esc(lines[i].t));
        return s + '</ol>' + back('Back to battle') + '</main>';
      }
      case 'help': return renderHelp(back);
      case 'settings': return renderSettings(back);
      case 'chronicle': {
        let s = '<main><h1 tabindex="-1">The Chronicle</h1><p>Pages of the world\'s history, found on your journeys. They stay found between journeys.</p>';
        HS.LORE.forEach((l, k) => { s += P.lore[l.id] ? `<h2>${k + 1}. ${esc(l.title)}</h2><p>${esc(l.text)}</p>` : `<h2>${k + 1}. Not yet found</h2>`; });
        return s + back() + '</main>';
      }
      case 'codex': return renderCodex(back);
      case 'records': return renderRecords(back);
      default: return '<main><h1>?</h1>' + back() + '</main>';
    }
  }
  const TRAIT = {
    flying: 'Flying: flies over units and gaps, and cannot fall into the Hollow.',
    steadfast: 'Steadfast: cannot be pushed, pulled or swapped.',
    heavy: 'Heavy: pushes and pulls move it one tile less.',
    fireproof: 'Fireproof: burning tiles do not hurt it.',
  };
  function renderInspect(v) {
    const x = X();
    const fc = HS.forecast(G);
    const back = `<div class="row">${btn('back', 'Back to battle', { cls: 'primary', fk: 'back' })}</div>`;
    if (v.p === x.hero.pos) {
      const h = x.hero;
      let s = `<main><h1 tabindex="-1">You: ${esc(heroName())}</h1><p>Tile ${h.pos + 1}. ${G.hp} of ${G.maxHp} HP. Block ${h.block}. Energy ${x.S.energy}.</p>`;
      const sts = Object.keys(h.st).filter((k) => HS.STATUS[k] && k !== 'flex');
      const pws = Object.keys(h.st).filter((k) => HS.POWERS[k]);
      s += `<h2>Statuses</h2>${sts.length ? '<ul class="list">' + sts.map((k) => li(`${esc(HS.STATUS[k].name)} ${h.st[k]}: ${esc(HS.STATUS[k].desc(h.st[k]))}`)).join('') + '</ul>' : '<p>None.</p>'}`;
      s += `<h2>Powers</h2>${pws.length ? '<ul class="list">' + pws.map((k) => li(`${esc(HS.POWERS[k].name)}: ${esc(HS.POWERS[k].desc ? HS.POWERS[k].desc(h.st[k]) : '')}`)).join('') + '</ul>' : '<p>None.</p>'}`;
      if (fc) s += `<h2>If you end your turn now</h2><p>${esc(fcText(fc))}</p><ul class="list">${fc.lines.filter((l) => l !== 'Enemy turn.').map((l) => li(esc(l))).join('')}</ul>`;
      return s + back + '</main>';
    }
    const u = x.at(v.p);
    if (!u) {
      const t = x.S.tiles[v.p];
      const f = !t.void ? [t.fire ? `It is on fire for ${HS.plural(t.fire, 'more round')}: anything that enters it, or ends a round on it, gains 2 Burn.` : '', t.feat ? HS.cap(featLong[t.feat]) + '.' : '', t.trap ? 'Your snare is hidden here.' : ''].filter(Boolean).join(' ') : '';
      return `<main><h1 tabindex="-1">Tile ${v.p + 1}</h1><p>${t.void ? 'A gap into the Hollow. Anything pushed into it falls. You can leap a one-tile gap with your free step, and melee reaches across it.' : 'Empty.'} ${esc(f)}</p>${back}</main>`;
    }
    const d = x.def(u);
    let s = `<main><h1 tabindex="-1">${esc(u.name)}</h1><p>${u.tier !== 'normal' ? (u.tier === 'boss' ? 'Boss. ' : 'Elite. ') : ''}Tile ${u.pos + 1}, ${x.rel(u.pos)}. ${u.hp} of ${u.maxHp} HP. Block ${u.block}.</p><p>${esc(d.desc || '')}</p>`;
    s += `<h2>Next move</h2><p>${esc(x.intentText(u))} ${esc(threat(fc, u))}</p>`;
    const mine = fc ? fc.entries.filter((l) => l.a === u.uid).map((l) => l.t) : [];
    if (mine.length) s += `<p>Forecast: ${esc(mine.join(' '))}</p>`;
    const traits = (d.traits || []).filter((t) => TRAIT[t]).map((t) => TRAIT[t]);
    if (u.tier !== 'normal') traits.push('Too big to fall: pushed over the edge, it catches the ledge instead, taking damage and losing its next action.');
    s += `<h2>Traits</h2>${traits.length ? '<ul class="list">' + traits.map((t) => li(esc(t))).join('') + '</ul>' : '<p>None.</p>'}`;
    const sts = Object.keys(u.st).filter((k) => HS.STATUS[k]);
    s += `<h2>Statuses</h2>${sts.length ? '<ul class="list">' + sts.map((k) => li(`${esc(HS.STATUS[k].name)} ${u.st[k]}: ${esc(HS.STATUS[k].desc(u.st[k]))}`)).join('') + '</ul>' : '<p>None.</p>'}`;
    const moves = Object.keys(d.moves).map((k) => d.moves[k].name);
    s += `<h2>Known moves</h2><p>${esc(HS.listWords(moves))}.</p>`;
    return s + back + '</main>';
  }
  function renderHelp(back) {
    const H = (t, body) => `<h2>${t}</h2>${body}`;
    const P2 = (t) => `<p>${t}</p>`;
    return `<main class="help"><h1 tabindex="-1">How to play</h1>` +
      H('The journey', P2('Walk from the outer spans to the Keystone at the center of the world: three acts, each ending in a boss. On the map you choose your path one stop at a time: battles, elites (harder, with a relic), mysteries, camps, peddlers and caches. If you fall, the journey ends, but pages of the Chronicle you found stay found, and winning unlocks harder depths.')) +
      H('The span', P2('Every battle happens on a single line of tiles, numbered from 1 on the left. You and each enemy stand on one tile. The ends are either walls or open edges over the Hollow. Some tiles hold runes, spikes or fire, and some are gaps.') + P2('Swipe through the tiles under The span heading. Each tile tells you what is on it, how far it is from you, what the enemy there will do next, and whether that will hit you. Select a tile to hear everything about it.')) +
      H('Your turn', P2('You get 3 energy and draw 5 cards. Play cards by selecting them; if a card needs a target, you choose from a list, and each choice tells you exactly what will happen and how much damage you will take afterwards. You also get one free step each turn, to the next tile left or right. When you are done, end your turn and the enemies act.')) +
      H('Range words', '<ul class="list">' + li('Adjacent: an enemy on the tile right next to you. Melee also reaches across a one-tile gap.') + li('Ranged N: the first enemy in a straight line, up to N tiles away. Anything in between blocks the shot.') + li('Lob N: any enemy or tile up to N tiles away. Lobs fly over everything.') + li('Choose a direction: hits everything that way.') + '</ul>') +
      H('Incoming', P2('The Incoming number is a forecast: the damage you will take if you end your turn right now, after your block. It is always exact, because enemies commit to their plans. Step away from a smash, push a brute out of reach, or put an enemy between you and an archer, and watch it drop.')) +
      H('Pushing, impact and the Hollow', P2('Pushed or pulled units slide tile by tile. If something stops them, a wall or another unit, they take 3 impact damage for each tile they could not move, and a unit they hit takes the same. Impact ignores block. A unit pushed off an open edge, or into a gap, falls into the Hollow and is gone. Elites and bosses are too big to fall: they catch the ledge, take damage and lose their next action. You never fall either: at the brink you catch yourself and take 8 damage.')) +
      H('Enemy moves', P2('Melee enemies walk toward you and strike if they can reach. Ranged enemies shoot the first unit in their line, so another enemy in the way takes the hit. Smashes and lobs land on the tile you stood on when the enemy chose its move, so stepping off dodges them, and whoever stands there instead is hit. Charges run in a line and hit the first thing in their path.')) +
      H('Statuses', '<ul class="list">' + ['strength', 'weak', 'exposed', 'rooted', 'stunned', 'burn', 'evasion', 'thorns', 'anchored', 'momentum'].map((k) => li(`${HS.STATUS[k].name}: ${esc(HS.STATUS[k].desc(2).replace(/2/g, 'N'))}`)).join('') + li('Fire: a burning tile gives 2 Burn to anything that enters it or ends a round on it.') + li('Block: absorbs damage until the start of your next turn.') + li('Exhaust: a card that exhausts is removed until the battle ends.') + '</ul>') +
      H('Heroes', HS.HERO_ORDER.map((h) => P2(`${HS.HEROES[h].name}: ${HS.HEROES[h].style}`)).join('')) +
      H('Tips', '<ul class="list">' + li('Use the headings: News, Hand, The span, You, and Piles. The news line is read after every action.') + li('Before ending your turn, listen to the End turn button. It says the Incoming damage.') + li('Target choices preview the result, so it is safe to explore them and then cancel.') + li('Your journey saves after every action. You can close the game at any time.') + '</ul>') +
      back() + '</main>';
  }
  function renderSettings(back) {
    const S = P.settings;
    const tog = (key, label, on) => btn('set', `${label}: ${on ? 'on' : 'off'}`, { data: { key }, pressed: on, fk: 'set' + key });
    let s = '<main><h1 tabindex="-1">Settings</h1><div class="col">';
    s += tog('sound', 'Sound effects', S.sound);
    s += `<div class="row">${btn('vol', `Quieter`, { data: { d: -1 } })}<span class="fine" role="status">Volume ${Math.round(S.volume * 10)} of 10</span>${btn('vol', 'Louder', { data: { d: 1 } })}</div>`;
    s += btn('set', `Battle detail: ${S.detail === 'full' ? 'full, includes minor events' : 'brief'}`, { data: { key: 'detail' }, fk: 'setdetail' });
    s += btn('set', `Text size: ${S.size}`, { data: { key: 'size' }, fk: 'setsize' });
    s += tog('confirmEnd', 'Ask before ending a turn with energy and playable cards left', S.confirmEnd);
    s += btn('reset', 'Erase all progress', { cls: 'danger' });
    return s + '</div>' + back() + '</main>';
  }
  function renderCodex(back) {
    const seen = P.seen;
    let s = '<main><h1 tabindex="-1">Compendium</h1><p>Everything you have seen on your journeys.</p>';
    const groups = [['warden', 'Warden cards'], ['duelist', 'Duelist cards'], ['ember', 'Emberwitch cards'], ['any', 'Cards for any hero']];
    for (const [h, title] of groups) {
      const ids = Object.keys(HS.CARDS).filter((id) => HS.CARDS[id].hero === h);
      const known = ids.filter((id) => seen.cards[id] || HS.CARDS[id].rarity === 'basic');
      s += `<h2>${title}: ${known.length} of ${ids.length}</h2><ul class="list">${known.map((id) => li(esc(cardSpoken({ id, up: false }, null, true)))).join('')}</ul>`;
    }
    const rel = Object.keys(HS.RELICS).filter((id) => seen.relics[id]);
    s += `<h2>Relics: ${rel.length} of ${Object.keys(HS.RELICS).length}</h2><ul class="list">${rel.map((id) => li(`${esc(HS.RELICS[id].name)}: ${esc(HS.RELICS[id].text)}`)).join('')}</ul>`;
    const en = Object.keys(HS.ENEMIES).filter((id) => seen.enemies[id]);
    s += `<h2>Enemies: ${en.length} of ${Object.keys(HS.ENEMIES).length}</h2><ul class="list">${en.map((id) => li(`${esc(HS.ENEMIES[id].name)}: ${esc(HS.ENEMIES[id].desc || '')}`)).join('')}</ul>`;
    return s + back() + '</main>';
  }
  function renderRecords(back) {
    let s = `<main><h1 tabindex="-1">Records</h1><p>${HS.plural(P.runs, 'journey')}, ${P.wins} won.</p><ul class="list">`;
    for (const h of HS.HERO_ORDER) { const r = P.heroes[h]; s += li(`${esc(HS.HEROES[h].name)}: ${HS.plural(r.runs, 'journey')}, ${r.wins} won. Highest depth unlocked: ${r.maxDepth}.${r.bestWinDepth !== null ? ` Best win: depth ${r.bestWinDepth}.` : ''}`); }
    s += '</ul><h2>Recent journeys</h2><ol class="list">';
    for (const r of P.history) s += li(`${esc(HS.HEROES[r.hero].name)}, ${r.depth < 0 ? 'Gentle' : 'depth ' + r.depth}: ${r.won ? 'won' : `fell in act ${r.act}${r.killedBy ? ' to ' + esc(r.killedBy) : ''}`}. Score ${r.score}. ${new Date(r.date).toLocaleDateString()}.${r.seed ? ' Seed ' + esc(r.seed) + '.' : ''}`);
    if (!P.history.length) s += li('None yet.');
    return s + '</ol>' + back() + '</main>';
  }

  // ---------- actions ----------
  const A = {};
  A.continue = () => { UI.mode = 'game'; if (G.screen === 'battle') startBattleUI(); render(); };
  A.newrun = () => {
    if (G && G.screen !== 'over' && UI.mode !== 'newrun' && !UI.confirmedNew) return openView('confirm', { title: 'Start a new journey?', text: 'Your current journey will be abandoned and recorded as a loss.', yes: 'confirmnew', yesLabel: 'Abandon it and start anew' });
    UI.confirmedNew = false;
    UI.mode = 'newrun'; UI.prep = { hero: null, depth: 0, seed: '' }; UI.view = null; render();
  };
  A.confirmnew = () => { if (G && G.screen !== 'over') { G.killedBy = 'abandonment'; HS.endRun(G, false); } G = null; UI.view = null; UI.confirmedNew = true; A.newrun(); };
  A.totitle = () => { UI.mode = 'title'; UI.view = null; if (G && G.screen === 'over') G = null; render(); };
  A.pickhero = (d) => { UI.prep.hero = d.h; UI.prep.depth = Math.min(0, P.heroes[d.h].maxDepth); render(); };
  A.daily = () => {
    const d = new Date();
    const v = `daily-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const el = $('#seed');
    if (el) el.value = v;
    UI.prep.seed = v;
    say(`Seed set to ${v}. Everyone who plays this hero and depth today gets the same journey.`);
  };
  A.unpick = () => { UI.prep.hero = null; UI.focus = null; render(); };
  A.depth = (d) => { UI.prep.seed = ($('#seed') || {}).value || ''; UI.prep.depth = parseInt(d.d, 10); render(); };
  A.begin = () => {
    const seed = (($('#seed') || {}).value || '').trim();
    G = HS.newRun(UI.prep.hero, UI.prep.depth, seed);
    UI.mode = 'game';
    go(null);
  };
  A.setout = () => { G.screen = 'map'; go(null); };
  A.go = (d) => {
    HS.enterNode(G, +d.f, +d.i);
    sfx('select');
    if (G.screen === 'battle') startBattleUI();
    if (G.screen === 'event') UI.focus = null;
    go(UI.focus);
  };
  // battle
  A.card = (d, el) => {
    const x = X();
    const i = +d.i;
    const ok = x.playable(i);
    if (!ok.ok) { say(ok.why); return; }
    const c = x.S.hand[i];
    const def = HS.CARDS[c.id];
    if (HS.cardTarget(def, c.up) === 'none') {
      const name = HS.cardName(c);
      x.play(i, null);
      sfx('card');
      return afterAction(name + '.');
    }
    UI.sel = { kind: 'card', i };
    go('pick');
  };
  A.tonic = (d) => {
    const x = X();
    const k = +d.s;
    const ok = x.tonicUsable(k);
    if (!ok.ok) { say(ok.why); return; }
    const T = HS.TONICS[G.tonics[k]];
    if ((T.target || 'none') === 'none') { x.useTonic(k, null); return afterAction(T.name + '.'); }
    UI.sel = { kind: 'tonic', s: k };
    go('pick');
  };
  A.opt = (d) => {
    const x = X();
    const sel = UI.sel;
    UI.sel = null;
    if (sel.kind === 'card') {
      const c = x.S.hand[sel.i];
      const name = HS.cardName(c);
      const o = x.options(sel.i)[+d.k];
      x.play(sel.i, o);
      sfx('card');
      return afterAction(name + '.');
    }
    const T = HS.TONICS[G.tonics[sel.s]];
    const o = x.tonicOptions(sel.s)[+d.k];
    x.useTonic(sel.s, o);
    return afterAction(T.name + '.');
  };
  A.cancel = () => { const sel = UI.sel; UI.sel = null; go(sel && sel.kind === 'card' ? 'c' + sel.i : 'end'); };
  A.step = (d) => { const x = X(); if (x.step(+d.p)) afterAction(''); };
  A.end = () => {
    const x = X();
    const S = x.S;
    if (P.settings.confirmEnd && !UI.endOk && S.energy > 0 && S.hand.some((c, i) => x.playable(i).ok)) return openView('confirm', { title: 'End your turn?', text: `You still have ${S.energy} energy and cards you could play.`, yes: 'endok', yesLabel: 'End turn' });
    UI.endOk = false;
    x.endTurn();
    const es = newEntries();
    playSfx(es);
    const lines = linesOf(es);
    const text = d2s(lines.join(' '));
    if (S.phase !== 'player') return finishBattle(text);
    trimLog();
    const fc = HS.forecast(G);
    const full = P.settings.detail === 'full';
    const fw = frayWarning(x);
    let news = `${text} Your turn ${S.turn}. ${G.hp} HP${x.hero.block ? `, ${x.hero.block} block` : ''}, ${S.energy} energy.`;
    if (full) news += ` You draw ${HS.listWords(S.hand.map(HS.cardName))}.`;
    if (fw && S.turn >= S.fray.next) news += ' ' + fw;
    news += ' ' + fcText(fc);
    UI.news = d2s(news);
    go('news');
  };
  A.endok = () => { UI.view = null; UI.endOk = true; A.end(); };
  A.tile = (d) => openView('inspect', { p: +d.p });
  A.pile = (d) => openView('pile', { w: d.w });
  A.blog = () => openView('blog');
  // rewards
  A.rcard = (d) => { const c = HS.takeCard(G, +d.k); if (c) say(`${HS.CARDS[c.id].name} added to your deck.`); sfx('card'); go(firstOpen()); };
  A.rskip = () => { HS.skipCards(G); say('Cards skipped.'); go(firstOpen()); };
  A.rtonic = () => { if (HS.takeTonic(G)) say(`${HS.TONICS[G.reward.tonic].name} taken.`); go(firstOpen()); };
  A.rswap = (d) => { const k = +d.s; G.tonics[k] = null; HS.takeTonic(G); say(`Swapped. You now carry ${HS.TONICS[G.reward.tonic].name}.`); go(firstOpen()); };
  A.rleave = () => { HS.skipTonic(G); go(firstOpen()); };
  A.rboss = (d) => { const id = HS.takeBossRelic(G, +d.k); if (id) say(`You take ${HS.RELICS[id].name}.`); sfx('power'); go(firstOpen()); };
  A.rbossskip = () => { G.reward.bossTaken = true; go(firstOpen()); };
  function firstOpen() {
    const r = G.reward;
    if (!r.cardDone) return 'rcard0';
    if (r.tonic && !r.tonicTaken) return G.tonics.indexOf(null) >= 0 ? 'rtonic' : 'rleave';
    if (r.boss && !r.bossTaken) return 'rboss0';
    return 'rnext';
  }
  A.rnext = () => { UI.endNews = ''; UI.rewardInfo = ''; HS.leaveReward(G); go(null); };
  // peddler
  A.buy = (d) => {
    const item = G.shop[d.kind][+d.k];
    if (!item || item.sold) return say('Already sold.');
    const why = HS.buy(G, d.kind, +d.k);
    if (why) return say(why);
    sfx('gold');
    const name = d.kind === 'cards' ? HS.CARDS[item.id].name : d.kind === 'relics' ? HS.RELICS[item.id].name : HS.TONICS[item.id].name;
    say(`Bought ${name}. ${G.gold} gold left.`);
    go(null);
  };
  A.shopremove = () => {
    if (G.shop.removed) return say('Already used here.');
    if (G.gold < G.shop.removeCost) return say(`You need ${G.shop.removeCost} gold.`);
    G.pending = { op: 'remove', from: 'shop' };
    go(null);
  };
  A.leave = () => { G.shop = null; G.camp = null; G.screen = 'map'; go(null); };
  // camp
  A.rest = () => { const h = HS.campRest(G); sfx('heal'); say(`You heal ${h}.`); go('leave'); };
  A.sharpen = () => { G.pending = { op: 'upgrade', from: 'camp' }; go(null); };
  A.lift = () => { G.pending = { op: 'remove', from: 'camp', filter: 'curse' }; go(null); };
  // picker
  A.pk = (d) => {
    const from = G.pending.from;
    const t = HS.resolvePending(G, +d.k);
    say(t);
    sfx(from === 'shop' ? 'gold' : 'select');
    go(from === 'event' ? 'eres' : from === 'camp' ? 'leave' : from === 'shop' ? 'shopremove' : null);
  };
  A.pkcancel = () => { const from = G.pending.from; HS.cancelPending(G); go(from === 'shop' ? 'shopremove' : from === 'event' ? 'eres' : null); };
  // events
  A.echoice = (d) => {
    const why = HS.chooseEvent(G, +d.k);
    if (why) return say(why);
    go(G.pending ? null : 'eres');
  };
  A.efight = () => { HS.eventFight(G); startBattleUI(); go('news'); };
  A.econt = () => { G.event = null; G.screen = 'map'; go(null); };
  A.ttake = () => { const t = G.treasure; HS.gainGold(G, t.gold); if (t.relic) HS.gainRelic(G, t.relic); sfx('gold'); say(`You take ${t.gold} gold${t.relic ? ' and ' + HS.RELICS[t.relic].name : ''}.`); G.treasure = null; G.screen = 'map'; go(null); };
  // overlays
  A.deck = () => openView('deck');
  A.relics = () => openView('relics');
  A.tonics = () => openView('tonics');
  A.fullmap = () => openView('fullmap');
  A.menu = () => openView('menu');
  A.help = () => (UI.view ? (UI.view = Object.assign({}, UI.view, { name: 'help' }), render()) : openView('help'));
  A.settings = () => (UI.view ? (UI.view = Object.assign({}, UI.view, { name: 'settings' }), render()) : openView('settings'));
  A.chronicle = () => (UI.view ? (UI.view = Object.assign({}, UI.view, { name: 'chronicle' }), render()) : openView('chronicle'));
  A.codex = () => openView('codex');
  A.records = () => openView('records');
  A.back = () => closeView();
  A.drink = (d) => { const k = +d.s; const T = HS.TONICS[G.tonics[k]]; G.tonics[k] = null; const t = T.useOut(G); sfx('heal'); say(t); save(); render(); };
  A.discard = (d) => { const k = +d.s; const T = HS.TONICS[G.tonics[k]]; G.tonics[k] = null; say(`You throw away ${T.name}.`); save(); render(); };
  A.savequit = () => { save(); UI.view = null; UI.mode = 'title'; render(); };
  A.abandon = () => { UI.view = { name: 'confirm', from: UI.view.from, title: 'Abandon this journey?', text: 'It will be recorded as a loss. This cannot be undone.', yes: 'confirmabandon', yesLabel: 'Abandon the journey' }; render(); };
  A.confirmabandon = () => { G.killedBy = 'abandonment'; HS.endRun(G, false); G = null; UI.view = null; UI.mode = 'title'; render(); };
  A.set = (d) => {
    const S = P.settings;
    if (d.key === 'sound') { S.sound = !S.sound; HS.Audio.on = S.sound; if (S.sound) HS.Audio.unlock(); }
    else if (d.key === 'detail') S.detail = S.detail === 'full' ? 'brief' : 'full';
    else if (d.key === 'size') S.size = S.size === 'large' ? 'normal' : 'large';
    else if (d.key === 'confirmEnd') S.confirmEnd = !S.confirmEnd;
    HS.saveProfile();
    render();
  };
  A.vol = (d) => { const S = P.settings; S.volume = Math.max(0, Math.min(1, Math.round((S.volume + 0.1 * +d.d) * 10) / 10)); HS.Audio.vol = S.volume; HS.saveProfile(); sfx('select'); say(`Volume ${Math.round(S.volume * 10)}.`); render(); };
  A.reset = () => { UI.view = Object.assign({}, UI.view, { name: 'confirm', title: 'Erase all progress?', text: 'This erases your records, unlocked depths, Chronicle pages and any journey in progress. It cannot be undone.', yes: 'confirmreset', yesLabel: 'Erase everything' }); render(); };
  A.confirmreset = () => { HS.resetEverything(); HS.Audio.on = P.settings.sound; HS.Audio.vol = P.settings.volume; G = null; UI.view = null; UI.mode = 'title'; say('Everything has been erased.'); render(); };

  app.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el || !app.contains(el)) return;
    HS.Audio.unlock();
    const act = el.dataset.act;
    if (A[act]) A[act](el.dataset, el);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (UI.view) { ev.preventDefault(); A.back(); }
    else if (UI.sel) { ev.preventDefault(); A.cancel(); }
  });
  window.addEventListener('pagehide', save);
  render();
  HS.UI = { get G() { return G; }, UI, render };
})();
