/* 대전 준비, 덱 편집, 도감, 거래소, 공방 */
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const { $, $$, esc, icon, act, card, modal, closeTop, ask, toast, copy, blank, filterBar, match } = AD.v;
  const T = AD.store, E = AD.engine, R = AD.rule, C = AD.card;
  const UI = AD.UI = { screen: 'duel', deck: null, f: { codex: blank(), deck: blank(), buy: blank(), sell: blank() }, market: 'pack', forge: 'same', from: null, to: null, cur: null };
  UI.f.buy.sort = 'cheap';

  const won = n => `<span class="won">${icon('i-market')}<b>${n}</b>닢</span>`;
  const rar = id => `<span class="rar r-${C[id].r}">${AD.RARITY[C[id].r].name}</span>`;
  const wide = () => innerWidth >= 900;
  /* 받침에 맞는 조사 */
  const tail = w => { const k = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return k >= 0 && k < 11172 ? k % 28 : 0; };
  const jo = (w, a, b) => w + (tail(w) ? a : b);
  AD.v.jo = jo;
  AD.v.ro = w => w + (tail(w) && tail(w) !== 8 ? '으로' : '로');
  const order = (a, b) => AD.CARDS.indexOf(C[a]) - AD.CARDS.indexOf(C[b]);
  const kinds = ids => ids.reduce((o, id) => { o[C[id].type]++; return o; }, { atk: 0, def: 0, mag: 0, fld: 0 });

  /* ---- 대전 ---- */
  function duel() {
    const S = AD.S, on = S.battle, played = S.stat.win + S.stat.lose + S.stat.draw, first = !S.tutorial && !played;
    const next = AD.RIVALS.find(r => !S.wins[r.id]) || AD.RIVALS[AD.RIVALS.length - 1];
    const cta = on ? `<button class="btn go xl" data-act="resume">이어서 하기</button><p class="hint">${esc(jo((AD.RIVALS.find(r => r.id === on.rival) || next).name, '과', '와'))} ${on.s.round}라운드</p>`
      : first ? '<button class="btn go xl" data-act="tutorial">배우면서 한 판</button><button class="btn line xl" data-act="duel-start" data-id="toad">바로 대전</button>'
        : `<button class="btn go xl" data-act="duel-start" data-id="${next.id}">${esc(jo(next.name, '과', '와'))} 대전</button>`;
    return `<section class="hero"><picture><source media="(min-width:760px)" srcset="art/scenes/key-wide.jpg"><img src="art/scenes/key-tall.jpg" alt="등불 켜진 장터 위로 청룡, 주작, 현무, 백호가 모이고 한 사람이 빛나는 카드를 들어 올린다"></picture>
        <div class="hero-t"><h1>아르카나 듀얼</h1><p>영물이 깃든 카드로 겨루는 1:1 대전</p></div><div class="hero-b">${cta}</div></section>
      <section class="pane"><div class="head"><h2>상대 고르기</h2><label class="use">쓸 덱 <select data-f="main">${S.decks.map((d, i) => `<option value="${i}" ${i === S.main ? 'selected' : ''}>${esc(d.name)}${E.checkDeck(d.cards).length ? ' (미완성)' : ''}</option>`).join('')}</select></label></div>
        ${S.firstWin !== T.today() ? `<p class="note">오늘 첫 승리에는 100닢과 카드팩 1개를 더 받습니다.</p>` : ''}
        <ul class="rivals">${AD.RIVALS.map(r => { const w = S.wins[r.id] || 0; return `<li class="rival"><img src="${AD.art(r.face, true)}" alt="" loading="lazy"><div class="rv"><h3>${esc(r.name)}<span class="lv l${r.level}">${AD.LEVEL[r.level]}</span></h3><p class="q">${esc(r.say)}</p><p class="meta">${AD.deckOf(r.deck).kind} 덱${w ? ` · ${w}번 이김` : ''}</p><div class="rb">${won(r.coin)}<button class="btn ${w ? 'line' : 'go'}" data-act="duel-start" data-id="${r.id}" aria-label="${esc(jo(r.name, '과', '와'))} 대전">대전</button></div></div></li>`; }).join('')}</ul>
        <p class="foot">${played ? `지금까지 ${S.stat.win}승 ${S.stat.lose}패 ${S.stat.draw}무 · ` : ''}<button class="link" data-act="tutorial">연습 대전</button> · <button class="link" data-act="rules">규칙 보기</button></p></section>`;
  }
  AD.startDuel = async function (id) {
    const S = AD.S, r = AD.RIVALS.find(x => x.id === id), d = S.decks[S.main], bad = E.checkDeck(d.cards);
    if (bad.length) { if (await ask(d.name + ' 덱을 아직 쓸 수 없습니다', bad.join('. '), '덱 고치러 가기')) { if (AD.battle.on()) AD.battle.leave('deck'); else AD.go('deck'); } else if (AD.battle.on()) AD.battle.leave('duel'); return; }
    if (S.battle && !await ask('진행 중인 대전이 있습니다', '새로 시작하면 이전 대전은 기권으로 처리합니다.', '새로 시작')) { if (AD.battle.on()) AD.battle.leave('duel'); return; }
    if (S.battle) { S.stat.lose++; S.battle = null; }
    AD.snd('tap');
    AD.battle.begin({ rival: r, deck: { cards: d.cards.slice(), face: d.face, name: d.name } });
  };
  act('duel-start', (b, d) => AD.startDuel(d.id));
  act('resume', () => { if (!AD.battle.resume()) { AD.S.battle = null; AD.go('duel'); } });

  /* ---- 덱 ---- */
  const cur = () => AD.S.decks[UI.deck];
  const inDeck = id => cur().cards.filter(x => x === id).length;
  const inLine = id => cur().cards.filter(x => C[x].line === C[id].line).length;
  function whyNot(id) {
    if (cur().cards.length >= R.DECK) return '덱이 30장으로 가득 찼습니다';
    if (inDeck(id) >= T.own(id)) return '가진 카드를 모두 넣었습니다';
    if (inLine(id) >= R.COPY) return '같은 계열은 3장까지 넣을 수 있습니다';
    return null;
  }
  function deckCell(id) {
    const n = inDeck(id), no = whyNot(id);
    return `<div class="cell ${n ? 'in' : ''}" data-cell="${id}">${card(id, { tag: 'button', attr: 'data-act="detail"', lazy: true })}<div class="step"><button data-act="deck-sub" data-id="${id}" ${n ? '' : 'disabled'} aria-label="${esc(C[id].name)} 빼기">−</button><b>${n}<small>/${T.own(id)}</small></b><button data-act="deck-add" data-id="${id}" ${no ? 'aria-disabled="true"' : ''} aria-label="${esc(C[id].name)} 넣기">+</button></div></div>`;
  }
  function deckPanel() {
    const S = AD.S, d = cur(), k = kinds(d.cards), bad = E.checkDeck(d.cards), ids = Object.keys(T.count(d.cards)).sort((a, b) => C[a].ap - C[b].ap || order(a, b));
    const ap = [1, 2, 3].map(n => d.cards.filter(id => C[id].ap === n).length), top = Math.max(1, ...ap);
    return `<details ${UI.open || wide() ? 'open' : ''}><summary><b>${esc(d.name)}</b><span class="n ${bad.length ? 'bad' : 'ok'}">${d.cards.length}/30</span><span class="k">공격 ${k.atk} · 방어 ${k.def} · 마법 ${k.mag} · 필드 ${k.fld}</span></summary>
      <div class="dk-in">${bad.length ? `<p class="bad">${bad.map(esc).join('<br>')}</p>` : ''}
      <div class="curve" aria-label="행동력별 장수">${ap.map((n, i) => `<span><i style="--h:${n / top}"></i><b>${n}</b><small>행동력 ${i + 1}</small></span>`).join('')}</div>
      <ul class="rows">${ids.map(id => `<li class="el-${C[id].el}"><span class="ap">${C[id].ap}</span><button class="link" data-act="detail" data-id="${id}">${esc(C[id].name)}</button><button data-act="deck-sub" data-id="${id}" aria-label="${esc(C[id].name)} 빼기">−</button><b>${inDeck(id)}</b><button data-act="deck-add" data-id="${id}" ${whyNot(id) ? 'aria-disabled="true"' : ''} aria-label="${esc(C[id].name)} 넣기">+</button></li>`).join('') || '<li class="empty">카드의 + 버튼을 눌러 넣으세요.</li>'}</ul>
      <div class="row wrap">${UI.deck === S.main ? '<span class="using">지금 쓰는 덱</span>' : `<button class="btn go" data-act="deck-main">이 덱 쓰기</button>`}<button class="btn line" data-act="deck-fill" ${d.cards.length >= 30 ? 'disabled' : ''}>자동으로 채우기</button><button class="btn line" data-act="deck-name">이름</button><button class="btn line" data-act="deck-clear" ${d.cards.length ? '' : 'disabled'}>비우기</button><button class="btn line bad" data-act="deck-del" ${S.decks.length < 2 ? 'disabled' : ''}>삭제</button></div></div></details>`;
  }
  function deck() {
    const S = AD.S;
    if (UI.deck == null || !S.decks[UI.deck]) UI.deck = S.main;
    UI.cur = { f: UI.f.deck, draw: drawDeckGrid };
    return `<section class="pane"><div class="head"><h2>덱 편집</h2></div><div class="tabs">${S.decks.map((x, j) => `<button data-act="deck-open" data-i="${j}" aria-pressed="${j === UI.deck}">${esc(x.name)}${j === S.main ? '<small>사용 중</small>' : ''}${E.checkDeck(x.cards).length ? '<small class="bad">미완성</small>' : ''}</button>`).join('')}<button data-act="deck-new">+ 새 덱</button></div>
      <div class="two"><aside class="dk" id="dk">${deckPanel()}</aside><div>${filterBar(UI.f.deck)}<div class="grid" id="dgrid"></div></div></div></section>`;
  }
  function drawDeckGrid() { const ids = Object.keys(AD.S.own).filter(id => match(UI.f.deck, C[id])).sort(order); $('#dgrid').innerHTML = ids.map(deckCell).join('') || '<p class="empty">조건에 맞는 카드가 없습니다.</p>'; }
  function deckTouch(id) {
    T.save(); UI.open = !!$('#dk details[open]');
    const y = $('#dk .dk-in') ? $('#dk .dk-in').scrollTop : 0; $('#dk').innerHTML = deckPanel(); if ($('#dk .dk-in')) $('#dk .dk-in').scrollTop = y;
    /* 30장을 넘나들면 모든 + 버튼의 상태가 바뀐다 */
    const f = document.activeElement && document.activeElement.dataset, key = f && f.act && f.id ? [f.act, f.id] : null;
    $$('#dgrid [data-cell]').forEach(x => { if (C[x.dataset.cell].line === C[id].line || cur().cards.length >= 29) x.outerHTML = deckCell(x.dataset.cell); });
    if (key) { const b = $(`#dgrid [data-act="${key[0]}"][data-id="${key[1]}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  act('deck-open', (b, d) => { UI.deck = Number(d.i); AD.go('deck'); });
  act('deck-add', (b, d) => { const no = whyNot(d.id); if (no) { AD.snd('no'); toast(no); return; } cur().cards.push(d.id); if (!cur().face || !cur().cards.includes(cur().face)) cur().face = d.id; AD.snd('pick'); deckTouch(d.id); });
  act('deck-sub', (b, d) => { const c = cur().cards, i = c.lastIndexOf(d.id); if (i < 0) return; c.splice(i, 1); AD.snd('tap'); deckTouch(d.id); });
  act('deck-main', () => { AD.S.main = UI.deck; T.save(); AD.go('deck'); toast(cur().name + ' 덱을 씁니다'); });
  act('deck-new', () => { if (AD.S.decks.length >= 12) { toast('덱은 12개까지 만들 수 있습니다'); return; } AD.S.decks.push({ name: '새 덱 ' + (AD.S.decks.length + 1), face: 'p01', cards: [] }); UI.deck = AD.S.decks.length - 1; T.save(); AD.go('deck'); });
  act('deck-clear', async () => { if (await ask('덱을 비울까요?', '카드는 사라지지 않고 보유 목록에 남습니다.', '비우기')) { cur().cards = []; T.save(); AD.go('deck'); } });
  act('deck-del', async () => { if (AD.S.decks.length < 2) return; if (await ask(cur().name + ' 덱을 지울까요?', '덱만 지워지고 카드는 남습니다.', '지우기')) { AD.S.decks.splice(UI.deck, 1); if (AD.S.main >= UI.deck && AD.S.main > 0) AD.S.main--; UI.deck = AD.S.main; T.save(); AD.go('deck'); } });
  act('deck-name', () => {
    const m = modal(`<h2>덱 이름</h2><form><input id="dn" maxlength="14" value="${esc(cur().name)}" aria-label="덱 이름"><div class="row end"><button class="btn go">저장</button></div></form>`, { cls: 'small', label: '덱 이름 바꾸기' });
    $('form', m.el).onsubmit = e => { e.preventDefault(); const v = $('#dn').value.trim(); if (v) { cur().name = v; T.save(); m.close(); AD.go('deck'); } }; $('#dn').select();
  });
  /* 모자란 장수를 균형형 비율(공격 12, 방어 8, 마법 7, 필드 3)에 맞춰 채운다 */
  act('deck-fill', () => {
    const want = { atk: 12, def: 8, mag: 7, fld: 3 }, d = cur(), el = {};
    d.cards.forEach(id => { el[C[id].el] = (el[C[id].el] || 0) + 1; });
    const put = t => { const k = Object.keys(AD.S.own).filter(id => (!t || C[id].type === t) && !whyNot(id)).sort((a, b) => (el[C[b].el] || 0) - (el[C[a].el] || 0) + (inDeck(b) > 0 ? 2 : 0) - (inDeck(a) > 0 ? 2 : 0) + Math.random() - 0.5)[0]; if (!k) return false; d.cards.push(k); return true; };
    Object.keys(want).forEach(t => { while (d.cards.length < 30 && kinds(d.cards)[t] < want[t] && put(t)); });
    while (d.cards.length < 30 && put(''));
    if (!d.cards.includes(d.face)) d.face = d.cards[0]; T.save(); AD.go('deck'); toast(d.cards.length === 30 ? '30장을 채웠습니다' : '가진 카드가 모자라 ' + d.cards.length + '장까지 채웠습니다');
  });

  /* ---- 도감 ---- */
  function codex() {
    UI.cur = { f: UI.f.codex, draw: drawCodex };
    const got = AD.CARDS.filter(c => T.own(c.id)).length, sp = AD.SPECIAL.filter(id => AD.S.special[id]).length;
    return `<section class="pane"><div class="head"><h2>카드 도감</h2><p class="prog"><b>${got}</b>/${AD.CARDS.length}종 모음${sp ? ` · 벽화판 ${sp}/4` : ''}</p></div>${filterBar(UI.f.codex, { own: true })}<div class="grid" id="cgrid"></div></section>`;
  }
  function drawCodex() {
    $('#cgrid').innerHTML = AD.CARDS.filter(c => match(UI.f.codex, c)).map(c => { const n = T.own(c.id); return `<div class="cell ${n ? '' : 'none'}">${card(c.id, { tag: 'button', attr: 'data-act="detail"', lazy: true })}<p class="cap">${rar(c.id)}<span>${n ? n + '장' : '없음'}</span></p></div>`; }).join('') || '<p class="empty">조건에 맞는 카드가 없습니다.</p>';
  }
  function detail(id) {
    const c = C[id], own = T.own(id), used = T.inDecks(id), fam = AD.CARDS.filter(x => x.line === c.line && x.id !== id), sp = AD.S.special[id], busy = AD.battle.on();
    const m = modal(`<div class="detail"><div class="tilt">${card(id, { full: true, special: sp === 1 })}</div><div class="info"><h2>${esc(c.name)}</h2><p class="lore">${esc(c.lore)}</p>
      <dl><div><dt>깃든 영물</dt><dd>${esc(c.spirit)}</dd></div><div><dt>보유</dt><dd>${own}장${used ? ` (덱에 ${used}장)` : ''}</dd></div><div><dt>기준 시세</dt><dd>${T.basePrice(id)}닢</dd></div>${c.vk ? `<div><dt>${AD.VARIANT[c.vk]}</dt><dd>원본 ${esc(C[c.base].name)}</dd></div>` : ''}</dl>
      ${fam.length ? `<p class="fam">같은 계열: ${fam.map(x => `<button class="link" data-act="detail" data-id="${x.id}" data-swap="1">${esc(x.name)}</button>`).join(', ')}</p>` : ''}
      ${busy ? '' : `<div class="row wrap"><button class="btn line" data-act="find" data-id="${id}">거래소에서 찾기</button>${T.free(id) ? `<button class="btn line" data-act="sell-open" data-id="${id}">팔기</button>` : ''}${AD.SPECIAL.includes(id) ? sp ? `<button class="btn line" data-act="skin" data-id="${id}">${sp === 1 ? '원래 그림으로' : '벽화판으로'}</button>` : '<button class="btn line" data-act="to-special">벽화판 만들기</button>' : ''}</div>`}</div></div>`, { cls: 'wide', label: c.name });
    /* 카드를 기울여 보기 */
    const t = $('.tilt', m.el), k = $('.card', t);
    if (!AD.v.still()) { t.onpointermove = e => { const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; k.style.transform = `perspective(900px) rotateY(${x * 16}deg) rotateX(${-y * 16}deg)`; k.style.setProperty('--gx', (x + 0.5) * 100 + '%'); k.style.setProperty('--gy', (y + 0.5) * 100 + '%'); }; t.onpointerleave = () => { k.style.transform = ''; }; }
  }
  act('detail', (b, d) => { if (d.swap) closeTop(); AD.snd('tap'); detail(d.id); });
  act('skin', (b, d) => { AD.S.special[d.id] = AD.S.special[d.id] === 1 ? 2 : 1; T.save(); closeTop(); detail(d.id); redraw(); });
  act('find', (b, d) => { closeTop(); UI.market = 'buy'; UI.f.buy = Object.assign(blank(), { q: C[d.id].name, sort: 'cheap' }); AD.go('market'); });
  act('to-special', () => { closeTop(); UI.forge = 'special'; AD.go('forge'); });
  const redraw = () => { if (UI.cur) UI.cur.draw(); };

  /* 카드 하나 고르기 창 */
  function pickCard(title, ids, note) {
    return new Promise(ok => {
      const keep = UI.cur, f = blank(); let done = false;
      const m = modal(`<h2>${esc(title)}</h2>${filterBar(f)}<div class="grid" id="pgrid"></div>`, { cls: 'wide', label: title, done: () => { UI.cur = keep; if (!done) ok(null); } });
      const draw = () => { $('#pgrid', m.el).innerHTML = ids.filter(id => match(f, C[id])).map(id => `<div class="cell">${card(id, { tag: 'button', attr: `data-choose="${id}"`, lazy: true })}<p class="cap">${rar(id)}<span>${note ? note(id) : ''}</span></p></div>`).join('') || '<p class="empty">고를 수 있는 카드가 없습니다.</p>'; };
      UI.cur = { f, draw }; draw();
      m.el.addEventListener('click', e => { const b = e.target.closest('[data-choose]'); if (b) { done = true; m.close(); ok(b.dataset.choose); } });
    });
  }

  /* ---- 거래소 ---- */
  const tabs = (name, now, list) => `<div class="tabs">${list.map(([k, t]) => `<button data-act="${name}" data-k="${k}" aria-pressed="${k === now}">${t}</button>`).join('')}</div>`;
  function market() {
    const S = AD.S, t = UI.market; UI.cur = null;
    let h = '';
    if (t === 'pack') {
      h = `<div class="banner-art" style="background-image:url(art/scenes/market.jpg)"><div><h3>카드팩</h3><p>5장이 들어 있습니다. 고급 1장과 희귀 이상 1장을 보장합니다.</p><p class="meta">희귀 65%, 영웅 23%, 전설 12% 확률</p><div class="row wrap">${S.packs ? `<button class="btn go" data-act="pack-open">카드팩 열기 (${S.packs}개)</button>` : ''}<button class="btn ${S.packs ? 'line' : 'go'}" data-act="pack-buy" ${S.coin < T.PACK ? 'disabled' : ''}>카드팩 사기 ${T.PACK}닢</button></div></div></div>
        <h3>공방 재료</h3><ul class="goods"><li><div><b>여의주 조각</b><p>변종 카드를 만들 때 씁니다. 지금 ${S.shard}개.</p></div><button class="btn line" data-act="mat" data-k="shard" ${S.coin < T.MAT.shard ? 'disabled' : ''}>${T.MAT.shard}닢</button></li><li><div><b>단청 물감</b><p>특수 일러스트를 그릴 때 씁니다. 지금 ${S.dye}개.</p></div><button class="btn line" data-act="mat" data-k="dye" ${S.coin < T.MAT.dye ? 'disabled' : ''}>${T.MAT.dye}닢</button></li></ul>
        <h3>완성 덱</h3><ul class="goods decks">${AD.DECKS.map(d => { const p = T.deckPrice(d), k = kinds(d.cards); return `<li><img src="${AD.art(d.face)}" alt="" loading="lazy"><div><b>${esc(d.name)}</b> <small>${d.kind}</small><p>${esc(d.about)}</p><p class="meta">공격 ${k.atk} · 방어 ${k.def} · 마법 ${k.mag} · 필드 ${k.fld}</p></div><button class="btn line" data-act="deck-buy" data-id="${d.id}" ${S.coin < p ? 'disabled' : ''}>${p}닢</button></li>`; }).join('')}</ul>`;
    } else if (t === 'buy') {
      UI.cur = { f: UI.f.buy, draw: drawBuy };
      h = `<p class="note">AI 상인들이 내놓은 카드입니다. 대전을 한 판 할 때마다 새 물건이 들어옵니다.</p>${filterBar(UI.f.buy, { max: true })}<label class="use">차례 <select data-f="sort"><option value="cheap">싼 것부터</option><option value="deal" ${UI.f.buy.sort === 'deal' ? 'selected' : ''}>시세보다 싼 것부터</option><option value="rare" ${UI.f.buy.sort === 'rare' ? 'selected' : ''}>희귀한 것부터</option></select></label><ul class="goods" id="buys"></ul>`;
    } else if (t === 'sell') {
      UI.cur = { f: UI.f.sell, draw: drawSell };
      h = `<h3>내가 내놓은 물건 (${S.mine.length}/${T.MAXSELL})</h3><ul class="goods">${S.mine.map(l => `<li><img src="${AD.art(l.deck ? l.deck.face : l.id)}" alt=""><div><b>${esc(l.deck ? l.deck.name + ' 덱' : C[l.id].name)}</b><p class="meta">${l.price}닢 · 한 판마다 팔릴 확률 ${Math.round(T.chance(l.price / l.base) * 100)}%</p></div><button class="btn line" data-act="unsell" data-k="${l.k}">거두기</button></li>`).join('') || '<li class="empty">아래에서 카드를 골라 값을 정하세요. 대전을 한 판 할 때마다 팔릴 기회가 옵니다.</li>'}</ul>
        ${S.sold.length ? `<p class="meta">최근에 팔림: ${S.sold.slice(0, 5).map(x => esc(x.name) + ' ' + x.price + '닢').join(', ')}</p>` : ''}
        <div class="head"><h3>팔 카드 고르기</h3><button class="btn line" data-act="sell-deck" ${S.decks.length < 2 ? 'disabled' : ''}>덱 통째로 팔기</button></div>${filterBar(UI.f.sell)}<div class="grid" id="sgrid"></div>`;
    } else {
      h = `<h3>상인의 교환 제안</h3><ul class="swaps">${S.barter.map(b => { const ok = T.free(b.want) > 0; return `<li><p><b>${esc(b.who)}</b> <small>AI 상인</small></p><div class="sw"><figure>${card(b.want, { tag: 'button', attr: 'data-act="detail"' })}<figcaption>내가 줄 카드<br>${ok ? `여분 ${T.free(b.want)}장` : '여분 없음'}</figcaption></figure><span class="arrow" aria-hidden="true">→</span><figure>${card(b.give, { tag: 'button', attr: 'data-act="detail"' })}<figcaption>받을 카드<br>${T.own(b.give) ? `보유 ${T.own(b.give)}장` : '새 카드'}</figcaption></figure></div><button class="btn ${ok ? 'go' : 'line'}" data-act="barter" data-k="${b.k}" ${ok ? '' : 'disabled'}>맞바꾸기</button></li>`; }).join('')}</ul>
        <h3>다른 플레이어와 교환</h3><p class="note">교환 코드를 메신저로 주고받아 카드를 맞바꿉니다. 양쪽이 확인해야 끝납니다.</p><div class="row wrap"><button class="btn go" data-act="offer-new">교환 제안하기</button><button class="btn line" data-act="code-in">받은 코드 넣기</button></div>
        ${S.out.length ? `<h3>답을 기다리는 제안</h3><ul class="goods">${S.out.map(o => `<li><img src="${AD.art(o.g)}" alt=""><div><b>${esc(C[o.g].name)} → ${esc(C[o.w].name)}</b><p class="meta">내 카드는 답이 올 때까지 보관합니다.</p></div><button class="btn line" data-act="offer-show" data-n="${o.n}">코드</button><button class="btn line" data-act="offer-back" data-n="${o.n}">거두기</button></li>`).join('')}</ul>` : ''}`;
    }
    return `<section class="pane"><div class="head"><h2>거래소</h2></div>${tabs('market-tab', t, [['pack', '카드팩'], ['buy', '사기'], ['sell', '팔기'], ['swap', '교환']])}${h}</section>`;
  }
  function drawBuy() {
    const f = UI.f.buy, S = AD.S, max = Number(f.max) || Infinity;
    const l = S.buy.filter(x => match(f, C[x.id]) && x.price <= max).sort((a, b) => f.sort === 'rare' ? T.basePrice(b.id) - T.basePrice(a.id) || a.price - b.price : f.sort === 'deal' ? a.price / T.basePrice(a.id) - b.price / T.basePrice(b.id) : a.price - b.price);
    $('#buys').innerHTML = l.map(x => { const p = Math.round((x.price / T.basePrice(x.id) - 1) * 100); return `<li><button class="pic" data-act="detail" data-id="${x.id}" aria-label="${esc(C[x.id].name)} 자세히"><img src="${AD.art(x.id)}" alt="" loading="lazy"></button><div><b>${esc(C[x.id].name)}</b> ${rar(x.id)}<p>${esc(C[x.id].text)}</p><p class="meta">${esc(x.who)} · ${p === 0 ? '시세대로' : p < 0 ? `<span class="good">시세보다 ${-p}% 쌈</span>` : `시세보다 ${p}% 비쌈`} · 보유 ${T.own(x.id)}장</p></div><button class="btn ${S.coin >= x.price ? 'go' : 'line'}" data-act="buy" data-k="${x.k}" ${S.coin >= x.price ? '' : 'disabled'}>${x.price}닢</button></li>`; }).join('') || '<li class="empty">조건에 맞는 물건이 없습니다. 대전을 한 판 하면 진열대가 바뀝니다.</li>';
  }
  function drawSell() { const ids = Object.keys(AD.S.own).filter(id => T.free(id) && match(UI.f.sell, C[id])).sort(order); $('#sgrid').innerHTML = ids.map(id => `<div class="cell">${card(id, { tag: 'button', attr: 'data-act="sell-open"', lazy: true })}<p class="cap"><span>여분 ${T.free(id)}장</span><span>${T.basePrice(id)}닢</span></p></div>`).join('') || '<p class="empty">덱에 쓰지 않는 여분 카드가 여기에 나옵니다.</p>'; }
  act('market-tab', (b, d) => { UI.market = d.k; AD.go('market'); });
  act('pack-buy', () => { if (T.buyPack()) { AD.snd('coin'); AD.go('market'); toast('카드팩을 샀습니다'); } });
  act('mat', (b, d) => { if (T.buyMat(d.k)) { AD.snd('coin'); AD.go(UI.screen); toast((d.k === 'shard' ? '여의주 조각' : '단청 물감') + '을 샀습니다'); } });
  act('deck-buy', async (b, d) => { const x = AD.deckOf(d.id), p = T.deckPrice(x); if (await ask(x.name + ' 덱을 살까요?', `엽전 ${p}닢을 내고 카드 30장과 덱을 받습니다.`, p + '닢에 사기')) { if (T.buyDeck(d.id)) { AD.snd('coin'); AD.go('market'); toast(x.name + ' 덱을 샀습니다'); } } });
  act('buy', (b, d) => { const id = T.buy(d.k); if (id) { AD.snd('coin'); toast(jo(C[id].name, '을', '를') + ' 샀습니다'); AD.top(); drawBuy(); } });
  act('unsell', (b, d) => { T.cancel(d.k); AD.go('market'); });
  act('sell-open', (b, d) => {
    if (AD.v.stack.length) closeTop();
    const id = d.id, base = T.basePrice(id), quick = Math.max(1, Math.round(base * 0.4)); let p = base;
    const m = modal(`<h2>${esc(C[id].name)} 팔기</h2><div class="sell"><div class="mini">${card(id)}</div><div><label>값 <input id="sp" type="number" inputmode="numeric" min="1" max="${base * 4}" value="${base}">닢</label><input id="sr" type="range" min="${Math.round(base * 0.5)}" max="${base * 2}" value="${base}" aria-label="값 조절"><p class="meta">기준 시세 ${base}닢</p><p id="sc"></p></div></div><div class="row wrap end"><button class="btn line" data-quick>${quick}닢에 바로 넘기기</button><button class="btn go" data-put>거래소에 내놓기</button></div>`, { cls: 'small', label: '카드 팔기' });
    const show = v => { p = Math.max(1, Math.min(base * 4, Math.round(Number(v) || 1))); $('#sc', m.el).textContent = `한 판마다 팔릴 확률 ${Math.round(T.chance(p / base) * 100)}%`; };
    $('#sp', m.el).oninput = e => { show(e.target.value); $('#sr', m.el).value = p; }; $('#sr', m.el).oninput = e => { show(e.target.value); $('#sp', m.el).value = p; }; show(base);
    $('[data-put]', m.el).onclick = () => { if (T.sell(id, p)) { m.close(); AD.snd('tap'); toast('거래소에 내놓았습니다'); AD.go(UI.screen); } else toast(AD.S.mine.length >= T.MAXSELL ? '한 번에 8개까지 내놓을 수 있습니다' : '덱에 쓰는 카드는 팔 수 없습니다'); };
    $('[data-quick]', m.el).onclick = () => { const g = T.quickSell(id); if (g) { m.close(); AD.snd('coin'); toast(g + '닢을 받았습니다'); AD.go(UI.screen); } };
  });
  act('sell-deck', () => {
    const S = AD.S, val = i => S.decks[i].cards.reduce((s, id) => s + T.basePrice(id), 0);
    const m = modal(`<h2>덱 통째로 팔기</h2><p>덱에 든 카드가 모두 함께 팔립니다.</p><label>덱 <select id="ds">${S.decks.map((d, i) => `<option value="${i}">${esc(d.name)} (${d.cards.length}장)</option>`).join('')}</select></label><label>값 <input id="dp" type="number" inputmode="numeric" min="1">닢</label><p class="meta" id="dc"></p><div class="row end"><button class="btn go" data-put>거래소에 내놓기</button></div>`, { cls: 'small', label: '덱 팔기' });
    const sel = $('#ds', m.el), pr = $('#dp', m.el), show = () => { const b = val(sel.value) || 1; $('#dc', m.el).textContent = `기준 시세 ${b}닢 · 한 판마다 팔릴 확률 ${Math.round(T.chance((Number(pr.value) || 1) / b) * 100)}%`; };
    sel.onchange = () => { pr.value = val(sel.value); show(); }; pr.oninput = show; sel.onchange();
    $('[data-put]', m.el).onclick = () => { const e = !S.decks[sel.value].cards.length ? '빈 덱은 팔 수 없습니다' : T.sellDeck(Number(sel.value), Number(pr.value)); if (e) toast(e); else { UI.deck = null; m.close(); AD.go('market'); toast('덱을 내놓았습니다'); } };
  });
  act('barter', (b, d) => { const x = T.acceptBarter(d.k); if (x) { AD.snd('coin'); AD.go('market'); toast(jo(C[x.give].name, '을', '를') + ' 받았습니다'); } });
  const codeBox = (title, text, code) => { const m = modal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><textarea readonly rows="4" aria-label="교환 코드">${esc(code)}</textarea><div class="row end"><button class="btn go" data-copy>코드 복사</button></div>`, { cls: 'small', label: title }); $('[data-copy]', m.el).onclick = () => copy(code); $('textarea', m.el).onfocus = e => e.target.select(); };
  act('offer-new', async () => {
    const have = Object.keys(AD.S.own).filter(id => T.free(id)).sort(order);
    const g = await pickCard('내놓을 카드', have, id => '여분 ' + T.free(id) + '장'); if (!g) return;
    const w = await pickCard('받고 싶은 카드', AD.CARDS.map(c => c.id).filter(id => id !== g), id => T.own(id) ? T.own(id) + '장' : '없음'); if (!w) return;
    if (!await ask('이렇게 제안할까요?', `내 ${C[g].name} 1장을 주고 ${C[w].name} 1장을 받습니다. 내 카드는 답이 올 때까지 보관합니다.`, '코드 만들기')) return;
    const code = T.offer(g, w); if (code) { AD.go('market'); codeBox('교환 코드', '이 코드를 상대에게 보내세요. 상대가 수락하면 답장 코드를 줍니다.', code); }
  });
  act('offer-show', (b, d) => codeBox('교환 코드', '상대에게 보낼 코드입니다.', T.offerCode(d.n)));
  act('offer-back', async (b, d) => { if (await ask('제안을 거둘까요?', '상대가 이미 수락했다면 답장 코드를 쓸 수 없게 됩니다.', '거두기')) { T.withdraw(d.n); AD.go('market'); } });
  act('code-in', () => {
    const m = modal('<h2>받은 코드 넣기</h2><p>상대가 보낸 제안 코드나 답장 코드를 붙여 넣으세요.</p><textarea id="ci" rows="4" aria-label="교환 코드"></textarea><p class="bad" id="ce"></p><div class="row end"><button class="btn go" data-ok>확인</button></div>', { cls: 'small', label: '받은 코드 넣기' });
    $('#ci', m.el).focus();
    $('[data-ok]', m.el).onclick = async () => {
      const r = T.readCode($('#ci', m.el).value);
      if (r.error) { if (r.reply) { m.close(); codeBox('답장 코드', r.error + ' 상대가 아직 받지 못했다면 이 코드를 다시 보내세요.', r.reply); } else $('#ce', m.el).textContent = r.error; return; }
      if (r.kind === 'reply') { m.close(); const id = T.finishOffer(r.o); AD.snd('shine'); AD.go('market'); toast(jo(C[id].name, '을', '를') + ' 받았습니다. 교환이 끝났습니다'); return; }
      if (!T.free(r.o.w)) { $('#ce', m.el).textContent = `상대가 원하는 ${C[r.o.w].name}의 여분이 없습니다.`; return; }
      m.close();
      if (await ask('이 교환을 수락할까요?', `내 ${C[r.o.w].name} 1장을 주고 ${C[r.o.g].name} 1장을 받습니다.`, '수락하기')) { const code = T.acceptOffer(r.o); if (code) { AD.snd('shine'); AD.go('market'); codeBox('답장 코드', '카드를 받았습니다. 이 답장 코드를 상대에게 보내야 상대도 카드를 받습니다.', code); } }
    };
  });

  /* 카드팩 열기 */
  function openPack() {
    const got = T.openPack(); if (!got) return;
    AD.top();
    const m = modal(`<h2>카드를 눌러 뒤집으세요</h2><div class="pack">${got.map((g, i) => `<button class="flip r-${C[g.id].r}" data-i="${i}" aria-label="뒤집지 않은 카드"><span class="f-b">${AD.v.back()}</span><span class="f-f">${card(g.id)}</span>${g.isNew ? '<span class="new">새 카드</span>' : ''}</button>`).join('')}</div><div class="row end"><button class="btn go" data-all>모두 뒤집기</button></div>`, { cls: 'wide', label: '카드팩 열기', done: () => { if (UI.screen === 'market') AD.go('market'); } });
    let left = got.length; const row = $('.row', m.el);
    const turn = b => { if (b.classList.contains('on')) { detail(got[b.dataset.i].id); return; } b.classList.add('on'); const g = got[b.dataset.i]; b.setAttribute('aria-label', C[g.id].name + ', ' + AD.RARITY[C[g.id].r].name); AD.snd(AD.RARITY[C[g.id].r].order >= 2 ? 'shine' : 'flip'); if (!--left) end(); };
    const end = () => { $('h2', m.el).textContent = '카드 5장을 얻었습니다'; row.innerHTML = `${AD.S.packs ? `<button class="btn go" data-more>하나 더 열기 (${AD.S.packs}개)</button>` : ''}<button class="btn line" data-act="close">닫기</button>`; const more = $('[data-more]', row); if (more) more.onclick = () => { m.close(); openPack(); }; };
    $$('.flip', m.el).forEach(b => { b.onclick = () => turn(b); });
    $('[data-all]', m.el).onclick = () => $$('.flip:not(.on)', m.el).forEach((b, i) => setTimeout(() => { if (b.isConnected && !b.classList.contains('on')) turn(b); }, i * 130));
  }
  act('pack-open', openPack);

  /* ---- 공방 ---- */
  function forge() {
    const S = AD.S, t = UI.forge; UI.cur = null; let h = '';
    const need = (id, n) => `<figure>${card(id, { tag: 'button', attr: 'data-act="detail"' })}<figcaption>${n}장 필요<br><span class="${T.free(id) >= n ? 'good' : 'bad'}">여분 ${T.free(id)}장</span></figcaption></figure>`;
    if (t === 'same') {
      const src = Object.keys(S.own).filter(id => T.free(id) >= 3).sort(order); if (!src.includes(UI.from)) { UI.from = null; UI.to = null; }
      h = `<p class="note">같은 카드 3장을 넣으면 같은 등급에서 고른 카드 1장이 나옵니다.</p>
        <div class="mix"><button class="pit ${UI.from ? 'has' : ''}" data-act="mix-from">${UI.from ? card(UI.from) : '<span>넣을 카드<br>고르기</span>'}<em>3장</em></button><span class="arrow" aria-hidden="true">→</span><button class="pit ${UI.to ? 'has' : ''}" data-act="mix-to" ${UI.from ? '' : 'disabled'}>${UI.to ? card(UI.to) : '<span>받을 카드<br>고르기</span>'}<em>1장</em></button></div>
        <div class="row center"><button class="btn go xl" data-act="mix-go" ${UI.from && UI.to ? '' : 'disabled'}>합성하기</button></div>${src.length ? '' : '<p class="empty">같은 카드가 3장 넘게 남아야 합니다. 덱에 든 카드는 재료로 쓸 수 없습니다.</p>'}`;
    } else if (t === 'variant') {
      h = `<p class="note">같은 카드 2장과 여의주 조각 1개로 그 계열의 변종을 만듭니다. 여의주 조각 <b>${S.shard}개</b> <button class="link" data-act="mat" data-k="shard" ${S.coin < T.MAT.shard ? 'disabled' : ''}>${T.MAT.shard}닢에 사기</button></p><ul class="swaps">${AD.VARIANTS.map(v => { const ok = T.free(v.base) >= 2 && S.shard > 0; return `<li><p><b>${esc(v.name)}</b> <small>${AD.VARIANT[v.vk]}</small></p><div class="sw">${need(v.base, 2)}<span class="arrow" aria-hidden="true">→</span><figure>${card(v.id, { tag: 'button', attr: 'data-act="detail"' })}<figcaption>1장 받음<br>보유 ${T.own(v.id)}장</figcaption></figure></div><button class="btn ${ok ? 'go' : 'line'}" data-act="variant" data-id="${v.id}" ${ok ? '' : 'disabled'}>만들기</button></li>`; }).join('')}</ul>`;
    } else {
      h = `<p class="note">전설 카드의 그림을 고구려 고분벽화풍으로 다시 그립니다. 카드는 사라지지 않고 능력도 그대로입니다. 단청 물감 <b>${S.dye}개</b> <button class="link" data-act="mat" data-k="dye" ${S.coin < T.MAT.dye ? 'disabled' : ''}>${T.MAT.dye}닢에 사기</button></p><ul class="swaps">${AD.SPECIAL.map(id => { const has = S.special[id], ok = !has && T.own(id) && S.dye; return `<li><p><b>${esc(C[id].spirit)} 벽화판</b></p><div class="sw"><figure>${card(id, { tag: 'button', attr: 'data-act="detail"', special: false })}<figcaption>보유 ${T.own(id)}장</figcaption></figure><span class="arrow" aria-hidden="true">→</span><figure>${card(id, { special: true })}<figcaption>${has ? '가지고 있음' : '물감 1개'}</figcaption></figure></div><button class="btn ${ok ? 'go' : 'line'}" data-act="special" data-id="${id}" ${ok ? '' : 'disabled'}>${has ? '완성' : '그리기'}</button></li>`; }).join('')}</ul>`;
    }
    return `<section class="pane"><div class="banner-art low" style="background-image:url(art/scenes/forge.jpg)"><div><h2>카드 공방</h2><p>남는 카드를 다른 카드로 바꿉니다. 재료는 사라집니다.</p></div></div>${tabs('forge-tab', t, [['same', '합성'], ['variant', '변종'], ['special', '특수 그림']])}${h}</section>`;
  }
  act('forge-tab', (b, d) => { UI.forge = d.k; AD.go('forge'); });
  act('mix-from', async () => { const id = await pickCard('넣을 카드', Object.keys(AD.S.own).filter(x => T.free(x) >= 3).sort(order), x => '여분 ' + T.free(x) + '장'); if (id) { if (UI.to && (C[UI.to].r !== C[id].r || UI.to === id)) UI.to = null; UI.from = id; AD.go('forge'); } });
  act('mix-to', async () => { const id = await pickCard(`받을 카드 (${AD.RARITY[C[UI.from].r].name})`, AD.BASE.filter(c => c.r === C[UI.from].r && c.id !== UI.from).map(c => c.id), x => T.own(x) ? T.own(x) + '장' : '없음'); if (id) { UI.to = id; AD.go('forge'); } });
  const made = (id, text, special) => { AD.snd('win'); AD.go('forge'); modal(`<h2>${esc(text)}</h2><div class="solo pop">${card(id, { full: true, special })}</div>`, { cls: 'bare', label: text }); };
  act('mix-go', async () => { const a = UI.from, b = UI.to; if (!await ask('합성할까요?', `${C[a].name} 3장이 사라지고 ${C[b].name} 1장을 받습니다.`, '합성하기')) return; if (T.fuseSame(a, b)) { UI.to = null; made(b, jo(C[b].name, '을', '를') + ' 얻었습니다'); } });
  act('variant', async (b, d) => { const v = C[d.id]; if (!await ask('변종을 만들까요?', `${C[v.base].name} 2장과 여의주 조각 1개가 사라지고 ${v.name} 1장을 받습니다.`, '만들기')) return; if (T.fuseVariant(v.base, v.id)) made(v.id, jo(v.name, '을', '를') + ' 만들었습니다'); });
  act('special', (b, d) => { if (T.fuseSpecial(d.id)) made(d.id, C[d.id].spirit + ' 벽화판을 완성했습니다', true); });

  /* ---- 필터 입력 ---- */
  act('filter', (b, d) => { if (!UI.cur) return; UI.cur.f[d.k] = d.v; $$('[data-act="filter"]', b.parentElement).forEach(x => x.setAttribute('aria-pressed', x === b)); UI.cur.draw(); });
  document.addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.f; if (!k) return;
    if (k === 'main') { AD.S.main = Number(e.target.value); T.save(); return; }
    if (UI.cur) { UI.cur.f[k] = e.target.value; UI.cur.draw(); }
  });

  AD.screens = { duel, deck, codex, market, forge };
  AD.after = { deck: drawDeckGrid, codex: drawCodex, market: () => { if (UI.market === 'buy') drawBuy(); if (UI.market === 'sell') drawSell(); } };
})(window.AD);
