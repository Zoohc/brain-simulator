require('../src/util.js'); require('../src/engine.js');
const NS = globalThis.NS; const data = require('../out/braindata.json');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const fs = 200, dec = 10, secs = +(args.secs || 120);
for (const st of (args.states || 'SWS,SPN,S2,REM').split(',')) {
  const e = new NS.Engine(data, { seed: 11, noiseAmp: +(args.na || 1) }); e.setUniformState(st);
  const ch = e.elec.indexOf(args.ch || 'Cz'); const n = secs * fs, x = new Float64Array(n);
  for (let k = 0; k < 4000; k++) e.step();
  for (let s = 0; s < n; s++) { for (let k = 0; k < dec; k++) e.step(); x[s] = e.eeg(ch); }
  const { f, p } = NS.welch(x, fs, 2048); let rms = 0, mn = 1e9, mx = -1e9; for (const v of x) { rms += v * v; if (v < mn) mn = v; if (v > mx) mx = v; }
  const pts = [0.3, 0.5, 0.8, 1, 1.5, 2, 3, 4, 6, 8, 10, 11, 12, 13, 14, 15, 16, 18, 20, 25, 30, 40];
  console.log(st, 'rms', Math.sqrt(rms / n).toFixed(1), 'min', mn.toFixed(0), 'max', mx.toFixed(0), '| PSD dB:', pts.map(q => { const k = Math.round(q / (fs / 2048)); return q + ':' + (10 * Math.log10(p[k])).toFixed(0); }).join(' '));
}
