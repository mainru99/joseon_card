/* 모든 화면이 함께 쓰는 것: 카드 그리기, 창, 알림, 필터 */
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s).replace(/[&<>"']/g, m => MAP[m]);
  const icon = (id, cls) => `<svg class="i ${cls || ''}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 버튼은 모두 data-act 이름으로 연결한다 */
  const acts = {};
  const act = (name, fn) => { acts[name] = fn; };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const fn = acts[b.dataset.act];
    if (fn) fn(b, b.dataset, e);
  });

  /* ---- 카드 ---- */
  function stat(c, now) {
    if (c.copy) return { i: 't-atk', n: now != null ? now : '?' };
    if (c.dmg) return { i: 't-atk', n: now != null ? now : c.hits ? c.dmg + '×' + c.hits : c.dmg };
    if (c.type === 'def') return { i: 't-def', n: now != null ? now : c.block };
    if (c.heal) return { i: 't-heal', n: c.heal };
    if (c.regen) return { i: 't-heal', n: c.regen.n + '×' + c.regen.left };
    return null;
  }
  const skin = id => AD.SPECIAL.includes(id) && AD.S.special[id] === 1;
  const say = c => `${c.name}, ${AD.EL[c.el].name} ${AD.TYPE[c.type]}, 행동력 ${c.ap}. ${c.text}`;
  /* o: full 큰 카드 · tag 요소 이름 · attr 추가 속성 · cls · now 지금 적용되는 수치 */
  function card(id, o) {
    o = o || {};
    const c = AD.card[id], st = stat(c, o.now), tag = o.tag || 'div', up = o.now != null && st && String(o.now) !== String(stat(c).n);
    const art = AD.art(id, o.full, o.special != null ? o.special : skin(id));
    return `<${tag} class="card el-${c.el} r-${c.r} ${o.full ? 'full' : 'sm'} ${o.cls || ''}" data-id="${id}" ${tag === 'button' ? 'type="button"' : ''} aria-label="${esc(say(c))}" ${o.attr || ''}>`
      + `<span class="face"><img class="art" src="${art}" alt="" draggable="false" ${o.lazy ? 'loading="lazy"' : ''}><span class="frame"></span>`
      + `<span class="ap">${c.ap}</span><span class="em">${icon('e-' + c.el)}</span>`
      + (st ? `<span class="st ${up ? 'up' : ''}">${icon(st.i)}<b>${st.n}</b></span>` : `<span class="st none">${icon('t-' + c.type)}</span>`)
      + `<span class="nm">${esc(c.name)}</span>`
      + (o.full ? `<span class="body"><span class="ty">${AD.TYPE[c.type]} · ${esc(c.spirit)}</span><span class="tx">${esc(c.text)}</span><span class="ft"><span class="rr">${AD.RARITY[c.r].name}</span><span>${c.no}${o.special ? 'S' : ''}</span></span></span>` : '')
      + `</span></${tag}>`;
  }
  /* 정사각 초상. 얼굴이 가운데 오도록 자른다 */
  function face(id, cls) {
    const [x, y, z] = AD.FACE[id] || [0.5, 0.2, 1.35], h = z * 88 / 63, clip = v => Math.max(0, Math.min(100, v * 100));
    return `<span class="${cls || 'pf'}" style="background-image:url(${AD.art(id, true)});background-size:${z * 100}% auto;background-position:${clip((x * z - 0.5) / (z - 1))}% ${clip((y * h - 0.5) / (h - 1))}%" role="img" aria-label=""></span>`;
  }
  const back = cls => `<div class="card sm backside ${cls || ''}"><span class="face"><img class="art" src="art/thumbs/back.jpg" alt="카드 뒷면" draggable="false"></span></div>`;

  /* ---- 창 ---- */
  const holder = $('#modals');
  const stack = [];
  function modal(html, o) {
    o = o || {};
    const el = document.createElement('div');
    el.className = 'modal ' + (o.cls || '');
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" ${o.label ? `aria-label="${esc(o.label)}"` : ''} tabindex="-1">${o.sticky ? '' : `<button class="x" data-act="close" aria-label="닫기">${icon('i-x')}</button>`}${html}</div>`;
    const from = document.activeElement;
    const m = { el, close(v) { const i = stack.indexOf(m); if (i < 0) return; stack.splice(i, 1); el.remove(); document.body.classList.toggle('noscroll', stack.length > 0); if (from && from.isConnected) from.focus({ preventScroll: true }); if (o.done) o.done(v); }, sticky: o.sticky };
    el.addEventListener('pointerdown', e => { if (e.target === el && !o.sticky) m.close(); });
    stack.push(m);
    holder.appendChild(el);
    document.body.classList.add('noscroll');
    $('.sheet', el).focus({ preventScroll: true });
    return m;
  }
  const closeTop = v => { const m = stack[stack.length - 1]; if (m) m.close(v); };
  act('close', () => closeTop());
  document.addEventListener('keydown', e => {
    const m = stack[stack.length - 1];
    if (!m) return;
    if (e.key === 'Escape' && !m.sticky) { e.stopPropagation(); m.close(); }
    if (e.key === 'Tab') {
      const f = $$('button:not([disabled]),input,select,textarea,a[href]', m.el).filter(x => x.offsetParent);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === $('.sheet', m.el))) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    }
  }, true);
  /* 되돌릴 수 없는 일 앞에서 한 번 묻는다. must면 둘 중 하나를 골라야 닫힌다 */
  function ask(title, text, yes, no, must) {
    return new Promise(ok => {
      let done = false;
      const m = modal(`<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="row end"><button class="btn line" data-no>${esc(no || '취소')}</button><button class="btn go" data-yes>${esc(yes)}</button></div>`, { cls: 'small', label: title, sticky: must, done: v => { if (!done) { done = true; ok(!!v); } } });
      $('[data-yes]', m.el).onclick = () => m.close(true);
      $('[data-no]', m.el).onclick = () => m.close(false);
    });
  }

  let toastTimer = 0;
  function toast(text) {
    const t = $('#toast'); t.textContent = text; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('복사했습니다'); return true; }
    catch (e) { toast('자동 복사가 막혀 있습니다. 글자를 길게 눌러 복사하세요'); return false; }
  }

  /* ---- 카드 찾기: 속성, 종류, 희귀도, 이름 ---- */
  const blank = () => ({ el: '', type: '', r: '', q: '', max: '', own: '', sort: 'no' });
  const seg = (key, now, list) => `<div class="seg" role="group">${list.map(([v, t, ic]) => `<button type="button" data-act="filter" data-k="${key}" data-v="${v}" aria-pressed="${now === v}" ${ic ? `aria-label="${t}" title="${t}"` : ''}>${ic ? icon(ic, v ? 'c-' + v : '') : t}</button>`).join('')}</div>`;
  function filterBar(f, o) {
    o = o || {};
    return `<div class="filter">`
      + seg('el', f.el, [['', '전체'], ['fire', '화염', 'e-fire'], ['water', '물', 'e-water'], ['nature', '자연', 'e-nature'], ['none', '무속성', 'e-none']])
      + seg('type', f.type, [['', '전체'], ['atk', '공격'], ['def', '방어'], ['mag', '마법'], ['fld', '필드']])
      + `<select data-f="r" aria-label="희귀도"><option value="">모든 희귀도</option>${Object.keys(AD.RARITY).map(r => `<option value="${r}" ${f.r === r ? 'selected' : ''}>${AD.RARITY[r].name}</option>`).join('')}</select>`
      + (o.own ? `<select data-f="own" aria-label="보유 여부"><option value="">보유 전체</option><option value="y" ${f.own === 'y' ? 'selected' : ''}>가진 카드</option><option value="n" ${f.own === 'n' ? 'selected' : ''}>없는 카드</option></select>` : '')
      + (o.max ? `<label class="fmax">최고 <input data-f="max" type="number" inputmode="numeric" min="1" value="${esc(f.max)}" aria-label="최고 가격">닢</label>` : '')
      + `<input data-f="q" type="search" placeholder="이름, 영물, 효과" value="${esc(f.q)}" aria-label="카드 찾기"></div>`;
  }
  const match = (f, c) => (!f.el || c.el === f.el) && (!f.type || c.type === f.type) && (!f.r || c.r === f.r)
    && (!f.own || (f.own === 'y') === (AD.store.own(c.id) > 0))
    && (!f.q || (c.name + ' ' + c.spirit + ' ' + c.text).replace(/\s/g, '').includes(f.q.replace(/\s/g, '')));

  AD.v = { $, $$, esc, icon, still, act, stat, card, face, back, skin, modal, closeTop, ask, toast, copy, blank, filterBar, match, stack };
})(window.AD);
