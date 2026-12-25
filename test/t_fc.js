// FC validation: simulated vs empirical HCP functional connectivity (cortex, 68x68)
require('../src/util.js'); require('../src/engine.js');
const NS = globalThis.NS; const data = require('../out/braindata.json');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const secs = +(args.secs || 600), state = args.state || 'EO', sf = +(args.sf || 0.5), wMode = args.w || 'log', na = +(args.na || 1), vel = +(args.v || 10);
const e = new NS.Engine(data, { seed: +(args.seed || 3), selfFrac: sf, wMode, noiseAmp: na, velocity: vel }); e.setUniformState(state);
const N = 68, fsS = 20, dec = Math.round(1 / fsS / e.dt), n = Math.round(secs * fsS);
const X = []; for (let i = 0; i < N; i++) X.push(new Float64Array(n));
for (let k = 0; k < 4000; k++) e.step();
for (let s = 0; s < n; s++) { const acc = new Float64Array(N); for (let k = 0; k < dec; k++) { e.step(); for (let i = 0; i < N; i++) acc[i] += e.Qe[i]; } for (let i = 0; i < N; i++) X[i][s] = acc[i] / dec; }
// Balloon-free BOLD proxy: convolve with a canonical double-gamma HRF, then band-limit by decimating to TR=1s
function hrf(t) { const g = (t, a, b) => Math.pow(t, a - 1) * Math.exp(-t / b); return g(t, 6, 1) / 120 - g(t, 16, 1) / (6 * 1307674368000); }
const hl = 32 * fsS, h = new Float64Array(hl); for (let i = 0; i < hl; i++) h[i] = hrf(i / fsS);
const TR = 1, nT = Math.floor((n - hl) / (fsS * TR)); const B = [];
for (let i = 0; i < N; i++) { const b = new Float64Array(nT); for (let t = 0; t < nT; t++) { const s0 = hl + t * fsS * TR; let a = 0; for (let k = 0; k < hl; k += 2) a += h[k] * X[i][s0 - k]; b[t] = a; } B.push(b); }
function corrMat(Y) { const n = Y[0].length, M = Y.length; const Z = Y.map(y => { let m = 0; for (const v of y) m += v; m /= n; let s = 0; const z = new Float64Array(n); for (let k = 0; k < n; k++) { z[k] = y[k] - m; s += z[k] * z[k]; } s = Math.sqrt(s) || 1; for (let k = 0; k < n; k++) z[k] /= s; return z; }); const C = []; for (let i = 0; i < M; i++) { C.push(new Float64Array(M)); for (let j = 0; j <= i; j++) { let a = 0; for (let k = 0; k < n; k++) a += Z[i][k] * Z[j][k]; C[i][j] = a; C[j][i] = a; } } return C; }
function pear(a, b) { const n = a.length; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); }
const Cb = corrMat(B), Cq = corrMat(X);
const ut = (C, f) => { const o = []; for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) if (!f || f(i, j)) o.push(C[i][j]); return o; };
const FCe = data.FC, SCm = data.SC;
const intra = (i, j) => (i < 34) === (j < 34);
const res = { state, sf, wMode, na, vel, secs,
  r_BOLD_FC: pear(ut(Cb), ut(FCe)).toFixed(3), r_BOLD_intra: pear(ut(Cb, intra), ut(FCe, intra)).toFixed(3),
  r_rate_FC: pear(ut(Cq), ut(FCe)).toFixed(3), r_SC_FC: pear(ut(SCm), ut(FCe)).toFixed(3), r_SC_FC_intra: pear(ut(SCm, intra), ut(FCe, intra)).toFixed(3),
  meanBOLDcorr: (ut(Cb).reduce((a, b) => a + b, 0) / ut(Cb).length).toFixed(3), meanEmp: (ut(FCe).reduce((a, b) => a + b, 0) / ut(FCe).length).toFixed(3) };
console.log(JSON.stringify(res));
