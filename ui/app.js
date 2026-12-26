// ============================================================================
// app.js — the page: loads the atlas data, builds the brain, runs it in real time
// and wires the film, the five tabs and the controls to it.
// Everything runs in this page. The only request is for braindata.json.
// ============================================================================
(function (NS) {
  'use strict';
  const $ = id => document.getElementById(id), clamp = NS.clamp, C = NS.Charts;
  const SAVE_KEY = 'brainsim.v1';
  let data, brain, core, e, sys, mind, mem, view, micro, rec, hist;
  const S = { paused: false, speeds: [1, 4, 0.1], speedI: 0, slowUntil: -1, sel: -1, strong: false, tab: 'talk', acc: 0, steps: 0, frame: 0, lagging: false, kick: 0,
    tonic: new Int8Array(89), lesion: new Uint8Array(89), zlp: new Float32Array(89), alp: new Float32Array(89), A: new Float32Array(89), psdCh: 11, psd: {}, sp: null, micT: 0, thoughtUntil: 0, lastSave: 0, said: new Map() };
  const STRIP = [4, 7, 11], MONT = [0, 4, 5, 7, 13, 10, 11, 12];       // Fz Cz O1 / Fp1 Fz C3 Cz T7 Pz O1 O2
  const MOOD = { calm: '평온함', asleep: '잠듦', pain: '아픔', fear: '겁남', anger: '화남', joy: '기쁨', good: '기분 좋음', sad: '가라앉음', bad: '언짢음', sleepy: '졸림', bored: '심심함' };
  const STAGE = { N1: '얕은 잠 N1', N2: '잠 N2', N3: '깊은 잠 N3', REM: '렘수면' };
  const SENSE = { light: '빛을 비췄습니다', sound: '소리를 들려줬습니다', touch: '오른손을 건드렸습니다', pain: '통증 자극을 줬습니다', reward: '보상을 줬습니다', threat: '위협 자극을 보여줬습니다' };
  const CHIPS = ['안녕', '너는 누구야?', '내 이름은 …', '기린은 뭐가 길어?', '펭귄은 날 수 있어?', '두리안은 과일이야', '두리안은 뭐야?', '토끼는 깡충거려', '기분이 어때?', '지금 무슨 생각 해?'];

  // ---- loading ---------------------------------------------------------------------------------
  async function loadData() {
    const res = await fetch('braindata.json'); if (!res.ok) throw new Error('braindata.json ' + res.status);
    const d = { sub: [], mesh: {} };
    for (const r of await res.json()) { if (r.k === 'sub') d.sub.push(r.v); else if (r.k === 'mesh.L') d.mesh.L = r.v; else if (r.k === 'mesh.R') d.mesh.R = r.v; else d[r.k] = r.v; }
    return d;
  }
  const paint = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  function buildBrain(saved) {
    brain = new NS.Brain(data, { seed: (Math.random() * 1e6) | 0, S0: 0.3 });
    core = brain.core; e = core.e; sys = core.sys; mind = brain.mind; mem = brain.mem;
    const ok = saved ? mind.importState(saved) : false;
    rec = { fs: 200, n: 2400, d: e.elec.map(() => new Float32Array(2400)), names: e.elec, head: 0, count: 0 };
    hist = { t: [], stage: [] }; S.sp = null; S.psd = {}; S.said.clear(); S.tonic.fill(0); S.lesion.fill(0);
    mind.on(onMind);
    return ok;
  }
  async function start(hot) {
    try {
      data = await loadData(); await paint();
      let saved = hot && hot.v === 1 ? hot : null;
      if (!saved) try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (err) { saved = null; }
      buildBrain(saved);
      $('load').textContent = '피질 표면을 그리는 중입니다'; await paint();
      try { view = new NS.BrainView($('gl'), data); } catch (err) { view = { ok: false }; }
      micro = new NS.Micro(7);
      initUI();
      if (view.ok) { view.onPick = r => select(r < 0 ? -1 : r, true); $('load').hidden = true; }
      else { $('load').textContent = '이 기기에서는 3D 그리기(WebGL)를 쓸 수 없습니다. 뇌 그림 없이 대화와 신호만 볼 수 있습니다.'; $('load').style.cssText = 'inset:auto 0 80px 0;background:none;font-size:14px'; }
      const st = mem.stats(), learned = st.n - st.innate;
      note(learned > 0 ? '지난번에 가르쳐 준 것 ' + learned + '가지를 기억하고 있습니다.' : '뇌가 깨어 있습니다. 말을 걸거나, 위의 뇌를 눌러 자극해 보세요.');
      if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => mind.exportState());
      status();
      // if the viewer's header does not show what we put in it, keep the state line on the film instead
      setTimeout(() => { const s = $('st-state'); if (s.getBoundingClientRect().height < 4) { const st = $('st'); st.insertBefore($('st-sub'), st.firstChild); st.insertBefore(s, st.firstChild); st.classList.add('own'); } }, 4000);
      requestAnimationFrame(frame);
    } catch (err) {
      $('load').hidden = false; $('load').textContent = '뇌 데이터를 읽지 못했습니다. 연결을 확인하고 페이지를 새로 고쳐 주세요. (' + (err && err.message || err) + ')';
    }
  }

  // ---- chat --------------------------------------------------------------------------------------
  function scrollLog() { const l = $('log'); l.scrollTop = l.scrollHeight; }
  function add(cls, text) { if (!text) return null; const d = document.createElement('div'); d.className = cls; d.textContent = text; $('log').appendChild(d); while ($('log').children.length > 160) $('log').firstChild.remove(); scrollLog(); return d; }
  const note = text => add('m-note', text);
  function stream(kind, text) {
    const t = $('thought'); t.textContent = text; t.classList.add('on'); S.thoughtUntil = performance.now() + 5200;
    const li = document.createElement('li'), s = document.createElement('small'); s.textContent = kind; li.appendChild(s); li.appendChild(document.createTextNode(text)); const ul = $('stream'); ul.insertBefore(li, ul.firstChild); while (ul.children.length > 40) ul.lastChild.remove();
  }
  function onMind(m) {
    if (m.kind === 'say') {
      let el = S.said.get(m.id);
      if (!el) { el = document.createElement('div'); el.className = 'm-brain' + (m.spontaneous ? ' spont' : ''); el.appendChild(document.createElement('span')); $('log').appendChild(el); S.said.set(m.id, el); }
      el.firstChild.textContent = m.text;
      if (m.done) {
        S.said.delete(m.id); if (m.spontaneous) $('phase').textContent = ''; else save();        // what was just learned is on disk before the next sentence
        if (m.arrest) { const s = document.createElement('small'); s.textContent = '말이 나오지 않았습니다. 하려던 말: ' + (m.intended || ''); el.appendChild(s); }
        else if (m.intended) { const s = document.createElement('small'); s.textContent = '하려던 말: ' + m.intended; el.appendChild(s); }
        const steps = traceLines(m.trace);
        if (steps.length) { const d = document.createElement('details'), su = document.createElement('summary'), ol = document.createElement('ol'); su.textContent = '어떻게 답했나'; d.appendChild(su); for (const x of steps) { const li = document.createElement('li'); li.textContent = x; ol.appendChild(li); } d.appendChild(ol); el.appendChild(d); }
      }
      scrollLog();
    } else if (m.kind === 'note') note(m.text);
    else if (m.kind === 'phase') $('phase').textContent = m.phase === 'listen' ? '듣는 중' : m.phase === 'think' ? '생각하는 중' : m.phase === 'speak' ? '말하는 중' : '';
    else if (m.kind === 'thought') stream('생각', m.text);
    else if (m.kind === 'replay') stream('재생', m.text);
    else if (m.kind === 'dream') stream('꿈', m.text);
    else if (m.kind === 'state') syncButtons();
  }
  // the route an answer took, in plain words: free-text steps from the mind plus its memory operations
  const VIA = { hippocampus: '해마 색인을 거쳐', cortex: '피질 시냅스에서 바로', both: '해마와 피질 양쪽에서', lexicon: '낱말 뜻에 들어 있는 갈래 지식에서', 'working memory': '방금 들은 말을 붙들고 있는 작업 기억에서' };
  function traceLines(tr) {
    if (!tr) return []; const out = (tr.steps || []).filter(Boolean).slice();
    for (const o of tr.ops || []) {
      if (!o) continue; const f = o.f || (o.s ? o : null), txt = f ? NS.Speech.fact(f.s, f.r, f.o) : '';
      if (o.op === 'store') out.push('새 연합을 저장: ' + txt);
      else if (o.op === 'known') out.push('이미 아는 것: ' + txt + ' (낱말 뜻에 들어 있음)');
      else if (o.op === 'word') out.push('새 낱말을 어휘에 등록: ' + o.word + ' (' + (o.pos === 'A' ? '형용사' : '동사') + ')');
      else if (o.op === 'recall') out.push(o.fail || !f ? '기억 회상 실패: 맞는 뉴런 집합이 점화하지 않음' : '기억 회상: ' + txt + ' (' + (VIA[f.via] || '연합 기억에서') + ')');
      else if (o.op === 'verify') out.push('사실 확인: ' + txt + (o.fail ? ' → 맞는 기억 없음' : ''));
    }
    if (tr.latency) out.push('반응까지 ' + tr.latency.toFixed(2) + '초');
    return out;
  }
  function send(text) {
    text = String(text || '').trim(); if (!text || !mind) return;
    add('m-you', text); if (S.paused) setPaused(false); mind.hear(text); $('chips').hidden = true;
  }

  // ---- selection and stimulation -----------------------------------------------------------------
  const isLes = r => r < 68 ? e.lesion[r] < 0.5 : sys.les[r - 68] < 0.5;
  function select(r, fromPick) {
    S.sel = r; if (view.ok) view.setSelected(r);
    $('sel').hidden = r < 0; $('regsel').value = r < 0 ? '' : String(r);
    if (r >= 0) {
      const inf = NS.regionInfo[r]; $('sel-name').textContent = NS.regionLabel(r); $('reg-role').textContent = inf.role + '.';
      if (!fromPick && view.ok) { if (r >= 68 && r < 87 && !view.glass) setGlass(true); if (!view.showsSide(r)) setHemi('B'); }
      micro.setType(inf.key === 'thalamus' ? 'thalamus' : 'cortex');
    } else $('reg-role').textContent = '고른 영역이 없습니다.';
    syncButtons();
  }
  function pulse() {
    const r = S.sel; if (r < 0) return; if (S.paused) setPaused(false);
    if (r < 68) e.tms(r, S.strong ? 0.45 : 0.28); else sys.drive[r - 68] += S.strong ? 0.9 : 0.6;
    S.slowUntil = e.t + 0.32; S.kick = 3;
    const res = mind.stimulated(r, 'pulse', S.strong);
    note(NS.regionLabel(r) + ': 펄스 자극' + (res === null ? '. 병변이라 반응이 없습니다' : sys.asleep ? '. 자는 중입니다' : res.felt ? '' : '. 뇌가 느낌을 보고하지 않았습니다'));
  }
  function setTonic(mode) {
    const r = S.sel; if (r < 0) return; if (S.tonic[r] === mode) mode = 0; S.tonic[r] = mode;
    if (r < 68) sys.stimE[r] = mode > 0 ? (S.strong ? 4e-3 : 1.5e-3) : mode < 0 ? -3e-3 : 0; else sys.tonic[r - 68] = mode > 0 ? (S.strong ? 0.8 : 0.4) : mode < 0 ? -0.5 : 0;
    if (mode > 0) mind.stimulated(r, 'tonic', S.strong);
    note(NS.regionLabel(r) + (mode > 0 ? ': 계속 자극을 켰습니다' : mode < 0 ? ': 억제를 켰습니다' : ': 자극을 껐습니다')); syncButtons();
  }
  function toggleLesion() {
    const r = S.sel; if (r < 0) return; const on = !S.lesion[r]; S.lesion[r] = on ? 1 : 0;
    if (r < 68) e.lesion[r] = on ? 0 : 1; else sys.les[r - 68] = on ? 0 : 1;
    note(NS.regionLabel(r) + (on ? ': 병변을 만들었습니다' : ': 병변을 되돌렸습니다')); syncButtons();
  }
  function resetAll() {
    for (let r = 0; r < 89; r++) { S.tonic[r] = 0; S.lesion[r] = 0; if (r < 68) { sys.stimE[r] = 0; e.lesion[r] = 1; } else { sys.tonic[r - 68] = 0; sys.les[r - 68] = 1; } }
    for (const k of ['caf', 'anes', 'psy', 'gabaA']) { sys[k] = 0; $('d-' + k).value = 0; } for (const k of ['DA', 'HT', 'NE', 'ACh']) { sys.nmMul[k] = 1; $('n-' + k).value = 1; }
    syncDials(); syncButtons(); note('자극, 병변, 약물을 모두 되돌렸습니다.');
  }
  function syncDials() {
    for (const k of ['caf', 'anes', 'psy', 'gabaA']) { const i = $('d-' + k); i.nextElementSibling.textContent = Math.round(i.value * 100) + '%'; }
    for (const k of ['DA', 'HT', 'NE', 'ACh']) { const i = $('n-' + k); i.nextElementSibling.textContent = '×' + (+i.value).toFixed(2); }
  }
  function syncButtons() {
    if (!sys) return; const r = S.sel, has = r >= 0;
    for (const id of ['a-pulse', 'a-tonic', 'a-inhib', 'a-lesion', 'sel-pulse']) $(id).disabled = !has;
    $('a-tonic').setAttribute('aria-pressed', has && S.tonic[r] > 0); $('a-inhib').setAttribute('aria-pressed', has && S.tonic[r] < 0);
    $('a-lesion').setAttribute('aria-pressed', has && !!S.lesion[r]); $('a-lesion').textContent = has && S.lesion[r] ? '병변 되돌리기' : '병변 만들기';
    const on = []; for (let i = 0; i < 89; i++) { if (S.lesion[i]) on.push(NS.regionLabel(i) + ' 병변'); if (S.tonic[i] > 0) on.push(NS.regionLabel(i) + ' 자극'); if (S.tonic[i] < 0) on.push(NS.regionLabel(i) + ' 억제'); }
    $('reg-state').textContent = on.length ? '지금 걸어 둔 것: ' + on.join(', ') : '';
    $('a-sleep').textContent = sys.asleep ? '깨우기' : '재우기'; $('a-eyes').disabled = sys.asleep; $('a-eyes').setAttribute('aria-pressed', !!sys.eyesClosed && !sys.asleep);
  }
  function setGlass(on) { view.glass = on; $('b-glass').setAttribute('aria-pressed', on); }
  function setHemi(h) { view.hemi = h; $('b-hemi').textContent = h === 'B' ? '양쪽' : h === 'L' ? '왼쪽' : '오른쪽'; }
  function setPaused(p) { S.paused = p; $('b-pause').setAttribute('aria-pressed', p); $('b-pause').textContent = p ? '재생' : '멈춤'; }
  function setTab(name) {
    if (!$('p-' + name)) name = 'talk'; S.tab = name;
    for (const b of $('tabs').children) { const on = b.id === 't-' + name; b.setAttribute('aria-selected', on); $(b.getAttribute('aria-controls')).hidden = !on; }
    if (name === 'talk') scrollLog(); else if (name === 'memory' && mem) memory();
  }

  // ---- wiring --------------------------------------------------------------------------------------
  function initUI() {
    // tabs follow the URL hash so a view can be linked
    for (const b of $('tabs').children) b.addEventListener('click', () => { const n = b.id.slice(2); setTab(n); try { history.replaceState(null, '', '#' + n); } catch (err) { location.hash = n; } });
    addEventListener('hashchange', () => setTab(location.hash.slice(1) || 'talk')); setTab(location.hash.slice(1) || 'talk');
    // chat
    $('say').addEventListener('submit', ev => { ev.preventDefault(); send($('msg').value); $('msg').value = ''; });
    for (const c of CHIPS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.addEventListener('click', () => { if (c.endsWith('…')) { $('msg').value = c.slice(0, -1); $('msg').focus(); } else send(c); }); $('chips').appendChild(b); }
    // on phones the keyboard takes half the screen: give the conversation the room while typing
    $('msg').addEventListener('focus', () => { if (innerWidth < 880 && matchMedia('(pointer: coarse)').matches) document.body.classList.add('typing'); });
    if (window.visualViewport) visualViewport.addEventListener('resize', () => { const kb = innerHeight - visualViewport.height > 120; document.body.style.height = kb ? visualViewport.height + 'px' : ''; if (kb) scrollTo(0, 0); });
    // wait before giving the film its room back: a tap on a tab must land before the layout moves under the finger
    $('msg').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('msg')) { document.body.classList.remove('typing'); scrollLog(); } }, 350));
    addEventListener('resize', scrollLog);
    // film controls
    $('b-pause').addEventListener('click', () => setPaused(!S.paused));
    $('b-speed').addEventListener('click', () => { S.speedI = (S.speedI + 1) % S.speeds.length; const v = S.speeds[S.speedI]; $('b-speed').textContent = v === 1 ? '1배' : v > 1 ? v + '배' : '느리게'; });
    $('b-glass').addEventListener('click', () => view.ok && setGlass(!view.glass));
    $('b-inf').addEventListener('click', () => { if (!view.ok) return; view.infTarget = view.infTarget ? 0 : 1; $('b-inf').setAttribute('aria-pressed', !!view.infTarget); });
    $('b-hemi').addEventListener('click', () => view.ok && setHemi(view.hemi === 'B' ? 'L' : view.hemi === 'L' ? 'R' : 'B'));
    $('sel-pulse').addEventListener('click', pulse); $('sel-more').addEventListener('click', () => { setTab('stimulate'); try { history.replaceState(null, '', '#stimulate'); } catch (err) {} });
    // region list
    const sel = $('regsel'); sel.appendChild(new Option('영역을 고르세요', ''));
    for (const [g, name] of NS.regionGroups) { const og = document.createElement('optgroup'); og.label = name; for (const x of NS.regionInfo) if (x.group === g) og.appendChild(new Option(NS.regionLabel(x.r), String(x.r))); sel.appendChild(og); }
    sel.addEventListener('change', () => select(sel.value === '' ? -1 : +sel.value, false));
    $('str-lo').addEventListener('click', () => { S.strong = false; $('str-lo').setAttribute('aria-pressed', true); $('str-hi').setAttribute('aria-pressed', false); });
    $('str-hi').addEventListener('click', () => { S.strong = true; $('str-hi').setAttribute('aria-pressed', true); $('str-lo').setAttribute('aria-pressed', false); });
    $('a-pulse').addEventListener('click', pulse); $('a-tonic').addEventListener('click', () => setTonic(1)); $('a-inhib').addEventListener('click', () => setTonic(-1)); $('a-lesion').addEventListener('click', toggleLesion);
    for (const b of $('senses').children) b.addEventListener('click', () => { if (S.paused) setPaused(false); note(SENSE[b.dataset.sense]); mind.sense(b.dataset.sense); });
    $('a-sleep').addEventListener('click', () => { if (S.paused) setPaused(false); if (sys.asleep) sys.wakeUp('stimulus'); else sys.sleep(); syncButtons(); });
    $('a-eyes').addEventListener('click', () => { sys.eyesClosed = !sys.eyesClosed; note(sys.eyesClosed ? '눈을 감겼습니다. 뒤통수 쪽 알파파를 보세요.' : '눈을 뜨게 했습니다.'); syncButtons(); });
    for (const k of ['caf', 'anes', 'psy', 'gabaA']) $('d-' + k).addEventListener('input', ev => { sys[k] = +ev.target.value; syncDials(); });
    for (const k of ['DA', 'HT', 'NE', 'ACh']) $('n-' + k).addEventListener('input', ev => { sys.nmMul[k] = +ev.target.value; syncDials(); });
    $('a-reset').addEventListener('click', resetAll);
    // signals: pick a channel on the montage, crosshair on the spectrum
    $('c-eeg').addEventListener('click', ev => { const g = S.mont; if (!g) return; const y = ev.clientY - ev.target.getBoundingClientRect().top, k = Math.floor((y - g.top) / g.lh); if (k >= 0 && k < MONT.length) { S.psdCh = MONT[k]; S.psd = {}; S.sp = null; } });
    const ps = $('c-psd'), hov = ev => { S.psd.hover = ev.clientX - ps.getBoundingClientRect().left; S.psd.cx = ev.clientX; S.psd.cy = ev.clientY; };
    ps.addEventListener('pointermove', hov); ps.addEventListener('pointerdown', hov); ps.addEventListener('pointerleave', () => { S.psd.hover = null; $('tip').hidden = true; });
    // memory
    let armed = 0;
    $('a-forget').addEventListener('click', () => {
      if (performance.now() > armed) { armed = performance.now() + 4000; $('a-forget').textContent = '한 번 더 누르면 지웁니다'; setTimeout(() => { $('a-forget').textContent = '배운 것 모두 지우기'; }, 4000); return; }
      armed = 0; try { localStorage.removeItem(SAVE_KEY); } catch (err) {} NS.Lex.forgetLearned(); buildBrain(null); $('chips').hidden = false; $('a-forget').textContent = '배운 것 모두 지우기'; $('carry-text').value = '';
      resetPanels(); memory(); note('배운 것을 모두 지우고 처음 상태로 돌아갔습니다.');
    });
    $('a-save').addEventListener('click', () => { const ok = save(); memory(); $('a-save').textContent = ok ? '저장했습니다' : '저장하지 못했습니다'; setTimeout(() => { $('a-save').textContent = '지금 저장'; }, 2000); });
    $('a-export').addEventListener('click', exportFile);
    $('a-import').addEventListener('click', () => $('f-import').click());
    $('f-import').addEventListener('change', ev => { const file = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!file) return; if (file.size > 2e6) { note('파일이 너무 큽니다. 이 뇌에서 내보낸 파일이 맞는지 확인해 주세요.'); return; } const rd = new FileReader(); rd.onload = () => importText(String(rd.result || '')); rd.onerror = () => note('파일을 읽지 못했습니다.'); rd.readAsText(file); });
    $('a-show').addEventListener('click', () => { $('carry-text').value = exportText(); });
    $('a-copy').addEventListener('click', copyCarry);
    $('a-paste').addEventListener('click', () => { const t = $('carry-text').value.trim(); if (!t) { note('먼저 내보낸 글자를 붙여넣어 주세요.'); return; } if (importText(t)) $('carry-text').value = ''; });
    { const ws = NS.Lex.stats(), fmt = n => n.toLocaleString('ko-KR'); $('ev-words').textContent = '명사 ' + fmt(ws.N) + '개, 동사 ' + fmt(ws.V) + '개, 형용사 ' + fmt(ws.A) + '개로 모두 ' + fmt(ws.N + ws.V + ws.A) + '개'; }
    addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    select(-1); syncDials(); syncButtons();
  }
  // ---- saving: the learned words and facts live in this browser's storage; a file carries them to another device ----
  const SAVE = { at: 0, ok: null };
  let embedded = false; try { embedded = window.self !== window.top; } catch (err) { embedded = true; }
  function save() {
    if (!mind) return false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(mind.exportState())); SAVE.at = Date.now(); SAVE.ok = true; return true; }
    catch (err) { SAVE.ok = false; return false; }               // storage may be unavailable: the brain still runs, it just will not remember across visits
  }
  // what comes from a file or from pasted text is checked field by field before the brain takes it in
  function cleanState(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
    const word = w => typeof w === 'string' && w.length >= 1 && w.length <= 24 && /^[가-힣A-Za-z0-9@ ]+$/.test(w);
    const rel = r => typeof r === 'string' && r.length <= 25 && /^¬?[가-힣A-Za-z0-9@ ]+$/.test(r);
    const num = (x, lo, hi, d) => typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
    const feats = f => { const o = {}; if (f && typeof f === 'object') for (const k of NS.Lex.FEATS) if (typeof f[k] === 'number' && isFinite(f[k])) o[k] = Math.min(1, Math.max(0, f[k])); return o; };
    const out = { v: 1, facts: [], words: [], episodes: [], cs: [], bond: num(raw.bond, -5, 50, 0), askedName: !!raw.askedName, age: num(raw.age, 0, 1e9, 0) };
    if (typeof raw.S === 'number') out.S = num(raw.S, 0, 1, 0.3);
    for (const w of Array.isArray(raw.words) ? raw.words.slice(0, 3000) : []) {
      if (!Array.isArray(w) || !word(w[0])) continue;
      if (w[3] === 'V' || w[3] === 'A') { if (/다$/.test(w[0]) && w[0].length > 1) out.words.push([w[0], feats(w[1]), null, w[3], ['b', 'bo', 'd', 's', 'h', 'reu'].includes(w[4]) ? w[4] : '', word(w[5]) ? w[5] : null]); }
      else out.words.push([w[0], feats(w[1]), word(w[2]) ? w[2] : null]);
    }
    for (const f of Array.isArray(raw.facts) ? raw.facts.slice(0, 1500) : []) if (Array.isArray(f) && word(f[0]) && rel(f[1]) && word(f[2])) out.facts.push([f[0], f[1], f[2], num(f[3], 0, 1, 0.5), num(f[4], 0, 1, 0), num(f[5], 0, 1e6, 1), num(f[6], -1, 1, 0)]);
    for (const ep of Array.isArray(raw.episodes) ? raw.episodes.slice(-25) : []) if (ep && typeof ep === 'object') out.episodes.push({ who: typeof ep.who === 'string' ? ep.who.slice(0, 12) : '', text: typeof ep.text === 'string' ? ep.text.slice(0, 200) : '', emo: num(ep.emo, -1, 1, 0), kind: typeof ep.kind === 'string' ? ep.kind.slice(0, 16) : 'said', str: num(ep.str, 0, 3, 0.5), cid: word(ep.cid) ? ep.cid : undefined });
    for (const c of Array.isArray(raw.cs) ? raw.cs.slice(0, 500) : []) if (Array.isArray(c) && word(c[0]) && typeof c[1] === 'number' && isFinite(c[1])) out.cs.push([c[0], Math.min(1, Math.max(-1, c[1]))]);
    if (raw.rpe && typeof raw.rpe === 'object') out.rpe = { praise: num(raw.rpe.praise, -2, 2, 0.2), insult: num(raw.rpe.insult, -2, 2, -0.1) };
    return out;
  }
  function resetPanels() {
    $('log').textContent = ''; $('stream').textContent = ''; select(-1);
    for (const k of ['caf', 'anes', 'psy', 'gabaA']) $('d-' + k).value = 0; for (const k of ['DA', 'HT', 'NE', 'ACh']) $('n-' + k).value = 1; syncDials(); syncButtons();
  }
  function importText(txt) {
    let st = null; try { st = cleanState(JSON.parse(txt)); } catch (err) { st = null; }
    if (!st) { note('가져오지 못했습니다. 이 뇌에서 내보낸 내용이 아닌 것 같습니다.'); return false; }
    if (!st.facts.length && !st.words.length) { note('가져올 낱말이나 사실이 들어 있지 않습니다. 지금 기억은 그대로 두었습니다.'); return false; }
    const had = mem.stats(), hadLearned = had.n - had.innate > 0 || NS.Lex.stats().learned > 0;
    if (hadLearned) {                                            // nothing already learned is thrown away: the file is added on top
      let ok = false; try { ok = mind.importState(st, true); } catch (err) { ok = false; }
      if (!ok) { note('가져오는 중에 문제가 생겼습니다. 지금 기억은 그대로입니다.'); return false; }
      save(); memory(); note('가져와서 원래 알던 것에 더했습니다. 사실 ' + st.facts.length + '가지, 낱말 ' + st.words.length + '개.'); return true;
    }
    NS.Lex.forgetLearned(); let ok = false; try { ok = buildBrain(st); } catch (err) { ok = false; }
    if (!ok) { NS.Lex.forgetLearned(); buildBrain(null); resetPanels(); memory(); note('가져오는 중에 문제가 생겨서 처음 상태로 돌렸습니다.'); return false; }
    resetPanels(); save(); memory(); status();
    note('가져왔습니다. 사실 ' + st.facts.length + '가지와 낱말 ' + st.words.length + '개를 기억합니다.'); return true;
  }
  function exportText() { return mind ? JSON.stringify(mind.exportState()) : ''; }
  function exportFile() {
    const txt = exportText(); $('carry-text').value = txt;
    if (embedded) { $('carry').open = true; note('이 화면은 다른 페이지 안에 들어 있어서 파일을 내려받을 수 없습니다. 기억 탭 아래의 글자를 복사해 두세요.'); return; }
    try {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
      a.href = url; a.download = 'brain-memory-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      note('배운 것을 파일로 내보냈습니다. 다른 기기에서는 기억 탭의 「파일에서 가져오기」로 불러옵니다.');
    } catch (err) { $('carry').open = true; note('파일을 만들지 못했습니다. 기억 탭 아래의 글자를 복사해 두세요.'); }
  }
  async function copyCarry() {
    const ta = $('carry-text'); if (!ta.value) ta.value = exportText();
    let ok = false; try { await navigator.clipboard.writeText(ta.value); ok = true; } catch (err) { try { ta.focus(); ta.select(); ok = document.execCommand('copy'); } catch (e2) { ok = false; } }
    $('a-copy').textContent = ok ? '복사했습니다' : '직접 길게 눌러 복사하세요'; setTimeout(() => { $('a-copy').textContent = '복사'; }, 2500);
  }
  const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 5 ? '방금' : s < 60 ? s + '초 전' : s < 3600 ? Math.round(s / 60) + '분 전' : Math.round(s / 3600) + '시간 전'; };

  // ---- the loop ----------------------------------------------------------------------------------
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dtReal = Math.min(0.1, (now - (last || now)) / 1000); last = now; S.frame++;
    if (!S.paused) {
      const slow = e.t < S.slowUntil, speed = slow ? Math.min(S.speeds[S.speedI], 0.1) : S.speeds[S.speedI];
      S.acc += dtReal * speed; let n = Math.floor(S.acc / e.dt); S.acc -= n * e.dt; const t0 = performance.now(); S.lagging = false;
      const micOn = S.tab === 'signals', mr = S.sel >= 0 ? S.sel : NS.R.L_pericalcarine;
      for (let i = 0; i < n; i++) {
        core.step(); S.steps++;
        if (S.steps % 10 === 0) { for (let c = 0; c < rec.d.length; c++) rec.d[c][rec.head] = e.eeg(c); rec.head = (rec.head + 1) % rec.n; if (rec.count < rec.n) rec.count++; }
        if (micOn && (S.steps & 1) === 0 && !isLes(mr)) { const z = sys.activity(mr), aw = sys.arousal(); micro.step(clamp(2.2 * z + (mr < 68 ? 6 * sys.act[mr] : 0), -4, 14), 0.55 + 0.45 * aw, sys.asleep ? 1.2 : 0, S.kick > 0 ? 16 : 0); if (S.kick > 0) S.kick--; }
        if (S.steps % 2000 === 0) { hist.t.push(e.t); hist.stage.push(sys.asleep ? sys.stage : 'W'); if (hist.t.length > 1500) { hist.t.shift(); hist.stage.shift(); } }
        if ((i & 31) === 31 && performance.now() - t0 > 11) { S.acc = 0; S.lagging = true; break; }
      }
    }
    // what the film shows: low-passed firing-rate change plus input drive, per region
    const k = 1 - Math.exp(-dtReal / 0.25), k2 = 1 - Math.exp(-dtReal / 0.18), A = S.A;
    for (let r = 0; r < 89; r++) {
      S.zlp[r] += k * (sys.activity(r) - S.zlp[r]);
      if (r < 68) { S.alp[r] += k2 * (sys.act[r] - S.alp[r]); A[r] = isLes(r) ? -9 : clamp(Math.tanh(S.zlp[r] / 0.8) + 0.95 * S.alp[r], -1, 1); }
      else A[r] = isLes(r) ? -9 : Math.tanh(S.zlp[r] / 1.5);
    }
    if (view.ok) { view.lift = $('strip').clientHeight / Math.max(1, $('gl').clientHeight) * 0.8; view.setActivity(A); view.render(now / 1000); }
    C.strip($('strip'), rec, STRIP);
    if (S.thoughtUntil && now > S.thoughtUntil) { $('thought').classList.remove('on'); S.thoughtUntil = 0; }
    if (S.frame % 30 === 0) status();
    if (S.tab === 'signals') signals(); else if (S.tab === 'memory' && S.frame % 45 === 0) memory();
    if (now - S.lastSave > 15000) { S.lastSave = now; save(); }
  }
  function status() {
    const an = sys.anesEff(), ar = sys.arousal();
    $('st-state').textContent = an > 0.45 && ar < 0.3 ? '마취됨' : sys.asleep ? (STAGE[sys.stage] || '잠듦') : ar < 0.45 ? '몽롱함' : sys.eyesClosed ? '눈 감고 깨어 있음' : '깨어 있음';
    const sp = C.spectrum(rec, 11), slow = e.t < S.slowUntil;
    let sub = sp ? 'O1 ' + (sp.band[0] >= 0.5 ? '델타파 우세' : sp.clear ? sp.peak.toFixed(1) + ' Hz 리듬' : '뚜렷한 리듬 없음') + ', ' + Math.round(sp.rms) + ' µV' : '';
    if (S.paused) sub = '멈춤'; else if (slow) sub = '자극 직후를 느린 화면으로 보는 중'; else if (S.lagging) sub += ', 실시간보다 느림';
    $('st-sub').textContent = sub; syncButtons();
  }
  function bars(el, rows) {     // rows: [label, fraction 0..1, text, markFraction?]
    if (el.children.length !== rows.length * 3) { el.textContent = ''; for (const r of rows) { const a = document.createElement('span'), t = document.createElement('div'), o = document.createElement('output'); a.textContent = r[0]; t.className = 'track'; t.innerHTML = '<div class="fill"></div>' + (r[3] != null ? '<div class="mark"></div>' : ''); el.append(a, t, o); } }
    rows.forEach((r, i) => { const t = el.children[i * 3 + 1]; t.firstChild.style.width = (clamp(r[1], 0, 1) * 100).toFixed(1) + '%'; if (r[3] != null) t.lastChild.style.left = (r[3] * 100) + '%'; el.children[i * 3 + 2].textContent = r[2]; });
  }
  function signals() {
    if (S.frame % 3 === 0) S.mont = C.montage($('c-eeg'), rec, MONT, S.psdCh);
    if (S.frame % 15 === 0 || !S.sp) S.sp = C.spectrum(rec, S.psdCh);
    if (S.frame % 3 === 1) {
      $('psd-title').textContent = '스펙트럼 (' + rec.names[S.psdCh] + ')'; C.psd($('c-psd'), S.sp, S.psd);
      const tip = $('tip'); if (S.psd.tip && S.psd.hover != null) { tip.hidden = false; tip.textContent = S.psd.tip; tip.style.left = Math.min(innerWidth - 130, S.psd.cx + 12) + 'px'; tip.style.top = (S.psd.cy - 34) + 'px'; } else tip.hidden = true;
    }
    if (S.frame % 15 === 2) {
      if (S.sp) bars($('bands'), C.BANDS.map((b, i) => [b[0] + ' ' + b[1] + '–' + b[2], S.sp.band[i], Math.round(S.sp.band[i] * 100) + '%']));
      bars($('nms'), [['도파민', sys.nm.DA / 2, sys.nm.DA.toFixed(2), 0.5], ['세로토닌', sys.nm.HT / 2, sys.nm.HT.toFixed(2), 0.5], ['노르아드레날린', sys.nm.NE / 2, sys.nm.NE.toFixed(2), 0.5], ['아세틸콜린', sys.nm.ACh / 2, sys.nm.ACh.toFixed(2), 0.5]]);
      const a = mind.readAffect(), d = $('aff-dot'); d.style.left = (50 + 46 * clamp(a.val, -1, 1)) + '%'; d.style.top = (94 - 88 * clamp(a.aro, 0, 1)) + '%';
      $('aff-label').textContent = MOOD[a.label] || a.label; $('aff-why').textContent = '쾌·불쾌 ' + (a.val >= 0 ? '+' : '') + a.val.toFixed(2) + ', 각성 ' + a.aro.toFixed(2) + '. 측좌핵, 편도체, 섬엽, 전대상피질 활동과 조절물질 수준에서 읽어 낸 값입니다.';
      C.hypnogram($('c-hyp'), hist);
      const mr = S.sel >= 0 ? S.sel : NS.R.L_pericalcarine; $('ras-title').textContent = '뉴런 400개로 보기: ' + NS.regionLabel(mr);
      $('ras-rate').textContent = isLes(mr) ? '병변: 활동 없음' : '평균 ' + micro.rateE.toFixed(1) + ' Hz, ' + micro.rateI.toFixed(1) + ' Hz';
      if ($('sig-table').parentElement.open) table();
    }
    C.raster($('c-ras'), micro);
  }
  function table() {
    let h = '<table><tr><th>채널</th><th>진폭 µV</th><th>우세 Hz</th>' + C.BANDS.map(b => '<th>' + b[0] + '</th>').join('') + '</tr>';
    for (const c of MONT) { const sp = C.spectrum(rec, c); if (!sp) continue; h += '<tr><td>' + rec.names[c] + '</td><td>' + sp.rms.toFixed(1) + '</td><td>' + (sp.clear ? sp.peak.toFixed(1) : '–') + '</td>' + sp.band.map(b => '<td>' + Math.round(b * 100) + '%</td>').join('') + '</tr>'; }
    $('sig-table').innerHTML = h + '</table>';
  }
  function memory() {
    const st = mem.stats(), el = $('mem-stats');
    el.innerHTML = '<div><b>' + st.innate + '</b><span>처음부터 아는 것</span></div><div><b>' + st.hippocampal + '</b><span>새로 배워 해마에</span></div><div><b>' + st.consolidated + '</b><span>피질로 옮겨짐</span></div>';
    const fs = Array.from(mem.facts.values()).filter(f => f.src !== 'innate').slice(-30).reverse(), ul = $('facts'); ul.textContent = '';
    if (!fs.length) { const li = document.createElement('li'); li.style.display = 'block'; li.className = 'quiet'; li.textContent = '아직 새로 배운 것이 없습니다. 대화 탭에서 「두리안은 과일이야」처럼 알려 주세요.'; ul.appendChild(li); }
    for (const f of fs) { const li = document.createElement('li'), a = document.createElement('div'), b = document.createElement('div'); a.className = 'f'; a.textContent = NS.Speech.fact(f.s, f.r, f.o); b.className = 'hc'; b.innerHTML = '<span>해마</span><i style="width:' + Math.round(clamp(f.h, 0, 1) * 100) + '%"></i><span>피질</span><i style="width:' + Math.round(clamp(f.c, 0, 1) * 100) + '%"></i>'; li.append(a, b); ul.appendChild(li); }
    // words: what the lexicon holds, and what was taught in conversation (with the forms the rules give a new verb or adjective)
    const L = NS.Lex, K = NS.K, ws = L.stats(), fmt = n => n.toLocaleString('ko-KR');
    $('word-stats').innerHTML = '<div><b>' + fmt(ws.N + ws.V + ws.A) + '</b><span>처음부터 아는 낱말</span></div><div><b>' + fmt(ws.learned) + '</b><span>새로 배운 낱말</span></div><div><b>' + fmt(ws.forms) + '</b><span>알아듣는 낱말 꼴</span></div>';
    $('word-note').textContent = '명사 ' + fmt(ws.N) + ' · 동사 ' + fmt(ws.V) + ' · 형용사 ' + fmt(ws.A) + '. 부사 ' + ws.ADV + '개와 조사·대명사 같은 기능어 ' + ws.func + '개는 따로 셉니다. 「먹어, 먹었어, 먹는」 같은 꼴은 외운 것이 아니라 활용 규칙으로 만듭니다.';
    const wl = $('words'); wl.textContent = ''; const CLS = { b: 'ㅂ 불규칙', bo: 'ㅂ 불규칙', d: 'ㄷ 불규칙', s: 'ㅅ 불규칙', h: 'ㅎ 불규칙', reu: '르 불규칙' };
    const taught = Array.from(L.concepts.values()).filter(c => c.learned && !c.derived && c.cid.indexOf(' ') < 0).slice(-40).reverse();
    if (!taught.length) { const li = document.createElement('li'); li.className = 'quiet'; li.textContent = '아직 새로 배운 낱말이 없습니다. 「토끼는 깡충거려」처럼 모르는 동사를 써 보세요. 기본형을 스스로 찾아냅니다.'; wl.appendChild(li); }
    for (const c of taught) {
      const li = document.createElement('li'), b = document.createElement('b'), sm = document.createElement('small'); b.textContent = c.cid;
      if (c.stem != null) { let fm = []; try { fm = [K.inf(c.stem, c.cls), K.past(c.stem, c.cls) + '어', K.adnom(c.stem, c.cls, c.pos)]; } catch (err) { fm = []; } sm.textContent = (c.pos === 'A' ? '형용사' : '동사') + (c.cls ? ' · ' + CLS[c.cls] : '') + (fm.length ? ' · ' + fm.join(', ') : ''); }
      else sm.textContent = '명사' + (c.parent ? ' · ' + c.parent + '의 한 가지' : '');
      li.append(b, sm); wl.appendChild(li);
    }
    const ss = $('save-state'); ss.className = 'quiet' + (SAVE.ok === false ? ' bad' : '');
    ss.textContent = SAVE.ok === false ? '이 브라우저가 저장소를 막아 두어서 자동 저장이 안 됩니다. 창을 닫기 전에 아래에서 내보내 주세요.' : '배운 낱말과 사실은 이 기기의 브라우저에 자동으로 저장되고, 다시 열면 이어집니다.' + (SAVE.at ? ' 마지막 저장: ' + ago(SAVE.at) + '.' : '');
    const la = mem.lastActive; C.assembly($('asm'), la);
    $('asm-cap').textContent = la.fact ? '가장 최근에 떠올린 사실: ' + NS.Speech.fact(la.fact[0], la.fact[1], la.fact[2]) + '. 역할 영역마다 512개 가운데 14개 뉴런이 켜졌고, 해마 색인 뉴런 ' + la.H.length + '개와 피질 쪽 ' + la.C.length + '개가 함께 점화했습니다.' : '낱말 하나는 512개 가운데 14개 뉴런의 조합으로 저장됩니다. 무언가를 물어보면 여기에 켜진 집합이 보입니다.';
  }

  NS.app = { S, brain: () => brain, view: () => view };      // handle for debugging from the console
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start(window.claude && window.claude.hot && window.claude.hot.data || {});
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
