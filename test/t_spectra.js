// Single-state spectra check: does each published gain set give the expected EEG signature?
require('../src/util.js'); require('../src/engine.js');
const NS = globalThis.NS; const data = require('../out/braindata.json');
const fs = 200, dec = 10;                               // dt 0.5 ms -> sample every 10 steps
function run(state, secs, opt) {
  const e = new NS.Engine(data, Object.assign({ seed: 7 }, opt || {})); e.setUniformState(state);
  const n = Math.round(secs * fs), x = new Float64Array(n), q = new Float64Array(n); let sQ = 0, sQ2 = 0, mx = 0;
  for (let k = 0; k < 2000; k++) e.step();
  for (let s = 0; s < n; s++) { for (let k = 0; k < dec; k++) e.step(); let m = 0, mq = 0; for (const i of [3, 19, 9, 37, 53, 43]) { m += e.ve[i]; mq += e.Qe[i]; } x[s] = m / 6 * 1e3; q[s] = mq / 6; sQ += q[s]; sQ2 += q[s] * q[s]; if (q[s] > mx) mx = q[s]; }
  const { f, p } = NS.welch(x, fs, 1024);
  const band = (a, b) => { let t = 0; for (let k = 0; k < f.length; k++) if (f[k] >= a && f[k] < b) t += p[k]; return t * (f[1] - f[0]); };
  const tot = band(0.5, 45); let pk = 0, pf = 0; for (let k = 0; k < f.length; k++) if (f[k] >= 4 && f[k] <= 20 && p[k] > pk) { pk = p[k]; pf = f[k]; }
  let rms = 0; for (let s = 0; s < n; s++) rms += x[s] * x[s]; rms = Math.sqrt(rms / n);
  const mQ = sQ / n;
  return { state, rms_mV: rms.toFixed(3), Qe_mean: mQ.toFixed(2), Qe_sd: Math.sqrt(sQ2 / n - mQ * mQ).toFixed(2), Qe_max: mx.toFixed(1), peak4_20Hz: pf.toFixed(1),
    delta: (band(0.5, 4) / tot).toFixed(2), theta: (band(4, 8) / tot).toFixed(2), alpha: (band(8, 13) / tot).toFixed(2), sigma: (band(11, 16) / tot).toFixed(2), beta: (band(13, 30) / tot).toFixed(2), gamma: (band(30, 45) / tot).toFixed(3) };
}
const na = +(process.argv[2] || 0.02);
const t0 = Date.now(); const out = [];
for (const s of NS.ANAMES) out.push(run(s, 60, { noiseAmp: na }));
console.table(out); console.log('wall s', (Date.now() - t0) / 1000);
