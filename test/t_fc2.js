// FC validation with the full awake resting configuration (eyes open), long run.
['util', 'engine', 'systems', 'core'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const secs = +(args.secs || 1800);
const c = new NS.Core(data, { seed: +(args.seed || 3), S0: 0.3, selfFrac: args.sf != null ? +args.sf : undefined, wMode: args.w, subGain: args.sub != null ? +args.sub : undefined, homotopic: args.hb != null ? +args.hb : undefined, uniformT0: args.ut0 === '1' }); if (args.uni) { c.sys.applyBlend = function () {}; c.e.setUniformState(args.uni); } const e = c.e; c.sys.autoSleep = false; c.sys.clockRate = 0;
const N = 68, fsS = 10, dec = Math.round(1 / fsS / e.dt), n = Math.round(secs * fsS);
const X = []; for (let i = 0; i < N; i++) X.push(new Float32Array(n));
c.advance(5);
const acc = new Float64Array(N);
for (let s = 0; s < n; s++) { acc.fill(0); for (let k = 0; k < dec; k++) { c.step(); for (let i = 0; i < N; i++) acc[i] += e.Qe[i]; } for (let i = 0; i < N; i++) X[i][s] = acc[i] / dec; }
function hrf(t) { return Math.pow(t, 5) * Math.exp(-t) / 120 - Math.pow(t, 15) * Math.exp(-t) / (6 * 1307674368000); }
const hl = 30 * fsS, h = new Float64Array(hl); for (let i = 0; i < hl; i++) h[i] = hrf(i / fsS);
const TR = 0.72, stepS = Math.round(TR * fsS), nT = Math.floor((n - hl) / stepS); const B = [];
for (let i = 0; i < N; i++) { const b = new Float64Array(nT); for (let t = 0; t < nT; t++) { const s0 = hl + t * stepS; let a = 0; for (let k = 0; k < hl; k++) a += h[k] * X[i][s0 - k]; b[t] = a; } B.push(b); }
function corrMat(Y) { const n = Y[0].length, M = Y.length; const Z = Y.map(y => { let m = 0; for (const v of y) m += v; m /= n; let s = 0; const z = new Float64Array(n); for (let k = 0; k < n; k++) { z[k] = y[k] - m; s += z[k] * z[k]; } s = Math.sqrt(s) || 1; for (let k = 0; k < n; k++) z[k] /= s; return z; }); const C = []; for (let i = 0; i < M; i++) C.push(new Float64Array(M)); for (let i = 0; i < M; i++) for (let j = 0; j <= i; j++) { let a = 0; for (let k = 0; k < n; k++) a += Z[i][k] * Z[j][k]; C[i][j] = a; C[j][i] = a; } return C; }
function pear(a, b) { const n = a.length; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); }
const Cb = corrMat(B);
const ut = (C, f) => { const o = []; for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) if (!f || f(i, j)) o.push(C[i][j]); return o; };
const intra = (i, j) => (i < 34) === (j < 34);
const FCe = data.FC, SCm = data.SC;
console.log(JSON.stringify({ secs, seed: args.seed, sf: e.selfFrac, w: e.wMode, r_all: +pear(ut(Cb), ut(FCe)).toFixed(3), r_intra: +pear(ut(Cb, intra), ut(FCe, intra)).toFixed(3), r_SC_FC_all: +pear(ut(SCm), ut(FCe)).toFixed(3), r_SC_FC_intra: +pear(ut(SCm, intra), ut(FCe, intra)).toFixed(3), meanSim: +(ut(Cb).reduce((a, b) => a + b, 0) / 2278).toFixed(3), meanEmp: +(ut(FCe).reduce((a, b) => a + b, 0) / 2278).toFixed(3), nT }));
if (args.save) require('fs').writeFileSync(args.save, JSON.stringify(Cb.map(r => Array.from(r).map(v => +v.toFixed(3)))));
