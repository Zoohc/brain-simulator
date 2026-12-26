// Scripted conversation harness: node test/chat.js "msg1" "msg2" ...   (commands: @adv N, @sleep, @lesion NAME, @heal NAME, @stim NAME, @sense MOD, @set key val)
const FILES = ['util', 'engine', 'systems', 'core', 'korean', 'vocab', 'lexicon', 'parse', 'memory', 'speech', 'mind', 'mind2', 'mind3', 'curriculum', 'brain'];
FILES.forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; const data = require('../out/braindata.json');
const t0 = Date.now(); const b = new NS.Brain(data, { seed: +(process.env.SEED || 3), S0: 0.3 }); const R = NS.R;
if (process.env.VERBOSE) console.log('boot ms', Date.now() - t0, 'innate', b.innate.ok, 'bad', b.innate.bad);
const log = []; b.mind.on(m => { if (m.kind === 'say' && m.done) { console.log('   🧠 ' + m.text + (m.intended ? '   (의도: ' + m.intended + ')' : '') + (process.env.TRACE && m.trace ? '\n      · ' + (m.trace.steps || []).join(' | ') + ' | ops: ' + (m.trace.ops || []).map(o => o.op + (o.f ? ':' + o.f.s + '|' + o.f.r + '|' + o.f.o + '(' + o.f.via + ')' : o.s ? ':' + o.s + '|' + o.r + '|' + o.o : '') + (o.fail ? ' ✗' : '')).join(', ') + ' | ' + (m.trace.latency ? m.trace.latency.toFixed(2) + 's' : '') : '')); } else if (m.kind === 'note') console.log('   ℹ️  ' + m.text); else if (m.kind === 'thought' && process.env.THOUGHTS) console.log('   💭 ' + m.text); else if (m.kind === 'dream') console.log('   🌙 ' + m.text); else if (m.kind === 'replay' && process.env.REPLAY) console.log('   🔁 ' + m.text + ' c=' + m.c.toFixed(2)); else if (m.kind === 'state') console.log('   [' + m.state + (m.stage ? ' ' + m.stage : '') + ']'); });
const idx = n => { if (R[n] != null) return [R[n]]; return [R['L_' + n], R['R_' + n]].filter(x => x != null); };
function setLesion(n, v) { for (const i of idx(n)) { if (i < 68) b.core.e.lesion[i] = v; else b.core.sys.les[i - 68] = v; } }
b.advance(1.0);
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('@')) {
    const [cmd, a, c] = arg.slice(1).split(' ');
    if (cmd === 'adv') b.advance(+a); else if (cmd === 'sleep') { b.core.sys.sleep(); } else if (cmd === 'wake') b.core.sys.wakeUp('stimulus');
    else if (cmd === 'lesion') setLesion(a, 0); else if (cmd === 'heal') setLesion(a, 1);
    else if (cmd === 'stim') { for (const i of idx(a)) { if (i < 68) b.core.e.tms(i, 0.4); else b.core.sys.drive[i - 68] += 0.6; const r = b.mind.stimulated(i, 'pulse', true); console.log('   ⚡', a, JSON.stringify(r)); } b.advance(2.5); }
    else if (cmd === 'tonic') { for (const i of idx(a)) { if (i < 68) b.core.sys.stimE[i] = +c * 1e-3; else b.core.sys.tonic[i - 68] = +c; } }
    else if (cmd === 'sense') { b.mind.sense(a); b.advance(2.5); }
    else if (cmd === 'set') { const keys = a.split('.'); let o = b.core.sys; for (let k = 0; k < keys.length - 1; k++) o = o[keys[k]]; o[keys[keys.length - 1]] = +c; }
    else if (cmd === 'state') { const a2 = b.mind.readAffect(), s = b.core.sys; console.log('   state:', 'val', a2.val.toFixed(2), 'aro', a2.aro.toFixed(2), a2.label, '| DA', s.nm.DA.toFixed(2), 'NE', s.nm.NE.toFixed(2), 'HT', s.nm.HT.toFixed(2), 'ACh', s.nm.ACh.toFixed(2), '| S', s.S.toFixed(2), s.stage, '| mem', JSON.stringify(b.mem.stats())); }
    console.log('· ' + arg); continue;
  }
  console.log('👤 ' + arg); b.mind.hear(arg);
  let guard = 0; do { b.advance(0.25); guard++; } while ((b.mind.busy || b.mind.inbox.length) && guard < 80); b.advance(0.6);
}
if (process.env.VERBOSE) console.log('sim t', b.t.toFixed(1), 'wall ms', Date.now() - t0);
