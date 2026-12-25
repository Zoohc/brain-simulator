['util', 'engine', 'systems', 'core'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json');
const c = new NS.Core(data, { seed: 21, S0: 0.3 }); const e = c.e, sys = c.sys, R = NS.R;
const fs = 200, dec = Math.round(1 / fs / e.dt);
function seg(label, secs) {
  const chans = ['O1', 'Pz', 'C3', 'Fz']; const n = Math.round(secs * fs); const X = chans.map(() => new Float64Array(n));
  for (let s = 0; s < n; s++) { for (let k = 0; k < dec; k++) c.step(); chans.forEach((ch, j) => X[j][s] = e.eeg(e.elec.indexOf(ch))); }
  const row = { label, wake: sys.wake.toFixed(2), actMean: (sys.act.reduce((a, b) => a + b, 0) / 68).toFixed(3), actV1: sys.act[R.L_pericalcarine].toFixed(3), wEC_V1: e.wA[R.L_pericalcarine * 7 + 1].toFixed(2), wEC_front: e.wA[R.L_rostralmiddlefrontal * 7 + 1].toFixed(2), postV1: e.post[R.L_pericalcarine].toFixed(2), postFr: e.post[R.L_rostralmiddlefrontal].toFixed(2) };
  chans.forEach((ch, j) => { const { f, p } = NS.welch(X[j], fs, 1024); const band = (a, b) => { let t = 0; for (let k = 0; k < f.length; k++) if (f[k] >= a && f[k] < b) t += p[k]; return t; }; let r = 0; for (const v of X[j]) r += v * v; let pk = 0, pf = 0; for (let k = 0; k < f.length; k++) if (f[k] >= 5 && f[k] <= 35 && p[k] > pk) { pk = p[k]; pf = f[k]; } row[ch] = Math.sqrt(r / n).toFixed(1) + 'uV a=' + (band(8, 13) / band(0.5, 45)).toFixed(2) + ' b=' + (band(13, 30) / band(0.5, 45)).toFixed(2) + ' pk' + pf.toFixed(1); });
  return row;
}
const rows = []; c.advance(3);
rows.push(seg('eyes open', 20)); sys.eyesClosed = true; c.advance(2); rows.push(seg('eyes closed', 20)); sys.eyesClosed = false; c.advance(2); rows.push(seg('eyes open', 20));
console.table(rows);
console.log('fnat (Hz): V1', e.fnat[R.L_pericalcarine].toFixed(1), 'cuneus', e.fnat[R.L_cuneus].toFixed(1), 'supPar', e.fnat[R.L_superiorparietal].toFixed(1), 'precentral', e.fnat[R.L_precentral].toFixed(1), 'postcentral', e.fnat[R.L_postcentral].toFixed(1), 'dlPFC', e.fnat[R.L_rostralmiddlefrontal].toFixed(1), 'supFront', e.fnat[R.L_superiorfrontal].toFixed(1), 'STG', e.fnat[R.L_superiortemporal].toFixed(1), 'mOFC', e.fnat[R.L_medialorbitofrontal].toFixed(1));
console.log('sub baseline:', Array.from(sys.x).map(v => v.toFixed(2)).join(' '));
