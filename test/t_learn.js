// learn words and facts, export, rebuild a fresh brain, import, and check that everything is still there
const path = require('path'); const ROOT = path.join(__dirname, '..');
const FILES = ['util', 'engine', 'systems', 'core', 'korean', 'vocab', 'lexicon', 'parse', 'memory', 'speech', 'mind', 'mind2', 'mind3', 'curriculum', 'brain'];
FILES.forEach(f => require(path.join(ROOT, 'src', f + '.js')));
const NS = globalThis.NS, data = require(path.join(ROOT, 'out/braindata.json'));
function mk() { const b = new NS.Brain(data, { seed: 3, S0: 0.3 }); const out = []; b.mind.on(m => { if (m.kind === 'say' && m.done) out.push(m.text); }); b.advance(1); b.out = out; return b; }
function tell(b, s) { b.out.length = 0; b.mind.hear(s); let g = 0; do { b.advance(0.25); g++; } while ((b.mind.busy || b.mind.inbox.length) && g < 80); b.advance(0.6); return b.out.join(' / '); }
const b1 = mk();
for (const s of ['토끼는 깡충거려', '뛰는 거야', '두리안은 과일이야', '두리안은 노란색이야', '곰은 뒹굴어', '몰라', '젤리는 쫀득해', '코끼리는 코가 길어', '나는 고양이를 키워']) console.log('1>', s, '→', tell(b1, s));
const st = JSON.parse(JSON.stringify(b1.mind.exportState()));
console.log('saved words:', JSON.stringify(st.words).slice(0, 400)); console.log('saved facts:', st.facts.length, 'bytes', JSON.stringify(st).length);
NS.Lex.forgetLearned(); console.log('after forget: 깡충거려 known?', !!NS.Lex.lookup('깡충거려'), '두리안?', !!NS.Lex.lookup('두리안'), 'stats', JSON.stringify(NS.Lex.stats()));
const b2 = mk(); console.log('import', b2.mind.importState(st), JSON.stringify(NS.Lex.stats()));
for (const s of ['토끼는 뭐 해?', '토끼가 깡충거렸어?', '두리안은 뭐야?', '두리안은 무슨 색이야?', '곰은 뭐 해?', '젤리는 어때?', '코끼리는 뭐가 길어?', '내가 뭘 키워?', '깡충거리다는 무슨 뜻이야?']) console.log('2>', s, '→', tell(b2, s));
