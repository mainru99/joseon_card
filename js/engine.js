/*
  전투 규칙 엔진. 화면을 전혀 모르는 순수 상태 기계다.
  상태는 그대로 JSON으로 저장할 수 있고, apply(상태, 행동)이 상태를 바꾸면서 화면이 재생할 사건 목록을 돌려준다.
  단계: act(카드 쓰기/포기) -> defend(방어 응답) -> act ... -> drop(손패 7장 맞추기) -> 다음 라운드
*/
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const HP = 30, AP = 3, HAND0 = 5, DRAW = 2, HANDMAX = 7, MISS = 2, DECK = 30, COPY = 3;
  const card = AD.card;
  let out = null;
  const emit = e => { if (out) out.push(e); };

  function rnd(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  const def = (s, u) => card[s.ids[u]];
  const fieldCard = s => (s.field ? card[s.field.id] : null);

  function player() {
    return { hp: HP, ap: 0, deck: [], hand: [], disc: [], regen: [], lock: false, boost: 0, guarded: false, last: null };
  }

  function create(deckA, deckB, opt) {
    opt = opt || {};
    const s = { v: 1, seed: (opt.seed != null ? opt.seed : Math.random() * 4294967296) | 0, ids: deckA.concat(deckB), round: 0, first: 0, turn: 0, phase: 'act', passes: 0, field: null, pend: null, over: null, p: [player(), player()] };
    s.p[0].deck = deckA.map((_, i) => i);
    s.p[1].deck = deckB.map((_, i) => deckA.length + i);
    if (!opt.keepOrder) { shuffle(s, s.p[0].deck); shuffle(s, s.p[1].deck); }
    s.first = opt.first != null ? opt.first : (rnd(s) < 0.5 ? 0 : 1);
    return s;
  }
  function start(s) {
    out = [];
    for (let w = 0; w < 2; w++) take(s, w, HAND0, 'start');
    beginRound(s);
    const e = out; out = null; return e;
  }

  /* 덱 위에서 n장. 모자라면 1장당 체력 2를 잃는다. */
  function take(s, w, n, why) {
    const p = s.p[w], got = [];
    let miss = 0;
    for (let i = 0; i < n; i++) { if (p.deck.length) { const u = p.deck.pop(); p.hand.push(u); got.push(u); } else miss++; }
    if (got.length) emit({ t: 'draw', who: w, us: got, deck: p.deck.length, why });
    if (miss) { p.hp -= miss * MISS; emit({ t: 'empty', who: w, miss, n: miss * MISS, hp: Math.max(0, p.hp) }); }
  }
  function heal(s, w, n, el, why) {
    const p = s.p[w], f = fieldCard(s);
    if (f && f.fx === 'heal' && f.el === el) n += 1;
    const got = Math.min(n, HP - p.hp);
    if (got > 0) p.hp += got;
    emit({ t: 'heal', who: w, n: Math.max(0, got), hp: p.hp, why });
  }
  function checkOver(s, why) {
    if (s.over) return true;
    const a = s.p[0].hp <= 0, b = s.p[1].hp <= 0;
    if (!a && !b) return false;
    s.p[0].hp = Math.max(0, s.p[0].hp); s.p[1].hp = Math.max(0, s.p[1].hp);
    s.over = { winner: a && b ? -1 : a ? 1 : 0, why, round: s.round };
    s.phase = 'over'; s.pend = null;
    emit({ t: 'over', winner: s.over.winner, why });
    return true;
  }

  function beginRound(s) {
    s.round++;
    emit({ t: 'round', n: s.round, first: s.first });
    for (const w of [s.first, 1 - s.first]) {
      const p = s.p[w];
      p.ap = AP; p.lock = false; p.boost = 0; p.guarded = false;
      emit({ t: 'ap', who: w, ap: AP });
    }
    for (const w of [s.first, 1 - s.first]) {
      const p = s.p[w];
      if (p.regen.length) {
        for (const r of p.regen) { heal(s, w, r.n, r.el, r.id); r.left--; }
        p.regen = p.regen.filter(r => r.left > 0);
      }
    }
    if (s.round > 1) for (const w of [s.first, 1 - s.first]) take(s, w, DRAW, 'round');
    if (checkOver(s, 'empty')) return;
    s.turn = s.first; s.phase = 'act'; s.passes = 0; s.pend = null;
    emit({ t: 'turn', who: s.turn });
  }
  function endRound(s) {
    emit({ t: 'end', n: s.round });
    nextDrop(s, s.first);
  }
  function nextDrop(s, w) {
    for (const x of w === s.first ? [s.first, 1 - s.first] : [w]) {
      if (s.p[x].hand.length > HANDMAX) { s.phase = 'drop'; s.turn = x; emit({ t: 'askdrop', who: x, n: s.p[x].hand.length - HANDMAX }); return; }
    }
    s.first = 1 - s.first;
    beginRound(s);
  }

  /* 카드가 내는 피해. 화면의 계산식 표시에도 같은 값을 쓴다. */
  function power(s, w, c) {
    const me = s.p[w], plus = [];
    let dmg = c.dmg || 0, hits = c.hits || 1;
    if (c.copy) { const l = s.p[1 - w].last; const k = l ? card[l] : null; dmg = k ? k.dmg * (k.hits || 1) : 0; }
    let first = dmg;
    if (c.type === 'atk') {
      if (me.boost) { first += me.boost; plus.push({ why: '강화', n: me.boost }); }
      const f = fieldCard(s);
      if (f && f.fx === 'atk' && f.el === c.el) { first += 1; plus.push({ why: f.name, n: 1 }); }
    }
    if (c.guardPlus && me.guarded) { first += c.guardPlus; plus.push({ why: '되치기', n: c.guardPlus }); }
    return { base: dmg, plus, hits, first, total: first + (hits - 1) * dmg };
  }
  /* 방어 카드 d로 공격 카드 a를 막을 때의 방어력 */
  function guard(s, d, a) {
    const plus = [];
    if (d.blockEl && d.blockEl === a.el) return { all: true, value: 99, base: d.block, plus };
    let v = a.type === 'mag' && d.blockMag != null ? d.blockMag : d.block;
    const base = v;
    if (a.type === 'atk' && AD.EL[d.el].beats === a.el) { v += 1; plus.push({ why: '상성', n: 1 }); }
    const f = fieldCard(s);
    if (f && f.fx === 'def' && f.el === d.el) { v += 1; plus.push({ why: f.name, n: 1 }); }
    if (a.pierce) { const cut = Math.min(v, a.pierce); v -= cut; plus.push({ why: '무시', n: -cut }); }
    return { all: false, value: v, base, plus };
  }
  function outcome(s, w, a, d) {
    const p = power(s, w, a), g = d ? guard(s, d, a) : null, hits = [];
    for (let i = 0; i < p.hits; i++) {
      const raw = i === 0 ? p.first : p.base;
      hits.push(Math.max(0, raw - (i === 0 && g ? g.value : 0)));
    }
    return { p, g, hits, total: hits.reduce((x, y) => x + y, 0) };
  }
  const isHarm = c => !!(c.dmg || c.copy);

  /* 못 쓰는 까닭을 돌려준다. 쓸 수 있으면 null */
  function why(s, w, u) {
    const c = def(s, u), p = s.p[w];
    if (s.phase === 'defend') {
      if (c.type !== 'def') return '지금은 방어 카드만 쓸 수 있습니다';
      if (c.ap > p.ap) return '행동력이 부족합니다';
      return null;
    }
    if (c.type === 'def') return '방어 카드는 공격받을 때 씁니다';
    if (c.ap > p.ap) return '행동력이 부족합니다';
    if (c.hpCost && p.hp <= c.hpCost) return '체력이 부족해 비용을 낼 수 없습니다';
    if (c.type === 'fld' && (s.field ? s.field.id === c.id : c.id === 'p10')) return '이미 같은 필드입니다';
    if (c.pick && !p.disc.length) return '버린 더미가 비어 있습니다';
    if (c.copy && !s.p[1 - w].last) return '상대가 아직 공격 카드를 쓰지 않았습니다';
    return null;
  }
  const guards = (s, w) => (s.p[w].lock ? [] : s.p[w].hand.filter(u => { const c = def(s, u); return c.type === 'def' && c.ap <= s.p[w].ap; }));

  function legal(s) {
    const w = s.turn, p = s.p[w], a = [];
    if (s.phase === 'act') {
      for (const u of p.hand) {
        if (why(s, w, u)) continue;
        const c = def(s, u);
        if (c.pick) { const seen = {}; for (const k of p.disc) { const id = s.ids[k]; if (!seen[id]) { seen[id] = 1; a.push({ t: 'play', u, pick: k }); } } }
        else a.push({ t: 'play', u });
      }
      a.push({ t: 'pass' });
    } else if (s.phase === 'defend') {
      a.push({ t: 'def', u: null });
      for (const u of guards(s, w)) a.push({ t: 'def', u });
    }
    return a;
  }

  function out1(p, u) { const i = p.hand.indexOf(u); if (i >= 0) p.hand.splice(i, 1); }

  function play(s, w, u, pick) {
    const p = s.p[w], c = def(s, u);
    out1(p, u);
    p.ap -= c.ap; s.passes = 0;
    if (c.hpCost) p.hp -= c.hpCost;
    emit({ t: 'use', who: w, u, ap: p.ap, cost: c.hpCost || 0, hp: p.hp });
    if (isHarm(c)) {
      s.pend = { by: w, u };
      const foe = 1 - w;
      if (!c.sure && guards(s, foe).length) { s.phase = 'defend'; s.turn = foe; emit({ t: 'ask', who: foe }); return; }
      strike(s, null, c.sure ? 'sure' : s.p[foe].lock ? 'lock' : 'none');
      return;
    }
    if (c.type === 'fld') {
      if (s.field && s.field.u != null) s.p[s.field.by].disc.push(s.field.u);
      if (c.id === 'p10') { s.field = null; p.disc.push(u); } else s.field = { id: c.id, u, by: w };
      emit({ t: 'field', id: c.id, who: w });
    } else {
      p.disc.push(u);
      if (c.heal) heal(s, w, c.heal, c.el, c.id);
      if (c.boost) { p.boost += c.boost; emit({ t: 'boost', who: w, n: c.boost }); }
      if (c.regen) { p.regen.push({ n: c.regen.n, left: c.regen.left, el: c.el, id: c.id }); emit({ t: 'regen', who: w, left: c.regen.left }); }
      if (c.draw) take(s, w, c.draw, 'card');
      if (c.gain) { p.ap += c.gain; emit({ t: 'ap', who: w, ap: p.ap }); }
      if (c.pick) {
        const i = p.disc.indexOf(pick);
        if (i >= 0) { p.disc.splice(i, 1); p.hand.push(pick); emit({ t: 'back', who: w, u: pick }); }
      }
      if (c.strip) strip(s, 1 - w, c.strip);
    }
    if (checkOver(s, 'empty')) return;
    pass2(s, 1 - w);
  }
  function strip(s, w, n) {
    const p = s.p[w];
    for (let i = 0; i < n && p.hand.length; i++) {
      const k = p.hand.splice(Math.floor(rnd(s) * p.hand.length), 1)[0];
      p.disc.push(k); emit({ t: 'drop', who: w, us: [k], why: 'strip' });
    }
  }
  function pass2(s, w) { s.phase = 'act'; s.turn = w; s.pend = null; emit({ t: 'turn', who: w }); }

  function strike(s, du, noGuard) {
    const by = s.pend.by, u = s.pend.u, foe = 1 - by, A = s.p[by], B = s.p[foe], c = def(s, u);
    let d = null;
    if (du != null) {
      d = def(s, du); out1(B, du); B.ap -= d.ap; B.disc.push(du);
      emit({ t: 'guard', who: foe, u: du, ap: B.ap });
    }
    const r = outcome(s, by, c, d);
    emit({ t: 'calc', by, u, du, r, noGuard: du == null ? noGuard : null });
    if (d) B.guarded = true;
    if (c.type === 'atk') { A.boost = 0; A.last = c.id; }
    if (c.lock) A.lock = true;
    A.disc.push(u);
    B.hp -= r.total;
    const back = d && d.reflect ? d.reflect : 0;
    if (back) A.hp -= back;
    let left = B.hp + r.total;
    r.hits.forEach((n, i) => { left -= n; emit({ t: 'hit', who: foe, n, i, hp: Math.max(0, left), el: c.el, blocked: i === 0 && !!d }); });
    if (back) emit({ t: 'hit', who: by, n: back, i: 0, hp: Math.max(0, A.hp), el: d.el, back: true });
    if (checkOver(s, 'hit')) return;
    if (d && d.heal) heal(s, foe, d.heal, d.el, d.id);
    if (d && d.draw) take(s, foe, d.draw, 'card');
    if (c.heal) heal(s, by, c.heal, c.el, c.id);
    if (c.recycle) {
      const pool = A.disc.filter(k => k !== u && def(s, k).type === 'atk' && def(s, k).el === 'fire');
      if (pool.length) { const k = pool[Math.floor(rnd(s) * pool.length)]; A.disc.splice(A.disc.indexOf(k), 1); A.hand.push(k); emit({ t: 'back', who: by, u: k }); }
    }
    if (c.drain) { B.ap = Math.max(0, B.ap - c.drain); emit({ t: 'drain', who: foe, ap: B.ap }); }
    if (checkOver(s, 'empty')) return;
    pass2(s, foe);
  }

  function apply(s, a) {
    out = [];
    const w = s.turn;
    if (s.over) { out = null; return []; }
    if (s.phase === 'act') {
      if (a.t === 'play') { const no = why(s, w, a.u); if (no || s.p[w].hand.indexOf(a.u) < 0) { out = null; throw new Error(no || '손에 없는 카드입니다'); } play(s, w, a.u, a.pick); }
      else { s.passes++; emit({ t: 'pass', who: w }); if (s.passes >= 2) endRound(s); else { s.turn = 1 - w; emit({ t: 'turn', who: s.turn }); } }
    } else if (s.phase === 'defend') {
      if (a.u != null && guards(s, w).indexOf(a.u) < 0) { out = null; throw new Error('지금 쓸 수 없는 방어 카드입니다'); }
      strike(s, a.u, 'skip');
    } else if (s.phase === 'drop') {
      const p = s.p[w], need = p.hand.length - HANDMAX;
      if (!a.us || a.us.length !== need) { out = null; throw new Error(need + '장을 버려야 합니다'); }
      for (const u of a.us) { out1(p, u); p.disc.push(u); }
      emit({ t: 'drop', who: w, us: a.us.slice(), why: 'limit' });
      if (w === s.first) nextDrop2(s); else { s.first = 1 - s.first; beginRound(s); }
    }
    const e = out; out = null; return e;
  }
  function nextDrop2(s) {
    const x = 1 - s.first;
    if (s.p[x].hand.length > HANDMAX) { s.phase = 'drop'; s.turn = x; emit({ t: 'askdrop', who: x, n: s.p[x].hand.length - HANDMAX }); return; }
    s.first = 1 - s.first; beginRound(s);
  }

  /* AI가 앞을 내다볼 때 쓰는 빠른 복제 */
  function clone(s) {
    const cp = p => ({ hp: p.hp, ap: p.ap, deck: p.deck.slice(), hand: p.hand.slice(), disc: p.disc.slice(), regen: p.regen.map(r => ({ n: r.n, left: r.left, el: r.el, id: r.id })), lock: p.lock, boost: p.boost, guarded: p.guarded, last: p.last });
    return { v: 1, seed: s.seed, ids: s.ids, round: s.round, first: s.first, turn: s.turn, phase: s.phase, passes: s.passes, field: s.field, pend: s.pend, over: s.over, p: [cp(s.p[0]), cp(s.p[1])] };
  }

  /* 덱 검사. 문제를 문장으로 돌려준다. */
  function checkDeck(ids) {
    const bad = [], n = {};
    if (ids.length !== DECK) bad.push('덱은 ' + DECK + '장이어야 합니다 (지금 ' + ids.length + '장)');
    ids.forEach(id => { const l = card[id].line; n[l] = (n[l] || 0) + 1; });
    Object.keys(n).forEach(l => { if (n[l] > COPY) bad.push(card[l].name + ' 계열은 ' + COPY + '장까지 넣을 수 있습니다 (지금 ' + n[l] + '장)'); });
    return bad;
  }

  AD.rule = { HP, AP, HAND0, DRAW, HANDMAX, MISS, DECK, COPY };
  AD.engine = { create, start, apply, legal, why, guards, power, guard, outcome, clone, checkDeck, shuffle, rnd, isHarm, def, fieldCard };
})(window.AD);
