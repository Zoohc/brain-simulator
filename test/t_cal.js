require('../src/util.js'); require('../src/engine.js');
const NS = globalThis.NS; const data = require('../out/braindata.json');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const fs = 200, dec = 10, secs = +(args.secs || 60);
const out = [];
for (const st of (args.states || NS.ANAMES.join(',')).split(',')) {
  const e = new NS.Engine(data, { seed: 11, noiseAmp: +(args.na || 1), uniformT0: args.ut0 === '1' }); e.setUniformState(st);
  const chans = ['O1', 'Pz', 'Cz', 'Fz'].map(c => e.elec.indexOf(c)); const n = secs * fs; const X = chans.map(() => new Float64Array(n));
  const sd = new Float64Array(68), mn = new Float64Array(68);
  for (let k = 0; k < 4000; k++) e.step();
  for (let s = 0; s < n; s++) { for (let k = 0; k < dec; k++) e.step(); chans.forEach((c, j) => X[j][s] = e.eeg(c)); for (let i = 0; i < 68; i++) { mn[i] += e.Qe[i]; sd[i] += e.Qe[i] * e.Qe[i]; } }
  let msd = 0, mm = 0; for (let i = 0; i < 68; i++) { mn[i] /= n; msd += Math.sqrt(Math.max(0, sd[i] / n - mn[i] * mn[i])); mm += mn[i]; }
  const row = { state: st, Qe_mean: (mm / 68).toFixed(2), Qe_sd_region: (msd / 68).toFixed(3) };
  ['O1', 'Pz', 'Cz', 'Fz'].forEach((c, j) => { let r = 0; for (let s = 0; s < n; s++) r += X[j][s] ** 2; row[c + '_uV'] = Math.sqrt(r / n).toFixed(1); const { f, p } = NS.welch(X[j], fs, 1024); let pk = 0, pf = 0; for (let k = 0; k < f.length; k++) if (f[k] >= 3 && f[k] <= 35 && p[k] > pk) { pk = p[k]; pf = f[k]; } row[c + '_pk'] = pf.toFixed(1);
    const band = (a, b) => { let t = 0; for (let k = 0; k < f.length; k++) if (f[k] >= a && f[k] < b) t += p[k]; return t; }; const tot = band(0.5, 45); if (j === 0 || j === 3) { row[c + '_d'] = (band(0.5, 4) / tot).toFixed(2); row[c + '_a'] = (band(8, 13) / tot).toFixed(2); row[c + '_b'] = (band(13, 30) / tot).toFixed(2); } });
  out.push(row);
}
console.table(out);
