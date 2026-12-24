/*
  전투 화면. 엔진이 돌려준 사건을 하나씩 재생하고, 사람의 입력을 엔진의 행동으로 바꾼다.
  화면에 보이는 값은 V(보기 상태)이며 사건을 재생하면서 따라간다.
*/
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const E = AD.engine, R = AD.rule, { $, $$, esc, icon, card, back, still } = AD.v;
  const root = $('#battle');
  const SCENE = { f10: 'board-fire', w10: 'board-water', n10: 'board-nature', p09: 'board-none' };
  let B = null, turbo = false;

  const speed = () => AD.S.opt.speed || 1;
  const wait = ms => (turbo ? Promise.resolve() : new Promise(r => setTimeout(r, ms / speed())));
  const move = (el, frames, o) => { if (turbo || still() || !el || !el.animate) return null; return el.animate(frames, Object.assign({}, o, { duration: o.duration / speed(), delay: (o.delay || 0) / speed() })); };
  const D = u => E.def(B.s, u);
  const nameOf = w => (w === 0 ? '나' : B.rival.name);

  /* ---- 틀 ---- */
  function stripHTML(w) {
    const face = w ? B.rival.face : B.face;
    return `${AD.v.face(face)}
      <div class="who"><b>${esc(nameOf(w))}</b><span class="chips"></span></div>
      <div class="hp" role="meter" aria-label="${esc(nameOf(w))} 체력" aria-valuemin="0"><i class="lag"></i><i class="fill"></i><b class="num"></b></div>
      <div class="pips" aria-label="행동력"></div>
      <div class="cnt">${w ? '<span class="c-hand" title="손패"></span>' : ''}<span class="c-deck" title="남은 덱"></span><button class="c-disc" data-act="b-disc" data-w="${w}" title="버린 더미 보기"></button></div>`;
  }
  function build() {
    root.innerHTML = `<div class="bg"></div>
      <div class="b-main">
        <div class="strip foe" data-w="1">${stripHTML(1)}</div>
        <button class="menu" data-act="b-menu" aria-label="대전 메뉴">${icon('i-cog')}</button>
        <div class="arena">
          <button class="fieldtag" data-act="b-field"></button>
          <div class="slots"><div class="slot" data-w="0"></div><div class="slot" data-w="1"></div></div>
          <div class="formula"></div>
          <div class="banner"></div>
        </div>
        <div class="strip me" data-w="0">${stripHTML(0)}</div>
        <div class="bar"><div class="say" aria-live="polite"></div><div class="btns"></div></div>
        <div class="hand" aria-label="내 손패"></div>
      </div>
      <aside class="log" aria-label="대전 기록"><h2>기록</h2><ol></ol></aside>`;
    root.hidden = false; $('#app').hidden = true; document.body.classList.add('dueling');
  }
  const strip = w => $(`.strip[data-w="${w}"]`, root);
  const slot = w => $(`.slot[data-w="${w}"]`, root);

  function viewOf(s) {
    return {
      hp: s.p.map(p => p.hp), ap: s.p.map(p => p.ap), deck: s.p.map(p => p.deck.length), hand: s.p[0].hand.slice(), foe: s.p[1].hand.length,
      disc: s.p.map(p => p.disc.length), field: s.field ? s.field.id : null, boost: s.p.map(p => p.boost), lock: s.p.map(p => p.lock),
      regen: s.p.map(p => p.regen.reduce((m, r) => Math.max(m, r.left), 0)), turn: s.turn
    };
  }

  function drawStrip(w) {
    const V = B.V, el = strip(w), hp = Math.max(0, V.hp[w]), r = hp / B.max;
    $('.hp', el).style.setProperty('--r', r); $('.hp', el).setAttribute('aria-valuenow', hp); $('.hp', el).setAttribute('aria-valuemax', B.max);
    $('.hp', el).classList.toggle('low', hp <= B.max * 0.3);
    $('.num', el).textContent = hp;
    const n = Math.max(R.AP, V.ap[w]);
    $('.pips', el).innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < V.ap[w] ? 'on' : ''}"></i>`).join('');
    $('.pips', el).setAttribute('aria-label', '행동력 ' + V.ap[w]);
    if (w) $('.c-hand', el).textContent = '손 ' + V.foe;
    $('.c-deck', el).textContent = '덱 ' + V.deck[w];
    $('.c-deck', el).classList.toggle('dry', V.deck[w] < 4);
    $('.c-disc', el).textContent = '버림 ' + V.disc[w];
    const c = [];
    if (V.boost[w]) c.push(`<span class="chip hot">강화 +${V.boost[w]}</span>`);
    if (V.lock[w]) c.push('<span class="chip cold">방어 불가</span>');
    if (V.regen[w]) c.push(`<span class="chip good">지속 회복 ${V.regen[w]}</span>`);
    $('.chips', el).innerHTML = c.join('');
    el.classList.toggle('turn', V.turn === w && !B.s.over);
  }
  function drawField() {
    const id = B.V.field, c = id ? AD.card[id] : null, bg = $('.bg', root), src = 'art/scenes/' + (SCENE[id] || 'board-plain') + '.jpg';
    if (bg.dataset.src !== src) {
      const im = document.createElement('div'); im.className = 'scene'; im.style.backgroundImage = `url("${src}")`;
      bg.appendChild(im); bg.dataset.src = src;
      const a = move(im, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
      const tidy = () => { while (bg.children.length > 1) bg.firstElementChild.remove(); };
      if (a) a.onfinish = tidy; else tidy();
    }
    const t = $('.fieldtag', root);
    t.className = 'fieldtag ' + (c ? 'el-' + c.el : 'el-plain');
    t.innerHTML = c ? `${icon('e-' + c.el)}<b>${esc(c.name)}</b><span>${esc(c.text)}</span>` : '<b>평원</b><span>필드 효과 없음</span>';
  }

  /* ---- 손패 ---- */
  const handEl = u => $(`.hand .card[data-u="${u}"]`, root);
  function addHand(u, from) {
    const box = $('.hand', root), id = B.s.ids[u];
    box.insertAdjacentHTML('beforeend', card(id, { tag: 'button', attr: `data-u="${u}" data-act="b-pick"` }));
    const el = box.lastElementChild;
    if (from) { const r = from.getBoundingClientRect(), h = box.getBoundingClientRect(); el.style.transition = 'none'; el.style.transform = `translate(${r.left - h.left}px,${r.top - h.top}px) scale(.4)`; el.style.opacity = '0'; void el.offsetWidth; el.style.transition = ''; el.style.opacity = ''; }
  }
  /* 손패가 많으면 겹치고, 고른 카드는 위로 올린다 */
  function layout() {
    const box = $('.hand', root); if (!box) return;
    const els = B.V.hand.map(handEl).filter(Boolean), n = els.length, P = 7, W = box.clientWidth - P * 2;
    if (!n || !W) return;
    const cw = els[0].offsetWidth, ch = els[0].offsetHeight, H = box.clientHeight, step = n > 1 ? Math.min(cw + 8, (W - cw) / (n - 1)) : 0, x0 = (W - cw - step * (n - 1)) / 2;
    const si = B.V.hand.indexOf(B.sel), push = si >= 0 && step < cw * 0.9 ? Math.min(cw * 0.45, cw - step) : 0;
    const sq = push && n - 1 - si > 0 ? push : 0;
    els.forEach((el, i) => {
      const mid = i - (n - 1) / 2, up = B.V.hand[i] === B.sel, mark = B.marks && B.marks.includes(B.V.hand[i]);
      let x = x0 + i * step;
      if (sq && i > si) x += sq * (1 - (i - si - 1) / (n - si));
      x = Math.min(x, W - cw) + P;
      const y = H - ch - 11 + (up || mark ? -Math.min(22, H - ch - 12) : Math.abs(mid) * Math.abs(mid) * 0.7);
      el.style.transform = `translate(${x}px,${y}px) rotate(${up || mark ? 0 : mid * (step < cw * 0.6 ? 0.8 : 1.1)}deg)`;
      el.style.zIndex = up ? 60 : 10 + i;
      el.classList.toggle('sel', up); el.classList.toggle('mark', !!mark);
      el.setAttribute('aria-pressed', up || mark ? 'true' : 'false');
    });
  }
  /* 지금 쓸 수 있는 카드만 밝게. 수치는 필드와 강화를 더한 값으로 보여 준다 */
  function paintHand() {
    const s = B.s, live = !!B.go;
    B.V.hand.forEach(u => {
      const el = handEl(u); if (!el) return;
      const c = D(u), ok = live && (s.phase === 'drop' || !E.why(s, 0, u));
      el.classList.toggle('off', live && !ok); el.classList.toggle('ok', live && ok && s.phase !== 'drop');
      const st = $('.st', el), b = st && $('b', st);
      let now = null, tag = '';
      if (live && s.phase === 'act' && E.isHarm(c) && !(c.copy && !s.p[1].last)) { const p = E.power(s, 0, c); now = p.hits > 1 && p.first === p.base ? null : p.total; }
      if (live && s.phase === 'defend' && ok) { const o = E.outcome(s, s.pend.by, D(s.pend.u), c); now = o.g.all ? '전부' : o.g.value; tag = o.total ? '피해 ' + o.total : '막음'; }
      if (b) { const base = AD.v.stat(c).n; b.textContent = now != null ? now : base; st.classList.toggle('up', now != null && String(now) !== String(base)); }
      let t = $('.tag', el);
      if (tag) { if (!t) { t = document.createElement('span'); t.className = 'tag'; el.appendChild(t); } t.textContent = tag; } else if (t) t.remove();
    });
  }

  /* ---- 안내와 버튼 ---- */
  const btn = (act, text, cls, attr) => `<button class="btn ${cls || ''}" data-act="${act}" ${attr || ''}>${text}</button>`;
  function prompt() {
    const say = $('.say', root), bs = $('.btns', root), s = B.s;
    if (!say) return;
    paintHand(); layout();
    root.classList.toggle('mine', !!B.go);
    if (!B.go) { say.innerHTML = `<p>${B.note || ''}</p>`; bs.innerHTML = ''; return; }
    if (s.phase === 'drop') {
      const need = s.p[0].hand.length - R.HANDMAX, k = B.marks.length;
      say.innerHTML = `<p><b>손패는 7장까지입니다.</b> 버릴 카드 ${need}장을 고르세요 (${k}/${need})</p>`;
      bs.innerHTML = btn('b-drop', '버리기', 'go', k === need ? '' : 'disabled');
      return;
    }
    const c = B.sel != null ? D(B.sel) : null, no = c ? E.why(s, 0, B.sel) : null;
    if (s.phase === 'defend') {
      const a = D(s.pend.u), open = E.outcome(s, 1, a, null).total;
      if (c && !no) {
        const o = E.outcome(s, 1, a, c);
        say.innerHTML = `<p><b>${esc(c.name)}</b> ${esc(c.text)}</p><p class="sub">${o.g.all ? '피해를 모두 막는다' : `받을 피해 ${open} → <b>${o.total}</b>`}${o.g.plus.some(p => p.why === '상성') ? ' · 상성으로 방어력 +1' : ''}</p>`;
        bs.innerHTML = btn('b-use', '막기', 'go') + btn('b-skip', '그냥 맞기', 'line');
      } else {
        say.innerHTML = `<p><b>${esc(a.name)}</b> ${esc(a.text)}</p><p class="sub">${c ? esc(no) : '방어 카드를 고르세요'}. 그냥 맞으면 피해 <b>${open}</b></p>`;
        bs.innerHTML = btn('b-skip', '그냥 맞기', 'line');
      }
      return;
    }
    if (c) {
      say.innerHTML = `<p><b>${esc(c.name)}</b> ${esc(c.text)}</p><p class="sub ${no ? 'bad' : ''}">${no ? esc(no) : AD.TYPE[c.type] + ' · 행동력 ' + c.ap}</p>`;
      bs.innerHTML = btn('b-use', '쓰기', 'go', no ? 'disabled' : '') + btn('b-more', '크게', 'line');
    } else {
      const can = E.legal(s).length > 1;
      say.innerHTML = `<p>${s.passes ? '상대가 차례를 넘겼습니다. ' : ''}${can ? '낼 카드를 고르세요' : '지금 낼 수 있는 카드가 없습니다'}</p>`;
      bs.innerHTML = btn('b-pass', s.passes ? '라운드 끝내기' : '차례 넘기기', can ? 'line' : 'go');
    }
  }
  function human() {
    const me = B;
    return new Promise(ok => {
      B.go = a => { if (B !== me) return; B.go = null; B.sel = null; B.marks = null; root.classList.remove('mine'); prompt(); ok(a); };
      B.marks = B.s.phase === 'drop' ? [] : null;
      prompt();
      if (me.tut) me.tut.ask(B.s);
    });
  }

  /* ---- 효과 ---- */
  const FXC = { fire: ['#F2B33D', '#D13B2A', '#FBE3B0'], water: ['#EAF2EE', '#4E8FD6', '#1F5FA8'], nature: ['#B9C94A', '#2E7D4F', '#EAF2EE'], none: ['#EFE6D2', '#B8BABB', '#F2B33D'] };
  function at(el) { const r = el.getBoundingClientRect(), o = root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, w: r.width, h: r.height }; }
  function float(w, text, cls) {
    if (turbo) return;
    const p = at($('.hp', strip(w))), el = document.createElement('div');
    el.className = 'float ' + cls; el.textContent = text; el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; root.appendChild(el);
    const d = w ? 1 : -1, a = move(el, [{ transform: `translate(-50%,-50%) scale(.5)`, opacity: 0 }, { transform: `translate(-50%,${d * 34 - 50}%) scale(1.25)`, opacity: 1, offset: 0.18 }, { transform: `translate(-50%,${d * 60 - 50}%) scale(1)`, opacity: 1, offset: 0.7 }, { transform: `translate(-50%,${d * 90 - 50}%) scale(1)`, opacity: 0 }], { duration: 1050, easing: 'ease-out' });
    if (a) a.onfinish = () => el.remove(); else setTimeout(() => el.remove(), 900 / speed());
  }
  function burst(p, el, n) {
    if (turbo || still()) return;
    const c = FXC[el] || FXC.none, box = document.createDocumentFragment(), all = [];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'), a = Math.random() * 6.283, v = 40 + Math.random() * 110, sz = 5 + Math.random() * 9;
      d.className = 'bit ' + el; d.style.cssText = `left:${p.x}px;top:${p.y}px;width:${sz}px;height:${sz}px;background:${c[i % 3]}`;
      box.appendChild(d); all.push([d, Math.cos(a) * v, Math.sin(a) * v * 0.8, Math.random() * 500 - 250]);
    }
    root.appendChild(box);
    all.forEach(([d, x, y, r]) => { const a = move(d, [{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y + 50}px)) rotate(${r}deg) scale(.3)`, opacity: 0 }], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(.15,.7,.4,1)' }); if (a) a.onfinish = () => d.remove(); else d.remove(); });
  }
  function slash(p, c) {
    if (turbo || still()) return;
    const el = document.createElement('div'); el.className = 'slash ' + (c.type === 'mag' ? 'ring' : 'cut') + ' el-' + c.el; el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; root.appendChild(el);
    const a = c.type === 'mag'
      ? move(el, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }], { duration: 420, easing: 'ease-out' })
      : move(el, [{ transform: 'translate(-50%,-50%) rotate(-28deg) scaleX(.05)', opacity: 1 }, { transform: 'translate(-50%,-50%) rotate(-28deg) scaleX(1)', opacity: 1, offset: 0.4 }, { transform: 'translate(-50%,-50%) rotate(-28deg) scaleX(1.1) scaleY(.1)', opacity: 0 }], { duration: 380, easing: 'ease-out' });
    if (a) a.onfinish = () => el.remove(); else el.remove();
  }
  const shake = n => move($('.b-main', root), [0, 1, -1, 0.7, -0.5, 0.2, 0].map((k, i) => ({ transform: `translate(${k * n}px,${(i % 2 ? -k : k) * n * 0.5}px)` })), { duration: 300, easing: 'linear' });

  /* 카드가 손이나 상대 자리에서 전장으로 날아온다 */
  function toSlot(w, u) {
    const box = slot(w), id = B.s.ids[u];
    let from = null;
    if (w === 0) { const el = handEl(u); if (el) { from = el.getBoundingClientRect(); el.remove(); } B.V.hand = B.V.hand.filter(x => x !== u); layout(); }
    else { from = $('.pf', strip(1)).getBoundingClientRect(); B.V.foe--; }
    box.innerHTML = card(id, { tag: 'button', attr: 'data-act="b-look"' });
    const el = box.firstElementChild, to = el.getBoundingClientRect();
    if (from && to.width) {
      const dx = from.left + from.width / 2 - to.left - to.width / 2, dy = from.top + from.height / 2 - to.top - to.height / 2, k = Math.max(0.3, from.width / to.width);
      move(el, w ? [{ transform: `translate(${dx}px,${dy}px) scale(${k}) rotateY(180deg)`, opacity: 0.3 }, { transform: 'translate(0,-6px) scale(1.06) rotateY(0)', opacity: 1, offset: 0.75 }, { transform: 'none' }]
        : [{ transform: `translate(${dx}px,${dy}px) scale(${k})` }, { transform: 'translate(0,-6px) scale(1.06)', offset: 0.75 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    drawStrip(w);
  }
  function clearSlots() {
    [0, 1].forEach(w => { const el = slot(w).firstElementChild; if (!el) return; const a = move(el, [{ opacity: 1 }, { opacity: 0, transform: `translateY(${w ? -30 : 30}px) scale(.8)` }], { duration: 200, easing: 'ease-in', fill: 'forwards' }); if (a) a.onfinish = () => el.remove(); else el.remove(); });
    $('.formula', root).innerHTML = '';
  }
  async function banner(big, small, ms, cls) {
    const b = $('.banner', root); b.className = 'banner on ' + (cls || ''); b.innerHTML = `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}`;
    move(b, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.25)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], { duration: 220, easing: 'ease-out' });
    await wait(ms); b.className = 'banner';
  }
  function bubble(w, text) {
    if (turbo) return;
    const el = document.createElement('div'); el.className = 'bubble'; el.textContent = text; strip(w).appendChild(el);
    setTimeout(() => el.remove(), 1100 / speed());
  }

  const parts = r => {
    const one = (n, t, cls) => `<span class="${cls || ''}"><small>${esc(t)}</small>${n}</span>`;
    let h = one(r.p.base, r.p.hits > 1 ? '첫 타격' : '피해') + r.p.plus.map(x => `<em>+</em>${one(x.n, x.why, 'up')}`).join('');
    if (r.g) h += r.g.all ? `<em>−</em>${one('전부', '방어', 'gd')}` : `<em>−</em>${one(r.g.base, '방어', 'gd')}${r.g.plus.map(x => `<em>${x.n < 0 ? '+' : '−'}</em>${one(Math.abs(x.n), x.why, x.n < 0 ? 'up' : 'gd')}`).join('')}`;
    h += `<em>=</em><strong>${r.hits[0]}</strong>`;
    if (r.hits.length > 1) h += r.hits.slice(1).map(n => `<em>, 다음 타격</em><strong>${n}</strong>`).join('');
    return h;
  };

  /* ---- 사건 재생 ---- */
  const FX = {
    async round(e) { const V = B.V; V.lock = [false, false]; V.boost = [0, 0]; AD.snd('round'); await banner(e.n + '라운드', e.first ? '상대가 먼저' : '내가 먼저', 950); },
    async ap(e) { const up = e.ap > B.V.ap[e.who] && B.used; B.V.ap[e.who] = e.ap; drawStrip(e.who); if (up) { AD.snd('shine'); float(e.who, '행동력 ' + e.ap, 'gold'); await wait(350); } },
    async draw(e) {
      const V = B.V; V.deck[e.who] = e.deck;
      if (e.who === 0) { for (const u of e.us) { AD.snd('draw'); V.hand.push(u); addHand(u, $('.c-deck', strip(0))); layout(); drawStrip(0); await wait(110); } paintHand(); }
      else { V.foe += e.us.length; drawStrip(1); await wait(90); }
    },
    async empty(e) { B.V.hp[e.who] = e.hp; float(e.who, '−' + e.n, 'dmg'); AD.snd('hit', e.n); drawStrip(e.who); bubble(e.who, '덱이 비었다'); await wait(750); },
    async heal(e) { B.V.hp[e.who] = e.hp; if (e.n > 0) { float(e.who, '+' + e.n, 'heal'); AD.snd('heal'); burst(at($('.pf', strip(e.who))), 'nature', 8); drawStrip(e.who); await wait(560); } else { bubble(e.who, '이미 체력이 가득하다'); await wait(300); } },
    async turn(e) { if (B.used) { await wait(e.who === 0 && B.lastBy === 1 && !B.struck ? 900 : 160); clearSlots(); await wait(140); } B.used = false; B.struck = false; B.V.turn = e.who; drawStrip(0); drawStrip(1); },
    async use(e) {
      const c = D(e.u); B.used = true; B.lastBy = e.who; if (!E.isHarm(c) && c.type !== 'fld') B.V.disc[e.who]++; B.note = e.who ? `<b>${esc(c.name)}</b> ${esc(c.text)}` : '';
      B.V.ap[e.who] = e.ap; AD.snd('use'); toSlot(e.who, e.u); prompt();
      if (e.cost) { B.V.hp[e.who] = e.hp; float(e.who, '−' + e.cost, 'dmg'); drawStrip(e.who); }
      await wait(e.who ? 620 : 430);
    },
    async ask(e) { if (e.who) { B.note = '상대가 막을지 고르고 있습니다'; prompt(); await wait(260); } },
    async guard(e) { const c = D(e.u); B.V.ap[e.who] = e.ap; if (e.who) B.note = `<b>${esc(c.name)}</b> ${esc(c.text)}`; toSlot(e.who, e.u); AD.snd('use'); prompt(); await wait(480); },
    async calc(e) {
      const c = D(e.u), box = $('.formula', root), no = e.noGuard === 'sure' ? '방어할 수 없는 공격' : e.noGuard === 'lock' ? '이번 라운드에는 방어할 수 없다' : '';
      B.V.boost[e.by] = c.type === 'atk' ? 0 : B.V.boost[e.by]; if (c.lock) B.V.lock[e.by] = true;
      B.V.disc[e.by]++; if (e.du != null) B.V.disc[1 - e.by]++;
      box.innerHTML = `${no ? `<i>${no}</i>` : ''}<div>${parts(e.r)}</div>`;
      move(box, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' });
      await wait(e.r.g || e.r.p.plus.length ? 720 : 420);
    },
    async hit(e) {
      B.struck = true;
      const by = 1 - e.who, me = slot(by).firstElementChild, dy = by === 0 ? -1 : 1, tgt = at($('.pf', strip(e.who))), A = me ? AD.card[me.dataset.id] : { type: 'atk', el: e.el };
      if (me && !e.back) { move(me, [{ transform: 'none' }, { transform: `translateY(${-dy * 14}px) scale(1.04)`, offset: 0.35 }, { transform: `translateY(${dy * 54}px) scale(1.1)`, offset: 0.6 }, { transform: 'none' }], { duration: 420, easing: 'ease-in' }); await wait(230); }
      B.V.hp[e.who] = e.hp;
      const g = slot(e.who).firstElementChild;
      if (g && e.blocked) { const p = at(g); AD.snd('guard'); burst(p, AD.card[g.dataset.id].el, 9); move(g, [{ transform: 'none' }, { transform: `translateY(${dy * 12}px) rotate(3deg)` }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); }
      if (e.n > 0) { slash(tgt, A); burst(tgt, e.el, Math.min(26, 8 + e.n * 2)); float(e.who, '−' + e.n, e.n >= 6 ? 'dmg big' : 'dmg'); AD.snd('hit', e.n); shake(Math.min(11, 2 + e.n * 1.2)); move(strip(e.who), [{ filter: 'brightness(2.2)' }, { filter: 'none' }], { duration: 260, easing: 'ease-out' }); }
      else float(e.who, '막음', 'guard');
      drawStrip(e.who); await wait(e.n > 0 ? 560 : 420);
    },
    async field(e) { const c = AD.card[e.id]; B.V.field = e.id === 'p10' ? null : e.id; B.V.disc = B.s.p.map(p => p.disc.length); AD.snd('field'); drawField(); drawStrip(0); drawStrip(1); await banner(c.name, c.text, 1050, 'el-' + c.el); },
    async boost(e) { B.V.boost[e.who] += e.n; AD.snd('shine'); drawStrip(e.who); float(e.who, '강화 +' + e.n, 'gold'); await wait(450); },
    async regen(e) { B.V.regen[e.who] = Math.max(B.V.regen[e.who], e.left); AD.snd('heal'); drawStrip(e.who); await wait(350); },
    async back(e) { B.V.disc[e.who] = Math.max(0, B.V.disc[e.who] - 1); if (e.who === 0) { B.V.hand.push(e.u); addHand(e.u, $('.c-disc', strip(0))); layout(); } else B.V.foe++; bubble(e.who, D(e.u).name + ' 회수'); AD.snd('draw'); drawStrip(e.who); await wait(500); },
    async drain(e) { B.V.ap[e.who] = e.ap; drawStrip(e.who); float(e.who, '행동력 −1', 'cold'); await wait(420); },
    async drop(e) {
      for (const u of e.us) { if (e.who === 0) { const el = handEl(u); if (el) el.remove(); B.V.hand = B.V.hand.filter(x => x !== u); } else B.V.foe--; B.V.disc[e.who]++; }
      AD.snd('draw'); layout(); drawStrip(e.who); if (e.why === 'strip') bubble(e.who, D(e.us[0]).name + ' 버림'); await wait(e.why === 'strip' ? 650 : 260);
    },
    async pass(e) { AD.snd('pass'); bubble(e.who, '차례 넘김'); await wait(e.who ? 420 : 160); },
    async end() { B.V.regen = B.s.p.map(p => p.regen.reduce((m, r) => Math.max(m, r.left), 0)); await wait(160); },
    async over() { drawStrip(0); drawStrip(1); await wait(700); }
  };

  /* 말로 남기는 기록 */
  function tell(e) {
    const n = u => `<b class="c-${D(u).el}">${esc(D(u).name)}</b>`, w = x => `<span class="${x ? 'f' : 'm'}">${esc(nameOf(x))}</span>`;
    switch (e.t) {
      case 'round': return `<li class="rd">${e.n}라운드</li>`;
      case 'use': return `<li>${w(e.who)} ${n(e.u)}${e.cost ? ` (체력 ${e.cost} 소모)` : ''}</li>`;
      case 'guard': return `<li class="in">${w(e.who)} ${n(e.u)}${AD.v.ro(D(e.u).name).slice(D(e.u).name.length)} 방어</li>`;
      case 'hit': return `<li class="in">${w(e.who)} ${e.n ? `피해 ${e.n}` : '피해 없음'}${e.back ? ' (되돌아옴)' : ''}, 체력 ${e.hp}</li>`;
      case 'heal': return e.n ? `<li class="in">${w(e.who)} 체력 ${e.n} 회복, 체력 ${e.hp}</li>` : '';
      case 'empty': return `<li class="in">${w(e.who)} 덱이 비어 체력 ${e.n} 감소, 체력 ${e.hp}</li>`;
      case 'back': return `<li class="in">${w(e.who)} ${n(e.u)} 회수</li>`;
      case 'drain': return `<li class="in">${w(e.who)} 행동력 1 감소</li>`;
      case 'drop': return `<li class="in">${w(e.who)} ${e.us.map(n).join(', ')} 버림</li>`;
      case 'pass': return `<li>${w(e.who)} 차례 넘김</li>`;
      default: return '';
    }
  }
  function note(e) { const h = tell(e); if (!h) return; B.log.push(h); if (B.log.length > 160) B.log.shift(); const ol = $('.log ol', root); if (ol) { ol.insertAdjacentHTML('beforeend', h); while (ol.children.length > 160) ol.firstElementChild.remove(); ol.parentElement.scrollTop = 1e6; } }

  async function show(ev) {
    const me = B;
    for (const e of ev) { if (B !== me) return; note(e); if (FX[e.t]) await FX[e.t](e); if (B !== me) return; if (me.tut) await me.tut.seen(e, me.s); }
    if (B !== me) return;
    /* 재생이 끝나면 보기 상태는 엔진과 같아야 한다 */
    const v = viewOf(me.s), miss = ['hp', 'ap', 'deck', 'disc', 'foe', 'field'].filter(k => JSON.stringify(v[k]) !== JSON.stringify(me.V[k]));
    if (miss.length || v.hand.slice().sort().join() !== me.V.hand.slice().sort().join()) { AD.drift = (AD.drift || 0) + 1; AD.driftLast = { miss, ev: ev.map(x => x.t), v, V: JSON.parse(JSON.stringify(me.V)) }; }
    const order = me.V.hand.filter(u => v.hand.includes(u)); me.V = v; me.V.hand = order.concat(v.hand.filter(u => !order.includes(u)));
    drawStrip(0); drawStrip(1);
  }

  /* ---- 진행 ---- */
  function keep() { if (B.tut) return; AD.S.battle = { s: B.s, rival: B.rival.id, face: B.face, name: B.name, log: B.log.slice(-60) }; AD.store.save(false, true); }
  async function loop(first) {
    const me = B;
    if (first) { await show(first); if (B !== me) return; }
    while (!me.s.over) {
      const s = me.s; let a;
      if (s.turn === 0) {
        B.note = '';
        if (s.phase === 'act' && AD.S.opt.autopass && !me.tut && E.legal(s).length === 1) { prompt(); bubble(0, '낼 카드 없음'); await wait(520); if (B !== me) return; a = { t: 'pass' }; }
        else a = me.auto ? me.auto(s) : await human();
      } else {
        if (s.phase !== 'defend') B.note = `${esc(me.rival.name)}의 차례`;
        prompt(); strip(1).classList.add('think'); await wait(s.phase === 'defend' ? 120 : 260); if (B !== me) return;
        a = me.tut && me.tut.foe ? me.tut.foe(s) || AD.ai.choose(s, 0) : turbo ? AD.ai.quick(s, 1) : AD.ai.choose(s, me.rival.level);
        strip(1).classList.remove('think');
      }
      if (B !== me) return;
      const ev = E.apply(s, a);
      if (!s.over) keep();
      await show(ev);
      if (B === me && !s.over) keep();
      if (B !== me) return;
    }
    finish();
  }
  function finish() {
    const me = B, w = me.s.over.winner, res = w === 0 ? 'win' : w === 1 ? 'lose' : 'draw';
    AD.snd(res === 'win' ? 'win' : 'lose');
    if (me.tut) { me.tut.end(res); return; }
    const r = AD.store.reward(me.rival, res);
    if (me.done) { me.done(res); }
    const line = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    const m = AD.v.modal(`<div class="result ${res}"><p class="big">${{ win: '승리', lose: '패배', draw: '무승부' }[res]}</p>
      <p>${me.s.round}라운드, 남은 체력 ${me.s.p[0].hp} 대 ${me.s.p[1].hp}${me.s.over.why === 'empty' ? ' · 덱이 바닥났습니다' : ''}</p>
      <dl>${line('엽전', '+' + r.coin + '닢' + (r.first ? ' (오늘 첫 승리 100 포함)' : ''))}${r.first ? line('카드팩', '+1개') : ''}${r.shard ? line('여의주 조각', '+1개') : ''}${r.dye ? line('단청 물감', '+1개') : ''}${r.sold.length ? line('거래소 판매', r.sold.map(l => esc(l.deck ? l.deck.name + ' 덱' : AD.card[l.id].name) + ' ' + l.price + '닢').join(', ')) : ''}</dl>
      <div class="row">${r.first ? '<button class="btn go" data-act="b-pack">카드팩 열기</button>' : ''}<button class="btn ${r.first ? 'line' : 'go'}" data-act="b-again">다시 대전</button><button class="btn line" data-act="b-home">나가기</button></div></div>`, { sticky: true, cls: 'small', label: '대전 결과' });
    me.result = m;
  }
  function leave(to) { if (B && B.result) B.result.close(); B = null; root.hidden = true; root.innerHTML = ''; root.className = ''; $('#app').hidden = false; document.body.classList.remove('dueling'); AD.go(to || 'duel'); }

  /* o: rival, deck{cards,face,name}, tut, state(이어 하기) */
  function begin(o) {
    const rival = o.rival;
    B = { rival, face: o.deck.face, name: o.deck.name, log: o.log || [], sel: null, go: null, marks: null, note: '', used: false, tut: o.tut || null, max: o.max || R.HP, done: o.done, auto: o.auto };
    let ev = null;
    if (o.state) { B.s = o.state; B.V = viewOf(B.s); }
    else {
      B.s = E.create(o.deck.cards, o.foe || AD.deckOf(rival.deck).cards, o.opt || {});
      if (o.max) B.s.p.forEach(p => { p.hp = o.max; });
      B.V = { hp: [B.max, B.max], ap: [0, 0], deck: [B.s.p[0].deck.length, B.s.p[1].deck.length], hand: [], foe: 0, disc: [0, 0], field: null, boost: [0, 0], lock: [false, false], regen: [0, 0], turn: -1 };
      ev = E.start(B.s);
    }
    build(); drawField(); drawStrip(0); drawStrip(1);
    if (o.state) {
      root.classList.add('calm'); B.V.hand.forEach(u => addHand(u)); layout(); void root.offsetWidth; root.classList.remove('calm');
      if (B.s.phase === 'defend') { const u = B.s.pend.u; slot(B.s.pend.by).innerHTML = card(B.s.ids[u], { tag: 'button', attr: 'data-act="b-look"' }); B.used = true; }
      $('.log ol', root).innerHTML = B.log.join('');
    } else keep();
    prompt(); layout();
    return loop(ev);
  }
  function resume() {
    const b = AD.S.battle; if (!b || !b.s || b.s.over) return false;
    begin({ rival: AD.RIVALS.find(r => r.id === b.rival) || AD.RIVALS[0], deck: { face: b.face, name: b.name }, state: b.s, log: b.log || [] });
    return true;
  }

  /* ---- 입력 ---- */
  let dragged = false;
  AD.v.act('b-pick', (b, d) => {
    if (dragged) { dragged = false; return; }
    if (!B || !B.go) return;
    const u = Number(d.u), s = B.s;
    if (s.phase === 'drop') {
      const need = s.p[0].hand.length - R.HANDMAX, i = B.marks.indexOf(u);
      if (i >= 0) B.marks.splice(i, 1); else { if (B.marks.length >= need) B.marks.shift(); B.marks.push(u); }
      AD.snd('tap'); prompt(); return;
    }
    if (B.sel === u) { if (!E.why(s, 0, u)) use(u); else { B.sel = null; prompt(); } return; }
    B.sel = u; AD.snd('pick'); prompt();
    if (B.tut) B.tut.pick(D(u));
  });
  function use(u) {
    const s = B.s, c = D(u);
    if (s.phase === 'defend') { B.go({ t: 'def', u }); return; }
    if (c.pick) { choose(u); return; }
    B.go({ t: 'play', u });
  }
  function choose(u) {
    const ids = B.s.p[0].disc, seen = {}, list = ids.filter(k => { const id = B.s.ids[k]; if (seen[id]) return false; seen[id] = 1; return true; });
    const m = AD.v.modal(`<h2>가져올 카드를 고르세요</h2><div class="grid tight">${list.map(k => card(B.s.ids[k], { tag: 'button', attr: `data-k="${k}"` })).join('')}</div>`, { label: '버린 더미에서 고르기' });
    $$('[data-k]', m.el).forEach(x => { x.onclick = () => { m.close(); if (B && B.go) B.go({ t: 'play', u, pick: Number(x.dataset.k) }); }; });
  }
  AD.v.act('b-use', () => { if (B && B.go && B.sel != null && !E.why(B.s, 0, B.sel)) use(B.sel); });
  AD.v.act('b-pass', () => { if (B && B.go) B.go({ t: 'pass' }); });
  AD.v.act('b-skip', () => { if (B && B.go) B.go({ t: 'def', u: null }); });
  AD.v.act('b-drop', () => { if (B && B.go) B.go({ t: 'drop', us: B.marks.slice() }); });
  AD.v.act('b-more', () => { if (B && B.sel != null) AD.v.modal(`<div class="solo">${card(B.s.ids[B.sel], { full: true })}</div>`, { cls: 'bare', label: '카드 크게 보기' }); });
  AD.v.act('b-look', b => AD.v.modal(`<div class="solo">${card(b.dataset.id, { full: true })}</div>`, { cls: 'bare', label: '카드 크게 보기' }));
  AD.v.act('b-disc', (b, d) => {
    if (!B) return; const w = Number(d.w), ids = B.s.p[w].disc.slice().reverse();
    AD.v.modal(`<h2>${esc(nameOf(w))}의 버린 더미 ${ids.length}장</h2>${ids.length ? `<div class="grid tight">${ids.map(k => card(B.s.ids[k], { tag: 'button', attr: 'data-act="b-look"' })).join('')}</div>` : '<p>아직 버린 카드가 없습니다.</p>'}`, { label: '버린 더미' });
  });
  AD.v.act('b-field', () => { if (!B) return; const id = B.V.field; AD.v.modal(`<div class="solo">${card(id || 'p10', { full: true })}</div>`, { cls: 'bare', label: '지금 필드' }); });
  AD.v.act('b-menu', () => {
    if (!B) return; const me = B;
    AD.v.modal(`<h2>${me.tut ? '연습 대전' : esc(AD.v.jo(me.rival.name, '과', '와')) + ' 대전 중'}</h2><div class="col">
      <button class="btn" data-act="close">계속하기</button>
      <button class="btn line" data-act="b-log">기록 보기</button>
      <button class="btn line" data-act="rules">규칙 보기</button>
      <button class="btn line" data-act="settings">설정</button>
      ${me.tut ? '<button class="btn line" data-act="b-exit">연습 그만하기</button>' : '<button class="btn line" data-act="b-exit">나가기 (나중에 이어서)</button><button class="btn line bad" data-act="b-quit">기권하기</button>'}</div>`, { cls: 'small', label: '대전 메뉴' });
  });
  AD.v.act('b-log', () => { AD.v.closeTop(); const m = AD.v.modal(`<h2>기록</h2><ol class="logs">${B.log.join('')}</ol>`, { label: '기록' }); $('.logs', m.el).scrollTop = 1e6; });
  AD.v.act('b-exit', () => { AD.v.closeTop(); leave('duel'); });
  AD.v.act('b-quit', async () => { AD.v.closeTop(); if (await AD.v.ask('기권할까요?', '패배로 기록되고 보상은 없습니다.', '기권하기', '계속 대전')) { AD.S.stat.lose++; AD.S.battle = null; AD.store.save(true); leave('duel'); } });
  AD.v.act('b-home', () => leave('duel'));
  AD.v.act('b-pack', () => { AD.UI.market = 'pack'; leave('market'); });
  AD.v.act('b-again', () => { const r = B.rival; leave('duel'); AD.startDuel(r.id); });

  /* 위로 끌어올려 쓰기 */
  root.addEventListener('pointerdown', e => {
    dragged = false;
    const el = e.target.closest('.hand .card'); if (!el || !B || !B.go || B.s.phase === 'drop' || e.button) return;
    const u = Number(el.dataset.u), x0 = e.clientX, y0 = e.clientY, id = e.pointerId, base = el.style.transform;
    let on = false;
    const mv = ev => {
      if (ev.pointerId !== id) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!on && Math.hypot(dx, dy) > 10) { on = true; el.classList.add('drag'); if (B && B.go && B.sel !== u) { B.sel = u; prompt(); } }
      if (on) { el.style.transform = base.replace(/rotate\([^)]*\)/, '') + ` translate(${dx}px,${dy}px) scale(1.06)`; el.style.zIndex = 90; $('.arena', root).classList.toggle('over', dy < -80); }
    };
    const up = ev => {
      if (ev.pointerId !== id) return;
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      el.classList.remove('drag'); const ar = $('.arena', root); if (ar) ar.classList.remove('over');
      if (!on) return;
      dragged = true; setTimeout(() => { dragged = false; }, 60);
      if (!B || !B.go) return;
      if (ev.type === 'pointerup' && ev.clientY - y0 < -80) { const no = E.why(B.s, 0, u); if (!no) { use(u); return; } AD.snd('no'); AD.v.toast(no); }
      layout();
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  document.addEventListener('keydown', e => {
    if (!B || !B.go || AD.v.stack.length || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) { const u = B.V.hand[(Number(e.key) + 9) % 10], el = u != null && handEl(u); if (el) { el.click(); e.preventDefault(); } }
    else if (e.key === 'Escape') { B.sel = null; prompt(); }
    else if (e.key === ' ' && !(document.activeElement && document.activeElement.closest('button'))) { const b = $('[data-act="b-pass"],[data-act="b-skip"]', root); if (b) { b.click(); e.preventDefault(); } }
  });
  addEventListener('resize', () => { if (B) layout(); });

  AD.battle = {
    begin, resume, leave, banner, prompt, on: () => !!B, now: () => B, root,
    /* 시험용: 화면을 거치되 기다리지 않고 양쪽 모두 AI가 둔다 */
    turbo: v => { turbo = v; }
  };
})(window.AD);
