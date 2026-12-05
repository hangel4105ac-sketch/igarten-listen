/* 학생 화면 그리기 (러닝포털과 아뜰리에가 같이 쓰는 파일)
 * 자료 모양은 docs/CONTENT_FORMAT.md 에 있어요.
 *
 *   const p = AtelierPlayer.create(el, {
 *     unit,                 // { unit_code, title, level, brand, category, content }
 *     device: 'phone',      // 'phone' | 'pc'
 *     preview: true,        // 아뜰리에 미리보기면 true (잠금 무시, 제출은 흉내만)
 *     studentName: '',      // 러닝포털에서 학생 이름(화면에만)
 *     submitted: {},        // { [item]: { submitted_at, score, max_score, feedback } }
 *     onSubmit: async (p) => ({ ok: true }),   // portal_submit 의 p 모양
 *     onPosition: (si, qi) => {}               // 지금 보는 단계·문제 (-1 = 목록)
 *   });
 *   p.update(unit); p.goto(si, qi); p.setDevice('pc'); p.destroy();
 *
 *   AtelierPlayer.printHTML(unit, { answers: true })  // PDF(인쇄)용 HTML
 *   AtelierPlayer.TYPES                               // 문제 종류 설명(편집기용)
 */
(function (root) {
  'use strict';

  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((v) => v[1]);
  const norm = (s) => String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '').toLowerCase();
  const safeUrl = (u) => { u = String(u || '').trim(); return /^(https:\/\/|data:image\/|\.?\/|blob:)/i.test(u) ? u : ''; };
  const LETTERS = 'ABCDEFGHIJ';

  const TYPES = {
    wordcards: { label: '단어 카드', graded: false, desc: '단어를 듣고 카드를 눌러 뜻을 확인해요' },
    passage: { label: '읽기 글', graded: false, desc: '글(지문)을 보여 줘요. 답은 없어요' },
    choice: { label: '고르기', graded: true, desc: '보기 중 하나를 골라요. 그림을 넣으면 그림 보고 고르기' },
    blank: { label: '빈칸 채우기 / 대화 완성', graded: true, desc: '[정답] 처럼 대괄호로 빈칸을 만들어요' },
    order: { label: '순서 맞추기', graded: true, desc: '문장을 맞는 순서대로 적어 두면 섞어서 보여 줘요' },
    build: { label: '문장 만들기', graded: true, desc: '낱말 블록을 맞는 순서대로 적어 두면 섞어서 보여 줘요' },
    writing: { label: '라이팅', graded: false, desc: '학생이 글을 써서 선생님께 내요' }
  };
  const KINDS = ['숙제', '라이팅', '테스트'];

  /* 빈칸 글 나누기: "B: [Pass] the ball" → ['B: ', {a:['Pass']}, ' the ball'] */
  function parseBlank(text) {
    const parts = []; const re = /\[([^\]]+)\]/g; let m, last = 0;
    text = String(text || '');
    while ((m = re.exec(text))) {
      if (m.index > last) parts.push(text.slice(last, m.index));
      parts.push({ a: m[1].split('|').map((s) => s.trim()).filter(Boolean) });
      last = re.lastIndex;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
  }
  const blankAnswers = (q) => parseBlank(q.text).filter((p) => typeof p === 'object');

  function points(q) {
    if (!TYPES[q.type] || !TYPES[q.type].graded) return 0;
    const n = Number(q.points); return isFinite(n) && n >= 0 ? n : 1;
  }

  /* 답 채점: 맞으면 true */
  function grade(q, ans) {
    if (ans == null) return false;
    switch (q.type) {
      case 'choice': return Number(ans) === Number(q.answer);
      case 'order': return Array.isArray(ans) && ans.length === (q.items || []).length && ans.every((v, i) => norm(v) === norm(q.items[i]));
      case 'build': return Array.isArray(ans) && norm(ans.join(' ')) === norm((q.blocks || []).join(' '));
      case 'blank': {
        const b = blankAnswers(q);
        return Array.isArray(ans) && b.length > 0 && b.every((s, i) => s.a.some((a) => norm(a) === norm(ans[i])));
      }
      default: return false;
    }
  }
  function answerText(q) {
    switch (q.type) {
      case 'choice': return (q.options || [])[q.answer] != null ? `${LETTERS[q.answer]}. ${q.options[q.answer]}` : '';
      case 'order': return (q.items || []).map((t, i) => `${i + 1}) ${t}`).join('  ');
      case 'build': return (q.blocks || []).join(' ');
      case 'blank': return blankAnswers(q).map((s) => s.a[0]).join(' / ');
      default: return '';
    }
  }
  function myAnswerText(q, ans) {
    if (ans == null) return '안 고름';
    if (q.type === 'choice') return (q.options || [])[ans] != null ? `${LETTERS[ans]}. ${q.options[ans]}` : '';
    if (Array.isArray(ans)) return ans.map((x) => x || '_').join(q.type === 'order' ? ' → ' : q.type === 'blank' ? ' / ' : ' ');
    return String(ans);
  }

  function say(text, audio) {
    try {
      const u = safeUrl(audio);
      if (u) { const a = new Audio(u); a.play(); return; }
      if (!('speechSynthesis' in root)) return;
      const s = new SpeechSynthesisUtterance(String(text || ''));
      s.lang = 'en-US'; s.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(s);
    } catch (e) { /* 소리가 안 되는 기기 */ }
  }

  function steps(unit) { return ((unit && unit.content && unit.content.steps) || []).filter(Boolean); }

  function create(el, opts) {
    opts = Object.assign({ device: 'phone', preview: false, submitted: {} }, opts || {});
    let unit = opts.unit || { content: { steps: [] } };
    let si = -1, qi = 0, view = 'home';           // view: home | q | done | result | intro
    let st = {};                                  // 단계별 상태
    let timer = null, toastT = null;
    const root$ = document.createElement('div');
    el.innerHTML = ''; el.appendChild(root$);

    const S = (i) => (st[i] = st[i] || { ans: {}, first: {}, done: {}, tries: {}, started: Date.now(), sent: null, left: null, seen: {} });
    const step = () => steps(unit)[si];
    const qs = () => ((step() && step().questions) || []).filter(Boolean);
    const isTest = () => step() && step().kind === '테스트';
    const sub = (it) => (opts.submitted && opts.submitted[it]) || null;

    function stepDone(i) { const s = steps(unit)[i]; return !!((st[i] && st[i].sent) || (s && sub(s.item))); }
    function locked(i) {
      const s = steps(unit)[i]; if (!s || s.lock !== 'after_homework') return false;
      return !steps(unit).every((x, k) => x.kind === '테스트' || stepDone(k));
    }
    function toast(t) {
      let e = root$.querySelector('.pl-toast');
      if (!e) { e = document.createElement('div'); e.className = 'pl-toast'; root$.firstChild && root$.firstChild.appendChild(e); }
      if (!e) return; e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 2400);
    }
    function pos() { if (opts.onPosition) try { opts.onPosition(view === 'q' ? si : -1, view === 'q' ? qi : -1); } catch (e) {} }

    /* ---------- 그리기 ---------- */
    function sideHTML() {
      const ss = steps(unit); const c = unit.content || {};
      const hw = ss.map((s, i) => [s, i]).filter(([s]) => s.kind !== '테스트');
      const ts = ss.map((s, i) => [s, i]).filter(([s]) => s.kind === '테스트');
      const nDone = hw.filter(([, i]) => stepDone(i)).length;
      const tile = ([s, i], n) => {
        const d = stepDone(i), lk = locked(i) && !opts.preview, sb = sub(s.item);
        const stt = s.kind === '테스트' ? (sb && sb.max_score ? `${sb.score}/${sb.max_score}` : st[i] && st[i].score != null ? `${st[i].score}점` : lk ? '잠김' : '') : d ? '완료' : '';
        return `<button class="pl-tile ${d ? 'done' : ''} ${si === i && view !== 'home' ? 'on' : ''} ${locked(i) ? 'lock' : ''}" data-step="${i}"><span class="n">${d ? '✓' : s.kind === '테스트' ? 'T' : n}</span><div><b>${esc(s.title || s.item)}</b><span class="s">${esc(s.guide || '')}</span></div><span class="st">${esc(stt)}</span></button>`;
      };
      return `<div class="pl-card pl-today"><div class="ball"></div>
        <div class="d">${esc(c.note || [unit.level, unit.category].filter(Boolean).join(' · '))}</div>
        <h2>${esc(unit.title || '제목 없음')}</h2>
        ${unit.level ? `<span class="pl-tag">${esc(unit.level)}</span>` : ''}${c.subtitle ? `<span class="pl-tag">${esc(c.subtitle)}</span>` : ''}
        ${hw.length ? `<div class="pl-meter"><b style="width:${(nDone / hw.length) * 100}%"></b></div><div class="pct">${nDone} / ${hw.length} 단계${nDone === hw.length ? ' · 다 했어요!' : ''}</div>` : ''}
      </div>
      ${hw.length ? `<div class="pl-sec">${ts.length ? '온라인 학습 (숙제)' : '학습 단계'}</div><div class="pl-tiles">${hw.map((x, k) => tile(x, k + 1)).join('')}</div>` : ''}
      ${ts.length ? `<div class="pl-sec">테스트</div><div class="pl-tiles">${ts.map((x) => tile(x, 'T')).join('')}</div>` : ''}`;
    }

    function homeHTML() {
      const ss = steps(unit);
      if (!ss.length) return `<div class="pl-empty">아직 단계가 없어요.<br>오른쪽에서 단계와 문제를 넣어 보세요.</div>`;
      const nx = ss.findIndex((s, i) => !stepDone(i) && !locked(i));
      return `<div class="pl-kick">Today</div><h3 style="margin:0 0 4px;font-size:21px">${opts.studentName ? esc(opts.studentName) + ', ' : ''}오늘 학습은 ${ss.length}단계예요</h3>
        <p style="color:var(--mut);font-size:14px;margin:0 0 14px">차례대로 하면 돼요. 폰과 컴퓨터 어디서 해도 이어서 할 수 있어요.</p>
        <div class="pl-tiles">${ss.map((s, i) => `<button class="pl-tile ${stepDone(i) ? 'done' : ''} ${locked(i) ? 'lock' : ''}" data-step="${i}"><span class="n">${stepDone(i) ? '✓' : s.kind === '테스트' ? 'T' : i + 1}</span><div><b>${esc(s.title || s.item)}</b><span class="s">${esc(s.guide || '')}</span></div></button>`).join('')}</div>
        <div class="pl-nav"><button class="pl-btn" data-step="${nx < 0 ? 0 : nx}">${nx < 0 ? '처음부터 다시 보기' : '이어서 하기'}</button></div>`;
    }

    function mediaHTML(q) {
      const img = safeUrl(q.image);
      return (img ? `<div class="pl-media"><img src="${esc(img)}" alt=""></div>` : '') +
        (q.audio ? `<button class="pl-say" data-say="q">🔊 듣기</button>` : '');
    }

    function qHTML() {
      const s = step(), list = qs(), q = list[qi], t = S(si);
      if (!q) return `<button class="pl-back" data-home>← 목록</button><div class="pl-empty">이 단계에 문제가 없어요.</div>`;
      const test = isTest();
      const left = t.left != null ? t.left : null;
      let h = `<div class="pl-top"><button class="pl-back" data-home>← ${test ? '그만하고 나가기' : '목록'}</button>
        ${test && left != null ? `<span class="pl-timer" data-timer>${fmt(left)}</span>` : ''}<b>${qi + 1} / ${list.length}</b></div>
        <div class="pl-prog"><b style="width:${((qi + 1) / list.length) * 100}%"></b></div>`;
      if (test) h += `<div class="pl-dots" style="margin:-8px 0 14px">${list.map((x, i) => `<i class="${t.ans[i] != null ? 'a' : ''} ${i === qi ? 'c' : ''}"></i>`).join('')}</div>`;
      h += `<div class="pl-q"><div class="pl-kick">${esc(s.title || '')}</div>`;
      if (q.prompt) h += `<h3>${esc(q.prompt)}</h3>`;
      if (q.guide) h += `<p class="guide">${esc(q.guide)}</p>`;
      h += mediaHTML(q);
      h += bodyHTML(q, t, test);
      h += `<div class="pl-fb" data-fb></div></div>`;
      const last = qi === list.length - 1;
      const canNext = test || t.done[qi] || !TYPES[q.type] || q.type === 'passage';
      h += `<div class="pl-nav"><button class="pl-btn ghost" data-prev ${qi ? '' : 'disabled'}>이전</button>
        ${q.type === 'writing' && !test ? '' : `<button class="pl-btn" data-next ${canNext ? '' : 'disabled'}>${last ? (test ? '제출하기' : '단계 마치기') : '다음 문제 →'}</button>`}</div>`;
      return h;
    }

    function bodyHTML(q, t, test) {
      const a = t.ans[qi];
      switch (q.type) {
        case 'passage':
          return `<div class="pl-passage">${q.title ? `<h4>${esc(q.title)}</h4>` : ''}${esc(q.text || '')}</div>${q.text ? `<button class="pl-say" data-say="passage">🔊 읽어 주기</button>` : ''}`;
        case 'wordcards': {
          const cards = (q.cards || []).filter((c) => c && c.word);
          const n = Object.keys(t.seen).length;
          return `<div class="pl-flash">${cards.map((c, i) => `<div class="pl-fc ${t.seen[i] ? 'seen' : ''}" data-card="${i}">${safeUrl(c.image) ? `<img src="${esc(safeUrl(c.image))}" alt="">` : ''}<b>${esc(c.word)}</b><div class="k ${t.seen[i] ? '' : 'hide'}">${esc(c.meaning || '')}</div>${c.example ? `<div class="ex">${esc(c.example)}</div>` : ''}<button class="pl-say" data-saycard="${i}">🔊 듣기</button></div>`).join('')}</div>
            <p style="color:var(--mut);font-size:14px;margin:8px 0 0" data-seen>뜻 확인 ${Math.min(n, cards.length)} / ${cards.length}</p>`;
        }
        case 'choice': {
          const fb = t.fbq && t.fbq[qi];
          return (q.passage ? `<div class="pl-passage">${esc(q.passage)}</div>` : '') +
            `<div class="pl-opts">${(q.options || []).map((o, j) => {
              let c = '';
              if (test) c = a === j ? 'sel' : '';
              else if (t.done[qi] && j === Number(q.answer)) c = 'ok';
              else if (fb != null && fb === j) c = 'no';
              return `<button class="pl-opt ${c}" data-opt="${j}"><span class="l">${LETTERS[j]}.</span>${esc(o)}${c === 'ok' ? ' ✓' : ''}</button>`;
            }).join('')}</div>`;
        }
        case 'order': {
          const items = q.items || [];
          if (!t.pool || !t.pool[qi]) { t.pool = t.pool || {}; t.pool[qi] = shuffle(items.map((x, i) => i)); }
          const picked = Array.isArray(a) ? a : [];
          const usedIdx = t.used && t.used[qi] ? t.used[qi] : [];
          return `<div class="pl-seq pl-built">${picked.map((x, k) => `<span class="pl-chip"><i>${k + 1}</i>${esc(x)}</span>`).join('') || '<span style="color:var(--mut);font-size:14px;padding:8px">일어난 순서대로 아래 문장을 눌러요</span>'}</div>
            <div class="pl-seq pl-pool">${t.pool[qi].filter((i) => !usedIdx.includes(i)).map((i) => `<button class="pl-chip" data-ord="${i}">${esc(items[i])}</button>`).join('')}</div>
            <button class="pl-btn ghost" data-reset style="min-height:40px;margin-top:6px">다시 하기</button>`;
        }
        case 'build': {
          const blocks = (q.blocks || []).concat(q.extra || []);
          if (!t.pool || !t.pool[qi]) { t.pool = t.pool || {}; t.pool[qi] = shuffle(blocks.map((x, i) => i)); }
          const picked = Array.isArray(a) ? a : [];
          const usedIdx = t.used && t.used[qi] ? t.used[qi] : [];
          return `<div class="pl-built">${picked.map((x) => `<span class="pl-chip">${esc(x)}</span>`).join('') || '<span style="color:var(--mut);font-size:14px;padding:8px">블록을 순서대로 눌러 문장을 만들어요</span>'}</div>
            <div class="pl-pool">${t.pool[qi].filter((i) => !usedIdx.includes(i)).map((i) => `<button class="pl-chip" data-blk="${i}">${esc(blocks[i])}</button>`).join('')}</div>
            <button class="pl-btn ghost" data-reset style="min-height:40px;margin-top:6px">다시 하기</button>`;
        }
        case 'blank': {
          const parts = parseBlank(q.text); const filled = Array.isArray(a) ? a : [];
          let k = -1; const useBank = q.bank !== false;
          const res = t.blankRes && t.blankRes[qi];
          const body = parts.map((p) => {
            if (typeof p === 'string') return esc(p);
            k++; const cls = res ? (res[k] ? 'ok' : 'no') : '';
            if (useBank) return `<button class="pl-slot ${t.slot === k ? 'on' : ''} ${cls}" data-slot="${k}">${esc(filled[k] || '　')}</button>`;
            return `<input class="pl-slot ${cls}" data-in="${k}" value="${esc(filled[k] || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" size="${Math.max(6, (p.a[0] || '').length + 2)}">`;
          }).join('');
          let bank = '';
          if (useBank) {
            if (!t.pool || !t.pool[qi]) { t.pool = t.pool || {}; t.pool[qi] = shuffle(blankAnswers(q).map((s) => s.a[0]).concat(q.extra || [])); }
            bank = `<div class="pl-pool">${t.pool[qi].map((w) => `<button class="pl-chip" data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
          }
          return `<div class="pl-blank">${body}</div>${bank}${!test ? `<div class="pl-nav" style="margin-top:6px"><button class="pl-btn ghost" data-say="blank" style="min-height:42px">🔊 듣기</button><button class="pl-btn ghost" data-check style="min-height:42px">확인</button></div>` : ''}`;
        }
        case 'writing': {
          const text = typeof a === 'string' ? a : '';
          const sentDone = t.sent || sub(step().item);
          const s0 = sub(step().item);
          return `<textarea data-write placeholder="${esc(q.placeholder || 'I think ...')}" ${sentDone && !opts.preview ? 'readonly' : ''}>${esc(text)}</textarea>
            <div class="pl-wc"><span data-wcnt>${countWords(text)} 단어</span>${q.words_hint ? `<span>오늘의 단어: ${esc(q.words_hint)}</span>` : ''}</div>
            ${(q.checklist || []).length ? `<div class="pl-chk">${q.checklist.map((c) => `<label><input type="checkbox">${esc(c)}</label>`).join('')}</div>` : ''}
            ${test ? '' : sentDone ? `<div class="pl-sent"><b>제출했어요</b><br>선생님이 읽고 나면 여기에 답이 달려요.</div>${s0 && s0.feedback ? `<div class="pl-feedback"><b>선생님 답</b><br>${esc(s0.feedback)}</div>` : ''}` : `<div class="pl-nav"><button class="pl-btn" data-wsend ${countWords(text) >= (q.min_words || 1) ? '' : 'disabled'}>선생님께 제출</button></div><p style="font-size:13px;color:var(--mut);margin:6px 0 0">${q.min_words ? `${q.min_words}단어 넘게 쓰면 제출할 수 있어요.` : ''}</p>`}`;
        }
        default:
          return `<div class="pl-empty">이 문제 종류(${esc(q.type)})는 아직 그릴 수 없어요.</div>`;
      }
    }

    function doneHTML() {
      const s = step(), t = S(si), sb = sub(s.item);
      return `<div class="pl-result"><div class="pl-kick">Step done</div><h3 style="font-size:22px;margin:4px 0">잘했어요! 「${esc(s.title || s.item)}」 끝</h3>
        ${t.max ? `<p style="color:var(--mut)">한 번에 맞힌 점수 ${t.score} / ${t.max}</p>` : ''}
        <p style="color:var(--mut);font-size:14px">${t.sending ? '제출하는 중…' : t.sent ? (opts.preview ? '미리보기라 실제로는 저장하지 않았어요.' : '제출했어요.') : '제출하지 못했어요. 잠시 뒤 다시 보낼게요.'}</p>
        ${sb && sb.feedback ? `<div class="pl-feedback" style="text-align:left"><b>선생님 답</b><br>${esc(sb.feedback)}</div>` : ''}
        <div class="pl-nav"><button class="pl-btn ghost" data-home>목록</button>${si + 1 < steps(unit).length ? `<button class="pl-btn" data-step="${si + 1}">다음 단계 →</button>` : ''}</div></div>`;
    }

    function resultHTML() {
      const t = S(si), list = qs();
      const sc = t.max ? Math.round((t.score / t.max) * 100) : 0;
      const wrong = list.map((q, i) => [q, i]).filter(([q, i]) => TYPES[q.type] && TYPES[q.type].graded && !grade(q, t.ans[i]));
      return `<div class="pl-result"><div class="pl-kick">Test result</div>
        <div class="pl-ring" style="background:radial-gradient(var(--card) 60%,transparent 61%),conic-gradient(var(--or) ${sc * 3.6}deg,var(--line) 0)"><div>${t.score}<span>${t.max}점 만점</span></div></div>
        <h3 style="margin:0">${sc >= 80 ? '아주 잘했어요!' : sc >= 60 ? '조금만 더 연습해요' : '단어 카드부터 다시 볼까요?'}</h3>
        <p style="color:var(--mut);font-size:14px">${t.sent ? (opts.preview ? '미리보기라 실제로는 저장하지 않았어요.' : '결과를 선생님께 보냈어요.') : t.sending ? '보내는 중…' : '보내지 못했어요. 잠시 뒤 다시 보낼게요.'}</p>
        <div class="pl-wrong">${wrong.map(([q, i]) => `<div><b>${i + 1}. ${esc(q.prompt || '')}</b><br><span style="color:var(--bad)">내 답: ${esc(myAnswerText(q, t.ans[i]))}</span> · <span style="color:var(--ok)">정답: ${esc(answerText(q))}</span>${q.explain ? `<br><span>${esc(q.explain)}</span>` : ''}</div>`).join('')}</div>
        <div class="pl-nav"><button class="pl-btn ghost" data-home>목록</button><button class="pl-btn" data-again>다시 풀기</button></div></div>`;
    }

    function introHTML() {
      const s = step(), list = qs(), t = S(si);
      const lk = locked(si);
      return `<button class="pl-back" data-home>← 목록</button><div class="pl-kick">Test</div><h3 style="font-size:22px;margin:0 0 4px">${esc(s.title || '테스트')}</h3>
        <p style="color:var(--mut);font-size:14px">${list.length}문제${s.time_limit_min ? ` · ${s.time_limit_min}분` : ''}. ${esc(s.guide || '시작하면 시간이 흘러요.')}</p>
        ${lk ? `<p style="font-weight:700">숙제를 다 하면 열려요.${opts.preview ? ' (미리보기라 열 수 있어요)' : ''}</p>` : ''}
        ${t.score != null ? `<p>지난 점수: <b>${t.score} / ${t.max}</b></p>` : ''}
        <div class="pl-nav"><span></span><button class="pl-btn" data-tstart ${lk && !opts.preview ? 'disabled' : ''}>시작하기</button></div>`;
    }

    function render() {
      clearInterval(timer);
      const ss = steps(unit);
      if (si >= ss.length) { si = -1; view = 'home'; }
      if (view === 'q' && qi >= qs().length) qi = Math.max(0, qs().length - 1);
      let main;
      if (view === 'home' || si < 0) main = homeHTML();
      else if (view === 'intro') main = introHTML();
      else if (view === 'done') main = doneHTML();
      else if (view === 'result') main = resultHTML();
      else main = qHTML();
      const inStep = view !== 'home';
      root$.innerHTML = `<div class="pl pl-${opts.device === 'pc' ? 'pc' : 'phone'}"><div class="pl-wrap ${inStep ? 'pl-in' : ''}">
        ${opts.device === 'pc' || !inStep ? `<aside class="pl-side">${sideHTML()}</aside>` : ''}
        ${opts.device === 'pc' || inStep ? `<main class="pl-card pl-main">${main}</main>` : ''}
      </div></div>`;
      if (view === 'q' && isTest() && S(si).left != null) startTimer();
      pos();
    }
    const fmt = (s) => `${String((s / 60) | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    function startTimer() {
      const t = S(si);
      timer = setInterval(() => {
        t.left = Math.max(0, t.left - 1);
        const e = root$.querySelector('[data-timer]'); if (e) e.textContent = fmt(t.left);
        if (t.left <= 0) { clearInterval(timer); finishTest(); }
      }, 1000);
    }

    /* ---------- 진행 ---------- */
    function openStep(i) {
      const s = steps(unit)[i]; if (!s) return;
      if (locked(i) && !opts.preview && s.kind !== '테스트') { toast('앞 단계를 먼저 해요'); return; }
      si = i; qi = 0;
      view = s.kind === '테스트' ? 'intro' : 'q';
      const t = S(i); if (s.kind !== '테스트' && !t.started) t.started = Date.now();
      render();
    }
    function markDone(ok) {
      const t = S(si), q = qs()[qi];
      if (!(qi in t.first)) t.first[qi] = !!ok;
      if (ok) t.done[qi] = true;
      else { t.tries[qi] = (t.tries[qi] || 0) + 1; if (t.tries[qi] >= 3) t.done[qi] = true; }
      const nb = root$.querySelector('[data-next]'); if (nb && t.done[qi]) nb.disabled = false;
      const fb = root$.querySelector('[data-fb]');
      if (fb) {
        if (ok) { fb.className = 'pl-fb ok'; fb.innerHTML = '맞았어요!'; }
        else {
          fb.className = 'pl-fb no';
          fb.innerHTML = (t.done[qi] ? `정답은 「${esc(answerText(q))}」예요.` : '다시 해 볼까요?') + (q.explain ? `<span class="ex">${esc(q.explain)}</span>` : '');
        }
      }
    }
    function scoreStep(i) {
      const s = steps(unit)[i], t = S(i), list = (s.questions || []).filter(Boolean);
      let score = 0, max = 0;
      list.forEach((q, k) => { const p = points(q); max += p; if (!p) return; if (s.kind === '테스트' ? grade(q, t.ans[k]) : t.first[k]) score += p; });
      t.score = score; t.max = max;
    }
    function payload(i) {
      const s = steps(unit)[i], t = S(i), list = (s.questions || []).filter(Boolean);
      const answers = {}; let writing = '';
      list.forEach((q, k) => {
        const id = q.id || `q${k + 1}`;
        if (q.type === 'writing') { writing += (writing ? '\n\n' : '') + (t.ans[k] || ''); return; }
        if (q.type === 'passage' || q.type === 'wordcards') return;
        answers[id] = t.ans[k] == null ? null : t.ans[k];
      });
      const p = { unit_code: unit.unit_code, item: s.item, kind: KINDS.includes(s.kind) ? s.kind : '숙제', answers, duration_sec: Math.round((Date.now() - (t.started || Date.now())) / 1000), device: opts.device === 'pc' ? 'pc' : 'phone' };
      if (t.max) { p.score = t.score; p.max_score = t.max; }
      if (writing) p.writing = writing.slice(0, 5000);
      return p;
    }
    async function send(i) {
      const t = S(i); t.sending = true; render();
      let ok = false;
      try { const r = opts.onSubmit ? await opts.onSubmit(payload(i)) : { ok: true }; ok = !!(r && r.ok); } catch (e) { ok = false; }
      t.sending = false; t.sent = ok ? new Date().toISOString() : null;
      if (si === i) render();
      return ok;
    }
    function finishStep() {
      scoreStep(si); view = 'done'; send(si);
    }
    function finishTest() {
      clearInterval(timer); scoreStep(si); view = 'result'; send(si);
    }
    function countWords(s) { return (String(s || '').match(/[A-Za-z0-9'’-]+/g) || []).length; }

    /* ---------- 누르기 ---------- */
    function onClick(e) {
      const b = e.target.closest('button,[data-card]'); if (!b || !root$.contains(b)) return;
      const d = b.dataset, t = si >= 0 ? S(si) : null, q = si >= 0 ? qs()[qi] : null;
      if (d.step != null) { openStep(+d.step); return; }
      if ('home' in d) { view = 'home'; render(); return; }
      if ('prev' in d) { if (qi > 0) { qi--; render(); } return; }
      if ('next' in d) {
        if (qi < qs().length - 1) { qi++; render(); }
        else if (isTest()) finishTest(); else finishStep();
        return;
      }
      if ('tstart' in d) { const s = step(); st[si] = null; const n = S(si); n.started = Date.now(); n.left = s.time_limit_min ? Math.round(s.time_limit_min * 60) : null; qi = 0; view = 'q'; render(); return; }
      if ('again' in d) { view = 'intro'; render(); return; }
      if (d.say != null) { if (d.say === 'q') say(q.prompt, q.audio); else if (d.say === 'passage') say(q.text, q.audio); else if (d.say === 'blank') say(String(q.text || '').replace(/\[([^\]|]+)[^\]]*\]/g, '$1'), q.audio); return; }
      if (d.saycard != null) { e.stopPropagation(); const c = q.cards[+d.saycard]; say(c.word + (c.example ? '. ' + c.example : ''), c.audio); return; }
      if (d.card != null) {
        t.seen[d.card] = true; b.classList.add('seen'); b.querySelector('.k').classList.remove('hide');
        const n = (q.cards || []).filter((c) => c && c.word).length, m = Object.keys(t.seen).length;
        const se = root$.querySelector('[data-seen]'); if (se) se.textContent = `뜻 확인 ${Math.min(m, n)} / ${n}`;
        if (m >= n) { t.done[qi] = true; const nb = root$.querySelector('[data-next]'); if (nb) nb.disabled = false; }
        return;
      }
      if (d.opt != null) {
        const j = +d.opt;
        if (isTest()) { t.ans[qi] = j; render(); return; }
        if (t.done[qi]) return;
        t.ans[qi] = j; const ok = j === Number(q.answer);
        t.fbq = t.fbq || {}; t.fbq[qi] = ok ? null : j;
        markDone(ok);
        const keep = root$.querySelector('[data-fb]').outerHTML;
        render(); const f = root$.querySelector('[data-fb]'); if (f) f.outerHTML = keep;
        return;
      }
      if (d.ord != null || d.blk != null) {
        const i = +(d.ord != null ? d.ord : d.blk);
        const src = q.type === 'order' ? q.items : (q.blocks || []).concat(q.extra || []);
        t.used = t.used || {}; t.used[qi] = (t.used[qi] || []).concat(i);
        t.ans[qi] = (Array.isArray(t.ans[qi]) ? t.ans[qi] : []).concat(src[i]);
        const need = q.type === 'order' ? q.items.length : (q.blocks || []).length;
        render();
        if (!isTest() && t.ans[qi].length >= need) {
          const ok = grade(q, t.ans[qi]); markDone(ok);
          if (ok && q.type === 'build') say(q.blocks.join(' '));
          if (!ok && !t.done[qi]) { const f = root$.querySelector('[data-fb]'); if (f) f.innerHTML += ' 「다시 하기」를 눌러요.'; }
        }
        return;
      }
      if ('reset' in d) { if (!isTest() && t.done[qi] && t.first[qi]) return; t.used = t.used || {}; t.used[qi] = []; t.ans[qi] = []; render(); return; }
      if (d.slot != null) { t.slot = +d.slot; root$.querySelectorAll('.pl-slot').forEach((x) => x.classList.toggle('on', x === b)); return; }
      if (d.word != null) {
        const n = blankAnswers(q).length; const arr = Array.isArray(t.ans[qi]) ? t.ans[qi].slice() : [];
        let k = t.slot != null ? t.slot : -1;
        if (k < 0) { for (let x = 0; x < n; x++) if (!arr[x]) { k = x; break; } }
        if (k < 0) k = n - 1;
        arr[k] = d.word; t.ans[qi] = arr; t.slot = null; if (t.blankRes) t.blankRes[qi] = null;
        render(); return;
      }
      if ('check' in d) {
        if (t.done[qi]) return;
        readInputs(t);
        const b2 = blankAnswers(q), arr = Array.isArray(t.ans[qi]) ? t.ans[qi] : [];
        t.blankRes = t.blankRes || {}; t.blankRes[qi] = b2.map((s, i) => s.a.some((a) => norm(a) === norm(arr[i])));
        const ok = grade(q, arr);
        render(); markDone(ok); return;
      }
      if ('wsend' in d) {
        const ta = root$.querySelector('[data-write]'); t.ans[qi] = ta ? ta.value : t.ans[qi];
        t.done[qi] = true; finishStep(); return;
      }
    }
    function readInputs(t) {
      const ins = root$.querySelectorAll('input[data-in]');
      if (ins.length) { const arr = []; ins.forEach((x) => { arr[+x.dataset.in] = x.value; }); t.ans[qi] = arr; }
    }
    function onInput(e) {
      const x = e.target; if (!root$.contains(x) || si < 0) return; const t = S(si);
      if (x.matches('[data-write]')) {
        t.ans[qi] = x.value; const n = countWords(x.value); const q = qs()[qi];
        const c = root$.querySelector('[data-wcnt]'); if (c) c.innerHTML = n >= (q.min_words || 1) ? `<b>${n} 단어</b>` : `${n} 단어`;
        const sb = root$.querySelector('[data-wsend]'); if (sb) sb.disabled = n < (q.min_words || 1);
      }
      if (x.matches('input[data-in]')) { readInputs(t); if (t.blankRes) t.blankRes[qi] = null; }
    }
    root$.addEventListener('click', onClick);
    root$.addEventListener('input', onInput);
    render();

    return {
      update(u) {
        unit = u || unit;
        if (si >= 0 && st[si]) { const t = st[si]; delete t.done[qi]; delete t.first[qi]; delete t.ans[qi]; delete t.tries[qi]; if (t.pool) delete t.pool[qi]; if (t.used) delete t.used[qi]; if (t.blankRes) delete t.blankRes[qi]; if (t.fbq) delete t.fbq[qi]; t.seen = {}; }
        render();
      },
      goto(i, k) {
        if (i == null || i < 0) { view = 'home'; render(); return; }
        if (!steps(unit)[i]) return;
        if (si !== i && isTestIdx(i) && !st[i]) { const n = S(i); n.left = null; }
        si = i; qi = Math.max(0, k || 0); view = 'q'; render();
      },
      setDevice(d) { opts.device = d; render(); },
      setSubmitted(s) { opts.submitted = s || {}; render(); },
      reset() { st = {}; si = -1; view = 'home'; render(); },
      position() { return { step: view === 'home' ? -1 : si, q: qi, view }; },
      destroy() { clearInterval(timer); root$.removeEventListener('click', onClick); root$.removeEventListener('input', onInput); el.innerHTML = ''; }
    };
    function isTestIdx(i) { const s = steps(unit)[i]; return s && s.kind === '테스트'; }
  }

  /* ---------- 인쇄(PDF)용 ---------- */
  function printHTML(unit, o) {
    o = o || {}; const ans = !!o.answers; const c = (unit && unit.content) || {};
    let h = `<div class="plp"><h1>${esc(unit.title || '')}</h1><div class="meta">${esc([unit.brand, unit.level, unit.category, c.subtitle].filter(Boolean).join(' · '))}</div>`;
    steps(unit).forEach((s, si) => {
      h += `<h2>${si + 1}. ${esc(s.title || s.item)}${s.kind === '테스트' ? ' (테스트)' : ''}</h2>`;
      if (s.guide) h += `<p class="g" style="color:#6b7280;margin:-4px 0 8px">${esc(s.guide)}</p>`;
      (s.questions || []).filter(Boolean).forEach((q, qi) => {
        h += `<div class="q">`;
        if (q.prompt) h += `<div class="p">${qi + 1}. ${esc(q.prompt)}${points(q) ? ` <span class="g">(${points(q)}점)</span>` : ''}</div>`;
        if (q.guide) h += `<div class="g">${esc(q.guide)}</div>`;
        if (safeUrl(q.image)) h += `<img src="${esc(safeUrl(q.image))}" alt="">`;
        switch (q.type) {
          case 'passage': h += `<div class="ps">${q.title ? `<b>${esc(q.title)}</b>\n` : ''}${esc(q.text || '')}</div>`; break;
          case 'wordcards':
            h += `<table><tr><th>단어</th><th>뜻</th><th>예문</th></tr>${(q.cards || []).filter((x) => x && x.word).map((x) => `<tr><td><b>${esc(x.word)}</b></td><td>${ans ? esc(x.meaning || '') : ''}</td><td>${esc(x.example || '')}</td></tr>`).join('')}</table>`; break;
          case 'choice':
            if (q.passage) h += `<div class="ps">${esc(q.passage)}</div>`;
            h += `<ol class="o" type="A">${(q.options || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`; break;
          case 'blank': {
            const parts = parseBlank(q.text);
            const bank = shuffle(blankAnswers(q).map((s) => s.a[0]).concat(q.extra || []));
            if (q.bank !== false) h += `<div class="g">보기: ${bank.map(esc).join(' · ')}</div>`;
            h += `<div class="ps">${parts.map((p) => (typeof p === 'string' ? esc(p) : `<span class="blk">${ans ? esc(p.a[0]) : '&nbsp;'}</span>`)).join('')}</div>`; break;
          }
          case 'order': h += `<div>${shuffle((q.items || []).slice()).map((x) => `<div>(&nbsp;&nbsp;&nbsp;) ${esc(x)}</div>`).join('')}</div>`; break;
          case 'build': h += `<div>${shuffle((q.blocks || []).concat(q.extra || [])).map((x) => `<span class="blk" style="min-width:0;padding:0 6px;border:1px solid #dde2ea;border-radius:6px;margin:2px">${esc(x)}</span>`).join(' ')}</div><div class="ln"></div>`; break;
          case 'writing': h += `${q.words_hint ? `<div class="g">오늘의 단어: ${esc(q.words_hint)}</div>` : ''}${'<div class="ln"></div>'.repeat(6)}`; break;
        }
        if (ans && answerText(q)) h += `<div class="ans">정답: ${esc(answerText(q))}${q.explain ? ` · ${esc(q.explain)}` : ''}</div>`;
        h += `</div>`;
      });
    });
    return h + `</div>`;
  }

  /* 자료 점검: 빠진 것 목록 */
  function check(content) {
    const out = []; const ss = (content && content.steps) || [];
    const items = new Set();
    ss.forEach((s, i) => {
      const n = `${i + 1}단계`;
      if (!/^[a-z0-9_-]{1,40}$/.test(s.item || '')) out.push(`${n}: 단계 코드는 소문자·숫자·-·_ 만 써요`);
      if (items.has(s.item)) out.push(`${n}: 단계 코드 「${s.item}」가 겹쳐요`); items.add(s.item);
      if (!KINDS.includes(s.kind)) out.push(`${n}: 종류(숙제·라이팅·테스트)를 골라요`);
      (s.questions || []).forEach((q, k) => {
        const m = `${n} ${k + 1}번`;
        if (q.type === 'choice' && (!(q.options || []).length || q.options[q.answer] == null)) out.push(`${m}: 보기와 정답을 정해요`);
        if (q.type === 'blank' && !blankAnswers(q).length) out.push(`${m}: [정답] 처럼 빈칸을 넣어요`);
        if (q.type === 'order' && (q.items || []).length < 2) out.push(`${m}: 문장을 2개 넘게 넣어요`);
        if (q.type === 'build' && (q.blocks || []).length < 2) out.push(`${m}: 블록을 2개 넘게 넣어요`);
        if (q.type === 'wordcards' && !(q.cards || []).some((c) => c && c.word)) out.push(`${m}: 단어를 넣어요`);
      });
    });
    return out;
  }

  root.AtelierPlayer = { create, printHTML, check, grade, answerText, parseBlank, TYPES, KINDS, version: 1 };
})(typeof window !== 'undefined' ? window : this);
