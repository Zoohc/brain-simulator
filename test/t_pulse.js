// Stability under noise and after a strong pulse, per state
require('../src/util.js'); require('../src/engine.js');
const NS = globalThis.NS; const data = require('../out/braindata.json');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const na = +(args.na || 0.1), amp = +(args.amp || 0.02), sf = +(args.sf || 0.7), ga = args.ga != null ? +args.ga : undefined;
const out = [];
for (const st of (args.states || 'EO,EC,REM,S1,S2,SWS,SPN').split(',')) {
  const e = new NS.Engine(data, { seed: 5, noiseAmp: na, selfFrac: sf, wMode: args.w || 'sqrt', gbNu: ga }); e.setUniformState(st);
  const tgt = 22;  // L precentral
  const stat = (T) => { let m = 0, s2 = 0, mx = 0, n = 0, mt = 0; const steps = Math.round(T / e.dt); for (let k = 0; k < steps; k++) { e.step(); let g = 0; for (let i = 0; i < 68; i++) { g += e.Qe[i]; if (e.Qe[i] > mx) mx = e.Qe[i]; } g /= 68; m += g; s2 += g * g; mt += e.Qe[tgt]; n++; } m /= n; return { m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)), mx, mt: mt / n }; };
  const base = stat(8);
  // pulse: 2 ms depolarising current into target cortex
  const pulseSteps = Math.round(0.002 / e.dt); for (let k = 0; k < pulseSteps; k++) { e.extE[tgt] = amp; e.step(); } e.extE[tgt] = 0;
  const r1 = stat(0.3), r2 = stat(1.0), r3 = stat(4), r4 = stat(8);
  out.push({ state: st, base_mean: base.m.toFixed(2), base_sdGlobal: base.sd.toFixed(3), base_max: base.mx.toFixed(1), 'post0-0.3_max': r1.mx.toFixed(1), 'post0.3-1.3_max': r2.mx.toFixed(1), 'post1.3-5_mean': r3.m.toFixed(2), 'post5-13_mean': r4.m.toFixed(2), 'post5-13_max': r4.mx.toFixed(1) });
}
console.log('na', na, 'pulse amp (V)', amp, 'sf', sf, 'ga', ga); console.table(out);
