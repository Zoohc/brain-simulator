// feed many generated sentences through the whole pipeline and report any internal error
const path = require('path'); const ROOT = path.join(__dirname, '..');
['util', 'engine', 'systems', 'core', 'korean', 'vocab', 'lexicon', 'parse', 'memory', 'speech', 'mind', 'mind2', 'mind3', 'curriculum', 'brain'].forEach(f => require(path.join(ROOT, 'src', f + '.js')));
const NS = globalThis.NS, L = NS.Lex, K = NS.K, data = require(path.join(ROOT, 'out/braindata.json'));
const b = new NS.Brain(data, { seed: 5, S0: 0.3 }); b.advance(1);
let seed = +(process.argv[2] || 1); const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; const pick = a => a[Math.floor(rnd() * a.length)];
const N = Array.from(L.concepts.values()).filter(c => c.pos === 'N' && !c.label).map(c => c.cid), P = Array.from(L.concepts.values()).filter(c => c.stem != null && c.cid !== '이다');
const J = (w, p) => w + K.josa(w, p), form = c => pick(K.forms(c.stem, c.cls, c.pos).filter(x => !x[1].dict))[0];
const T = [
  () => J(pick(N), '은/는') + ' ' + J(pick(N), '이/가') + ' ' + form(pick(P)), () => J(pick(N), '은/는') + ' ' + J(pick(N), '을/를') + ' ' + form(pick(P)), () => J(pick(N), '은/는') + ' ' + form(pick(P)) + '?',
  () => J(pick(N), '은/는') + ' ' + pick(N) + (rnd() < 0.5 ? '야' : '이야'), () => J(pick(N), '은/는') + ' 뭐야?', () => J(pick(N), '은/는') + ' 어때?', () => J(pick(N), '은/는') + ' 뭐가 ' + form(pick(P)) + '?', () => J(pick(N), '은/는') + ' 뭘 ' + form(pick(P)) + '?',
  () => pick(N) + '에 ' + J(pick(N), '이/가') + ' 있어', () => pick(N) + ' ' + pick(['위', '안', '앞', '옆']) + '에 뭐가 있어?', () => '나는 ' + J(pick(N), '이/가') + ' ' + form(pick(P)), () => '너는 ' + J(pick(N), '을/를') + ' ' + form(pick(P)) + '?',
  () => J(pick(N), '은/는') + ' ' + K.jongEnd(pick(P).stem, '', 'ㄹ', '') + ' 수 있어?', () => pick(Object.keys(L.ADV)) + ' ' + J(pick(N), '이/가') + ' ' + form(pick(P)), () => form(pick(P)), () => pick(N), () => '아니야 ' + J(pick(N), '은/는') + ' ' + form(pick(P)),
  () => pick(P).cid + '는 ' + pick(P).cid + '와 비슷한 말이야', () => J(pick(N), '은/는') + ' 무슨 ' + pick(N) + (rnd() < 0.5 ? '야?' : '이야?'), () => J(pick(N), '와/과').replace(/와$|과$/, m => m) + ' ' + pick(N) + ' 중에 뭐가 좋아?',
];
let errs = 0, n = +(process.argv[3] || 400), said = 0; const seen = {};
b.mind.on(m => { if (m.kind === 'say' && m.done) { said++; const st = (m.trace && m.trace.steps || []).find(x => /처리 오류/.test(x)); if (st) { errs++; seen[st] = (seen[st] || []); if (seen[st].length < 3) seen[st].push(cur); } } });
let cur = '';
for (let i = 0; i < n; i++) { cur = pick(T)(); try { b.mind.hear(cur); let g = 0; do { b.advance(0.25); g++; } while ((b.mind.busy || b.mind.inbox.length) && g < 60); } catch (e) { errs++; const k = 'THROW ' + e.message; seen[k] = seen[k] || []; if (seen[k].length < 3) seen[k].push(cur); } }
console.log('sentences', n, 'replies', said, 'internal errors', errs); for (const k in seen) console.log(' ', k, '←', seen[k].join(' | '));
console.log('learned words', L.stats().learned, 'facts', b.mind.mem.facts.size);
console.log(Array.from(L.concepts.values()).filter(c => c.learned && !c.derived).map(c => c.cid + (c.stem != null ? '(' + c.pos + (c.cls ? '/' + c.cls : '') + ')' : '')).join(', '));
