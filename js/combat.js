// Hollowspan: the battle engine. A battle is a single line of tiles. Everything here works on plain data
// (G.combat) so a battle can be saved, copied for previews and forecasts, and run headless for testing.
'use strict';
var HS = (typeof HS !== 'undefined' && HS) || {};

(function (HS) {
  const R = (HS.RULES = { IMPACT: 3, BRINK: 8, FIRE_BURN: 2, FIRE_TURNS: 3, SPIKES: 4, HAND: 5, MAXHAND: 10, MOMENTUM_MAX: 10 });
  const st = HS.st;
  const sgn = HS.sgn;
  const phaseCache = {};

  class Combat {
    constructor(G) {
      this.G = G;
      this.S = G.combat;
      this.sim = false;
      this.actor = null;
      this.fc = {};
      this.reaping = false;
      this.firing = 0;
    }

    // ---------- basics ----------
    get hero() { return this.S.hero; }
    rnd() { return HS.rngNext(this.G.rng); }
    chance(p) { return this.rnd() < p; }
    log(t, o) {
      const e = o ? Object.assign({ t }, o) : { t };
      if (this.actor && this.actor.uid) e.a = this.actor.uid;
      e.i = this.S.logN = (this.S.logN || 0) + 1;
      this.S.log.push(e);
    }
    solidCount() { let n = 0; for (let p = 0; p < this.S.len; p++) if (this.solid(p)) n++; return n; }
    alive(u) { return !!u && (u.kind === 'hero' ? this.G.hp > 0 : u.hp > 0 && u.pos !== null); }
    foes() { return this.S.enemies.filter((e) => e.hp > 0 && e.pos !== null); }
    units() { return this.G.hp > 0 ? [this.S.hero].concat(this.foes()) : this.foes(); }
    at(p) {
      if (this.S.hero.pos === p && this.G.hp > 0) return this.S.hero;
      for (const e of this.S.enemies) if (e.pos === p && e.hp > 0) return e;
      return null;
    }
    inb(p) { return p >= 0 && p < this.S.len; }
    solid(p) { return this.inb(p) && !this.S.tiles[p].void; }
    free(p) { return this.solid(p) && !this.at(p); }
    tile(p) { return this.inb(p) ? this.S.tiles[p] : null; }
    feat(p) { const t = this.tile(p); return t ? t.feat : null; }
    endAt(d) { return d < 0 ? this.S.ends.L : this.S.ends.R; }
    dist(a, b) { return Math.abs(a.pos - b.pos); }
    // Melee reaches a neighbour, or across a single-tile gap.
    gapBetween(p, q) { return Math.abs(p - q) === 2 && this.inb((p + q) / 2) && this.S.tiles[(p + q) / 2].void; }
    inMelee(a, b) { const d = this.dist(a, b); return d === 1 || (d === 2 && this.gapBetween(a.pos, b.pos)); }
    dirTo(from, to) { return sgn(to.pos - from.pos); }
    def(e) {
      const base = HS.ENEMIES[e.id];
      if (!base.phases || !e.phase) return base;
      const k = e.id + ':' + e.phase;
      if (!phaseCache[k]) phaseCache[k] = Object.assign({}, base, base.phases[e.phase]);
      return phaseCache[k];
    }
    has(e, trait) { const d = this.def(e); return !!(d.traits && d.traits.indexOf(trait) >= 0); }
    flying(u) { return u.kind === 'enemy' && this.has(u, 'flying'); }
    steadfast(u) {
      if (st(u, 'anchored') > 0) return true;
      if (u.kind === 'hero') return st(u, 'immovable') > 0;
      return this.has(u, 'steadfast');
    }
    big(u) { return u.kind === 'enemy' && (u.tier === 'elite' || u.tier === 'boss'); }
    Nm(u) { return u.kind === 'hero' ? 'You' : u.name; }
    nm(u) { return u.kind === 'hero' ? 'you' : u.name; }
    vb(u, a, b) { return u.kind === 'hero' ? a : b; }
    tname(p) { return 'tile ' + (p + 1); }
    rel(p) {
      const d = p - this.hero.pos;
      if (d === 0) return 'your tile';
      return Math.abs(d) + (d < 0 ? ' left' : ' right');
    }
    speed(e) { return this.def(e).speed || 1; }
    firstUnit(from, d, range) {
      for (let i = 1; i <= range; i++) {
        const p = from + d * i;
        if (!this.inb(p)) return null;
        const u = this.at(p);
        if (u) return u;
      }
      return null;
    }
    unitsInDir(from, d, range) {
      const out = [];
      for (let i = 1; i <= range; i++) {
        const p = from + d * i;
        if (!this.inb(p)) break;
        const u = this.at(p);
        if (u) out.push(u);
      }
      return out;
    }
    // If the tile next to p in direction d is a gap no more than 2 tiles wide, the open tile on the far side (or null).
    hopTarget(p, d) {
      let q = p + d, w = 0;
      while (this.inb(q) && this.S.tiles[q].void && w < 3) { q += d; w++; }
      if (w < 1 || w > 2 || !this.free(q)) return null;
      return q;
    }
    pathClear(from, to) { // tiles strictly between are solid and empty
      const d = sgn(to - from);
      for (let p = from + d; p !== to; p += d) if (!this.free(p)) return false;
      return true;
    }

    // ---------- hooks: relics and hero powers ----------
    fire(ev, a, b, c) {
      if (this.firing > 6) return;
      this.firing++;
      try {
        for (const r of this.G.relics) {
          const d = HS.RELICS[r.id];
          if (d && d.on && d.on[ev]) d.on[ev](this, r, a, b, c);
        }
        const h = this.hero;
        for (const k of Object.keys(h.st)) {
          const p = HS.POWERS[k];
          if (p && p.on && p.on[ev] && h.st[k]) p.on[ev](this, h.st[k], a, b, c);
        }
      } finally { this.firing--; }
    }
    q(name, a, b) {
      let s = 0;
      for (const r of this.G.relics) {
        const d = HS.RELICS[r.id];
        if (d && d.q && d.q[name]) s += d.q[name](this, r, a, b) || 0;
      }
      const h = this.hero;
      for (const k of Object.keys(h.st)) {
        const p = HS.POWERS[k];
        if (p && p.q && p.q[name] && h.st[k]) s += p.q[name](this, h.st[k], a, b) || 0;
      }
      return s;
    }
    hasRelic(id) { return this.G.relics.some((r) => r.id === id); }

    // ---------- damage ----------
    atkDmg(src, base, t) {
      let d = base;
      if (src) {
        d += st(src, 'strength');
        if (src.pos !== null && src.pos !== undefined && this.feat(src.pos) === 'might') d += 3;
        if (src.kind === 'hero') {
          d += this.q('atkBonus', t);
          if (t && st(t, 'marked')) d += st(t, 'marked');
          if (this.q('firstAtkDouble') > 0 && !this.S.flags.hunted) d *= 2;
        } else d *= this.S.foeDmg || 1;
        if (st(src, 'weak') > 0) d *= 0.75;
      }
      if (t && st(t, 'exposed') > 0) d *= 1.5 + (t.kind === 'enemy' ? this.q('exposeBonus') : 0);
      return Math.max(0, Math.floor(d + 1e-9));
    }
    // Raw damage. Returns { loss, blocked, evaded }. Logging is up to the caller.
    damage(t, amt, o) {
      o = o || {};
      const r = { loss: 0, blocked: 0, evaded: false };
      if (!this.alive(t)) return r;
      amt = Math.max(0, Math.floor(amt));
      if (o.attack && st(t, 'evasion') > 0) {
        t.st.evasion--;
        if (!t.st.evasion) delete t.st.evasion;
        r.evaded = true;
        return r;
      }
      if (!o.pierce) { r.blocked = Math.min(t.block, amt); t.block -= r.blocked; }
      let loss = amt - r.blocked;
      if (t.kind === 'hero') {
        if (loss > 0 && o.brink && this.q('noBrink') > 0) loss = 0;
        this.G.hp -= loss;
        if (loss > 0) { this.G.stats.taken += loss; this.fire('heroDamaged', loss, o); }
      } else {
        const before = t.hp;
        t.hp -= loss;
        if (o.byHero) this.G.stats.dealt += Math.min(loss, Math.max(0, before));
      }
      r.loss = loss;
      if (this.actor) {
        const f = this.fc[this.actor.uid] || (this.fc[this.actor.uid] = { loss: 0, blocked: 0, others: [] });
        if (t.kind === 'hero') { f.loss += loss; f.blocked += r.blocked; }
        else if (t !== this.actor && f.others.indexOf(t.name) < 0) f.others.push(t.name);
      }
      return r;
    }
    // An attack from src to t, any number of hits. Logs one line, then thorns and riposte, then removes the dead.
    hit(src, t, base, hits, o) {
      o = o || {};
      hits = hits || 1;
      const tot = { loss: 0, blocked: 0, evaded: 0, landed: 0, killed: false };
      if (!this.alive(t)) return tot;
      const melee = o.melee != null ? o.melee : !!(src && this.inMelee(src, t));
      if (!melee && t.kind === 'hero' && src && src.kind === 'enemy' && st(t, 'smoke')) {
        this.log((o.pre ? o.pre + ' ' : '') + 'It misses you in the smoke.');
        return tot;
      }
      for (let i = 0; i < hits; i++) {
        if (!this.alive(t) || (src && !this.alive(src))) break;
        const d = (o.fixed != null) ? o.fixed : this.atkDmg(src, base, t);
        const r = this.damage(t, d, { attack: true, src, melee, byHero: src === this.hero });
        tot.loss += r.loss; tot.blocked += r.blocked;
        if (r.evaded) tot.evaded++; else tot.landed++;
      }
      if (!this.alive(t)) tot.killed = true;
      this.log((o.pre ? o.pre + ' ' : '') + this.hitText(t, tot, hits), { sfx: t.kind === 'hero' ? (tot.loss ? 'hurt' : 'block') : 'hit' });
      if (src === this.hero && t.kind === 'enemy') this.S.curAtk = (this.S.curAtk || 0) + tot.loss + tot.blocked;
      if (melee && src && src !== t && this.alive(src)) {
        const th = st(t, 'thorns');
        const n = tot.landed + tot.evaded;
        if (th > 0 && n > 0) {
          const r = this.damage(src, th * n, { byHero: t === this.hero });
          this.log(`Thorns: ${this.nm(src)} ${this.vb(src, 'take', 'takes')} ${r.loss}.`);
        }
        if (t.kind === 'hero' && st(t, 'riposte') > 0 && this.alive(src)) {
          const rp = t.st.riposte;
          delete t.st.riposte;
          const r = this.damage(src, rp, { byHero: true });
          this.log(`Riposte: ${src.name} takes ${r.loss}.`, { sfx: 'hit' });
        }
      }
      this.reap();
      return tot;
    }
    hitText(t, tot, hits) {
      const who = this.Nm(t);
      if (tot.landed === 0 && tot.evaded > 0) return `${who} ${this.vb(t, 'dodge', 'dodges')}${tot.evaded > 1 ? ' ' + tot.evaded + ' hits' : ''}.`;
      let s;
      if (tot.loss === 0 && tot.blocked > 0) s = `${who} ${this.vb(t, 'block', 'blocks')} all ${tot.blocked}`;
      else { s = `${who} ${this.vb(t, 'take', 'takes')} ${tot.loss}`; if (tot.blocked) s += `, ${tot.blocked} blocked`; }
      if (hits > 1 && tot.landed > 1) s += ` from ${tot.landed} hits`;
      if (tot.evaded && tot.landed) s += `, ${tot.evaded} dodged`;
      return s + '.';
    }
    // Damage that is not an attack (burn, impact, spikes, effects). Logs nothing.
    hurt(t, n, o) { const r = this.damage(t, n, o || {}); return r.loss; }
    gainBlock(u, n, quiet) {
      n = Math.max(0, Math.floor(n));
      if (!n || !this.alive(u)) return 0;
      u.block += n;
      if (!quiet) this.log(`${this.Nm(u)} ${this.vb(u, 'gain', 'gains')} ${n} block.`, { sfx: 'block' });
      if (u.kind === 'hero') this.fire('blockGained', n);
      return n;
    }
    heal(u, n) {
      if (!this.alive(u)) return 0;
      if (u.kind === 'hero') {
        const before = this.G.hp;
        this.G.hp = Math.min(this.G.maxHp, this.G.hp + n);
        return this.G.hp - before;
      }
      const before = u.hp;
      u.hp = Math.min(u.maxHp, u.hp + n);
      return u.hp - before;
    }
    addSt(u, k, n, quiet) {
      if (!this.alive(u) || !n) return;
      u.st[k] = (u.st[k] || 0) + n;
      if (k === 'momentum') u.st[k] = Math.min(u.st[k], this.momMax());
      if (u.st[k] <= 0) delete u.st[k];
      if (!quiet) this.log(`${this.Nm(u)} ${this.vb(u, 'gain', 'gains')} ${n} ${HS.statusName(k)}.`);
    }
    momMax() { return st(this.hero, 'perfect_form') ? 20 : R.MOMENTUM_MAX; }
    burn(u, n, how) {
      if (!this.alive(u) || n <= 0) return;
      if (how === 'fire' && u.kind === 'hero' && this.q('fireImmune') > 0) return;
      if (how === 'fire' && u.kind === 'enemy' && this.has(u, 'fireproof')) return;
      if (how === 'hero' && u.kind === 'enemy') n += this.q('burnBonus');
      this.addSt(u, 'burn', n, true);
      this.log(`${this.Nm(u)} ${this.vb(u, 'gain', 'gains')} ${n} Burn${how === 'fire' ? ' from the flames' : ''}.`, { sfx: 'burn' });
    }
    tickBurn(u) {
      const n = st(u, 'burn');
      if (!n) return;
      const r = this.damage(u, n, { pierce: true, burn: true, byHero: u.kind === 'enemy' });
      this.log(`${this.Nm(u)} ${this.vb(u, 'burn', 'burns')} for ${r.loss}.`, { sfx: 'burn' });
      if (u.kind === 'hero' || !st(this.hero, 'living_flame')) {
        if (this.alive(u) || u.kind === 'enemy') { u.st.burn = n - 1; if (u.st.burn <= 0) delete u.st.burn; }
      }
      if (u.kind === 'enemy') this.fire('burnTick', u, r.loss);
      this.reap();
    }

    // ---------- deaths and the end of a battle ----------
    reap() {
      if (this.reaping) return;
      this.reaping = true;
      let again = true;
      while (again) {
        again = false;
        for (const e of this.S.enemies) {
          if (e.pos === null || e.hp > 0) continue;
          again = true;
          const base = HS.ENEMIES[e.id];
          if (base.phases && e.phase < base.phases.length - 1 && !e.fell) { this.nextPhase(e); continue; }
          const p = e.pos;
          const onFire = !!(this.tile(p) && this.tile(p).fire) || st(e, 'burn') > 0;
          e.pos = null; e.hp = 0;
          if (!e.fell) this.log(`${e.name} is defeated.`, { sfx: 'kill' });
          this.G.stats.kills++;
          const d = this.def(e);
          if (d.onDeath) d.onDeath(e, this, p, !!e.fell);
          this.fire('enemyKilled', e, p, onFire);
        }
      }
      this.reaping = false;
      this.checkEnd();
    }
    nextPhase(e) {
      e.phase++;
      const d = this.def(e);
      const hp = Math.round(HS.rint(this.G.rng, d.hp[0], d.hp[1]) * (this.S.hpMult.boss || 1));
      e.hp = e.maxHp = hp;
      e.name = d.name;
      e.block = 0;
      e.st = {};
      e.hist = [];
      e.picks = 0;
      this.log(d.phaseText || `${e.name} rises again.`, { sfx: 'boss' });
      if (d.start) d.start(e, this);
      e.intent = this.pickIntent(e);
    }
    checkEnd() {
      if (this.S.phase !== 'player') return;
      if (this.G.hp <= 0) {
        if (this.hasRelic('r_phoenix') && !this.G.flags.phoenixUsed) {
          this.G.flags.phoenixUsed = true;
          this.G.hp = Math.max(1, Math.round(this.G.maxHp * 0.3));
          this.log(`Phoenix Ash flares. You rise with ${this.G.hp} HP.`, { sfx: 'heal' });
          return;
        }
        this.S.phase = 'lost';
        this.log('You fall.', { sfx: 'lose' });
        return;
      }
      if (this.foes().length === 0) {
        this.S.phase = 'won';
        this.log('Victory.', { sfx: 'win' });
      }
    }

    // ---------- tiles ----------
    enter(u, p, forced) {
      const t = this.S.tiles[p];
      if (!t || !this.alive(u)) return;
      if (t.fire > 0 && !this.flying(u)) this.burn(u, R.FIRE_BURN, 'fire');
      if (t.feat === 'spikes' && !this.flying(u)) {
        const loss = this.hurt(u, R.SPIKES, { pierce: true, byHero: u.kind === 'enemy' });
        this.log(`${this.Nm(u)} ${this.vb(u, 'hit', 'hits')} spikes on ${this.tname(p)} and ${this.vb(u, 'take', 'takes')} ${loss}.`);
      }
      if (t.trap && u.kind === 'enemy') {
        const tr = t.trap;
        t.trap = null;
        const loss = this.hurt(u, tr.dmg, { byHero: true });
        this.log(`${u.name} springs your snare: ${loss} damage, and it is Rooted.`, { sfx: 'hit' });
        if (this.alive(u)) this.addSt(u, 'rooted', tr.root || 2, true);
      }
      if (u.kind === 'enemy' && st(this.hero, 'spearwall') && Math.abs(p - this.hero.pos) === 1 && this.alive(u)) {
        const loss = this.hurt(u, st(this.hero, 'spearwall'), { byHero: true });
        this.log(`Your spearwall catches ${u.name}: ${loss} damage.`, { sfx: 'hit' });
      }
      this.reap();
    }
    ignite(p, turns) {
      if (!this.solid(p)) return false;
      turns = (turns || R.FIRE_TURNS) + this.q('fireBonus');
      const t = this.S.tiles[p];
      t.fire = Math.max(t.fire, turns);
      this.log(`${HS.cap(this.tname(p))} catches fire.`, { sfx: 'burn' });
      const u = this.at(p);
      if (u && !this.flying(u)) this.burn(u, R.FIRE_BURN, 'fire');
      this.reap();
      return true;
    }
    // Breaking tile p must not open a middle gap wider than 1, or leave any stretch of span shorter than 2 tiles.
    wouldIsolate(p) {
      let a = p, b = p;
      while (this.inb(a - 1) && this.S.tiles[a - 1].void) a--;
      while (this.inb(b + 1) && this.S.tiles[b + 1].void) b++;
      if (a > 0 && b < this.S.len - 1 && b - a + 1 > 1) return true;
      const runLen = (start, d) => { let n = 0; for (let q = start; this.inb(q) && !this.S.tiles[q].void; q += d) n++; return n; };
      const left = runLen(p - 1, -1), right = runLen(p + 1, 1);
      if (this.inb(p - 1) && !this.S.tiles[p - 1].void && left < 2) return true;
      if (this.inb(p + 1) && !this.S.tiles[p + 1].void && right < 2) return true;
      return false;
    }
    crumble(p) {
      if (!this.solid(p) || this.solidCount() <= 4 || this.wouldIsolate(p)) return false;
      const u = this.at(p);
      if (u && (u.kind === 'hero' || this.big(u))) {
        const opts = [p - 1, p + 1, p - 2, p + 2].filter((q) => this.free(q));
        if (!opts.length) return false;
        const mid = (this.S.len - 1) / 2;
        opts.sort((a, b) => (Math.abs(a - p) - Math.abs(b - p)) || (Math.abs(a - mid) - Math.abs(b - mid)));
        const t = this.S.tiles[p];
        t.void = true; t.fire = 0; t.feat = null; t.trap = null;
        this.log(`${HS.cap(this.tname(p))} crumbles into the Hollow.`, { sfx: 'crumble' });
        u.pos = opts[0];
        const loss = this.hurt(u, R.BRINK, { pierce: true, brink: u.kind === 'hero' });
        this.log(`${this.Nm(u)} ${this.vb(u, 'leap', 'leaps')} clear to ${this.tname(u.pos)} and ${this.vb(u, 'take', 'takes')} ${loss}.`);
        this.enter(u, u.pos, true);
        this.reap();
        return true;
      }
      const t = this.S.tiles[p];
      t.void = true; t.fire = 0; t.feat = null; t.trap = null;
      this.log(`${HS.cap(this.tname(p))} crumbles into the Hollow.`, { sfx: 'crumble' });
      if (u && !this.flying(u)) this.fall(u, 'gap', u.name);
      this.reap();
      return true;
    }
    frayTile() {
      const f = this.S.fray;
      if (!f) return null;
      let solids = 0;
      for (let p = 0; p < this.S.len; p++) if (this.solid(p)) solids++;
      if (solids <= 4) return null;
      if (f.side < 0) { for (let p = 0; p < this.S.len; p++) if (this.solid(p)) return p; }
      else { for (let p = this.S.len - 1; p >= 0; p--) if (this.solid(p)) return p; }
      return null;
    }

    // ---------- movement ----------
    // Forced movement (push, pull, knock). Handles falls, impact, fire and traps.
    forceMove(u, d, n, o) {
      o = o || {};
      const verb = o.verb || 'pushed';
      if (!this.alive(u) || n <= 0 || !d) return { moved: 0 };
      if (this.steadfast(u)) { this.log(`${this.Nm(u)} ${this.vb(u, "don't", "doesn't")} budge.`); return { moved: 0 }; }
      if (u.kind === 'enemy' && this.has(u, 'heavy')) {
        n -= 1;
        if (n <= 0) { this.log(`${u.name} is too heavy to move far, and doesn't budge.`); return { moved: 0 }; }
      }
      if (o.byHero && u.kind === 'enemy') { this.fire('foeMoved', u, verb); if (!this.alive(u)) return { moved: 0 }; }
      let moved = 0;
      let res = null;
      for (let i = 0; i < n; i++) {
        const nx = u.pos + d;
        if (!this.inb(nx)) {
          if (this.endAt(d) === 'wall') res = { k: 'wall', left: n - i };
          else if (this.flying(u)) res = { k: 'edge' };
          else res = { k: 'fall', where: 'edge' };
          break;
        }
        const b = this.at(nx);
        if (b) {
          if (o.source && b === o.source) res = { k: 'stop' };
          else res = { k: 'unit', b, left: n - i };
          break;
        }
        if (this.S.tiles[nx].void && !this.flying(u)) {
          if (u.kind === 'hero' && this.q('noBrink') > 0) { res = { k: 'stop' }; break; }
          res = { k: 'fall', where: 'gap' };
          break;
        }
        u.pos = nx;
        moved++;
        this.enter(u, nx, true);
        if (!this.alive(u)) return { moved };
      }
      const be = this.vb(u, 'are', 'is');
      if (moved) this.log(`${this.Nm(u)} ${be} ${verb} to ${this.tname(u.pos)}.`, { sfx: 'push' });
      const P = moved ? (u.kind === 'hero' ? 'You' : 'It') : this.Nm(u);
      if (res && res.k === 'wall') {
        const dmg = this.impactDmg(res.left, o.byHero);
        this.log(`${P} ${this.vb(u, 'slam', 'slams')} into the wall for ${dmg} impact.`, { sfx: 'impact' });
        this.hurt(u, dmg, { pierce: true, impact: true, byHero: o.byHero });
        if (o.byHero) this.fire('impact', u, null);
      } else if (res && res.k === 'unit') {
        const dmg = this.impactDmg(res.left, o.byHero);
        this.log(`${P} ${this.vb(u, 'slam', 'slams')} into ${this.nm(res.b)}. Both take ${dmg} impact.`, { sfx: 'impact' });
        this.hurt(u, dmg, { pierce: true, impact: true, byHero: o.byHero });
        this.hurt(res.b, dmg, { pierce: true, impact: true, byHero: o.byHero });
        if (o.byHero) this.fire('impact', u, res.b);
      } else if (res && res.k === 'fall') {
        this.fall(u, res.where, P);
      }
      this.reap();
      return { moved, res };
    }
    impactDmg(left, byHero) { return R.IMPACT * left + (byHero ? this.q('impactBonus') : 0); }
    fall(u, where, P) {
      P = P || this.Nm(u);
      if (u.kind === 'hero') {
        const loss = this.hurt(u, R.BRINK, { pierce: true, brink: true });
        this.log(loss ? `You catch yourself at the brink and take ${loss}.` : 'You catch yourself at the brink, unhurt.', { sfx: 'impact' });
        return;
      }
      if (this.big(u)) {
        const dmg = u.tier === 'boss' ? 18 : 12;
        const loss = this.hurt(u, dmg, { pierce: true, byHero: true });
        this.addSt(u, 'stunned', 1, true);
        this.log(`${P} ${where === 'gap' ? 'drops into a gap' : 'goes over the edge'} but catches the ledge: ${loss} damage, and it loses its next action.`, { sfx: 'impact' });
        this.fire('ledge', u);
        return;
      }
      this.log(`${P} ${where === 'gap' ? 'drops into a gap' : 'goes over the edge'} and falls into the Hollow!`, { sfx: 'fall' });
      u.fell = true;
      u.hp = 0;
      this.G.stats.falls++;
      this.fire('enemyFell', u);
    }
    // Voluntary movement along the line. Callers check the path first.
    canWalk(u, to) {
      if (!this.inb(to) || to === u.pos || this.at(to)) return false;
      if (this.flying(u)) return true;
      if (!this.solid(to)) return false;
      return this.pathClear(u.pos, to);
    }
    walk(u, to, o) {
      o = o || {};
      const d = sgn(to - u.pos);
      const from = u.pos;
      if (!d) return 0;
      if (o.leap || this.flying(u)) { u.pos = to; this.enter(u, to, false); }
      else {
        for (let p = from + d; ; p += d) {
          u.pos = p;
          this.enter(u, p, false);
          if (!this.alive(u) || p === to) break;
        }
      }
      const dist = Math.abs(u.pos - from);
      if (u.kind === 'hero' && dist > 0) {
        this.S.moved = true;
        if (this.S.mom) this.addSt(u, 'momentum', dist, true);
        this.fire('heroMoved', dist, from);
      }
      this.reap();
      return dist;
    }
    swap(a, b) {
      if (!this.alive(a) || !this.alive(b)) return false;
      if (this.steadfast(b) || this.steadfast(a)) { this.log(`${this.Nm(this.steadfast(b) ? b : a)} won't be moved.`); return false; }
      if (a === this.hero && b.kind === 'enemy') { this.fire('foeMoved', b, 'swapped'); if (!this.alive(b)) return false; }
      const pa = a.pos;
      a.pos = b.pos;
      b.pos = pa;
      this.log(`${this.Nm(a)} and ${this.nm(b)} swap places.`, { sfx: 'push' });
      if (a === this.hero) this.S.moved = true;
      this.enter(a, a.pos, true);
      this.enter(b, b.pos, true);
      this.reap();
      return true;
    }

    // ---------- the hero's free step ----------
    stepsMax() { return 1 + this.q('extraSteps'); }
    stepRange() { return 1 + this.q('stepRange'); }
    stepBlock() {
      if (this.S.phase !== 'player') return 'The battle is over.';
      if (this.q('noStep') > 0) return 'Your gauntlets are too heavy to step.';
      if (this.S.stepsUsed >= this.stepsMax()) return 'You have already stepped this turn.';
      if (st(this.hero, 'rooted')) return 'You are Rooted.';
      if (this.S.hand.some((c) => c.id === 'c_vertigo')) return 'Vertigo grips you. No free step while it is in your hand.';
      return '';
    }
    stepTargets() {
      if (this.stepBlock()) return [];
      const range = this.stepRange();
      const leap = this.q('stepLeap') > 0;
      const h = this.hero.pos;
      const out = [];
      for (const d of [-1, 1]) {
        for (let k = 1; k <= range; k++) {
          const p = h + d * k;
          if (!this.inb(p)) break;
          if (leap) { if (this.free(p)) out.push(p); continue; }
          if (this.free(p)) { out.push(p); continue; }
          if (k === 1 && this.S.tiles[p].void) { const q = this.hopTarget(h, d); if (q !== null && out.indexOf(q) < 0) out.push(q); }
          break;
        }
      }
      return out.sort((a, b) => a - b);
    }
    step(p) {
      if (this.stepTargets().indexOf(p) < 0) return false;
      this.S.stepsUsed++;
      const h = this.hero.pos;
      const hop = !!this.S.tiles[h + HS.sgn(p - h)].void;
      this.log(hop ? `You leap the gap to ${this.tname(p)}.` : `You step to ${this.tname(p)}.`, { sfx: 'step' });
      this.walk(this.hero, p, { leap: hop || this.q('stepLeap') > 0 });
      return true;
    }

    // ---------- cards ----------
    cost(c) {
      const d = HS.CARDS[c.id];
      const k = HS.cardCost(d, c.up);
      if (k === 'X') return 'X';
      if (c.tmpCost != null) return Math.max(0, c.tmpCost);
      return Math.max(0, k);
    }
    playable(i) {
      const c = this.S.hand[i];
      if (!c) return { ok: false, why: 'No such card.' };
      const d = HS.CARDS[c.id];
      if (this.S.phase !== 'player') return { ok: false, why: 'The battle is over.' };
      if (d.unplayable) return { ok: false, why: 'Unplayable.' };
      const k = this.cost(c);
      if (k !== 'X' && k > this.S.energy) return { ok: false, why: `Needs ${k} energy. You have ${this.S.energy}.` };
      if (k === 'X' && this.S.energy < 1) return { ok: false, why: 'Needs at least 1 energy.' };
      if (d.moves && st(this.hero, 'rooted')) return { ok: false, why: 'You are Rooted and cannot move.' };
      if (d.req) { const why = d.req(this, c); if (why) return { ok: false, why }; }
      if (HS.cardTarget(d, c.up) !== 'none' && !this.options(i).length) return { ok: false, why: d.noTarget || 'No target in reach.' };
      return { ok: true, why: '' };
    }
    options(i) {
      const c = this.S.hand[i];
      const d = HS.CARDS[c.id];
      return this.targets(HS.cardTarget(d, c.up), d.filter ? (o) => d.filter(this, this.resolve(o), c) : null);
    }
    // Target modes: none, adj, line:R, lob:R, tile:R, empty:R, dir, move:R, vault, vaultfoe, any
    targets(mode, filter) {
      const h = this.hero.pos;
      const out = [];
      const [kind, arg] = String(mode).split(':');
      const R1 = arg ? parseInt(arg, 10) : 1;
      const isFoe = (u) => u && u.kind === 'enemy';
      if (kind === 'none') return [];
      if (kind === 'adj') { for (const u of this.adjFoes()) out.push({ u: u.uid, d: sgn(u.pos - h) }); }
      else if (kind === 'line') { for (const d of [-1, 1]) { const u = this.firstUnit(h, d, R1); if (isFoe(u)) out.push({ u: u.uid, d }); } }
      else if (kind === 'lob' || kind === 'any') {
        for (const e of this.foes()) if (kind === 'any' || this.dist(e, this.hero) <= R1) out.push({ u: e.uid, d: sgn(e.pos - h) });
      } else if (kind === 'tile' || kind === 'empty') {
        for (let p = h - R1; p <= h + R1; p++) {
          if (p === h || !this.solid(p)) continue;
          const u = this.at(p);
          if (kind === 'empty' && u) continue;
          out.push({ p, u: u ? u.uid : null, d: sgn(p - h) });
        }
      } else if (kind === 'dir') {
        for (const d of [-1, 1]) if (this.inb(h + d)) out.push({ d });
      } else if (kind === 'move') {
        if (!st(this.hero, 'rooted')) for (const d of [-1, 1]) for (let k = 1; k <= R1; k++) { const p = h + d * k; if (!this.free(p)) break; out.push({ p, d }); }
      } else if (kind === 'vault' || kind === 'vaultfoe') {
        if (!st(this.hero, 'rooted')) for (const d of [-1, 1]) {
          const p1 = h + d, p2 = h + 2 * d;
          if (!this.inb(p1) || !this.free(p2)) continue;
          const u = this.at(p1);
          if (kind === 'vaultfoe' ? isFoe(u) : (u || !this.solid(p1))) out.push({ p: p2, d, u: u ? u.uid : null });
        }
      }
      out.sort((a, b) => ((a.p != null ? a.p : (a.u ? this.unit(a.u).pos : 0)) - (b.p != null ? b.p : (b.u ? this.unit(b.u).pos : 0))) || ((a.d || 0) - (b.d || 0)));
      return filter ? out.filter(filter) : out;
    }
    unit(uid) { if (uid === 'H') return this.hero; return this.S.enemies.find((e) => e.uid === uid) || null; }
    resolve(o) { o = o || {}; return { u: o.u ? this.unit(o.u) : null, p: o.p != null ? o.p : null, d: o.d || 0 }; }
    play(i, opt) {
      const c = this.S.hand[i];
      const chk = this.playable(i);
      if (!chk.ok) return false;
      const d = HS.CARDS[c.id];
      let k = this.cost(c);
      let X = 0;
      if (k === 'X') { X = this.S.energy; k = X; }
      this.S.energy -= k;
      this.S.hand.splice(i, 1);
      this.S.played++;
      this.S.playedTurn++;
      if (d.type === 'attack') { this.S.curAtk = 0; this.S.atkTurn++; }
      const v = (key) => HS.cardVal(d, c.up, key);
      const o = this.resolve(opt);
      this.S.playing = c.id;
      d.play(this, o, v, c, X);
      this.S.playing = null;
      if (d.type === 'attack') { this.S.lastAtk = this.S.curAtk || 0; this.S.flags.hunted = true; }
      if (d.type !== 'power') {
        if (HS.cardFlag(d, c.up, 'exhaust')) { this.S.exhaust.push(c); this.fire('exhausted', c); }
        else this.S.discard.push(c);
      }
      this.G.stats.cards++;
      this.fire('cardPlayed', d, c);
      this.reap();
      return true;
    }
    draw(n, quiet) {
      const got = [];
      for (let i = 0; i < n; i++) {
        if (this.S.hand.length >= R.MAXHAND) break;
        if (!this.S.draw.length) {
          if (!this.S.discard.length) break;
          this.S.draw = HS.shuffle(this.G.rng, this.S.discard);
          this.S.discard = [];
          this.log('You shuffle your discard pile into your draw pile.', { minor: true });
        }
        const c = this.S.draw.pop();
        this.S.hand.push(c);
        got.push(HS.cardName(c));
        const d = HS.CARDS[c.id];
        if (d.onDraw) d.onDraw(this, c);
      }
      if (got.length && !quiet) this.log(`You draw ${HS.listWords(got)}.`, { secret: true });
      return got.length;
    }
    addCard(id, where, up) {
      const c = { uid: 'c' + (this.S.cuid = (this.S.cuid || 9000) + 1), id, up: !!up, temp: true };
      if (where === 'hand' && this.S.hand.length < R.MAXHAND) this.S.hand.push(c);
      else if (where === 'draw') this.S.draw.splice(Math.floor(this.rnd() * (this.S.draw.length + 1)), 0, c);
      else this.S.discard.push(c);
      return c;
    }

    // ---------- content helpers (from the hero's point of view) ----------
    adjFoes() {
      const h = this.hero.pos;
      const out = [];
      for (const d of [-1, 1]) {
        let u = this.at(h + d);
        if (!u && this.inb(h + d) && this.S.tiles[h + d].void) u = this.at(h + 2 * d);
        if (u && u.kind === 'enemy') out.push(u);
      }
      return out;
    }
    foesWithin(r) { return this.foes().filter((e) => this.dist(e, this.hero) <= r).sort((a, b) => this.dist(a, this.hero) - this.dist(b, this.hero)); }
    strike(u, dmg, hits, o) { if (!this.alive(u)) return { loss: 0, killed: false }; return this.hit(this.hero, u, dmg, hits || 1, o); }
    block(n) { return this.gainBlock(this.hero, n + this.q('blockBonus')); }
    push(u, n, o) { if (!this.alive(u)) return null; return this.forceMove(u, this.dirTo(this.hero, u), n, Object.assign({ verb: 'pushed', byHero: true }, o || {})); }
    pushDir(u, d, n, o) { if (!this.alive(u)) return null; return this.forceMove(u, d, n, Object.assign({ verb: 'pushed', byHero: true }, o || {})); }
    pull(u, n) { if (!this.alive(u)) return null; return this.forceMove(u, this.dirTo(u, this.hero), n, { verb: 'pulled', byHero: true, source: this.hero }); }
    pullAll(u) { if (!this.alive(u)) return null; return this.pull(u, this.dist(u, this.hero) - 1); }
    energy(n) { this.S.energy += n; this.log(`You gain ${n} energy.`); }
    apply(u, k, n) {
      if (!this.alive(u)) return;
      if (u.kind === 'enemy' && k === 'exposed') n += this.q('exposeTurns');
      this.addSt(u, k, n);
    }
    burnFoe(u, n) { this.burn(u, n, 'hero'); }
    moveHero(p, o) {
      if (p === this.hero.pos) return 0;
      this.log(`You move to ${this.tname(p)}.`, { sfx: 'step' });
      return this.walk(this.hero, p, o);
    }
    dashTo(u) { // move next to an enemy along a clear path
      const d = this.dirTo(this.hero, u);
      const dest = u.pos - d;
      if (dest === this.hero.pos) return 0;
      return this.moveHero(dest);
    }
    momentum() { return st(this.hero, 'momentum'); }
    spendMomentum() { const m = this.momentum(); delete this.hero.st.momentum; if (m) this.log(`You spend ${m} Momentum.`); return m; }
    power(k, n) {
      const had = st(this.hero, k);
      this.hero.st[k] = had + n;
      const p = HS.POWERS[k];
      this.log(`${p ? p.name : k}${had ? ' grows stronger' : ' takes hold'}.`, { sfx: 'power' });
      if (p && p.onGain) p.onGain(this, this.hero.st[k]);
    }
    healHero(n) { const h = this.heal(this.hero, n); this.log(`You heal ${h}.`, { sfx: 'heal' }); return h; }
    pinned(u) { // nothing open behind it (wall, edge, gap or another unit), or it can't be moved at all
      if (this.steadfast(u)) return true;
      const d = this.dirTo(this.hero, u);
      const b = u.pos + d;
      return !this.free(b);
    }

    // ---------- turns ----------
    heroStart() {
      this.S.turn++;
      const h = this.hero;
      if (!st(h, 'bastion')) h.block = 0;
      delete h.st.evasion; delete h.st.riposte; delete h.st.smoke; delete h.st.spearwall;
      if (h.st.anchored) { h.st.anchored--; if (h.st.anchored <= 0) delete h.st.anchored; }
      this.S.moved = false; this.S.stepsUsed = 0; this.S.playedTurn = 0; this.S.atkTurn = 0;
      this.S.flags.turnFlags = {};
      if (this.feat(h.pos) === 'ward') this.gainBlock(h, 5);
      if (st(h, 'burn')) this.tickBurn(h);
      if (this.S.phase !== 'player') return;
      this.S.energy = 3 + this.q('energyBonus');
      this.fire('turnStart');
      if (this.S.turn === 1) this.fire('firstTurn');
      this.draw(R.HAND + this.q('drawBonus'), true);
      for (const e of this.foes()) e.intent = this.pickIntent(e);
      this.reap();
    }
    heroEnd() {
      this.fire('turnEnd');
      const keep = [];
      for (const c of this.S.hand) {
        const d = HS.CARDS[c.id];
        if (d.endInHand) d.endInHand(this, c);
        if (HS.cardFlag(d, c.up, 'ethereal')) { this.S.exhaust.push(c); continue; }
        if (HS.cardFlag(d, c.up, 'retain')) { keep.push(c); continue; }
        this.S.discard.push(c);
      }
      this.S.hand = keep;
      const h = this.hero;
      if (h.st.flex) { h.st.strength = (h.st.strength || 0) - h.st.flex; if (!h.st.strength) delete h.st.strength; delete h.st.flex; }
      if (!this.S.moved && st(h, 'momentum') && !st(h, 'perfect_form')) { delete h.st.momentum; this.log('Your momentum fades.', { minor: true }); }
      for (const k of ['weak', 'exposed', 'rooted']) if (h.st[k]) { h.st[k]--; if (h.st[k] <= 0) delete h.st[k]; }
      this.reap();
    }
    enemyPhase() {
      const order = this.foes().slice().sort((a, b) => (this.dist(a, this.hero) - this.dist(b, this.hero)) || (a.pos - b.pos));
      for (const e of order) {
        if (this.S.phase !== 'player') break;
        if (!this.alive(e)) continue;
        this.actor = e;
        if (!this.has(e, 'keepBlock')) e.block = 0;
        if (e.mem.tempThorns) { delete e.st.thorns; e.mem.tempThorns = false; }
        if (this.feat(e.pos) === 'ward') this.gainBlock(e, 5, true);
        if (st(e, 'burn')) this.tickBurn(e);
        if (this.alive(e) && this.S.phase === 'player') {
          if (st(e, 'stunned')) { delete e.st.stunned; this.log(`${e.name} is stunned and loses its action.`); }
          else this.act(e);
        }
        if (this.alive(e)) for (const k of ['weak', 'exposed', 'rooted', 'anchored']) if (e.st[k]) { e.st[k]--; if (e.st[k] <= 0) delete e.st[k]; }
        this.actor = null;
        this.reap();
      }
      this.actor = null;
    }
    roundEnd() {
      this.actor = { uid: 'env' };
      for (const u of this.units()) {
        const t = this.tile(u.pos);
        if (t && t.fire > 0 && !this.flying(u)) {
          this.burn(u, R.FIRE_BURN, 'fire');
          const inf = st(this.hero, 'inferno');
          if (inf && this.alive(u) && !(u.kind === 'hero' && this.q('fireImmune') > 0)) {
            const loss = this.hurt(u, inf, { pierce: true, byHero: u.kind === 'enemy' });
            this.log(`Inferno: ${this.nm(u)} ${this.vb(u, 'take', 'takes')} ${loss}.`);
          }
        }
      }
      for (let p = 0; p < this.S.len; p++) {
        const t = this.S.tiles[p];
        if (t.fire > 0) { t.fire--; if (!t.fire) this.log(`The fire on ${this.tname(p)} burns out.`, { minor: true }); }
      }
      const f = this.S.fray;
      if (f && this.S.turn >= f.next && this.S.phase === 'player') {
        const p = this.frayTile();
        if (p !== null) { this.log('The span frays.'); this.crumble(p); }
        f.next += f.every;
        f.side = -f.side;
        if (this.endAt(f.side) !== 'void') f.side = -f.side;
      }
      this.actor = null;
      this.reap();
    }
    endTurn() {
      if (this.S.phase !== 'player') return;
      this.fc = {};
      this.heroEnd();
      if (this.S.phase !== 'player') return;
      this.log('Enemy turn.', { sfx: 'enemy', mark: 'enemy' });
      this.enemyPhase();
      if (this.S.phase !== 'player') return;
      this.roundEnd();
      if (this.S.phase !== 'player') return;
      this.heroStart();
    }

    // ---------- enemies ----------
    clearShot(e, range) { const u = this.firstUnit(e.pos, this.dirTo(e, this.hero), range); return u === this.hero; }
    cycle(e, pat) { return pat[(e.picks || 0) % pat.length]; }
    last(e) { return e.hist[e.hist.length - 1]; }
    pickIntent(e) {
      const d = this.def(e);
      if (st(e, 'stunned')) return { kind: 'stunned', key: null };
      const key = d.ai ? d.ai(e, this) : this.cycle(e, d.pattern || Object.keys(d.moves));
      const m = d.moves[key];
      const it = { key, kind: m.kind };
      for (const f of ['dmg', 'hits', 'range', 'push', 'pull', 'status', 'amt', 'block', 'allies', 'str', 'all', 'unit', 'count', 'fire', 'splash', 'crumble', 'heal', 'selfBlock', 'card', 'drain', 'noMove']) if (m[f] !== undefined) it[f] = m[f];
      if (m.kind === 'lob' || m.kind === 'smash' || m.tileLock) it.tile = m.tileFn ? m.tileFn(e, this) : this.hero.pos;
      if (m.kind === 'charge') it.dir = this.dirTo(e, this.hero) || 1;
      e.hist.push(key);
      e.picks = (e.picks || 0) + 1;
      if (e.hist.length > 12) e.hist.splice(0, e.hist.length - 12);
      return it;
    }
    moveName(e) { const it = e.intent; if (!it || !it.key) return 'Stunned'; return this.def(e).moves[it.key].name; }
    intentDmg(e) {
      const it = e.intent;
      const m = this.def(e).moves[it.key] || {};
      const base = m.dmgFn ? m.dmgFn(e, this) : it.dmg;
      return this.atkDmg(e, base || 0, this.hero);
    }
    intentText(e) {
      const it = e.intent;
      if (!it) return 'No plan.';
      if (it.kind === 'stunned' || st(e, 'stunned')) return 'Stunned: loses its next action.';
      const d = this.def(e);
      const m = d.moves[it.key];
      const nm = m.name;
      const dm = it.dmg || m.dmgFn ? this.intentDmg(e) : 0;
      const hits = it.hits && it.hits > 1 ? ` times ${it.hits}` : '';
      const extra = [];
      if (it.push) extra.push(`shoves you ${it.push}`);
      if (it.status) extra.push(`you gain ${it.amt} ${HS.statusName(it.status)}`);
      if (it.selfBlock) extra.push(`it gains ${it.selfBlock} block`);
      if (it.card) extra.push(`adds ${HS.CARDS[it.card].name} to your discard pile`);
      if (it.drain) extra.push('heals by the damage dealt');
      const ex = extra.length ? ', ' + extra.join(', ') : '';
      switch (it.kind) {
        case 'melee': return `${nm}: ${dm} damage${hits}, melee${ex}.`;
        case 'reach': return `${nm}: ${dm} damage${hits}, reach ${it.range || 2}${ex}.`;
        case 'shot': return `${nm}: ${dm} damage${hits}, ranged ${it.range || 5}, hits the first unit in its line${ex}.`;
        case 'pierce': return `${nm}: ${dm} damage to every unit in its line, range ${it.range || 5}${ex}.`;
        case 'hook': return `${nm}: drags you ${it.pull || 2} toward it${dm ? `, ${dm} damage` : ''}, range ${it.range || 3}.`;
        case 'lob': case 'smash': {
          const parts = [`${nm} on ${this.tname(it.tile)}`];
          let s = `${parts[0]}: ${dm} damage to whoever stands there`;
          if (it.splash) s += `, ${this.atkDmg(e, it.splash, null)} to the tiles beside it`;
          if (it.fire) s += ', sets it on fire';
          if (it.crumble) s += ', breaks the tile';
          return s + '.';
        }
        case 'charge': return `${nm}, charging ${it.dir < 0 ? 'left' : 'right'}: ${dm} damage to the first unit in its path, knocks it back ${it.push || 1}.`;
        case 'block': return `${nm}: gains ${it.block} block${it.allies ? `, allies gain ${it.allies}` : ''}.`;
        case 'buff': return `${nm}: ${it.all ? 'every enemy gains' : 'gains'} ${it.str} Strength${it.block ? `, gains ${it.block} block` : ''}.`;
        case 'debuff': return `${nm}: ${it.status ? `you gain ${it.amt} ${HS.statusName(it.status)}` : 'a curse'}${it.card ? `${it.status ? ', ' : ''}adds ${HS.CARDS[it.card].name} to your discard pile` : ''}.`;
        case 'summon': return `${nm}: calls ${it.count || 1} ${HS.ENEMIES[it.unit].name}${(it.count || 1) > 1 ? 's' : ''}.`;
        case 'heal': return `${nm}: heals ${it.all ? 'every enemy' : 'itself'} by ${it.heal}.`;
        case 'move': return `${nm}: repositions.`;
        case 'special': return m.desc ? m.desc(e, this, dm) : `${nm}.`;
        default: return nm + '.';
      }
    }
    // Movement before an action
    approach(e, want) {
      if (st(e, 'rooted') || !this.alive(this.hero)) return;
      const spd = this.speed(e);
      const h = this.hero.pos;
      if (this.flying(e)) {
        let best = e.pos, bestScore = Infinity;
        for (let p = e.pos - spd; p <= e.pos + spd; p++) {
          if (!this.inb(p) || (p !== e.pos && this.at(p)) || p === h) continue;
          const dh = Math.abs(p - h);
          const score = (dh <= want ? 0 : 100 + dh) + Math.abs(p - e.pos) * 0.1 + (sgn(p - h) === sgn(e.pos - h) ? 0 : 0.05);
          if (score < bestScore) { bestScore = score; best = p; }
        }
        if (best !== e.pos) { this.walk(e, best); if (this.alive(e)) this.log(`${e.name} flies to ${this.tname(best)}.`); }
        return;
      }
      const dir = this.dirTo(e, this.hero);
      let n = 0;
      const done = () => (want === 1 ? this.inMelee(e, this.hero) : this.dist(e, this.hero) <= want);
      while (n < spd && !done()) {
        const nx = e.pos + dir;
        if (!this.free(nx)) {
          const q = n === 0 && this.solid(e.pos) ? this.hopTarget(e.pos, dir) : null;
          if (q === null || Math.abs(q - this.hero.pos) < 1) break;
          e.pos = q;
          this.log(`${e.name} leaps the gap to ${this.tname(q)}.`);
          this.enter(e, q, false);
          return;
        }
        e.pos = nx;
        n++;
        this.enter(e, nx, false);
        if (!this.alive(e)) return;
      }
      if (n) this.log(`${e.name} advances to ${this.tname(e.pos)}.`);
    }
    backOff(e) {
      if (st(e, 'rooted')) return;
      const away = -this.dirTo(e, this.hero);
      const nx = e.pos + away;
      const ok = this.flying(e) ? (this.inb(nx) && !this.at(nx)) : this.free(nx);
      if (ok) { this.walk(e, nx); if (this.alive(e)) this.log(`${e.name} backs away to ${this.tname(nx)}.`); }
    }
    position(e, it) { // before a ranged action
      if (it.noMove) return;
      const style = this.def(e).move || 'approach';
      if (style === 'hold') return;
      const range = it.range || 5;
      if (style === 'kite' && this.dist(e, this.hero) <= 1) { this.backOff(e); return; }
      if (this.dist(e, this.hero) > range) this.approach(e, range);
    }
    positionPassive(e, it) {
      if (it && it.noMove) return;
      const style = this.def(e).move || 'approach';
      if (style === 'approach') this.approach(e, 1);
      else if (style === 'kite' && this.dist(e, this.hero) <= 1) this.backOff(e);
    }
    after(e, it, r) {
      if (r && r.landed === 0) return;
      if (!this.alive(e)) return;
      const h = this.hero;
      if (it.drain && r && r.loss) { this.heal(e, r.loss); this.log(`${e.name} drinks ${r.loss} life.`); }
      if (it.push && this.alive(h)) this.forceMove(h, this.dirTo(e, h), it.push, { verb: 'shoved' });
      if (it.status && this.alive(h)) this.addSt(h, it.status, it.amt || 1);
      if (it.selfBlock) this.gainBlock(e, it.selfBlock);
      if (it.card) { this.addCard(it.card, 'discard'); this.log(`${HS.CARDS[it.card].name} is added to your discard pile.`); }
    }
    act(e) {
      const it = e.intent;
      if (!it || !it.key) return;
      const d = this.def(e);
      const m = d.moves[it.key] || {};
      const pre = `${e.name}: ${m.name}.`;
      const h = this.hero;
      switch (it.kind) {
        case 'melee': case 'reach': {
          const want = it.kind === 'melee' ? 1 : (it.range || 2);
          if (!it.noMove && (d.move || 'approach') !== 'hold') this.approach(e, want);
          if (!this.alive(e)) return;
          if (want === 1 ? this.inMelee(e, h) : this.dist(e, h) <= want) {
            const base = m.dmgFn ? m.dmgFn(e, this) : it.dmg;
            const r = this.hit(e, h, base, it.hits || 1, { pre, melee: true });
            this.after(e, it, r);
          } else this.log(`${pre} It can't reach you.`);
          break;
        }
        case 'shot': case 'pierce': case 'hook': {
          this.position(e, it);
          if (!this.alive(e)) return;
          const dir = this.dirTo(e, h);
          const range = it.range || (it.kind === 'hook' ? 3 : 5);
          if (it.kind === 'pierce') {
            const tg = this.unitsInDir(e.pos, dir, range);
            if (!tg.length) { this.log(`${pre} It hits nothing.`); break; }
            this.log(pre);
            for (const t of tg) { const r = this.hit(e, t, it.dmg, it.hits || 1, { melee: false }); if (t === h) this.after(e, it, r); }
            break;
          }
          const t = this.firstUnit(e.pos, dir, range);
          if (!t) { this.log(`${pre} You are out of range.`); break; }
          if (it.kind === 'hook') {
            if (t !== h) {
              this.log(`${pre} The hook catches ${t.name} instead.`);
              this.forceMove(t, -dir, it.pull || 2, { verb: 'dragged', source: e });
              break;
            }
            if (st(h, 'smoke')) { this.log(`${pre} It misses you in the smoke.`); break; }
            if (it.dmg) this.hit(e, h, it.dmg, 1, { pre, melee: false }); else this.log(pre);
            if (this.alive(h)) this.forceMove(h, -dir, it.pull || 2, { verb: 'dragged', source: e });
            break;
          }
          const r = this.hit(e, t, it.dmg, it.hits || 1, { pre: t === h ? pre : `${pre} It hits ${t.name}.`, melee: false });
          if (t === h) this.after(e, it, r);
          break;
        }
        case 'lob': case 'smash': {
          const p = it.tile;
          const head = `${e.name}: ${m.name} on ${this.tname(p)}.`;
          const u = this.solid(p) || this.flying(this.at(p) || {}) ? this.at(p) : null;
          if (u === h) { const r = this.hit(e, h, it.dmg, it.hits || 1, { pre: head, melee: false }); this.after(e, it, r); }
          else if (u) { this.log(`${head} It hits ${u.name}.`); this.hit(e, u, it.dmg, it.hits || 1, { melee: false }); }
          else this.log(`${head} It hits nothing.`);
          if (it.splash) for (const q of [p - 1, p + 1]) { const v = this.at(q); if (v && v !== e) this.hit(e, v, it.splash, 1, { pre: `The blast reaches ${this.tname(q)}.`, melee: false }); }
          if (it.fire) this.ignite(p, it.fire);
          if (it.crumble) this.crumble(p);
          break;
        }
        case 'charge': {
          const dir = it.dir;
          this.log(`${e.name}: ${m.name}, charging ${dir < 0 ? 'left' : 'right'}.`);
          let steps = 0;
          while (steps < 20) {
            const nx = e.pos + dir;
            if (!this.inb(nx) || (this.S.tiles[nx].void && !this.flying(e))) { this.log(`It skids to a stop at ${this.inb(nx) || this.endAt(dir) === 'void' ? 'the brink' : 'the wall'}.`); break; }
            const b = this.at(nx);
            if (b) {
              const r = this.hit(e, b, it.dmg, 1, { melee: true, pre: steps ? `It slams into ${this.nm(b)}.` : '' });
              if (this.alive(b) && this.alive(e)) this.forceMove(b, dir, it.push || 1, { verb: 'knocked back' });
              if (b === h) this.after(e, Object.assign({}, it, { push: 0 }), r);
              break;
            }
            e.pos = nx; steps++;
            this.enter(e, nx, false);
            if (!this.alive(e)) break;
          }
          break;
        }
        case 'block': {
          this.positionPassive(e, it);
          if (!this.alive(e)) return;
          this.gainBlock(e, it.block, true);
          let s = `${pre} It gains ${it.block} block`;
          if (it.allies) { for (const a of this.foes()) if (a !== e) this.gainBlock(a, it.allies, true); s += `, and its allies gain ${it.allies}`; }
          this.log(s + '.', { sfx: 'block' });
          break;
        }
        case 'buff': {
          this.positionPassive(e, it);
          if (!this.alive(e)) return;
          const tg = it.all ? this.foes() : [e];
          for (const a of tg) this.addSt(a, 'strength', it.str, true);
          if (it.block) this.gainBlock(e, it.block, true);
          this.log(`${pre} ${it.all ? 'Every enemy gains' : 'It gains'} ${it.str} Strength${it.block ? ` and ${it.block} block` : ''}.`, { sfx: 'power' });
          break;
        }
        case 'debuff': {
          this.positionPassive(e, it);
          if (!this.alive(e)) return;
          this.log(pre);
          if (it.status) this.addSt(h, it.status, it.amt || 1);
          if (it.card) { for (let i = 0; i < (it.count || 1); i++) this.addCard(it.card, 'discard'); this.log(`${HS.CARDS[it.card].name} is added to your discard pile.`); }
          break;
        }
        case 'summon': {
          const n = this.summon(e, it.unit, it.count || 1);
          this.log(n ? `${pre} ${n === 1 ? 'A' : n} ${HS.ENEMIES[it.unit].name}${n > 1 ? 's' : ''} ${n > 1 ? 'appear' : 'appears'}.` : `${pre} There is no room. Nothing comes.`, { sfx: 'summon' });
          break;
        }
        case 'heal': {
          this.positionPassive(e, it);
          if (!this.alive(e)) return;
          const tg = it.all ? this.foes() : [e];
          for (const a of tg) this.heal(a, it.heal);
          this.log(`${pre} ${it.all ? 'Every enemy heals' : 'It heals'} ${it.heal}.`, { sfx: 'heal' });
          break;
        }
        case 'move': { this.positionPassive(e, it); break; }
        case 'special': { d.special[it.key](e, this, it, pre); break; }
        default: break;
      }
      if (d.afterAct && this.alive(e)) d.afterAct(e, this, it);
      this.reap();
    }
    summon(e, id, count) {
      const spots = [];
      for (let p = 0; p < this.S.len; p++) if (this.free(p)) spots.push(p);
      const from = e ? e.pos : this.hero.pos;
      spots.sort((a, b) => (Math.abs(a - from) - Math.abs(b - from)) || (Math.abs(b - this.hero.pos) - Math.abs(a - this.hero.pos)));
      const nearHero = (p) => Math.abs(p - this.hero.pos) <= 1;
      const ok = spots.filter((p) => !nearHero(p)).concat(spots.filter(nearHero));
      let n = 0;
      for (const p of ok) {
        if (n >= count) break;
        const s = this.spawn(id, p);
        s.intent = { kind: 'special', key: null };
        s.intent = this.pickIntent(s);
        n++;
      }
      return n;
    }
    spawn(id, p) {
      const d = HS.ENEMIES[id];
      const tier = d.tier || 'normal';
      const hp = Math.max(1, Math.round(HS.rint(this.G.rng, d.hp[0], d.hp[1]) * (this.S.hpMult[tier] || 1)));
      const e = { kind: 'enemy', uid: 'e' + this.S.uidN++, id, name: d.name, hp, maxHp: hp, pos: p, block: 0, st: {}, intent: null, hist: [], mem: {}, tier, phase: 0 };
      const same = this.S.enemies.filter((x) => x.id === id);
      if (same.length) {
        if (!same[0].letter) { same[0].letter = 'A'; same[0].name = d.name + ' A'; }
        e.letter = String.fromCharCode(65 + same.length);
        e.name = d.name + ' ' + e.letter;
      }
      this.S.enemies.push(e);
      if (d.start) d.start(e, this);
      return e;
    }

    // ---------- tonics ----------
    tonicOptions(slot) { const id = this.G.tonics[slot]; const d = HS.TONICS[id]; return this.targets(d.target || 'none'); }
    tonicUsable(slot) {
      const id = this.G.tonics[slot];
      if (!id) return { ok: false, why: 'Empty slot.' };
      if (this.S.phase !== 'player') return { ok: false, why: 'The battle is over.' };
      const d = HS.TONICS[id];
      if ((d.target || 'none') !== 'none' && !this.tonicOptions(slot).length) return { ok: false, why: 'No target in reach.' };
      return { ok: true };
    }
    useTonic(slot, opt) {
      if (!this.tonicUsable(slot).ok) return false;
      const id = this.G.tonics[slot];
      this.G.tonics[slot] = null;
      HS.TONICS[id].use(this, this.resolve(opt));
      this.G.stats.tonics++;
      this.reap();
      return true;
    }
  }
  HS.Combat = Combat;

  // ---------- starting a battle ----------
  HS.startCombat = function (G, enc, kind) {
    const rng = G.rng;
    const mirror = !enc.fixed && HS.rngNext(rng) < 0.5;
    const len = enc.len;
    const mp = (p) => (mirror ? len - 1 - p : p);
    const tiles = [];
    for (let i = 0; i < len; i++) tiles.push({ void: false, fire: 0, feat: null, trap: null });
    let ends = { L: enc.ends[0], R: enc.ends[1] };
    if (mirror) ends = { L: ends.R, R: ends.L };
    for (const g of enc.gaps || []) tiles[mp(g)].void = true;
    for (const f of enc.feats || []) tiles[mp(f[0])].feat = f[1];
    const depth = G.depth || 0;
    const gentle = depth < 0;
    const hpMult = {
      normal: gentle ? 0.8 : 1 + (depth >= 2 ? 0.1 : 0),
      elite: gentle ? 0.8 : 1 + (depth >= 8 ? 0.15 : 0),
      boss: gentle ? 0.85 : 1 + (depth >= 4 ? 0.15 : 0),
    };
    let fray = enc.fray || 0;
    if (!fray && G.relics.some((r) => r.id === 'b_compass') && (ends.L === 'void' || ends.R === 'void')) fray = 3;
    if (!fray && depth >= 9 && kind !== 'boss' && (ends.L === 'void' || ends.R === 'void')) fray = 4;
    G.combat = {
      len, tiles, ends, place: enc.place || 'A narrow span', enc: enc.id, kind,
      hero: { kind: 'hero', uid: 'H', pos: mp(enc.hero), block: 0, st: {} },
      enemies: [], uidN: 1, draw: [], hand: [], discard: [], exhaust: [],
      energy: 0, turn: 0, stepsUsed: 0, moved: false, phase: 'player', log: [],
      fray: fray ? { every: fray, next: fray, side: ends.L === 'void' && ends.R !== 'void' ? -1 : ends.R === 'void' && ends.L !== 'void' ? 1 : (HS.rngNext(rng) < 0.5 ? -1 : 1) } : null,
      hpMult, foeDmg: gentle ? 0.8 : depth >= 7 ? 1.1 : 1,
      played: 0, playedTurn: 0, atkTurn: 0, curAtk: 0, lastAtk: 0, mom: G.hero === 'duelist', flags: {}, playing: null,
    };
    const x = new Combat(G);
    // fray only bites on void ends
    if (x.S.fray && x.S.ends.L !== 'void' && x.S.ends.R !== 'void') x.S.fray = null;
    if (x.S.fray && x.S.fray.side < 0 && x.S.ends.L !== 'void') x.S.fray.side = 1;
    if (x.S.fray && x.S.fray.side > 0 && x.S.ends.R !== 'void') x.S.fray.side = -1;
    for (const f of enc.foes) x.spawn(f[0], mp(f[1]));
    // an extra tile feature now and then
    if (!enc.fixed && HS.rngNext(rng) < 0.35) {
      const open = [];
      for (let p = 0; p < len; p++) if (x.free(p) && !tiles[p].feat && Math.abs(p - x.hero.pos) > 0) open.push(p);
      if (open.length) tiles[HS.pick(rng, open)].feat = HS.pick(rng, ['might', 'ward', 'spikes', 'might', 'ward']);
    }
    const deck = G.deck.map((c) => ({ uid: c.uid, id: c.id, up: c.up }));
    HS.shuffle(rng, deck);
    const innate = deck.filter((c) => HS.cardFlag(HS.CARDS[c.id], c.up, 'innate'));
    x.S.draw = deck.filter((c) => innate.indexOf(c) < 0).concat(innate);
    x.fire('combatStart');
    x.heroStart();
    return x;
  };

  // Copies the game, runs fn on the copy, and reports what happened. Used for target previews.
  HS.preview = function (G, fn) {
    const G2 = HS.clone(G);
    const x = new Combat(G2);
    x.sim = true;
    const n0 = G2.combat.log.length;
    fn(x);
    const lines = G2.combat.log.slice(n0).filter((l) => !l.secret && !l.minor).map((l) => l.t);
    return { lines, G: G2, x };
  };

  // What happens if the hero ends the turn right now.
  HS.forecast = function (G) {
    if (!G.combat || G.combat.phase !== 'player') return null;
    const G2 = HS.clone(G);
    const x = new Combat(G2);
    x.sim = true;
    const hp0 = G2.hp;
    const n0 = G2.combat.log.length;
    x.fc = {};
    x.heroEnd();
    if (x.S.phase === 'player') x.enemyPhase();
    if (x.S.phase === 'player') x.roundEnd();
    return {
      loss: Math.max(0, hp0 - G2.hp),
      dead: G2.hp <= 0 || x.S.phase === 'lost',
      won: x.S.phase === 'won',
      per: x.fc,
      burnNext: st(x.hero, 'burn'),
      lines: G2.combat.log.slice(n0).filter((l) => !l.secret).map((l) => l.t),
      entries: G2.combat.log.slice(n0).filter((l) => !l.secret),
    };
  };
})(HS);

if (typeof module !== 'undefined') module.exports = HS;
