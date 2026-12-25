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

  // ---- candidate tokens for a substring ------------------------------------------
  function candidates(sub, atStart, atEnd, ctx) {
    const out = [];
    const lex = L.lookup(sub);
    if (lex) for (const r of lex) out.push({ s: sub, pos: r.pos, cid: r.cid, f: r.f || {}, cls: r.pos === 'N' ? 'N' : 'V' });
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
        if (prev.cls === 'N') return 0.3 - 0.03 * n + ((tok.role === 'VOC' || tok.role === 'OR') ? 0.25 : 0) + (/^(이라는|라는|이란|란)$/.test(tok.s) ? 2.0 : 0);
        if (prev.pos === 'J') return /^(TOP|SUB|OBJ|ALSO|VOC|GEN|POL|OR)$/.test(prev.role) ? 9 : 0.6;   // 에서+는 stacks, 도+는 or 야+는 do not
        if (prev.cls === 'V' && prev.f && prev.f.n) return 0.4;
        if (prev.cls === 'V' && (tok.s === '도' || tok.s === '만' || tok.s === '는' || tok.s === '까지')) return 1.2;
        return 9;
      }
      case 'COP': return prev && prev.cls === 'N' ? 0.36 - 0.02 * n : 9;
      case 'UNK': return 2.0 + 0.9 * n + (prev && prev.pos === 'UNK' ? 50 : 0) + (prev && (prev.pos === 'J' || prev.pos === 'COP') ? 8 : prev && prev.cls !== 'A' && prev.pos !== 'UNK' ? 1.5 : 0);
    }
    return 9;
  }
  // segment one eojeol (space-delimited chunk) into morpheme tokens
  function segment(w, ctx) {
    const n = w.length;
    if (L.QFUSED[w]) { const [a, b] = L.QFUSED[w]; return [{ s: a, pos: 'Q', q: L.QWORD[a], cls: 'N' }, { s: b, pos: 'COP', f: L.COPULA[b] || {}, cls: 'C' }]; }
    // Viterbi over (position, kind of the last token): the cost of a token depends on what precedes it, so the
    // cheapest analysis of a prefix is not always the right one to extend ("망고" + "는", not "망" + "고는").
    const best = Array.from({ length: n + 1 }, () => new Map()); best[0].set('^', { c: 0, toks: [] });
    const kind = t => t.pos + '|' + t.cls + '|' + (t.f && t.f.n ? 1 : 0) + '|' + (t.s.length === 1 ? 1 : 0) + '|' + (t.pos === 'J' ? t.role : '');
    for (let i = 1; i <= n; i++) {
      for (let j = Math.max(0, i - 8); j < i; j++) {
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
        if (sn != null && sm[1].length >= 1 && !(L.lookup(w))) segs = [{ s: sm[1], pos: 'NUM', num: sn, cls: 'N' }, { s: sm[2], pos: 'CNT', cls: 'N' }].concat(sm[3] ? restAfterNum(sm[3]) : []);
        else { const lastTok = toks[toks.length - 1]; segs = segment(w, { intjOK: toks.every(x => x.pos === 'INTJ'), afterNum: !!lastTok && (lastTok.pos === 'NUM' || (lastTok.pos === 'Q' && lastTok.q === 'howmany')) }); }
      }
      // "낮은 밝아": a one-syllable noun + 은/는 can look like an adnominal adjective (낮다 -> 낮은).  An adnominal must
      // precede a noun; if the next eojeol is not nominal, read it as noun + topic particle.
      if (segs.length === 1 && (segs[0].pos === 'A' || segs[0].pos === 'V') && segs[0].f && segs[0].f.a && /[은는]$/.test(w) && w.length === 2) {
        const nx = eojeols[ei + 1], stem = w.slice(0, -1), nl = L.lookup(stem);
        const nextNominal = nx && (() => { const sg = segment(nx, {}); return sg.length && ['N', 'UNK', 'PRON', 'NUM', 'Q'].includes(sg[0].pos); })();
        if (!nextNominal && nl && nl.some(r => r.pos === 'N')) segs = [{ s: stem, pos: 'N', cid: nl.find(r => r.pos === 'N').cid, f: {}, cls: 'N' }, { s: w.slice(-1), pos: 'J', role: 'TOP', cls: 'J' }];
      }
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
    let i = 0, cur = null, pendingPoss = null, pendingMods = [], pendingDet = null, lastQAdn = null;
    const closeNP = () => { if (cur) { if (!cur.role) cur.role = 'BARE'; fr.nps.push(cur); cur = null; } };
    const newNP = (tok) => ({ head: null, text: '', role: null, q: null, num: null, cnt: null, poss: pendingPoss, mods: pendingMods, det: pendingDet, which: lastQAdn, unk: false, e: tok.e, toks: [] });
    const preds = [];
    for (i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.pos === 'N' || t.pos === 'UNK' || t.pos === 'PRON' || t.pos === 'Q' || t.pos === 'NUM' || t.pos === 'CNT') {
        // adnominal question words (무슨/어떤/어느/뭔) modify the next noun
        if (t.pos === 'Q' && (t.q === 'which' || t.q === 'what+ADN')) { closeNP(); lastQAdn = t.q; continue; }
        if (t.pos === 'Q' && t.q === 'howmany') { closeNP(); cur = newNP(t); cur.q = 'howmany'; cur.head = '?'; cur.text = t.s; pendingPoss = null; pendingMods = []; pendingDet = null; lastQAdn = null; continue; }
        if (cur && cur.e !== t.e && cur.role === null && !(cur.q === 'howmany')) {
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
        if (t.f && t.f.a && !t.last) { closeNP(); pendingMods = pendingMods.concat([t.cid]); continue; }          // adnominal modifier
        if (t.f && t.f.a && t.last && toks[i + 1] && ['N', 'UNK', 'PRON'].includes(toks[i + 1].pos)) { closeNP(); pendingMods = pendingMods.concat([t.cid]); continue; }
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
      if (lastNP.role === 'BARE' && lastNP.toks.length === 1 && lastNP.toks[0].pos === 'N') { const alt = (L.lookup(lastNP.toks[0].s) || []).find(r => r.pos === 'A' || r.pos === 'V'); if (alt) { fr.nps.pop(); preds.push({ tok: { s: lastNP.toks[0].s, pos: alt.pos, cid: alt.cid, f: alt.f || {}, e: lastNP.e, last: true }, cop: false }); } }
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
    // -- arguments by role --
    for (const np of fr.nps) { if (np.q) fr.q = fr.q || { type: np.q, role: np.role, np }; (fr.args[np.role] = fr.args[np.role] || []).push(np); }
    fr.isQuestion = !!(meta.q || fr.q || fr.mood === 'q' || fr.nps.some(n => n.which));
    return fr;
  }
  NS.Parse = { tokenize, parse, segment };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
