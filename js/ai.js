/*
  AI 상대.
  quick: 규칙 몇 개로 바로 고르는 빠른 판단. 초급 상대와 앞날 예측에 쓴다.
  think: 상대 손패를 모르는 채로 여러 번 가정해 두 라운드 뒤까지 둬 보고 평균이 가장 좋은 수를 고른다.
*/
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const E = AD.engine, R = AD.rule;

  function keepValue(c) {
    if (c.type === 'def') return 2.2 + (c.block || 0) * 0.35;
    if (c.type === 'fld') return 1;
    return 1.5 + (c.dmg || c.heal || 0) * 0.35 + (c.draw || 0) * 0.8 + (c.copy || c.boost || c.pick ? 1.2 : 0);
  }
  /* 내 남은 카드 중 이 필드의 덕을 보는 장수 */
  function fieldGain(s, w, f) {
    if (!f || !f.fx) return 0;
    let n = 0;
    const p = s.p[w];
    const hit = u => { const c = E.def(s, u); return c.el === f.el && ((f.fx === 'atk' && c.type === 'atk') || (f.fx === 'def' && c.type === 'def') || (f.fx === 'heal' && (c.heal || c.regen))); };
    for (const u of p.hand) if (hit(u)) n += 1;
    let m = 0;
    for (const u of p.deck) if (hit(u)) m++;
    return n * 0.7 + m * 0.12;
  }

  /* 손패가 많을수록 카드 한 장의 값은 싸진다(라운드 끝에 7장 넘으면 버리므로) */
  const cardCost = p => (p.hand.length >= 8 ? 0 : p.hand.length >= 6 ? 0.35 : p.hand.length >= 4 ? 0.6 : 0.85);

  /* 덱이 바닥나면 1장당 체력 2를 잃으므로, 뽑기는 손이 말랐을 때만 이득이다 */
  const drawValue = p => (p.deck.length < 3 ? -2 : p.hand.length <= 2 ? 0.9 : p.hand.length <= 4 ? 0.45 : p.hand.length <= 6 ? 0.1 : -0.4);
  /* 앞날 평가에서 손패와 남은 덱 한 장의 값 */
  const W = { hand: 0.55, deck: 0.4 };

  function quick(s, noise) {
    const w = s.turn, me = s.p[w], foe = s.p[1 - w];
    const jig = () => (noise ? (Math.random() - 0.5) * noise : 0);
    if (s.phase === 'drop') {
      const h = me.hand.slice().sort((a, b) => keepValue(E.def(s, a)) - keepValue(E.def(s, b)));
      return { t: 'drop', us: h.slice(0, me.hand.length - R.HANDMAX) };
    }
    if (s.phase === 'defend') {
      const a = E.def(s, s.pend.u), open = E.outcome(s, s.pend.by, a, null).total;
      let best = null, bs = 0.15;
      const other = me.hand.some(u => { const c = E.def(s, u); return c.type !== 'def' && c.ap <= me.ap; });
      for (const u of E.guards(s, w)) {
        const d = E.def(s, u), got = E.outcome(s, s.pend.by, a, d).total;
        let v = (open - got) + (d.heal ? Math.min(d.heal, R.HP - me.hp) * 0.9 : 0) + (d.reflect || 0) + (d.draw ? d.draw * drawValue(me) : 0);
        v -= cardCost(me) + d.ap * (other ? 0.7 : 0.1);
        if (open >= me.hp) v += got < me.hp ? 60 : -5;
        v += jig();
        if (v > bs) { bs = v; best = u; }
      }
      return { t: 'def', u: best };
    }
    let best = { t: 'pass' }, bs = 0;
    const cost = cardCost(me);
    let cheapGuard = 9;
    for (const u of me.hand) { const c = E.def(s, u); if (c.type === 'def' && c.ap < cheapGuard) cheapGuard = c.ap; }
    const mayGuard = foe.ap > 0 && foe.hand.length > 0 && !foe.lock;
    for (const u of me.hand) {
      if (E.why(s, w, u)) continue;
      const c = E.def(s, u);
      let v = 0, pick;
      if (E.isHarm(c)) {
        const t = E.outcome(s, w, c, null).total;
        /* 막히더라도 상대의 행동력과 카드를 쓰게 하므로 피해의 일부만 깎는다 */
        v = t * (c.sure || !mayGuard ? 1 : c.pierce || c.hits ? 0.88 : 0.76) - (c.hpCost || 0) * 0.85;
        if (t >= foe.hp) v += c.sure || !mayGuard ? 100 : 20;
        if (c.lock && foe.ap > 0) v -= 1.2;
        if (c.drain) v += foe.ap > 0 ? 1.1 : 0;
        if (c.recycle && me.disc.some(k => E.def(s, k).type === 'atk' && E.def(s, k).el === 'fire')) v += 1;
      }
      if (c.heal) v += Math.min(c.heal, R.HP - me.hp) * (me.hp < 12 ? 1.05 : 0.9);
      if (c.regen) v += Math.min(c.regen.n * c.regen.left, R.HP - me.hp + 3) * 0.8;
      if (c.draw && c.type === 'mag') v += c.draw * drawValue(me);
      if (c.gain) { let want = 0; for (const k of me.hand) if (k !== u) { const x = E.def(s, k); want += x.type === 'def' ? 0.5 : x.ap; } v += Math.min(c.gain, Math.max(0, want - (me.ap - c.ap))) * 1.5; }
      if (c.strip) v += foe.hand.length ? 1.6 : -5;
      if (c.boost) v += me.hand.some(k => k !== u && E.def(s, k).type === 'atk' && E.def(s, k).ap <= me.ap - c.ap) ? 2.5 : -5;
      if (c.pick) {
        let top = -1;
        for (const k of me.disc) { const kv = keepValue(E.def(s, k)); if (kv > top) { top = kv; pick = k; } }
        v += top - 1.2;
      }
      if (c.type === 'fld') {
        const f = E.fieldCard(s);
        v = fieldGain(s, w, c) - fieldGain(s, w, f) - (fieldGain(s, 1 - w, c) - fieldGain(s, 1 - w, f)) * 0.6 - 0.3;
      }
      v -= cost + c.ap * (c.gain ? 1.5 : 0.3);
      if (cheapGuard < 9 && foe.ap > 0 && me.ap >= cheapGuard && me.ap - c.ap < cheapGuard) v -= 0.7;
      v += jig();
      if (v > bs) { bs = v; best = pick != null ? { t: 'play', u, pick } : { t: 'play', u }; }
    }
    return best;
  }

  /* w가 모르는 정보를 새로 섞는다: 상대의 손패와 두 덱의 순서 */
  function guess(s, w) {
    const foe = s.p[1 - w], pool = foe.hand.concat(foe.deck), n = foe.hand.length;
    E.shuffle(s, pool);
    foe.hand = pool.slice(0, n); foe.deck = pool.slice(n);
    E.shuffle(s, s.p[w].deck);
  }
  function score(s, w) {
    if (s.over) return s.over.winner === w ? 45 : s.over.winner < 0 ? -5 : -45;
    const a = s.p[w], b = s.p[1 - w], f = E.fieldCard(s);
    let v = a.hp - b.hp + (a.hand.length - b.hand.length) * W.hand + (a.deck.length - b.deck.length) * W.deck;
    v += (fieldGain(s, w, f) - fieldGain(s, 1 - w, f)) * 0.5;
    for (const r of a.regen) v += r.n * r.left * 0.7;
    for (const r of b.regen) v -= r.n * r.left * 0.7;
    if (a.hp < 8) v -= (8 - a.hp) * 0.4;
    if (b.hp < 8) v += (8 - b.hp) * 0.4;
    return v;
  }

  function think(s, opt) {
    opt = opt || {};
    if (s.phase === 'drop') return quick(s);
    const w = s.turn, seen = {}, acts = [];
    for (const a of E.legal(s)) {
      const k = a.t + (a.u != null ? s.ids[a.u] : '') + (a.pick != null ? ':' + s.ids[a.pick] : '');
      if (!seen[k]) { seen[k] = 1; acts.push(a); }
    }
    if (acts.length === 1) return acts[0];
    const ahead = opt.ahead || 2, until = s.round + ahead, sum = acts.map(() => 0);
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now(), ms = opt.ms || 220, max = opt.n || 400;
    let n = 0;
    while (n < max) {
      const base = E.clone(s);
      base.seed = (Math.random() * 4294967296) | 0;
      guess(base, w);
      for (let i = 0; i < acts.length; i++) {
        const g = E.clone(base);
        E.apply(g, acts[i]);
        let step = 0;
        while (!g.over && g.round <= until && step++ < 120) E.apply(g, quick(g, 0.9));
        sum[i] += score(g, w);
      }
      n++;
      if (!opt.n && (typeof performance !== 'undefined' ? performance : Date).now() - t0 > ms) break;
    }
    let bi = 0;
    for (let i = 1; i < acts.length; i++) if (sum[i] > sum[bi]) bi = i;
    return acts[bi];
  }

  /* 난이도: 초급은 빠른 판단에 실수를 섞고, 중급은 짧게, 고급은 길게 생각한다 */
  function choose(s, level) {
    if (level <= 0) return quick(s, 3.2);
    if (level === 1) return think(s, { ms: 90, ahead: 1 });
    return think(s, { ms: 260, ahead: 2 });
  }

  /* 밸런스 시험: AI끼리 한 판 */
  function duel(deckA, deckB, opt) {
    opt = opt || {};
    const s = E.create(deckA, deckB, { first: opt.first, seed: opt.seed });
    E.start(s);
    let step = 0;
    while (!s.over && step++ < 1500) E.apply(s, (opt.brain && opt.brain[s.turn] ? opt.brain[s.turn] : quick)(s, opt.noise == null ? 0.6 : opt.noise));
    return { winner: s.over ? s.over.winner : -2, round: s.round, step, hp: [s.p[0].hp, s.p[1].hp], why: s.over && s.over.why };
  }

  AD.ai = { quick, think, choose, duel, keepValue, W };
})(window.AD);
