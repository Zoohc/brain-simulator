const FILES = ['util', 'engine', 'systems', 'core', 'korean', 'vocab', 'lexicon', 'parse', 'memory', 'speech', 'mind', 'mind2', 'mind3', 'curriculum', 'brain'];
FILES.forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json'); const b = new NS.Brain(data, { seed: 3, S0: 0.3 }); const sys = b.core.sys, e = b.core.e;
b.advance(2);
const lp = new Float64Array(89), name = r => r < 82 ? data.labels[r] : NS.EXTRA[r - 82];
const stat = (label, sec) => {
  const steps = Math.round(sec / e.dt), top = new Float64Array(89).fill(-9), bot = new Float64Array(89).fill(9), actTop = new Float64Array(68); let s2 = 0, n = 0;
  for (let k = 0; k < steps; k++) { b.core.step(); if (k % 32 === 0) { const a = 1 - Math.exp(-0.016 / 0.25); for (let r = 0; r < 89; r++) { lp[r] += a * (sys.activity(r) - lp[r]); if (lp[r] > top[r]) top[r] = lp[r]; if (lp[r] < bot[r]) bot[r] = lp[r]; if (r < 68) { s2 += lp[r] * lp[r]; n++; if (sys.act[r] > actTop[r]) actTop[r] = sys.act[r]; } } } }
  const idx = Array.from(top.keys()).filter(r => r < 68).sort((a, c) => top[c] - top[a]).slice(0, 7).map(r => name(r).replace('_', '') + ':' + top[r].toFixed(2));
  const ai = Array.from(actTop.keys()).sort((a, c) => actTop[c] - actTop[a]).slice(0, 6).map(r => name(r).replace('_', '') + ':' + actTop[r].toFixed(2));
  let mn = 9; for (let r = 0; r < 68; r++) if (bot[r] < mn) mn = bot[r];
  console.log(label.padEnd(9), 'rms', Math.sqrt(s2 / n).toFixed(3), 'min', mn.toFixed(2), '| top', idx.join(' '), '\n          act', ai.join(' '));
};
stat('rest EO', 5); b.mind.hear('사과는 무슨 색이야?'); stat('chat', 4); stat('rest2', 3); b.mind.sense('light'); stat('light', 2); b.mind.sense('pain'); stat('pain', 3);
e.tms(NS.R.L_precentral, 0.4); stat('tms', 1); sys.eyesClosed = true; stat('EC', 4); sys.sleep(); b.advance(100); stat('sleep ' + sys.stage, 5);
