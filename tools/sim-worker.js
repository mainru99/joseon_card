/* AI끼리 대전시키는 일꾼. {jobs:[{key,a,b,n}], brain, samples}를 받아 결과를 돌려준다. */
self.window = self;
importScripts('../js/cards.js', '../js/engine.js', '../js/ai.js');
onmessage = e => {
  const { jobs, samples, patch } = e.data, E = AD.engine, out = {};
  if (patch) Object.keys(patch).forEach(id => Object.assign(AD.card[id], patch[id]));
  const think = s => AD.ai.think(s, { n: samples, ahead: 2 });
  for (const j of jobs) {
    const r = { w: 0, l: 0, d: 0, round: 0, empty: 0, first: 0, hp: 0, n: 0 };
    for (let i = 0; i < j.n; i++) {
      const o = AD.ai.duel(j.a, j.b, { first: i % 2, brain: samples ? [think, think] : null });
      if (o.winner === 0) r.w++; else if (o.winner === 1) r.l++; else r.d++;
      if (o.winner === i % 2) r.first++;
      if (o.why === 'empty') r.empty++;
      r.round += o.round; r.n++;
    }
    out[j.key] = r;
  }
  postMessage(out);
};
