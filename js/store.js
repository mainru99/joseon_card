/* 저장과 경제: 보유 카드, 덱, 엽전, 카드팩, 거래소, 교환 코드, 공방 */
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const KEY = 'arcana-duel-v1', R = AD.rule;
  const rand = n => Math.floor(Math.random() * n);
  const pickOf = a => a[rand(a.length)];
  const uid = () => Date.now().toString(36) + rand(1e9).toString(36);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const count = ids => ids.reduce((o, id) => { o[id] = (o[id] || 0) + 1; return o; }, {});

  function fresh() {
    return {
      v: 1, rev: 0, at: 0, coin: 300, shard: 1, dye: 0, packs: 2,
      own: count(AD.deckOf('starter').cards), special: {},
      decks: [{ name: '첫걸음', face: 'f01', cards: AD.deckOf('starter').cards.slice() }], main: 0,
      wins: {}, stat: { win: 0, lose: 0, draw: 0 }, firstWin: '', tutorial: false,
      buy: [], barter: [], mine: [], sold: [], tick: 0, out: [], done: [],
      opt: { sound: true, speed: 1, autopass: true }, battle: null
    };
  }
  function valid(s) { return !!s && s.v === 1 && !!s.own && Array.isArray(s.decks) && s.decks.length > 0; }
  /* 없는 항목은 기본값으로 채우고, 모르는 카드와 형식이 다른 값은 버린다. 저장 코드는 남이 준 것일 수도 있다 */
  const okId = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(AD.card, id);
  const okKey = k => typeof k === 'string' && /^[\w-]{1,60}$/.test(k);
  const int = (n, d) => (Number.isFinite(n) && n >= 0 ? Math.floor(n) : d || 0);
  const okDeck = d => ({ name: String((d && d.name) || '덱').slice(0, 14), face: d && okId(d.face) ? d.face : 'p01', cards: (d && Array.isArray(d.cards) ? d.cards : []).filter(okId).slice(0, R.DECK) });
  function repair(s) {
    const f = fresh();
    Object.keys(f).forEach(k => { if (s[k] == null || typeof s[k] !== typeof f[k] && f[k] !== null || Array.isArray(s[k]) !== Array.isArray(f[k])) s[k] = f[k]; });
    ['rev', 'at', 'coin', 'shard', 'dye', 'packs', 'tick', 'main'].forEach(k => { s[k] = int(s[k], f[k]); });
    ['win', 'lose', 'draw'].forEach(k => { s.stat[k] = int(s.stat[k]); });
    s.opt = { sound: s.opt.sound !== false, speed: [1, 1.6, 2.6].includes(s.opt.speed) ? s.opt.speed : 1, autopass: s.opt.autopass !== false };
    s.own = Object.keys(s.own).reduce((o, id) => { const n = int(s.own[id]); if (okId(id) && n) o[id] = n; return o; }, {});
    s.special = AD.SPECIAL.reduce((o, id) => { if (s.special[id]) o[id] = s.special[id] === 2 ? 2 : 1; return o; }, {});
    s.wins = AD.RIVALS.reduce((o, r) => { const n = int(s.wins[r.id]); if (n) o[r.id] = n; return o; }, {});
    s.decks = s.decks.slice(0, 12).map(okDeck);
    if (!s.decks[s.main]) s.main = 0;
    s.buy = s.buy.filter(x => x && okKey(x.k) && okId(x.id) && int(x.price)).map(x => ({ k: x.k, id: x.id, price: int(x.price), who: String(x.who).slice(0, 20) }));
    s.barter = s.barter.filter(x => x && okKey(x.k) && okId(x.want) && okId(x.give)).map(x => ({ k: x.k, want: x.want, give: x.give, who: String(x.who).slice(0, 20) }));
    s.mine = s.mine.filter(x => x && okKey(x.k) && (x.deck || okId(x.id))).map(x => Object.assign({ k: x.k, price: Math.max(1, int(x.price)), base: Math.max(1, int(x.base)) }, x.deck ? { deck: okDeck(x.deck) } : { id: x.id }));
    s.sold = s.sold.filter(x => x).map(x => ({ name: String(x.name).slice(0, 30), price: int(x.price) }));
    s.out = s.out.filter(x => x && okKey(x.n) && okId(x.g) && okId(x.w)).map(x => ({ t: 'o', n: x.n, g: x.g, w: x.w }));
    s.done = s.done.filter(okKey);
    if (s.battle && !(s.battle.s && s.battle.s.p && s.battle.s.ids && AD.RIVALS.some(r => r.id === s.battle.rival))) s.battle = null;
    return s;
  }
  let S, canSave = true;
  try { const raw = localStorage.getItem(KEY); const o = raw ? JSON.parse(raw) : null; S = valid(o) ? repair(o) : fresh(); } catch (e) { S = fresh(); }

  let timer = 0;
  function flush() {
    clearTimeout(timer); timer = 0;
    try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; }
  }
  /* light: 진행 중인 대전만 바뀐 경우. 계정 저장은 하지 않는다 */
  function save(now, light) {
    if (light) { if (!timer) timer = setTimeout(flush, 250); return; }
    S.rev++; S.at = Date.now();
    if (AD.onSave) AD.onSave(S);
    if (now) flush(); else if (!timer) timer = setTimeout(flush, 250);
  }
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  /* ---- 보유 카드 ---- */
  const own = id => S.own[id] || 0;
  function give(id, n) { S.own[id] = own(id) + (n || 1); }
  function lose(id, n) { S.own[id] = own(id) - (n || 1); if (S.own[id] <= 0) delete S.own[id]; }
  /* 덱에 묶이지 않은 장수. 같은 카드를 여러 덱에 함께 넣을 수 있으므로 가장 많이 쓴 덱 기준이다. */
  const inDecks = id => S.decks.reduce((m, d) => Math.max(m, d.cards.filter(x => x === id).length), 0);
  const free = id => Math.max(0, own(id) - inDecks(id));

  const basePrice = id => Math.round(AD.RARITY[AD.card[id].r].price * (AD.card[id].vk ? 1.3 : 1));

  /* ---- 카드팩 ---- */
  function roll(r) {
    let id = pickOf(AD.BASE.filter(c => c.r === r)).id;
    const vs = AD.VARIANTS.filter(v => v.base === id);
    if (vs.length && Math.random() < 0.1) id = pickOf(vs).id;
    return id;
  }
  function openPack() {
    if (S.packs < 1) return null;
    S.packs--;
    const x = Math.random(), top = x < 0.65 ? 'R' : x < 0.88 ? 'E' : 'L';
    const got = [roll('C'), roll('C'), roll('C'), roll('U'), roll(top)].map(id => ({ id, isNew: !own(id) }));
    got.forEach(g => give(g.id));
    save(true);
    return got;
  }
  const PACK = 100;
  function buyPack() { if (S.coin < PACK) return false; S.coin -= PACK; S.packs++; save(true); return true; }
  const deckPrice = d => Math.round(d.cards.reduce((s, id) => s + basePrice(id), 0) * 0.75 / 10) * 10;
  function buyDeck(id) {
    const d = AD.deckOf(id), p = deckPrice(d);
    if (S.coin < p) return false;
    S.coin -= p; d.cards.forEach(c => give(c));
    S.decks.push({ name: d.name, face: d.face, cards: d.cards.slice() });
    save(true); return true;
  }

  /* ---- 거래소: 상인은 모두 AI다 ---- */
  const SELLERS = ['개성 상인', '한양 보부상', '제주 할망', '남해 어부', '봉화 나무꾼', '안동 선비', '전주 아씨', '울릉 총각'];
  function listing() {
    const x = Math.random(), r = x < 0.42 ? 'C' : x < 0.72 ? 'U' : x < 0.89 ? 'R' : x < 0.97 ? 'E' : 'L';
    let id = pickOf(AD.BASE.filter(c => c.r === r)).id;
    const vs = AD.VARIANTS.filter(v => v.base === id);
    if (vs.length && Math.random() < 0.25) id = pickOf(vs).id;
    return { k: uid(), id, who: pickOf(SELLERS), price: Math.max(5, Math.round(basePrice(id) * (0.78 + Math.random() * 0.55))) };
  }
  function barterOffer() {
    const have = Object.keys(S.own).filter(id => free(id) > 0);
    const want = have.length && Math.random() < 0.8 ? pickOf(have) : pickOf(AD.BASE).id;
    const w = basePrice(want), same = AD.CARDS.filter(c => c.id !== want && basePrice(c.id) >= w * 0.75 && basePrice(c.id) <= w * 1.45);
    return { k: uid(), who: pickOf(SELLERS), want, give: pickOf(same).id };
  }
  const SHELF = 18;
  function stock(swap) {
    if (swap) { S.buy.splice(0, Math.min(S.buy.length, swap)); S.barter.splice(0, 1); }
    while (S.buy.length < SHELF) S.buy.push(listing());
    while (S.barter.length < 3) S.barter.push(barterOffer());
  }
  function buy(k) {
    const i = S.buy.findIndex(l => l.k === k), l = S.buy[i];
    if (!l || S.coin < l.price) return null;
    S.coin -= l.price; give(l.id); S.buy.splice(i, 1); save(true); return l.id;
  }
  const chance = ratio => Math.max(0.01, Math.min(0.92, 0.92 * Math.exp(-Math.max(0, ratio - 0.8) * 2.7)));
  const MAXSELL = 8;
  function sell(id, price) {
    if (free(id) < 1 || S.mine.length >= MAXSELL) return false;
    lose(id); S.mine.push({ k: uid(), id, price: Math.max(1, Math.round(price)), base: basePrice(id) }); save(true); return true;
  }
  function sellDeck(i, price) {
    const d = S.decks[i];
    if (!d || S.decks.length < 2 || S.mine.length >= MAXSELL) return '덱은 하나 이상 남아 있어야 합니다';
    const need = count(d.cards), rest = S.decks.filter((_, j) => j !== i);
    const lack = Object.keys(need).find(id => own(id) - rest.reduce((m, x) => Math.max(m, x.cards.filter(y => y === id).length), 0) < need[id]);
    if (lack) return '다른 덱에서도 쓰는 카드가 있습니다: ' + AD.card[lack].name;
    d.cards.forEach(id => lose(id));
    S.decks.splice(i, 1); if (S.main >= i && S.main > 0) S.main--;
    S.mine.push({ k: uid(), deck: d, price: Math.max(1, Math.round(price)), base: d.cards.reduce((s, id) => s + basePrice(id), 0) });
    save(true); return null;
  }
  function cancel(k) {
    const i = S.mine.findIndex(l => l.k === k), l = S.mine[i];
    if (!l) return;
    if (l.deck) { l.deck.cards.forEach(id => give(id)); S.decks.push(l.deck); } else give(l.id);
    S.mine.splice(i, 1); save(true);
  }
  function quickSell(id) { if (free(id) < 1) return 0; const p = Math.max(1, Math.round(basePrice(id) * 0.4)); lose(id); S.coin += p; save(true); return p; }
  /* 장이 한 번 돈다: 대전 한 판마다, 그리고 시간이 지나면 */
  function turnMarket(times) {
    const sold = [];
    for (let t = 0; t < times; t++) {
      S.mine = S.mine.filter(l => { if (Math.random() < chance(l.price / l.base)) { sold.push(l); S.coin += l.price; return false; } return true; });
      stock(5);
    }
    if (sold.length) S.sold = sold.map(l => ({ name: l.deck ? l.deck.name + ' 덱' : AD.card[l.id].name, price: l.price })).concat(S.sold).slice(0, 12);
    S.tick = Date.now();
    return sold;
  }
  function wake() {
    stock(0);
    if (!S.tick) S.tick = Date.now();
    const h = Math.floor((Date.now() - S.tick) / 36e5);
    if (h > 0) turnMarket(Math.min(h, 8));
  }
  function acceptBarter(k) {
    const i = S.barter.findIndex(b => b.k === k), b = S.barter[i];
    if (!b || free(b.want) < 1) return null;
    lose(b.want); give(b.give); S.barter.splice(i, 1); save(true); return b;
  }

  /* ---- 플레이어끼리 교환: 제안 코드 -> 답장 코드 ---- */
  const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  const pack = o => { const b = btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return 'AD1.' + b + '.' + sum(b); };
  function unpack(t) {
    const m = String(t).trim().match(/^AD1\.([\w-]+)\.([a-z0-9]+)$/);
    if (!m || sum(m[1]) !== m[2]) return null;
    try { return JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return null; }
  }
  function offer(giveId, wantId) {
    if (free(giveId) < 1) return null;
    const o = { t: 'o', n: uid(), g: giveId, w: wantId };
    lose(giveId); S.out.push(o); save(true); return pack(o);
  }
  const offerCode = n => { const o = S.out.find(x => x.n === n); return o ? pack(o) : ''; };
  function readCode(text) {
    const o = unpack(text);
    if (!o || !AD.card[o.g] || !AD.card[o.w]) return { error: '코드를 알아볼 수 없습니다. 처음부터 끝까지 복사했는지 확인하세요.' };
    if (o.t === 'o') {
      if (S.out.some(x => x.n === o.n)) return { error: '내가 만든 제안입니다. 상대에게 보내 주세요.' };
      if (S.done.includes(o.n)) return { error: '이미 수락한 제안입니다.', reply: pack({ t: 'r', n: o.n, g: o.g, w: o.w }) };
      return { kind: 'offer', o };
    }
    if (o.t === 'r') {
      if (!S.out.some(x => x.n === o.n)) return { error: '내가 보낸 제안의 답장이 아니거나 이미 끝난 교환입니다.' };
      return { kind: 'reply', o };
    }
    return { error: '코드를 알아볼 수 없습니다.' };
  }
  function acceptOffer(o) {
    if (free(o.w) < 1 || S.done.includes(o.n)) return null;
    lose(o.w); give(o.g); S.done.push(o.n); S.done = S.done.slice(-200); save(true);
    return pack({ t: 'r', n: o.n, g: o.g, w: o.w });
  }
  function finishOffer(o) {
    const i = S.out.findIndex(x => x.n === o.n);
    if (i < 0) return null;
    const mine = S.out[i]; S.out.splice(i, 1); give(mine.w); save(true); return mine.w;
  }
  function withdraw(n) { const i = S.out.findIndex(x => x.n === n); if (i < 0) return; give(S.out[i].g); S.out.splice(i, 1); save(true); }

  /* ---- 공방 ---- */
  function fuseSame(id, to) {
    if (free(id) < 3 || AD.card[to].r !== AD.card[id].r || AD.card[to].vk || to === id) return false;
    lose(id, 3); give(to); save(true); return true;
  }
  function fuseVariant(id, to) {
    if (free(id) < 2 || S.shard < 1 || AD.card[to].base !== id) return false;
    lose(id, 2); S.shard--; give(to); save(true); return true;
  }
  function fuseSpecial(id) {
    if (!AD.SPECIAL.includes(id) || own(id) < 1 || S.dye < 1 || S.special[id]) return false;
    S.dye--; S.special[id] = 1; save(true); return true;
  }
  const MAT = { shard: 60, dye: 90 };
  function buyMat(k) { if (S.coin < MAT[k]) return false; S.coin -= MAT[k]; S[k]++; save(true); return true; }

  /* ---- 대전 보상 ---- */
  function reward(rival, result) {
    const r = { coin: result === 'win' ? rival.coin : 20, first: false, shard: 0, dye: 0, sold: [] };
    S.stat[result]++;
    if (result === 'win') {
      S.wins[rival.id] = (S.wins[rival.id] || 0) + 1;
      if (S.firstWin !== today()) { S.firstWin = today(); r.first = true; r.coin += 100; S.packs++; }
      if (Math.random() < 0.35) { r.shard = 1; S.shard++; }
      if (Math.random() < 0.2) { r.dye = 1; S.dye++; }
    }
    S.coin += r.coin;
    r.sold = turnMarket(1);
    S.battle = null;
    save(true);
    return r;
  }

  /* ---- 다른 기기로 옮기기 ---- */
  function exportSave() { const o = JSON.parse(JSON.stringify(S)); o.battle = null; return 'ADS.' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
  function importSave(t) {
    try {
      const m = String(t).trim().match(/^ADS\.([\w+/=]+)$/); if (!m) return false;
      const o = JSON.parse(decodeURIComponent(escape(atob(m[1])))); if (!valid(o)) return false;
      o.battle = null;
      replace(o); return true;
    } catch (e) { return false; }
  }
  function replace(o, quiet) {
    const rev = Math.max(S.rev, o.rev || 0); S = repair(o); wake();
    if (quiet) { S.rev = o.rev || 0; flush(); } else { S.rev = rev; save(true); }
  }
  function reset() { const rev = S.rev; S = fresh(); S.rev = rev; wake(); save(true); }

  wake();
  Object.defineProperty(AD, 'S', { get: () => S });
  AD.store = {
    save, flush, own, free, inDecks, give, count, basePrice, openPack, buyPack, PACK, deckPrice, buyDeck, buy, sell, sellDeck, cancel, quickSell, chance, MAXSELL,
    acceptBarter, offer, offerCode, readCode, acceptOffer, finishOffer, withdraw, fuseSame, fuseVariant, fuseSpecial, buyMat, MAT, reward, exportSave, importSave, replace, reset,
    valid, canSave: () => canSave, today
  };
})(window.AD);
