/* 소리 파일 없이 만들어 내는 효과음. 북, 나무, 징, 다섯 음계를 흉내 낸다. */
window.AD = window.AD || {};
(function (AD) {
  'use strict';
  let ctx = null, out = null, noise = null;
  function ready() {
    if (!AD.S.opt.sound) return false;
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return false;
      try { ctx = new C(); } catch (e) { return false; }
      out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state !== 'closed';
  }
  function env(at, vol, len) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(out); return g; }
  function tone(f0, f1, len, vol, type, delay) {
    const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    o.connect(env(t, vol, len)); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(freq, q, len, vol, delay, kind) {
    const t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = kind || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(env(t, vol, len)); s.start(t, Math.random() * 0.2, len + 0.05);
  }
  const drum = (v, d) => { tone(150, 48, 0.28, 0.9 * v, 'sine', d); hiss(900, 0.8, 0.06, 0.4 * v, d); };
  const N = [262, 294, 349, 392, 440, 523, 587, 698];
  const fx = {
    tap: () => tone(520, 380, 0.05, 0.16, 'triangle'),
    pick: () => { tone(440, 620, 0.07, 0.16, 'triangle'); },
    draw: () => hiss(3200, 0.7, 0.1, 0.16),
    use: () => { hiss(1500, 0.6, 0.14, 0.22); tone(210, 120, 0.12, 0.35, 'triangle'); },
    round: () => { drum(0.7, 0); drum(0.45, 0.16); drum(0.85, 0.3); },
    hit: n => { const v = Math.min(1, 0.45 + (n || 1) * 0.09); drum(v, 0); hiss(2600, 0.6, 0.12, 0.35 * v); },
    guard: () => { tone(620, 540, 0.07, 0.3, 'square'); hiss(1900, 2.5, 0.09, 0.4); tone(930, 900, 0.16, 0.12, 'triangle', 0.02); },
    heal: () => [3, 4, 6].forEach((i, k) => tone(N[i], N[i], 0.35, 0.16, 'sine', k * 0.08)),
    field: () => { [98, 147, 233, 311, 466].forEach((f, i) => tone(f, f * 0.985, 1.3 - i * 0.16, 0.2 / (i + 1), 'sine')); hiss(700, 0.5, 0.4, 0.12); },
    coin: () => { tone(1180, 1180, 0.09, 0.14, 'triangle'); tone(1570, 1570, 0.2, 0.14, 'triangle', 0.07); },
    flip: () => { hiss(2400, 0.8, 0.07, 0.24); tone(330, 440, 0.07, 0.14, 'triangle', 0.04); },
    shine: () => [2, 4, 5, 7].forEach((i, k) => tone(N[i] * 2, N[i] * 2, 0.5, 0.1, 'sine', k * 0.07)),
    pass: () => tone(300, 220, 0.12, 0.16, 'triangle'),
    win: () => { [0, 2, 3, 4, 5, 7].forEach((i, k) => tone(N[i], N[i], 0.45, 0.2, 'triangle', k * 0.11)); drum(0.7, 0); drum(0.9, 0.66); },
    lose: () => [4, 3, 1, 0].forEach((i, k) => tone(N[i], N[i] * 0.97, 0.5, 0.16, 'sine', k * 0.18)),
    no: () => tone(190, 150, 0.12, 0.2, 'square')
  };
  AD.snd = (name, a) => { try { if (ready() && fx[name]) fx[name](a); } catch (e) { /* 소리는 없어도 된다 */ } };
})(window.AD);
