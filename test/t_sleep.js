// Run awake (eyes open -> closed) then a compressed night; report EEG band power per stage.
['util', 'engine', 'systems', 'core'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json');
const c = new NS.Core(data, { seed: 21, S0: 0.75 }); const e = c.e, sys = c.sys;
const fs = 200, dec = Math.round(1 / fs / e.dt);
const chO = e.elec.indexOf('O1'), chF = e.elec.indexOf('Fz'), chC = e.elec.indexOf('Cz');
function seg(label, secs) {
  const n = Math.round(secs * fs), xo = new Float64Array(n), xf = new Float64Array(n), xc = new Float64Array(n); let mQ = 0;
  for (let s = 0; s < n; s++) { for (let k = 0; k < dec; k++) c.step(); xo[s] = e.eeg(chO); xf[s] = e.eeg(chF); xc[s] = e.eeg(chC); let q = 0; for (let i = 0; i < 68; i++) q += e.Qe[i]; mQ += q / 68; }
  const an = (x) => { const nf = n >= 1024 ? 1024 : 512; const { f, p } = NS.welch(x, fs, nf); const band = (a, b) => { let t = 0; for (let k = 0; k < f.length; k++) if (f[k] >= a && f[k] < b) t += p[k]; return t; }; const tot = band(0.5, 45); let r = 0; for (const v of x) r += v * v; return { rms: Math.sqrt(r / n).toFixed(1), d: (band(0.5, 4) / tot).toFixed(2), th: (band(4, 8) / tot).toFixed(2), a: (band(8, 13) / tot).toFixed(2), sg: (band(11, 16) / tot).toFixed(2), b: (band(16, 30) / tot).toFixed(2) }; };
  const o = an(xo), f2 = an(xf), cz = an(xc);
  return { label, stage: sys.stage, t: c.t.toFixed(0), S: sys.S.toFixed(2), NE: sys.nm.NE.toFixed(2), ACh: sys.nm.ACh.toFixed(2), HT: sys.nm.HT.toFixed(2), DA: sys.nm.DA.toFixed(2), wake: sys.wake.toFixed(2), Qe: (mQ / n).toFixed(2), O1_rms: o.rms, O1_d: o.d, O1_th: o.th, O1_a: o.a, Cz_rms: cz.rms, Cz_d: cz.d, Cz_sg: cz.sg, Fz_rms: f2.rms, Fz_d: f2.d, Fz_a: f2.a, Fz_b: f2.b };
}
const rows = []; const t0 = Date.now();
c.advance(3);
rows.push(seg('awake eyes open', 12));
sys.eyesClosed = true; c.advance(2); rows.push(seg('awake eyes closed', 12));
sys.eyesClosed = false; c.advance(2); rows.push(seg('eyes open again', 8));
sys.sleep();
let last = sys.stage, nsp = 0; const evs = [];
for (let k = 0; k < 60 && sys.asleep; k++) { rows.push(seg('sleep', 6)); }
rows.push(seg('after waking', 8));
console.table(rows);
console.log('events:', sys.events.filter(v => v.type !== 'spindle').map(v => v.type + ':' + (v.stage || v.from || '') + '@' + v.t.toFixed(0)).join(' '), '| spindles', sys.events.filter(v => v.type === 'spindle').length);
console.log('wall s', (Date.now() - t0) / 1000, 'sim s', c.t.toFixed(0));
