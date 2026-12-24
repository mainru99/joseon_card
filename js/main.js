/* 화면 이동, 설정, 규칙, 연습 대전 */
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const { $, $$, esc, act, modal, closeTop, ask, toast, copy } = AD.v;
  const T = AD.store, E = AD.engine, UI = AD.UI, NAMES = { duel: '대전', deck: '덱', codex: '도감', market: '거래소', forge: '공방' };

  AD.top = () => { $('#coin').textContent = AD.S.coin; };
  AD.go = function (name) {
    if (!AD.screens[name]) name = 'duel';
    const same = UI.screen === name, y = scrollY;
    UI.screen = name; if (!same) UI.open = false;
    AD.top();
    $('#view').innerHTML = AD.screens[name]();
    if (AD.after[name]) AD.after[name]();
    $('#view').dataset.screen = name;
    $$('#nav button').forEach(b => { if (b.dataset.to === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    scrollTo(0, same ? y : 0);
    if (location.hash !== '#' + name) { try { history.replaceState(null, '', '#' + name); } catch (e) { /* 주소를 못 바꿔도 게임은 된다 */ } }
  };
  act('go', (b, d) => { AD.snd('tap'); AD.go(d.to); });
  addEventListener('hashchange', () => { const n = location.hash.slice(1); if (AD.screens[n] && n !== UI.screen && !AD.battle.on()) AD.go(n); });

  /* ---- 설정 ---- */
  function settings() {
    const o = AD.S.opt, on = AD.battle.on();
    const m = modal(`<h2>설정</h2><div class="set"><label><span>소리</span><input type="checkbox" data-o="sound" ${o.sound ? 'checked' : ''}></label>
      <label><span>낼 카드가 없으면 자동으로 차례 넘기기</span><input type="checkbox" data-o="autopass" ${o.autopass ? 'checked' : ''}></label>
      <label><span>대전 속도</span><select data-o="speed"><option value="1">보통</option><option value="1.6" ${o.speed === 1.6 ? 'selected' : ''}>빠르게</option><option value="2.6" ${o.speed === 2.6 ? 'selected' : ''}>아주 빠르게</option></select></label></div>
      ${AD.cloud ? `<p class="meta" id="cl">${esc(AD.cloud.state())}</p>` : ''}${T.canSave() ? '' : '<p class="bad">이 브라우저가 저장을 막고 있습니다. 창을 닫으면 진행 상황이 사라지니 저장 코드를 복사해 두세요.</p>'}
      <div class="col"><button class="btn line" data-act="rules">규칙 보기</button><claude-share hidden><button class="btn line">공유하기</button></claude-share><claude-comment hidden><button class="btn line">의견 남기기</button></claude-comment>${on ? '' : '<button class="btn line" data-act="save-out">저장 코드 만들기</button><button class="btn line" data-act="save-in">저장 코드 불러오기</button><button class="btn line bad" data-act="save-reset">처음부터 다시 하기</button>'}</div>`, { cls: 'small', label: '설정' });
    m.el.addEventListener('change', e => { const k = e.target.dataset.o; if (!k) return; o[k] = k === 'speed' ? Number(e.target.value) : e.target.checked; T.save(); AD.snd('tap'); });
  }
  act('settings', settings);
  act('save-out', () => { closeTop(); const code = T.exportSave(), m = modal(`<h2>저장 코드</h2><p>다른 기기에서 이 코드를 불러오면 카드와 덱이 그대로 옮겨집니다.</p><textarea readonly rows="5" aria-label="저장 코드">${esc(code)}</textarea><div class="row end"><button class="btn go" data-copy>코드 복사</button></div>`, { cls: 'small', label: '저장 코드' }); $('[data-copy]', m.el).onclick = () => copy(code); });
  act('save-in', () => { closeTop(); const m = modal('<h2>저장 코드 불러오기</h2><p>지금 이 기기에 있는 진행 상황은 불러온 내용으로 바뀝니다.</p><textarea id="si" rows="5" aria-label="저장 코드"></textarea><p class="bad" id="se"></p><div class="row end"><button class="btn go" data-ok>불러오기</button></div>', { cls: 'small', label: '저장 코드 불러오기' }); $('[data-ok]', m.el).onclick = () => { if (T.importSave($('#si', m.el).value)) { m.close(); UI.deck = null; AD.go('duel'); toast('저장을 불러왔습니다'); } else $('#se', m.el).textContent = '코드를 알아볼 수 없습니다. 처음부터 끝까지 복사했는지 확인하세요.'; }; });
  act('save-reset', async () => { closeTop(); if (await ask('처음부터 다시 할까요?', '모은 카드, 덱, 엽전이 모두 사라지고 되돌릴 수 없습니다.', '모두 지우기')) { T.reset(); UI.deck = null; AD.go('duel'); toast('새로 시작합니다'); } });

  /* ---- 규칙 ---- */
  act('rules', () => modal(`<h2>규칙</h2><div class="rules">
    <h3>목표</h3><p>상대의 체력 30을 먼저 0으로 만들면 이깁니다.</p>
    <h3>라운드</h3><ul><li>라운드가 시작되면 행동력이 3이 되고 카드 2장을 뽑습니다. 첫 라운드에는 뽑지 않습니다.</li><li>한 번에 카드 한 장씩 번갈아 씁니다. 쓸 것이 없으면 차례를 넘깁니다.</li><li>두 사람이 연달아 넘기면 라운드가 끝나고 선공이 바뀝니다. 남은 행동력은 사라집니다.</li><li>라운드가 끝날 때 손패가 7장을 넘으면 골라서 버립니다.</li><li>덱이 비어 못 뽑으면 한 장마다 체력 2를 잃습니다.</li></ul>
    <h3>공격과 방어</h3><ul><li>공격이나 피해 마법이 날아오면 방어 카드 한 장으로 응답할 수 있습니다. 방어에도 행동력이 듭니다.</li><li>받는 피해 = (피해 + 강화 + 필드) − (방어력 + 상성 + 필드)</li><li>여러 번 때리는 카드는 첫 타격만 막을 수 있습니다.</li></ul>
    <h3>상성</h3><p class="tri"><span class="c-fire">${AD.v.icon('e-fire')} 화염</span> → <span class="c-nature">${AD.v.icon('e-nature')} 자연</span> → <span class="c-water">${AD.v.icon('e-water')} 물</span> → <span class="c-fire">화염</span></p><p>화살표 방향으로 강합니다. 공격 카드를 강한 속성의 방어 카드로 막으면 방어력이 1 늘어납니다. 마법에는 상성이 없습니다.</p>
    <h3>필드</h3><p>필드는 한 장만 놓이고 두 사람에게 똑같이 적용됩니다. 새 필드가 오면 이전 필드는 사라집니다. 필드 보너스는 공격 카드, 방어 카드, 회복에만 붙고 피해 마법에는 붙지 않습니다.</p>
    <h3>덱</h3><p>30장이며, 원본과 변종을 합쳐 같은 계열은 3장까지 넣습니다.</p></div>`, { label: '규칙' }));

  /* ---- 연습 대전: 정해진 순서로 뽑고, 처음 겪는 일마다 한마디씩 알려 준다 ---- */
  function tutorial() {
    const up = a => a.slice().reverse();
    const mine = up(['f01', 'p01', 'w01', 'n01', 'f10', 'f01', 'p05', 'f02', 'w01', 'f07', 'n01', 'p01', 'f01', 'p05', 'p02', 'w01', 'f03', 'n01', 'f07', 'p01', 'p05', 'p02', 'f03']);
    const foe = up(['f01', 'n02', 'n05', 'f03', 'p01', 'n02', 'f01', 'p01', 'p05', 'f03', 'n02', 'f01', 'p01', 'n05', 'f03', 'n01', 'p01', 'f01', 'n02', 'p05', 'p01', 'f03', 'n02']);
    const root = AD.battle.root, said = {};
    const tip = (key, text, side) => {
      if (said[key]) return false; said[key] = true; hush();
      const el = document.createElement('div'); el.className = 'tip' + (side ? ' side' : ''); el.innerHTML = `${AD.v.face('p06')}<p>${text}</p>`; const a = $('.arena', root); if (a) a.appendChild(el); return true;
    };
    const hush = () => $$('.tip', root).forEach(x => x.remove());
    const has = (s, id) => s.p[0].hand.some(u => s.ids[u] === id && !E.why(s, 0, u));
    let moves = 0;
    const tut = {
      /* 첫 라운드에는 배운 대로 흘러가도록 상대의 수를 정해 둔다 */
      foe(s) {
        const find = id => s.p[1].hand.find(u => s.ids[u] === id);
        if (s.round !== 1) return null;
        if (s.phase === 'defend') return { t: 'def', u: null };
        if (s.phase !== 'act') return null;
        moves++;
        const u = moves === 1 ? find('f01') : moves === 2 ? find('f03') : null;
        return u != null && !E.why(s, 1, u) ? { t: 'play', u } : { t: 'pass' };
      },
      ask(s) {
        hush();
        if (s.phase === 'defend') {
          const a = E.def(s, s.pend.u), wet = s.p[0].hand.some(u => s.ids[u] === 'w01') && a.el === 'fire' && a.type === 'atk';
          if (tip('def', wet ? '상대가 공격했다. 방어에도 행동력이 든다. <b>물은 화염에 강해서</b> 물의 장벽은 방어력이 1 늘어난다.' : '상대가 공격했다. 방어 카드로 막거나 그냥 맞을 수 있다.', true)) return;
          return;
        }
        if (s.phase === 'drop') { tip('drop', '라운드가 끝나면 손패는 7장까지만 남길 수 있다.'); return; }
        if (tip('start', '상대의 체력을 0으로 만들면 이긴다. 카드 왼쪽 위 숫자가 <b>행동력</b>이고, 라운드마다 3씩 받는다. <b>화염 참격</b>을 눌러 보자.')) return;
        if (E.legal(s).length === 1) { tip('pass', '쓸 행동력이 없으면 <b>차례 넘기기</b>를 누른다. 둘 다 연달아 넘기면 라운드가 끝나고 행동력이 다시 찬다.'); return; }
        if (s.round === 2 && tip('r2', '새 라운드다. 카드 2장을 받고 행동력이 3으로 돌아왔다. 선공은 라운드마다 바뀐다.')) return;
        if (s.p[0].hp <= 8 && has(s, 'n01') && tip('heal', '체력이 줄었다. <b>자연의 치유</b>로 4를 회복할 수 있다. 공격할지 회복할지는 네 판단이다.')) return;
        if (has(s, 'f10') && tip('field', '<b>화산 지대</b>를 깔면 화염 공격 카드의 피해가 1 늘어난다. 상대도 똑같이 덕을 보니 때를 잘 보자.')) return;
        if (has(s, 'f02') && tip('lock', '<b>방망이 강타</b>는 강하지만, 쓰고 나면 이번 라운드에 막을 수 없다.')) return;
        if (has(s, 'f07')) tip('magic', '<b>파이어볼</b> 같은 마법에는 상성과 필드가 붙지 않는다. 대신 상대도 상성으로 막지 못한다.');
      },
      pick() { if (!said.pick) { hush(); tip('pick', '아래에 효과가 나온다. 카드를 <b>한 번 더 누르거나</b> 위로 끌어올리면 쓴다.'); } },
      async seen(e) { if (e.t === 'use' || e.t === 'pass') hush(); },
      end(res) {
        const S = AD.S, first = !S.tutorial; S.tutorial = true;
        if (first) { S.packs++; S.coin += 50; } T.save(true);
        const m = modal(`<div class="result ${res}"><p class="big">${res === 'win' ? '승리' : res === 'lose' ? '아깝다' : '무승부'}</p><p>${res === 'win' ? '이제 진짜 상대와 겨룰 차례입니다.' : '막을 카드와 행동력을 조금 남겨 두면 한결 버티기 쉽습니다.'} 실제 대전은 체력 30으로 시작합니다.</p>${first ? '<dl><div><dt>카드팩</dt><dd>+1개</dd></div><div><dt>엽전</dt><dd>+50닢</dd></div></dl>' : ''}<div class="row"><button class="btn go" data-x="duel">두꺼비와 대전</button><button class="btn line" data-x="pack">카드팩 열기</button><button class="btn line" data-x="again">다시 연습</button></div></div>`, { sticky: true, cls: 'small', label: '연습 결과' });
        m.el.addEventListener('click', ev => { const b = ev.target.closest('[data-x]'); if (!b) return; m.close(); const x = b.dataset.x; if (x === 'again') tutorial(); else if (x === 'pack') { AD.UI.market = 'pack'; AD.battle.leave('market'); } else { AD.battle.leave('duel'); AD.startDuel('toad'); } });
      }
    };
    const rival = { id: 'toad', name: '두꺼비', face: 'p06', level: 0, coin: 0, deck: 'starter' };
    AD.battle.begin({ rival, deck: { cards: mine, face: 'f01', name: '연습' }, foe, max: 12, opt: { keepOrder: true, first: 0, seed: 7 }, tut });
  }
  act('tutorial', async () => { if (AD.S.battle && !await ask('진행 중인 대전이 있습니다', '연습을 마친 뒤에도 이어서 할 수 있습니다.', '연습하기')) return; AD.snd('tap'); tutorial(); });
  AD.tutorial = tutorial;

  AD.go(NAMES[location.hash.slice(1)] ? location.hash.slice(1) : 'duel');

  /* 화면을 옮기거나 필드가 바뀔 때 배경이 비어 보이지 않게, 첫 화면이 다 뜬 뒤 하나씩 미리 받아 둔다 */
  const ahead = ['board-plain', 'market', 'forge', 'board-fire', 'board-water', 'board-nature', 'board-none'];
  const fetchNext = () => { const n = ahead.shift(); if (!n) return; const i = new Image(); i.onload = i.onerror = () => setTimeout(fetchNext, 100); i.src = `art/scenes/${n}.jpg`; };
  if (!(navigator.connection && navigator.connection.saveData)) {
    if (document.readyState === 'complete') setTimeout(fetchNext, 1200); else addEventListener('load', () => setTimeout(fetchNext, 1200));
  }

  /* 새 버전이 발행되어 화면이 다시 열려도 하던 대전으로 돌아온다 */
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot && hot.ready) {
    hot.snapshot(() => ({ on: AD.battle.on() && !!AD.S.battle, s: JSON.parse(JSON.stringify(AD.S)) }));
    hot.ready(d => { if (!d) return; if (T.valid(d.s) && d.s.rev >= AD.S.rev) { T.replace(JSON.parse(JSON.stringify(d.s)), true); AD.go(UI.screen); } if (d.on && AD.S.battle && !AD.battle.on()) AD.battle.resume(); });
  }
})(window.AD);
