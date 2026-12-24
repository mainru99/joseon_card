/*
  계정 저장: claude.ai에서 열면 보는 사람 전용 공간(data/users/<id>/save)에 저장해 PC와 휴대폰이 같은 진행 상황을 쓴다.
  다른 곳에서 열거나 로그인하지 않았으면 아무 일도 하지 않고 이 기기의 저장만 쓴다.
*/
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  const MARK = 'arcana-duel-sync', T = AD.store, HERE = '이 기기에는 저장되어 있습니다.';
  let doc = null, note = '이 기기에만 저장합니다.', timer = 0, sent = '', retried = false;
  let seen = false;            /* 서버가 확정한 내용을 한 번이라도 읽었는가. 그 전에는 쓰지 않는다 */
  let busy = false, asking = false, held = null;   /* 쓰거나 묻는 동안 온 소식은 잠시 들고 있는다 */
  /* 이 기기가 마지막으로 맞춘 판 번호 */
  const base = {
    get() { try { return Number(localStorage.getItem(MARK)) || 0; } catch (e) { return 0; } },
    set(n) { try { localStorage.setItem(MARK, String(n)); } catch (e) { /* 표시를 못 남기면 다음에 다시 비교한다 */ } }
  };
  const show = t => { note = t; const p = document.getElementById('cl'); if (p) p.textContent = t; };
  /* 진행 중인 대전은 기기마다 다르므로 올리지 않는다 */
  const slim = () => { const o = JSON.parse(JSON.stringify(AD.S)); o.battle = null; return o; };
  const played = s => s.tutorial || s.stat.win + s.stat.lose + s.stat.draw > 0 || s.packs !== 2 || s.coin !== 300;
  const next = () => { if (held) { const s = held; held = null; pull(s); return true; } return false; };

  async function push() {
    timer = 0;
    if (!doc || !seen || busy || asking) return;
    const o = slim(), text = JSON.stringify(o);
    if (text === sent) return;
    let ok = false; busy = true;
    try {
      await doc.set({ rev: o.rev, at: o.at, text });
      ok = true; retried = false; sent = text; base.set(o.rev); show('계정에 저장했습니다. 다른 기기에서도 이어서 할 수 있습니다.');
    } catch (e) {
      show('계정 저장에 실패했습니다. ' + HERE);
      /* 잠깐 끊긴 것이면 한 번만 더 해 보고, 그래도 안 되면 다음에 바뀔 때 다시 한다 */
      if (e && e.code === 'unavailable' && !retried) { retried = true; timer = setTimeout(push, 2000 + Math.random() * 3000); } else retried = false;
    }
    busy = false;
    if (!next() && ok && JSON.stringify(slim()) !== sent) later();
  }
  function later() { if (!timer) timer = setTimeout(push, 3000); }

  async function pull(snap) {
    if (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites)) return;
    if (asking || busy) { held = snap; return; }
    seen = true;
    if (!snap.exists) { if (played(AD.S)) later(); else show('계정에 저장합니다. 다른 기기에서도 이어서 할 수 있습니다.'); return; }
    const d = snap.data(); let far;
    if (d.text === sent) return;
    try { far = JSON.parse(d.text); } catch (e) { return; }
    if (!T.valid(far)) return;
    const mine = AD.S, known = base.get();
    const take = () => {
      const b = AD.S.battle; T.replace(far, true); AD.S.battle = b; T.flush();
      sent = d.text; base.set(far.rev); show('계정에 저장된 진행 상황을 불러왔습니다.');
      if (!AD.battle.on()) { AD.UI.deck = null; AD.go(AD.UI.screen); }
    };
    if (far.rev === known) { if (mine.rev > known && played(mine)) later(); else show('계정에 저장했습니다. 다른 기기에서도 이어서 할 수 있습니다.'); return; }
    if (!played(mine) || mine.rev === known) { take(); return; }
    /* 두 기기에서 따로 진행했다: 무엇을 남길지 묻는다 */
    asking = true;
    const line = s => `${s.stat.win}승 ${s.stat.lose}패, 카드 ${Object.keys(s.own).length}종, 엽전 ${s.coin}닢`;
    const other = await AD.v.ask('어느 진행 상황을 쓸까요?', `다른 기기: ${line(far)}. 이 기기: ${line(mine)}. 고르지 않은 쪽은 사라집니다.`, '다른 기기 것 쓰기', '이 기기 것 쓰기', true);
    asking = false;
    if (other) take(); else { AD.S.rev = Math.max(AD.S.rev, far.rev); base.set(far.rev); T.save(true); if (!held) push(); }
    next();
  }

  AD.cloud = { state: () => note };
  AD.onSave = () => { if (doc) later(); };
  /* 창을 내리거나 닫을 때는 기다리지 않고 올린다 */
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) { clearTimeout(timer); push(); } });
  (async () => {
    if (!window.claude || !window.claude.use) return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      doc = db.doc('data/users/' + id + '/save');
      show('계정에 저장된 내용을 확인하고 있습니다. ' + HERE);
      setTimeout(() => { if (!seen) show('계정 저장에 아직 연결하지 못했습니다. ' + HERE); }, 10000);
      doc.onSnapshot(s => { pull(s); }, () => { doc = null; show('계정 저장을 쓸 수 없습니다. ' + HERE); });
    } catch (e) { /* 계정 저장 없이 계속한다 */ }
  })();
})(window.AD);
