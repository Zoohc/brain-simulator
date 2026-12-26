// ============================================================================
// parse.js — Korean tokenizer (dictionary-driven dynamic programming over each
// eojeol) and a shallow case-frame parser (particles -> roles; head-final predicate).
// Purely rule-based: no language model.
// ============================================================================
(function (NS) {
  'use strict';
  const K = NS.K, L = NS.Lex;
  const AUX1 = new Set(['봐', '줘', '돼', '해', '자', '가', '와', '줄래', '볼래', '할래', '봐라', '줘라']);
  const isHangul = s => /^[가-힣]+$/.test(s);
  const BOUND = new Set(); for (const c of L.concepts.values()) if (c.bound) BOUND.add(c.cid);
  // particle allomorphs agree with the sound before them: 책+은 / 사과+는, 책+이야 / 사과+야
  const NEED_B = new Set(['은', '이', '을', '과', '으로', '이랑', '이나', '아', '이란', '이라는', '이라고']);
  const NEED_V = new Set(['는', '가', '를', '와', '로', '랑', '나', '야', '란', '라는', '라고']);
  const endsRieul = w => { const d = K.dec(w[w.length - 1]); return K.JONG[d[2]] === 'ㄹ'; };
  function agree(prev, s, isCop) {
    const w = prev.s, lastCh = w[w.length - 1]; if (!K.isSyl(lastCh)) return 0;
    if (prev.pos === 'PRON') { if (/^(내|네|제|니)$/.test(w)) return 3; if (s === '가' && /^(나|너|저)$/.test(w)) return 3; }   // 내가 / 네가 / 제가 are listed whole
    const b = K.hasBatchim(w);
    if (isCop) return b ? (/^[이입인일임]/.test(s) ? 0 : 1.2) : (/^(이야|이에요|이니|이냐|이지|이네|이구나|이잖아|이거든|이죠|이래|이라서|이니까|이고)$/.test(s) ? 1.2 : 0);   // 책야 ✗ 책이야 ✓ / 사과이야 ✗ 사과야 ✓ (사과이다, 사과입니다 are fine)
    if (b && NEED_V.has(s)) return s === '로' && endsRieul(w) ? 0 : 1.2;
    if (!b && NEED_B.has(s)) return 1.2;                         // a wrong allomorph is still read as a particle if nothing fits better
    return 0;
  }
  let CTX = null;                                                // context of the eojeol being segmented
  // argument patterns that homographic verbs prefer (used only to choose between readings of one and the same form)
  const SEL = {
    펴다: c => c.obj ? 1 : -1, 피다: c => c.obj ? -1 : 1,
    걸다: c => c.obj && !c.objSpa ? 1 : -1, 걷다: c => c.obj && !c.objSpa ? -1 : 1,     // 길을 걸어 is walking, 옷을 걸어 is hanging
    들다: c => c.obj && !c.objAud ? 1 : -1, 듣다: c => c.obj && !c.objAud ? -1 : 1,
    물다: c => c.subjAni && !c.dat ? 1 : -1, 묻다: c => c.subjAni && !c.dat ? -1 : 1,
    사다: c => c.obj && !c.loc ? 1 : -1, 살다: c => c.obj && !c.loc ? -1 : 1,
  };
  const POSN = new Set(['위', '아래', '밑', '안', '속', '밖', '바깥', '앞', '뒤', '옆', '곁', '사이', '가운데', '근처', '주변', '맞은편', '건너편', '꼭대기', '한가운데', '왼쪽', '오른쪽', '앞쪽', '뒤쪽', '위쪽', '아래쪽', '안쪽', '바깥쪽']);
  const CNT_SURE = ['살', '개', '명', '마리', '번', '시', '분', '초', '년', '월', '권', '잔', '대', '층', '원'];
  const DEPN = new Set(['것', '거', '게', '걸', '건', '수', '줄', '때', '중', '적', '데', '동안', '뿐', '만큼', '대로', '척', '듯', '뒤', '후', '다음', '채', '바', '탓', '덕분', '사이', '사람', '분']);

  // ---- candidate tokens for a substring ------------------------------------------
  function candidates(sub, atStart, atEnd, ctx) {
    const out = [];
    const lex = L.lookup(sub);
    if (lex) for (const r of lex) {
      if (BOUND.has(r.cid)) {                                    // "냄새가 나": 나다 is only read as a verb right after its subject
        if (!atStart || !ctx || !(ctx.prevSub || ctx.prevBare)) continue;
        if (ctx.subFlies && lex.some(x => x.cid === '날다')) continue;        // "새가 난다" is 날다; "냄새가 난다" is 나다
        out.push({ s: sub, pos: r.pos, cid: r.cid, f: r.f || {}, cls: 'V', bonus: ctx.prevSub ? -1.2 : 0 });
      } else out.push({ s: sub, pos: r.pos, cid: r.cid, f: r.f || {}, cls: r.pos === 'N' ? 'N' : 'V' });
    }
    if (L.PRON[sub] && atStart && (atEnd || !L.PRON[sub].includes('+'))) out.push({ s: sub, pos: 'PRON', ref: L.PRON[sub], cls: 'N' });
    if (L.QWORD[sub]) out.push({ s: sub, pos: 'Q', q: L.QWORD[sub], cls: 'N' });
    if (L.ADV[sub] && (atStart || sub.length > 1)) out.push({ s: sub, pos: 'ADV', adv: L.ADV[sub], cls: 'A' });
    if (L.DET[sub] && atStart && atEnd) out.push({ s: sub, pos: 'DET', det: L.DET[sub], cls: 'A' });
    if (L.INTJ[sub] && atStart && atEnd) out.push({ s: sub, pos: 'INTJ', intj: L.INTJ[sub], cls: 'A', late: !(ctx && ctx.intjOK) });
    if (L.JOSA[sub] && !atStart) out.push({ s: sub, pos: 'J', role: L.JOSA[sub], cls: 'J' });
    if (L.COPULA[sub] && !atStart) out.push({ s: sub, pos: 'COP', f: L.COPULA[sub], cls: 'C' });
    if (L.NATIVE_NUM[sub] != null && atStart) out.push({ s: sub, pos: 'NUM', num: L.NATIVE_NUM[sub], cls: 'N' });
    if (L.COUNTERS.includes(sub) && (!atStart || (ctx && ctx.afterNum))) out.push({ s: sub, pos: 'CNT', cls: 'N', lead: atStart });
    return out;
  }
  function cost(tok, prev, atEnd, nTokSoFar) {
    const n = tok.s.length;
    switch (tok.pos) {
      case 'N': { let c = n >= 2 ? 0.8 - 0.05 * n : 1.6; if (prev && prev.pos === 'PRON') c += 0.6; if (prev && prev.pos === 'N') c += (n === 1 && prev.s.length === 1) ? 2.2 : 0.8; if (prev && prev.cls === 'V') c += 3; if (prev && (prev.pos === 'J' || prev.pos === 'COP')) c += 4; return c; }
      case 'V': case 'A': {
        let c = n >= 2 ? 1.0 - 0.04 * n : 1.5; if (tok.f && tok.f.a) c += 0.15; if (tok.f && tok.f.aux) c -= 0.1;
        if (n === 1 && !atEnd) c += 3;
        if (n === 1 && prev && !AUX1.has(tok.s)) c += 2.5;
        if (prev && (prev.pos === 'J' || prev.pos === 'COP')) c += 4;
        if (prev && prev.pos === 'UNK' && tok.cid !== '하다') c += 2.5;       // an unknown noun glued to a verb is rare: 라마+는, not 라+마는
        if (tok.f && tok.f.dict && prev) c += 1;
        if (tok.f && (tok.f.c === 'even' || tok.f.c === 'must')) c += 0.2;      // 노래+도 / 노래+야 (the song) before 노랗다 + 도 / 야
        if (tok.f && tok.f.rare) c += 0.1;                                    // the -나 question ending is rare: 신나 is 신나다, not 신다
        if (tok.f && tok.f.a && atEnd && CTX && CTX.final) c += 0.3;         // an adnominal form does not normally end a sentence
        if (tok.bonus) c += tok.bonus;
        return c;
      }
      case 'PRON': return (prev ? 3 : 0.5) + (n === 1 && !atEnd ? 0.1 : 0);
      case 'Q': return prev ? 2.5 : 0.6;
      case 'ADV': return (prev ? 1.6 : 0.8) - 0.03 * n;
      case 'DET': return 0.9;
      case 'INTJ': return (tok.late ? 4 : 0.7) - 0.04 * n;
      case 'NUM': return 0.9;
      case 'CNT': return (prev && (prev.pos === 'NUM' || prev.pos === 'Q')) || tok.lead ? 0.3 : 5;
      case 'J': {
        if (!prev) return 99;
        if (tok.role === 'POL') return atEnd ? 0.2 : 9;
        if (tok.s === '고') return prev.cls === 'V' && atEnd ? 0.5 : 9;
        if (prev.cls === 'N') return 0.3 - 0.03 * n + ((tok.role === 'VOC' || tok.role === 'OR') ? 0.25 : 0) + (/^(이라는|라는|이란|란)$/.test(tok.s) ? 2.0 : 0) + agree(prev, tok.s, false) + (tok.role === 'AND' && atEnd && CTX && CTX.final ? 1.0 : 0);
        if (prev.pos === 'J') return /^(TOP|SUB|OBJ|ALSO|VOC|GEN|POL|OR)$/.test(prev.role) ? 9 : 0.6;   // 에서+는 stacks, 도+는 or 야+는 do not
        if (prev.cls === 'V' && prev.f && (prev.f.n || prev.f.dict)) return 0.4;       // 먹기+는, and a quoted dictionary form: 먹다+는
        if (prev.cls === 'V' && (tok.s === '도' || tok.s === '만' || tok.s === '는' || tok.s === '까지')) return 1.2;
        return 9;
      }
      case 'COP': return prev && prev.cls === 'N' ? 0.36 - 0.02 * n + agree(prev, tok.s, true) : 9;
      case 'UNK': return 2.0 + 0.9 * n + (prev && prev.pos === 'UNK' ? 50 : 0) + (prev && (prev.pos === 'J' || prev.pos === 'COP') ? 8 : prev && prev.cls !== 'A' && prev.pos !== 'UNK' ? 1.5 : 0);
    }
    return 9;
  }
  // segment one eojeol (space-delimited chunk) into morpheme tokens
  function segment(w, ctx) {
    const n = w.length; CTX = ctx || null;
    if (L.QFUSED[w]) { const [a, b] = L.QFUSED[w]; return [{ s: a, pos: 'Q', q: L.QWORD[a], cls: 'N' }, { s: b, pos: 'COP', f: L.COPULA[b] || {}, cls: 'C' }]; }
    // Viterbi over (position, kind of the last token): the cost of a token depends on what precedes it, so the
    // cheapest analysis of a prefix is not always the right one to extend ("망고" + "는", not "망" + "고는").
    const best = Array.from({ length: n + 1 }, () => new Map()); best[0].set('^', { c: 0, toks: [] });
    const kind = t => t.pos + '|' + t.cls + '|' + (t.f && t.f.n ? 1 : 0) + '|' + (t.s.length === 1 ? 1 : 0) + '|' + (t.pos === 'J' ? t.role : '');
    for (let i = 1; i <= n; i++) {
      for (let j = Math.max(0, i - 10); j < i; j++) {
        if (!best[j].size) continue;
        const sub = w.slice(j, i), cands = candidates(sub, j === 0, i === n, ctx);
        if (isHangul(sub) || /^[a-zA-Z가-힣]+$/.test(sub)) cands.push({ s: sub, pos: 'UNK', cls: 'N' });
        for (const pre of best[j].values()) {
          const prev = pre.toks[pre.toks.length - 1] || null;
          for (const t of cands) {
            const c = pre.c + cost(t, prev, i === n, pre.toks.length), k = kind(t), cur = best[i].get(k);
            if (!cur || c < cur.c - 1e-9) best[i].set(k, { c, toks: pre.toks.concat([t]) });
          }
        }
      }
    }
    let win = null; for (const v of best[n].values()) if (!win || v.c < win.c - 1e-9) win = v;
    return win ? win.toks : [{ s: w, pos: 'UNK', cls: 'N' }];
  }
  // sino-korean number words, e.g. 삼십 -> 30
  function sinoNumber(s) {
    let total = 0, cur = 0, ok = false;
    for (const ch of s) {
      if (L.SINO[ch] != null) { cur = L.SINO[ch]; ok = true; }
      else if (ch === '십') { total += (cur || 1) * 10; cur = 0; ok = true; } else if (ch === '백') { total += (cur || 1) * 100; cur = 0; ok = true; } else if (ch === '천') { total += (cur || 1) * 1000; cur = 0; ok = true; }
      else return null;
    }
    return ok ? total + cur : null;
  }
  function tokenize(text) {
    let t = String(text).normalize('NFC').replace(/[“”"'`’‘]/g, '').replace(/[，、]/g, ',').trim();
    const meta = { q: /\?|？/.test(t), excl: /!|！/.test(t), laugh: /ㅋ{2,}|ㅎ{2,}|하하+|히히+|호호+|크크+/.test(t), cry: /ㅠ+|ㅜ{2,}|흑흑|엉엉/.test(t), trail: /\.\.\.|…|~$/.test(t) };
    t = t.replace(/ㅋ+|ㅎ{2,}|ㅠ+|ㅜ{2,}/g, ' ').replace(/[?？!！.,…~;:()\[\]{}<>\/\\^*_=|@#$%&]/g, ' ').replace(/\s+/g, ' ').trim();
    const eojeols = t ? t.split(' ') : [];
    const toks = [];
    eojeols.forEach((w, ei) => {
      let segs;
      const m = w.match(/^(\d+(?:\.\d+)?)(.*)$/);
      if (m) { segs = [{ s: m[1], pos: 'NUM', num: parseFloat(m[1]), cls: 'N' }]; if (m[2]) { const rest = segment('\u0001' + m[2]).filter(x => x.s !== '\u0001'); segs = segs.concat(restAfterNum(m[2])); } }
      else {
        const sm = w.match(/^([영공일이삼사오육칠팔구십백천]+)(살|개|명|마리|번|시|분|년|월|원)(.*)$/);
        const sn = sm ? sinoNumber(sm[1]) : null;
        const nounFirst = sm && (() => { for (let k = sm[1].length + sm[2].length; k <= Math.min(w.length, 6); k++) if ((L.lookup(w.slice(0, k)) || []).some(r => r.pos === 'N')) return true; return false; })();   // 공원, 영원, 이번주 are words, not 0원 / 2번
        if (sn != null && sm[1].length >= 1 && !(L.lookup(w)) && !nounFirst) segs = [{ s: sm[1], pos: 'NUM', num: sn, cls: 'N' }, { s: sm[2], pos: 'CNT', cls: 'N' }].concat(sm[3] ? restAfterNum(sm[3]) : []);
        else {
          const lastTok = toks[toks.length - 1], prev2 = toks[toks.length - 2];
          segs = segment(w, { intjOK: toks.every(x => x.pos === 'INTJ'), afterNum: !!lastTok && (lastTok.pos === 'NUM' || (lastTok.pos === 'Q' && lastTok.q === 'howmany')), final: ei === eojeols.length - 1,
            prevSub: !!lastTok && lastTok.pos === 'J' && lastTok.role === 'SUB' && !!prev2 && prev2.e === lastTok.e && (prev2.pos === 'N' || prev2.pos === 'UNK'),
            prevBare: !!lastTok && (lastTok.pos === 'N' || lastTok.pos === 'UNK') && (!prev2 || prev2.e !== lastTok.e),
            subFlies: (() => { const st = lastTok && lastTok.pos === 'J' ? prev2 : lastTok, c = st && st.cid ? L.concepts.get(st.cid) : null; return !!c && c.pos === 'N' && ((c.f.ani || 0) >= 0.3 || c.cat === 'vehicle'); })() });
        }
      }
      { const nx = eojeols[ei + 1];
        // "두 개", "스무 살", "한 번": a native numeral right before a counter is a number, not a determiner or a pronoun
        if (nx && L.NATIVE_NUM[w] != null && CNT_SURE.some(c => nx === c || (nx.startsWith(c) && (L.JOSA[nx.slice(c.length)] || L.COPULA[nx.slice(c.length)] != null)))) segs = [{ s: w, pos: 'NUM', num: L.NATIVE_NUM[w], cls: 'N' }];
        // "화가 나": before a verb that needs a subject (나다), X+이/가 is read as noun + subject particle, not as another word (화가 = painter)
        if (nx && w.length >= 2 && /[이가]$/.test(w) && (L.lookup(nx) || []).some(r => BOUND.has(r.cid))) {
          const stem = w.slice(0, -1), nrec = (L.lookup(stem) || []).find(r => r.pos === 'N');
          if (nrec && K.hasBatchim(stem) === (w.slice(-1) === '이')) segs = [{ s: stem, pos: 'N', cid: nrec.cid, f: {}, cls: 'N' }, { s: w.slice(-1), pos: 'J', role: 'SUB', cls: 'J' }];
        }
        // "날 수 있어": a dependent noun (수, 것, 때 …) must have a modifier before it, so 날 is 날다, not 나를
        if (nx && !(segs.length === 1 && segs[0].f && segs[0].f.a) && !(segs[0].pos === 'PRON' && (/TOP/.test(segs[0].ref) || (segs[1] && segs[1].role === 'TOP')))) {
          const dep = /^(것|거|때|적|줄|데|뿐)(이|가|은|는|을|를|도|만|에|에는|까지|마다|이야|야|이다|다)?$/.test(nx) || /^(게|걸|건|거야|거예요|겁니다)$/.test(nx) || (/^수(가|는|도|만)?$/.test(nx) && (L.lookup(eojeols[ei + 2] || '') || []).some(r => r.cid === '있다' || r.cid === '없다'));
          if (dep) { const adn = (L.lookup(w) || []).find(r => (r.pos === 'V' || r.pos === 'A') && r.f && r.f.a); if (adn) segs = [{ s: w, pos: adn.pos, cid: adn.cid, f: adn.f || {}, cls: 'V' }]; }
        } }
      // "사과가 나는 좋아": 나는 / 난 / 날 after a subject is the verb 나다 only as a modifier, i.e. when a noun follows
      if (segs.length === 1 && BOUND.has(segs[0].cid) && segs[0].f && segs[0].f.a && L.PRON[w.replace(/는$/, '')]) {
        const nx = eojeols[ei + 1]; let nominal = false;
        if (nx) { const keep = CTX, sg = segment(nx, {}); CTX = keep; nominal = sg.length && ['N', 'UNK', 'NUM'].includes(sg[0].pos); }
        if (!nominal) segs = segment(w, { final: ei === eojeols.length - 1 });
      }
      // Topic or modifier?  A noun + 은/는 can look like an adnominal predicate form (낮+은 / 낮다 -> 낮은, 물+은 / 묻다 -> 물은).
      // A modifier needs a noun after it.  In the middle of a sentence that decides it; at the very start a topic is
      // the usual reading, unless a dependent noun follows (하는 것, 먹은 뒤) or the next phrase is itself the topic.
      if (/[은는]$/.test(w) && w.length >= 2 && segs.length <= 2) {
        const stem = w.slice(0, -1), jo = w.slice(-1), nrec = (L.lookup(stem) || []).find(r => r.pos === 'N');
        const adn = (L.lookup(w) || []).find(r => (r.pos === 'V' || r.pos === 'A') && r.f && r.f.a && !BOUND.has(r.cid));
        const isAdn = segs.length === 1 && (segs[0].pos === 'A' || segs[0].pos === 'V') && !!segs[0].f && !!segs[0].f.a && !BOUND.has(segs[0].cid);
        const isTop = segs.length === 2 && segs[0].pos === 'N' && segs[1].pos === 'J' && segs[1].role === 'TOP';
        if (nrec && adn && (isAdn || isTop) && K.hasBatchim(stem) === (jo === '은')) {
          const nx = eojeols[ei + 1]; let modifier = false;
          if (nx) { const keep = CTX, sg = segment(nx, {}); CTX = keep; if (sg.length && ['N', 'UNK', 'PRON', 'NUM', 'Q'].includes(sg[0].pos)) modifier = ei > 0 ? true : (DEPN.has(sg[0].s) || sg.some(x => x.pos === 'J' && x.role === 'TOP')); }
          if (modifier && !isAdn) segs = [{ s: w, pos: adn.pos, cid: adn.cid, f: adn.f || {}, cls: 'V' }];
          else if (!modifier && !isTop) segs = [{ s: stem, pos: 'N', cid: nrec.cid, f: {}, cls: 'N' }, { s: jo, pos: 'J', role: 'TOP', cls: 'J' }];
        }
      }
      // Object or modifier?  물+을 / 입+을 can look like a future adnominal (묻다 -> 물을, 입다 -> 입을): that reading needs a
      // dependent noun right after it (물을 것, 입을 때); otherwise it is noun + object particle.
      if (/을$/.test(w) && w.length >= 2 && segs.length === 1 && (segs[0].pos === 'A' || segs[0].pos === 'V') && segs[0].f && segs[0].f.a) {
        const stem = w.slice(0, -1), nrec = (L.lookup(stem) || []).find(r => r.pos === 'N'), nx = eojeols[ei + 1];
        const dep = nx && (/^(것|거|때|적|줄|데|뿐|수|사람|분)/.test(nx) || /^(게|걸|건|거야|거예요|겁니다)$/.test(nx));
        if (nrec && K.hasBatchim(stem) && !dep) segs = [{ s: stem, pos: 'N', cid: nrec.cid, f: {}, cls: 'N' }, { s: '을', pos: 'J', role: 'OBJ', cls: 'J' }];
      }
      // an unknown reduplicated word with no particle is a sound-symbolic adverb (깡충깡충, 반짝반짝): no dictionary needed
      if (segs.length === 1 && segs[0].pos === 'UNK' && ei < eojeols.length - 1 && w.length >= 4 && w.length % 2 === 0 && w.slice(0, w.length / 2) === w.slice(w.length / 2)) segs = [{ s: w, pos: 'ADV', adv: 'mimetic', cls: 'A' }];
      segs.forEach((s, k) => { s.e = ei; s.last = k === segs.length - 1; toks.push(s); });
    });
    return { toks, meta, eojeols };
  }
  function restAfterNum(rest) {                                // what follows a number inside an eojeol: counter, particles, copula
    const out = []; let r = rest;
    for (const c of L.COUNTERS) if (r.startsWith(c)) { out.push({ s: c, pos: 'CNT', cls: 'N' }); r = r.slice(c.length); break; }
    while (r) {
      let hit = null;
      for (let len = Math.min(4, r.length); len >= 1 && !hit; len--) { const sub = r.slice(0, len); if (L.COPULA[sub] && len === r.length) hit = { s: sub, pos: 'COP', f: L.COPULA[sub], cls: 'C' }; else if (L.JOSA[sub]) hit = { s: sub, pos: 'J', role: L.JOSA[sub], cls: 'J' }; }
      if (!hit) { out.push({ s: r, pos: 'UNK', cls: 'N' }); break; }
      out.push(hit); r = r.slice(hit.s.length);
    }
    return out;
  }

  // ---- shallow parse -----------------------------------------------------------------
  const ROLE_OF_REF = { TOP: 'TOP', SUB: 'SUB', OBJ: 'OBJ', GEN: 'GEN', ADN: 'ADN' };
  function parse(text) {
    const { toks, meta, eojeols } = tokenize(text);
    // a time noun standing alone in its eojeol (no particle) works as an adverb, not as an argument: "지금 뭐해?"
    { const TIME_ADV = { 지금: 'now', 방금: 'justnow', 오늘: 'today', 아까: 'before' };
      toks.forEach((t, i) => { if (t.pos === 'N' && TIME_ADV[t.s] && toks.length > 1 && (i === 0 || toks[i - 1].e !== t.e) && (i === toks.length - 1 || toks[i + 1].e !== t.e) && i < toks.length - 1) { t.pos = 'ADV'; t.adv = TIME_ADV[t.s]; } }); }
    const fr = { text, toks, meta, nps: [], pred: null, predTok: null, neg: false, tense: null, mood: null, aux: [], advs: [], intj: [], unknown: [], q: null, args: {}, labels: [], clauses: null };
    if (!toks.length) { fr.act = meta.laugh ? 'laugh' : meta.cry ? 'cry' : meta.q ? 'huh' : 'empty'; return fr; }
    // -- pass 1: build noun phrases and collect predicate tokens --
    let i = 0, cur = null, pendingPoss = null, pendingMods = [], pendingModToks = [], pendingDet = null, lastQAdn = null;
    const closeNP = () => { if (cur) { if (!cur.role) cur.role = 'BARE'; fr.nps.push(cur); cur = null; } };
    const newNP = (tok) => { const np = { head: null, text: '', role: null, q: null, num: null, cnt: null, poss: pendingPoss, mods: pendingMods, modToks: pendingModToks, det: pendingDet, which: lastQAdn, unk: false, e: tok.e, toks: [] }; pendingModToks = []; return np; };
    const preds = [];
    for (i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.pos === 'N' || t.pos === 'UNK' || t.pos === 'PRON' || t.pos === 'Q' || t.pos === 'NUM' || t.pos === 'CNT') {
        // adnominal question words (무슨/어떤/어느/뭔) modify the next noun
        if (t.pos === 'Q' && (t.q === 'which' || t.q === 'what+ADN')) { closeNP(); lastQAdn = t.q; continue; }
        if (t.pos === 'Q' && t.q === 'howmany') { closeNP(); cur = newNP(t); cur.q = 'howmany'; cur.head = '?'; cur.text = t.s; pendingPoss = null; pendingMods = []; pendingDet = null; lastQAdn = null; continue; }
        // "책상 위에", "집 앞에": a noun followed by a position noun is one place expression
        if (cur && cur.e !== t.e && cur.role === null && t.pos === 'N' && !cur.pron && !cur.q && cur.num == null && cur.head && cur.toks.length && POSN.has(t.cid) && toks[i + 1] && toks[i + 1].e === t.e && toks[i + 1].pos === 'J') {
          cur.base = cur.head; cur.head = cur.head + ' ' + t.cid; cur.text += ' ' + t.s; cur.compound = true; cur.toks.push(t); continue;
        }
        if (cur && cur.e !== t.e && cur.role === null && !(cur.q === 'howmany') && !(t.pos === 'CNT' && cur.num != null && !cur.cnt)) {
          // a bare noun followed by another noun in the next eojeol: possessor if pronoun (내 이름) or noun-noun (사과 색)
          const prevNP = cur; prevNP.role = 'BARE'; cur = null;
          if ((prevNP.pron && /^(내|네|제|니)$/.test(prevNP.text)) || (t.pos === 'N' && !prevNP.q && L.get(t.cid) && (L.get(t.cid).cat === 'attr' || ['이름', '색', '색깔', '맛', '나이', '크기', '모양', '수도', '취미', '직업', '기분', '냄새', '소리', '뜻', '의미', '생일', '고향', '친구', '가족', '엄마', '아빠', '집', '얼굴', '눈', '손', '목소리', '마음', '생각'].includes(t.cid)))) pendingPoss = prevNP; else fr.nps.push(prevNP);
        }
        if (!cur) { cur = newNP(t); pendingPoss = null; pendingMods = []; pendingDet = null; lastQAdn = null; }
        cur.toks.push(t);
        if (t.pos === 'PRON') {
          const [ref, r] = t.ref.split('+'); cur.head = ref; cur.pron = true; cur.text += t.s;
          if (r) { cur.role = r; if (r === 'GEN') { pendingPoss = cur; cur = null; } else closeNP(); }
        } else if (t.pos === 'Q') {
          const [qt, r] = t.q.split('+'); cur.q = qt; cur.head = '?'; cur.text += t.s; if (r) { cur.role = r; closeNP(); }
        } else if (t.pos === 'NUM') { cur.num = cur.num != null && t.num < cur.num ? cur.num + t.num : t.num; cur.head = String(cur.num); cur.text += t.s; }
        else if (t.pos === 'CNT') { cur.cnt = t.s; cur.text += t.s; }
        else if (t.pos === 'UNK') { cur.head = cur.head && !cur.pron && cur.num == null ? cur.head + t.s : t.s; cur.unk = true; cur.text += t.s; fr.unknown.push(t.s); }
        else { // N : compound nouns keep the last as head, earlier ones as modifiers
          if (cur.head && cur.head !== '?' && cur.num == null && !cur.pron) cur.mods = cur.mods.concat([cur.head]);
          cur.head = t.cid; cur.text += t.s; cur.unk = false;
          const c = L.get(t.cid); if (c && c.label) fr.labels.push(c.label);
        }
      } else if (t.pos === 'J') {
        if (!cur) continue;
        if (t.role === 'GEN') { cur.role = 'GEN'; pendingPoss = cur; cur = null; continue; }
        if (t.role === 'POL' || t.role === 'PL' || t.role === 'HON') continue;
        if (t.role === 'VOC') { if (t.last && t.e === eojeols.length - 1 && !cur.pron) { fr.copTok = { s: t.s, pos: 'COP', f: {}, e: t.e }; preds.push({ tok: fr.copTok, np: cur, cop: true }); cur.role = 'PRED'; closeNP(); } else { cur.role = 'VOC'; closeNP(); } continue; }
        if (['ALSO', 'ONLY'].includes(t.role)) { cur.extra = t.role; if (!cur.role) cur.role = 'TOPX'; if (!(toks[i + 1] && toks[i + 1].pos === 'J' && toks[i + 1].e === t.e)) closeNP(); continue; }
        cur.role = (cur.role === 'LOC' || cur.role === 'DAT') && t.role === 'TOP' ? cur.role : t.role;
        if (t.s === '에서' || t.s.startsWith('에서')) cur.from = true;
        if (toks[i + 1] && toks[i + 1].pos === 'J' && toks[i + 1].e === t.e) continue;
        closeNP();
      } else if (t.pos === 'COP') {
        if (cur) { cur.role = 'PRED'; preds.push({ tok: t, np: cur, cop: true }); closeNP(); }
      } else if (t.pos === 'V' || t.pos === 'A') {
        // a dictionary form followed by a particle is being talked about, not used: "깡충거리다는 무슨 뜻이야?"
        if (t.f && t.f.dict && toks[i + 1] && toks[i + 1].pos === 'J' && toks[i + 1].e === t.e) { closeNP(); cur = newNP(t); cur.head = t.cid; cur.text = t.s; cur.mention = true; cur.toks.push(t); pendingPoss = null; pendingMods = []; pendingDet = null; lastQAdn = null; continue; }
        if (t.f && t.f.a && (!t.last || (toks[i + 1] && ['N', 'UNK', 'PRON'].includes(toks[i + 1].pos)))) {            // adnominal modifier
          let mt = t;
          if (t.cid === '하다' && cur && cur.e === t.e && cur.toks.length && !cur.pron && !cur.q && cur.head) { mt = Object.assign({}, t, { cid: cur.head + '하다', lightNoun: cur.head }); cur = null; } else closeNP();   // 공부+하는 -> 공부하다
          pendingMods = pendingMods.concat([mt.cid]); pendingModToks = pendingModToks.concat([mt]); continue;
        }
        // noun + 하다-type light verb inside one eojeol: "공부해", "산책했어"
        if (cur && cur.e === t.e && t.cid === '하다' && cur.q) { cur.role = 'OBJ'; closeNP(); preds.push({ tok: t, cop: false }); continue; }
        if (lastQAdn) { fr.q = { type: 'what', role: 'OBJ', np: null }; lastQAdn = null; }
        if (cur && cur.e === t.e && t.cid === '하다' && cur.toks.length && !cur.pron) { const nounHead = cur.head; cur = null; preds.push({ tok: Object.assign({}, t, { cid: L.get(nounHead + '하다') ? nounHead + '하다' : nounHead + '하다', lightNoun: nounHead }), cop: false }); continue; }
        closeNP(); preds.push({ tok: t, cop: false });
      } else if (t.pos === 'ADV') {
        if (t.adv === 'NEG') fr.negAdv = true; else if (t.adv === 'ABOUT') { const lastNP = cur || fr.nps[fr.nps.length - 1]; if (lastNP) lastNP.role = 'ABOUT'; closeNP(); } else fr.advs.push(t.adv);
        if (cur && cur.e !== t.e) closeNP();
      } else if (t.pos === 'DET') { closeNP(); pendingDet = t.det; }
      else if (t.pos === 'INTJ') { closeNP(); fr.intj.push(t.intj); }
    }
    closeNP();
    // a sentence-final bare noun that is also a predicate form is read as the predicate ("바나나는 노래" -> 노랗다)
    if (!preds.length && fr.nps.length >= 2) {
      const lastNP = fr.nps[fr.nps.length - 1];
      if (lastNP.role === 'BARE' && lastNP.toks.length === 1 && lastNP.toks[0].pos === 'N') { const alt = (L.lookup(lastNP.toks[0].s) || []).find(r => (r.pos === 'A' || r.pos === 'V') && !(r.f && r.f.a) && !BOUND.has(r.cid)); if (alt) { fr.nps.pop(); preds.push({ tok: { s: lastNP.toks[0].s, pos: alt.pos, cid: alt.cid, f: alt.f || {}, e: lastNP.e, last: true }, cop: false }); } }
    }
    if (pendingPoss && !fr.nps.includes(pendingPoss)) { pendingPoss.role = pendingPoss.role || 'BARE'; fr.nps.push(pendingPoss); }
    // -- pass 2: main predicate = last predicate; fold auxiliaries --
    if (preds.length) {
      let k = preds.length - 1, main = preds[k];
      const aux = [];
      const AUXV = { 않다: 'neg', 못하다: 'neg', 말다: 'neg', 싶다: 'want', 보다: 'try', 주다: 'please', 있다: 'prog', 되다: 'may', 하다: 'do', 버리다: 'compl', 버리다2: 'compl' };
      while (k > 0 && !main.cop && AUXV[main.tok.cid]) {
        const prev = preds[k - 1]; if (prev.cop) break;
        const pf = prev.tok.f || {}; const kind = AUXV[main.tok.cid];
        const ok = (kind === 'neg' && pf.tag) || (kind === 'want' && pf.c === 'and') || (kind === 'prog' && pf.c === 'and') || ((kind === 'try' || kind === 'please' || kind === 'compl') && Object.keys(pf).length === 0) || (kind === 'may' && (pf.c === 'even')) || (kind === 'do' && (pf.c === 'must' || pf.n));
        if (!ok) break;
        aux.unshift({ kind, f: main.tok.f || {} }); main = prev; k--;
      }
      // reported speech: "…다고 했지" -> the quoted predicate carries the content
      if (k > 0 && !main.cop && ['하다', '말하다', '그러다'].includes(main.tok.cid)) { const qi = toks.indexOf(main.tok); const prev = preds[k - 1]; if (qi > 0 && toks[qi - 1].pos === 'J' && toks[qi - 1].s === '고' && !prev.cop) { aux.unshift({ kind: 'said', f: main.tok.f || {} }); fr.reported = true; main = prev; k--; } }
      if (main.tok.f && main.tok.f.aux) aux.push({ kind: main.tok.f.aux, f: main.tok.f });
      fr.predTok = main.tok; fr.pred = main.cop ? '이다' : main.tok.cid; fr.cop = !!main.cop; fr.predNP = main.np || null; fr.aux = aux.map(a => a.kind);
      const endF = aux.length ? aux[aux.length - 1].f : (main.tok.f || {});
      fr.tense = endF.t || (main.tok.f || {}).t || null; fr.mood = endF.m || null; fr.tag = !!endF.tag; fr.conn = endF.c || null;
      fr.neg = !!fr.negAdv || aux.some(a => a.kind === 'neg') || fr.pred === '아니다' || fr.pred === '없다' && false;
      fr.want = aux.some(a => a.kind === 'want'); fr.request = aux.some(a => a.kind === 'please' || a.kind === 'try'); fr.negImp = aux.some(a => a.kind === 'neg' && a.f.m === 'i') || (preds[preds.length - 1].tok.cid === '말다');
      // earlier clause joined by a connective: keep its predicate for the mind to use
      if (k > 0) { fr.prevPreds = preds.slice(0, k).map(p => ({ cid: p.cop ? '이다' : p.tok.cid, f: p.tok.f || {}, np: p.np || null })); }
    }
    // -- "날 수 있어 / 없어": verb + ㄹ 수 있다 is the verb itself with a "can" modality --
    if ((fr.pred === '있다' || fr.pred === '없다') && !fr.cop) {
      const k = fr.nps.findIndex(n => n.head === '수' && n.modToks && n.modToks.length && n.modToks[n.modToks.length - 1].f && n.modToks[n.modToks.length - 1].f.t === 'f');
      if (k >= 0) { const vt = fr.nps[k].modToks[fr.nps[k].modToks.length - 1]; fr.can = true; if (fr.pred === '없다') fr.neg = !fr.neg; fr.pred = vt.cid; fr.lightNoun = vt.lightNoun || null; fr.nps.splice(k, 1); }
    }
    // -- "화가 나", "생각이 나": subject + 나다 that the lexicon knows as one verb (화나다, 생각나다) --
    if (fr.pred && BOUND.has(fr.pred)) {
      const k = fr.nps.findIndex(n => (n.role === 'SUB' || n.role === 'BARE') && n.head && L.concepts.has(n.head + fr.pred));
      if (k >= 0) { fr.pred = fr.nps[k].head + fr.pred; fr.unknown = fr.unknown.filter(u => u !== fr.nps[k].head); fr.nps.splice(k, 1); }
    }
    // -- homographs told apart by their arguments: 꽃이 폈어 (피다) / 이불을 폈어 (펴다), 길을 걸어 (걷다) / 옷을 걸어 (걸다) --
    if (fr.predTok && !fr.cop && SEL[fr.pred] && fr.predTok.cid === fr.pred) {
      const alts = (L.lookup(fr.predTok.s) || []).filter(r => (r.pos === 'V' || r.pos === 'A') && r.cid !== fr.pred && SEL[r.cid]);
      if (alts.length) {
        const has = (...roles) => fr.nps.find(n => roles.includes(n.role)), O = has('OBJ'), S1 = has('SUB', 'TOP', 'TOPX');
        const oc = O ? L.concepts.get(O.head) : null, sc = S1 ? L.concepts.get(S1.head) : null;
        const ctx = { obj: !!O, objAud: !!oc && ((oc.f.aud || 0) >= 0.5 || (oc.f.lng || 0) >= 0.5), objSpa: !!oc && (oc.f.spa || 0) >= 0.5, subjAni: !!sc && (sc.f.ani || 0) >= 0.5, dat: !!has('DAT', 'QUOTE', 'ABOUT'), loc: !!has('LOC', 'DIR') };
        let best = { cid: fr.pred, f: fr.predTok.f, sc: SEL[fr.pred](ctx) };
        for (const r of alts) { const v = SEL[r.cid](ctx); if (v > best.sc) best = { cid: r.cid, f: r.f || {}, sc: v }; }
        if (best.cid !== fr.pred) { fr.pred = best.cid; fr.predTok = Object.assign({}, fr.predTok, { cid: best.cid }); }
      }
    }
    // -- arguments by role --
    for (const np of fr.nps) { if (np.q) fr.q = fr.q || { type: np.q, role: np.role, np }; (fr.args[np.role] = fr.args[np.role] || []).push(np); }
    fr.isQuestion = !!(meta.q || fr.q || fr.mood === 'q' || fr.nps.some(n => n.which));
    return fr;
  }
  NS.Parse = { tokenize, parse, segment };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
