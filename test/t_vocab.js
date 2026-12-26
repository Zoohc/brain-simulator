// every word of the lexicon must come back out of the parser as itself
const path = require('path'); const ROOT = path.join(__dirname, '..');
['util', 'korean', 'systems', 'vocab', 'lexicon', 'parse'].forEach(f => require(path.join(ROOT, 'src', f + '.js')));
const NS = globalThis.NS, L = NS.Lex, K = NS.K; NS._data = require(path.join(ROOT, 'out/braindata.json'));
const P = s => NS.Parse.parse(s);
let nN = 0, badN = [], nP = 0, badP = {}, nForms = 0, badForms = 0;
for (const c of Array.from(L.concepts.values())) {
  if (c.pos === 'N') {
    nN++; const w = c.cid;
    const tests = [[w + K.josa(w, '은/는') + ' 뭐야?', 'TOP'], [w + K.josa(w, '을/를') + ' 좋아해', 'OBJ'], [w + K.josa(w, '이/가') + ' 있어', 'SUB'], ['나는 ' + w + K.josa(w, '이/가') + ' 좋아', 'SUB'], [w + '도 좋아', 'TOPX'], ['이건 ' + w + (K.hasBatchim(w) ? '이야' : '야'), 'PRED']];
    for (const [s, role] of tests) { const fr = P(s); const ok = fr.nps.some(n => n.head === w && n.role === role) || (role === 'PRED' && fr.predNP && fr.predNP.head === w); if (!ok) { badN.push(s + ' => ' + fr.toks.map(t => t.s + '/' + t.pos + (t.cid && t.cid !== t.s ? '(' + t.cid + ')' : '')).join(' ')); } }
  } else if (c.stem != null && c.cid !== '이다' && !c.derived) {
    nP++;
    for (const [form, f] of K.forms(c.stem, c.cls, c.pos)) {
      if (f.dict) continue; nForms++;
      const s = f.a ? '저건 ' + form + ' 사람이야' : '사과가 정말 ' + form;
      const fr = P(s); const hit = f.a ? fr.nps.some(n => n.mods.includes(c.cid)) : fr.pred === c.cid || (fr.prevPreds || []).some(p => p.cid === c.cid);
      if (!hit) { badForms++; (badP[c.cid] = badP[c.cid] || []).push(form + '→' + (f.a ? fr.toks.filter(t => t.e === 1).map(t => t.s + '/' + (t.cid || t.pos)).join('+') : fr.pred + '|' + fr.toks.filter(t => t.e === 2).map(t => t.s + '/' + (t.cid || t.pos)).join('+'))); }
    }
  }
}
console.log('nouns', nN, 'noun sentences failing', badN.length);
console.log(badN.slice(0, +(process.argv[2] || 40)).join('\n'));
const keys = Object.keys(badP).sort((a, b) => badP[b].length - badP[a].length);
console.log('\npredicates', nP, 'forms', nForms, 'forms not recovered', badForms, 'in', keys.length, 'predicates');
for (const k of keys.slice(0, +(process.argv[3] || 60))) console.log(k, badP[k].length, badP[k].slice(0, 6).join('  '));
