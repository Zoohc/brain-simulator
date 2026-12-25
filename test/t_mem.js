['util', 'memory'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS;
function trial(M, noise) {
  const m = new NS.Memory({ seed: 9 }); m.noise = noise;
  const rng = NS.makeRng(77); const subs = [], rels = [], objs = [];
  for (let i = 0; i < 400; i++) subs.push('s' + i); for (let i = 0; i < 25; i++) rels.push('r' + i); for (let i = 0; i < 300; i++) objs.push('o' + i);
  const facts = [], seen = new Set();
  let t0 = Date.now();
  while (facts.length < M) { const s = subs[Math.floor(rng() * subs.length)], r = rels[Math.floor(rng() * rels.length)], o = objs[Math.floor(rng() * objs.length)]; const k = s + '|' + r; if (seen.has(k)) continue; seen.add(k); facts.push([s, r, o]); m.store(s, r, o, facts.length % 2 ? { innate: true } : { hip: 1, ctx: 0.2 }); }
  const tStore = Date.now() - t0; t0 = Date.now();
  let okO = 0, okS = 0, wrong = 0, miss = 0, fp = 0, enumOk = 0, enumTot = 0; const nq = Math.min(M, 300);
  for (let q = 0; q < nq; q++) { const [s, r, o] = facts[Math.floor(rng() * M)]; const res = m.query({ s, r }, { max: 1 }); if (!res.length) miss++; else if (res[0].o === o) okO++; else wrong++; }
  for (let q = 0; q < 100; q++) { const [s, r, o] = facts[Math.floor(rng() * M)]; const res = m.query({ r, o }, { max: 6 }); if (res.some(x => x.s === s)) okS++; }
  // false positives: cue pairs that were never stored
  for (let q = 0; q < 300; q++) { const s = subs[Math.floor(rng() * subs.length)], r = rels[Math.floor(rng() * rels.length)]; if (seen.has(s + '|' + r)) { q--; continue; } if (m.query({ s, r }, { max: 1 }).length) fp++; }
  // enumeration by subject
  for (let q = 0; q < 60; q++) { const s = subs[Math.floor(rng() * subs.length)]; const truth = facts.filter(f => f[0] === s); if (!truth.length) continue; const res = m.query({ s }, { max: 8 }); enumTot += truth.length; enumOk += truth.filter(f => res.some(x => x.r === f[1] && x.o === f[2])).length; }
  let dens = 0; for (let i = 0; i < 200000; i++) if (m.WC[Math.floor(rng() * m.WC.length)]) dens++;
  return { facts: M, noise, 'recall (s,r,?)': (okO / nq).toFixed(3), wrong: (wrong / nq).toFixed(3), miss: (miss / nq).toFixed(3), 'recall (?,r,o)': (okS / 100).toFixed(2), falsePos: (fp / 300).toFixed(3), enumRecall: (enumOk / enumTot).toFixed(2), WCdensity: (dens / 200000).toFixed(3), storeMs: tStore, queryMs: ((Date.now() - t0) / (nq + 460)).toFixed(2) };
}
console.table([trial(300, 0.02), trial(1000, 0.02), trial(2000, 0.02), trial(3000, 0.02), trial(1000, 0.15), trial(1000, 0.3)]);
