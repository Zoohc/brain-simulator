['util', 'engine', 'systems', 'core'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json');
for (const sz of [0.08, 0.12, 0.16, 0.2, 0.25]) {
  const c = new NS.Core(data, { seed: 21, S0: 0.3 }); const e = c.e, sys = c.sys; sys.clockRate = 0; c.advance(3); sys.seizure = sz; c.advance(4);
  const fs = 200, dec = Math.round(1 / fs / e.dt), n = 8 * fs, x = new Float64Array(n); let mx = 0; const ch = e.elec.indexOf('Cz');
  for (let s = 0; s < n; s++) { for (let k = 0; k < dec; k++) c.step(); x[s] = e.eeg(ch); for (let i = 0; i < 68; i++) if (e.Qe[i] > mx) mx = e.Qe[i]; }
  const { f, p } = NS.welch(x, fs, 1024); let pk = 0, pf = 0; for (let k = 1; k < f.length; k++) if (f[k] >= 1 && f[k] <= 30 && p[k] > pk) { pk = p[k]; pf = f[k]; } let r = 0, m = 0; for (const v of x) m += v; m /= n; for (const v of x) r += (v - m) * (v - m);
  console.log('seizure', sz, 'EEG rms(ac)', Math.sqrt(r / n).toFixed(0), 'uV  mean', m.toFixed(0), ' peak', pf.toFixed(1), 'Hz maxQe', mx.toFixed(0));
}
