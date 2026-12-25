['util', 'engine', 'systems', 'core'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json');
const c = new NS.Core(data, { seed: 4, S0: 0.3 }); c.sys.clockRate = 0; const sys = c.sys;
c.advance(5); const n = 4000, m = new Float64Array(21), s2 = new Float64Array(21);
for (let k = 0; k < n; k++) { c.advance(0.01); for (let j = 0; j < 21; j++) { m[j] += sys.x[j]; s2[j] += sys.x[j] ** 2; } }
const names = ['Lacc', 'Lamy', 'Lcau', 'Lhip', 'Lpal', 'Lput', 'Ltha', 'Racc', 'Ramy', 'Rcau', 'Rhip', 'Rpal', 'Rput', 'Rtha', 'VTA', 'DRN', 'LC', 'NBM', 'HYP', 'CbL', 'CbR'];
console.log(names.map((nm, j) => nm + ' ' + (m[j] / n).toFixed(3) + '±' + Math.sqrt(Math.max(0, s2[j] / n - (m[j] / n) ** 2)).toFixed(3)).join('  '));
