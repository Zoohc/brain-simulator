// TMS-evoked responses and perturbational complexity across states
['util', 'engine', 'systems', 'core', 'pci'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json'); const R = NS.R;
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const amp = +(args.amp || 0.03), nTr = +(args.n || 40), tgtName = args.tgt || 'L_superiorparietal', zThr = +(args.z || 4);
function runState(label, setup) {
  const c = new NS.Core(data, { seed: 31, S0: 0.3 }); const e = c.e, sys = c.sys; sys.clockRate = 0; sys.autoSleep = false; setup(sys);
  c.advance(6);
  const fs = 400, dec = Math.round(1 / fs / e.dt), pre = Math.round(0.3 * fs), post = Math.round(0.3 * fs), nT = pre + post, tgt = R[tgtName];
  const trials = []; let peakQ = 0;
  for (let tr = 0; tr < nTr; tr++) {
    c.advance(0.5 + 0.3 * Math.random());
    const buf = new Float32Array(68 * nT);
    for (let t = 0; t < nT; t++) { if (t === pre) e.tms(tgt, amp); for (let k = 0; k < dec; k++) { c.step(); if (t >= pre && t < pre + 20 && e.Qe[tgt] > peakQ) peakQ = e.Qe[tgt]; } for (let r = 0; r < 68; r++) buf[r * nT + t] = e.ve[r]; }
    trials.push(buf);
  }
  const { pci, frac } = NS.computePCI(trials, 68, nT, pre, zThr);
  // global mean field power of the average, and how many regions respond
  const mean = new Float64Array(68 * nT); for (const tr of trials) for (let i = 0; i < 68 * nT; i++) mean[i] += tr[i] / nTr;
  let gm = 0, late = 0, early = 0; for (let r = 0; r < 68; r++) { let b = 0; for (let t = 0; t < pre; t++) b += mean[r * nT + t]; b /= pre; for (let t = pre; t < nT; t++) { const v = (mean[r * nT + t] - b) ** 2; gm += v; if (t - pre < 0.1 * fs) early += v; else late += v; } }
  return { state: label, stage: sys.stage, wake: sys.wake.toFixed(2), peakQ_target: peakQ.toFixed(0), PCI: pci.toFixed(3), sigFrac: frac.toFixed(3), GMFP_uV: (Math.sqrt(gm / (68 * post)) * 1e6).toFixed(1), lateOverEarly: (late / early).toFixed(2) };
}
const force = (st) => (sys) => { sys.asleep = true; sys.stage = st; sys.plan = [[st, 1e9]]; sys.planI = 0; sys.eyesClosed = true; };
const rows = [runState('wake (eyes open)', () => { }), runState('wake (eyes closed)', s => { s.eyesClosed = true; }), runState('N2', force('N2')), runState('N3', force('N3')), runState('REM', force('REM')), runState('anesthesia 0.9', s => { s.anes = 0.9; })];
console.log('target', tgtName, 'amp', amp, 'trials', nTr, 'z', zThr); console.table(rows);
