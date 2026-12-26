// Shared rendering helpers, used by the quiz and by the explanation player.
const Q = (() => {
  const esc = Viz.esc;
  // three or more results in one line are stacked, so it fits a phone
  const stack = s => { const p = s.split(',\\; '); if (p.length < 3 || !p.every(x => x.includes("="))) return s; const k = p.length % 2 ? 1 : 2, r = []; for (let i = 0; i < p.length; i += k) r.push(p.slice(i, i + k).join(',\\quad ')); return `\\begin{gathered}${r.join('\\\\[2pt]')}\\end{gathered}`; };
  const tex = (s, big) => { if (big) s = stack(s); try { return katex.renderToString(s, { displayMode: !!big, throwOnError: false, strict: 'ignore' }); } catch { return esc(s); } };
  const rich = s => esc(s).replace(/\$([^$]+)\$/g, (_, m) => tex(m.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')));
  const cell = (c, l) => Array.isArray(c) ? rich(c[l]) : /\$/.test(c) ? rich(c) : `<span class="ltr">${esc(c)}</span>`;
  // hi: optional highlight layers, each a list of [row, col]
  const tableHTML = (t, l, s = {}) => {
    const num = !Array.isArray(t.rows[0][0]) && !Array.isArray(t.head[0]);
    const lv = (r, c) => { const k = (s.l || []).map(set => set.some(p => p[0] === r && p[1] === c - 1)).lastIndexOf(true); return k; };
    return `<div class="tb scroll${num ? ' num' : ''}"><table><thead><tr>${t.head.map(h => `<th scope="col">${cell(h, l)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r, i) => `<tr>${r.map((c, j) => j ? `<td${lv(i, j) >= 0 ? ` data-hi="${lv(i, j) + 1}"${lv(i, j) === s.l.length - 1 ? ' data-top="1"' : ''}` : ''}>${cell(c, l)}</td>` : `<th scope="row">${cell(c, l)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  const givenHTML = (q, l, w, noFig) => (q.table ? tableHTML(q.table, l) : '') + (q.data ? `<div class="chips">${q.data.map(d => `<span>${d}</span>`).join('')}</div>` : '') + (q.sums ? `<div class="sums">${q.sums.split(/,\\; ?/).map(s => tex(s)).join('')}</div>` : '') + (q.fig ? `<div class="fig vfig">${Viz.draw(q.fig, l, w, 0, 1)}</div>` : '');
  const optHTML = (q, i, l, plain) => { const o = q.opts[i]; return o.viz ? `<span class="vfig" style="display:block;width:100%${plain ? ';min-width:240px;color:#fff' : ''}">${plain ? (l ? 'Box 8 to 14, median 11' : 'الصندوق من 8 إلى 14 والوسيط 11') : Viz.draw(o.viz, l, 300, 0, 2)}</span>` : Array.isArray(o.v) ? rich(o.v[l]) : /^\$|\$/.test(o.v) ? rich(o.v) : tex(o.v); };
  // shrink formulas that are a little too wide; very wide ones scroll
  const fit = root => root.querySelectorAll('.tex').forEach(e => { e.style.fontSize = ''; const k = e.clientWidth / e.scrollWidth; if (k < .995) e.style.fontSize = Math.max(13.5, parseFloat(getComputedStyle(e).fontSize) * k * .97) + 'px'; });
  return { esc, tex, rich, tableHTML, givenHTML, optHTML, fit };
})();
// table highlights follow the same levels as the drawings
{ const base = Viz.level; Viz.level = (root, n) => { base(root, n); root.querySelectorAll('[data-hi]').forEach(e => { const on = +e.dataset.hi <= n; const top = e.dataset.top, vid = e.closest('.vid'); e.style.background = on ? top ? 'var(--v1)' : 'var(--vf)' : ''; e.style.color = on && top ? vid ? '#052b30' : 'light-dark(#fff,#052b30)' : ''; }); }; }

{
  const $ = (s, r = document) => r.querySelector(s), app = $('#app');
  const KEY = 'waseet1', byId = Object.fromEntries(BANK.map(q => [q.id, q])), top = Object.fromEntries(TOPICS.map(t => [t.id, t])), inTopic = t => BANK.filter(q => q.t === t);
  const D = { lang: 0, sol: null, sel: TOPICS.map(t => t.id), n: 10, mode: 'p', own: false, done: {}, run: null };
  let st = { ...D };
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); st = { ...D, ...s }; st.sel = st.sel.filter(t => top[t]); st.done ||= {}; if (st.run && !(st.run.ids?.length && st.run.ids.every(i => byId[i]))) st.run = null; } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { } };
  const ic = { ok: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 11l4 4 8-10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>', no: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' };
  const cnt = (n, l) => l ? `${n} question${n === 1 ? '' : 's'}` : n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالين' : n <= 10 ? `${n} أسئلة` : `${n} سؤال`;
  const LT = ['أ ب ج د'.split(' '), 'A B C D'.split(' ')];
  const X = {
    name: ['وسيط', 'Waseet'], other: ['English', 'عربي'],
    h1: ['تدرّب على الإحصاء لين تضبطه', 'Practise statistics until it clicks'],
    lead: [`${BANK.length} سؤال على منهج الإحصاء والاحتمالات. كل سؤال معه حله خطوة بخطوة، وشرح بالصوت والرسم يوضح ليش اخترنا هالطريقة.`, `${BANK.length} questions on probability and statistics. Each one comes with a step-by-step solution and a narrated drawing that shows why the method fits.`],
    quick: ['ابدأ 10 أسئلة منوعة', 'Start 10 mixed questions'], choose: ['اختر الأقسام', 'Choose topics'],
    hint: ['اسحب أي نقطة وشوف وش يتغير', 'Drag any point and see what changes'],
    resume: ['عندك اختبار ما كمّلته، وقفت عند السؤال', 'You have an unfinished quiz, stopped at question'], cont: ['كمّل', 'Continue'],
    pick: ['وش تبي تراجع؟', 'What do you want to review?'], pickSub: ['كل الأقسام مختارة. اضغط على قسم عشان تتدرب عليه لحاله.', 'Every topic is selected. Press one to practise it on its own.'], pickSome: [n => `اخترت ${n === 1 ? 'قسم واحد' : n === 2 ? 'قسمين' : n <= 10 ? n + ' أقسام' : n + ' قسم'}.`, n => `${n} topic${n === 1 ? '' : 's'} selected.`], pickNone: ['اختر قسم واحد على الأقل عشان تبدأ.', 'Choose at least one topic to start.'],
    all: ['اختر الكل', 'Select all'], none: ['شيل الكل', 'Clear all'],
    own: ['بس أسئلة أوراق المادة', 'Only questions from the course papers'],
    count: ['كم سؤال', 'How many'], every: ['الكل', 'All'], mode: ['الطريقة', 'Mode'], p: ['تدريب', 'Practice'], e: ['اختبار', 'Exam'],
    modeP: ['تشوف الحل بعد كل سؤال', 'See the solution after each question'], modeE: ['النتيجة والحلول في الآخر', 'Score and solutions at the end'],
    go: ['ابدأ', 'Start'], retry: ['أسئلة تحتاج مراجعة:', 'Questions to go over again:'], retryB: ['راجعها', 'Review them'],
    foot: ['الأسئلة مبنية على ملخص وأوراق مقرر STA 1101. الربيعات محسوبة بطريقة وسيط النصفين مثل ملخص المادة.', 'Questions follow the STA 1101 notes and papers. Quartiles use the median-of-halves method, as in the course notes.'], foot2: ['تقدمك محفوظ على جهازك بس. صوت الشرح مولّد آليًا.', 'Your progress is saved only on this device. The narration is a generated voice.'],
    q: ['سؤال', 'Question'], of: ['من', 'of'], quit: ['إنهاء', 'Finish'], leave: ['رجوع للأقسام', 'Back to topics'], streak: [n => `${n} صح ورا بعض`, n => `${n} in a row`],
    show: ['أظهر الجواب', 'Show the answer'], next: ['السؤال التالي', 'Next question'], prev: ['السابق', 'Previous'], fin: ['شوف نتيجتك', 'See your results'], hand: ['سلّم الاختبار', 'Hand in'],
    keys: ['من الكيبورد: 1 إلى 4 للاختيار، وEnter للسؤال التالي.', 'Keyboard: 1 to 4 to answer, Enter for the next question.'],
    left: [n => `باقي ${cnt(n, 0)} بدون جواب.`, n => `${cnt(n, 1)} still unanswered.`],
    right: ['إجابتك صحيحة', 'That is right'], wrong: ['مو هذا الجواب', 'Not this one'], shown: ['هذا الجواب مع طريقة الحل', 'Here is the answer and how to get it'], skipped: ['ما جاوبت على هالسؤال', 'You did not answer this one'],
    sol: ['الحل بـ', 'Solution in'], ar: ['العربي', 'Arabic'], en: ['الإنجليزي', 'English'],
    way: ['الطريقة', 'The method'], why: ['ليش هالطريقة بالذات؟', 'Why this method?'], steps: ['الحل خطوة بخطوة', 'Step by step'], ans: ['الجواب', 'Answer'], pic: ['الحل بالرسم', 'The solution as a picture'], trap: ['انتبه لهالنقطة', 'Watch out for this'],
    src: { exam: ['من ورقة الاختبار', 'From the exam paper'], sheet: ['من ورقة التمارين', 'From the exercise sheet'], notes: ['من ملخص المادة', 'From the course notes'] },
    head: [p => p === 1 ? 'كلها صح، ضابطها' : p >= .8 ? 'ممتاز، باقي لك لمسات بسيطة' : p >= .5 ? 'ماشي زين، ركّز على اللي فاتك' : 'بداية، والحلول تحت توضح لك الطريق', p => p === 1 ? 'All correct. You have this.' : p >= .8 ? 'Strong work, only small gaps left' : p >= .5 ? 'Good progress. Go over what you missed.' : 'A start. The solutions below show the way.'],
    took: ['الوقت', 'Time'], again: ['أعد اللي غلطت فيه', 'Retry what you missed'], fresh: ['اختبار جديد', 'New quiz'], by: ['نتيجتك حسب القسم', 'Your score by topic'], rev: ['راجع الأسئلة', 'Go over the questions'],
    a: { mean: ['المتوسط', 'Mean'], med: ['الوسيط', 'Median'], iqr: ['المدى الربيعي', 'IQR'] },
    say0: ['المتوسط يتحرك مع أي نقطة تسحبها. الوسيط يهتم بمن في النص بس.', 'The mean moves with any point you drag. The median only cares who is in the middle.'],
    say1: [v => `النقطة ${v} طلعت برا الحدود، يعني قيمة متطرفة. لاحظ كيف سحبت المتوسط أكثر من الوسيط.`, v => `The point at ${v} is past the limits, so it is an outlier. See how it pulls the mean more than the median.`],
    dot: ['نقطة', 'Point'],
  };
  const t = k => X[k][st.lang], solL = () => st.sol ?? st.lang;
  const go = h => { Player.stop(); if (location.hash.slice(1) !== h) location.hash = h; else route(); };

  function frame() {
    const l = st.lang; document.documentElement.lang = l ? 'en' : 'ar'; document.documentElement.dir = l ? 'ltr' : 'rtl';
    $('#top').innerHTML = `<div class="wrap"><button class="logo" type="button" id="home" aria-label="${t('name')}, ${t('leave')}"><svg viewBox="0 0 38 26" aria-hidden="true"><path d="M1 13h8M29 13h8M1 8v10M37 8v10" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><rect x="9" y="2" width="20" height="22" rx="4" fill="#2cc9c4"/><path d="M17 2v22" stroke="#052b30" stroke-width="3.4"/></svg>${t('name')}</button><button class="btn line" type="button" id="lang" lang="${l ? 'ar' : 'en'}">${t('other')}</button></div>`;
    $('#home').onclick = () => go(''); $('#lang').onclick = () => { Player.stop(); st.lang = l ? 0 : 1; st.sol = null; save(); const y = scrollY; route(true); scrollTo(0, y); $('#lang').focus({ preventScroll: true }); };
    $('#foot').innerHTML = `<div class="wrap"><p>${t('foot')}</p><p>${t('foot2')}</p></div>`;
  }

  /* ---------- start page ---------- */
  const pool = () => BANK.filter(q => st.sel.includes(q.t) && (!st.own || q.src));
  const missed = () => BANK.filter(q => st.done[q.id] === 0);
  function home() {
    const l = st.lang, run = st.run && !st.run.over;
    app.innerHTML = `<section class="hero"><div class="in"><div><h1>${t('h1')}</h1><p class="lead">${t('lead')}</p><div class="acts"><button class="btn main" id="quick" type="button">${t('quick')}</button><button class="btn line" id="tops" type="button">${t('choose')}</button></div></div><div class="play" id="play"></div></div></section>
    <div class="wrap" id="strips">${run ? `<div class="strip"><span>${t('resume')} ${st.run.i + 1} ${t('of')} ${st.run.ids.length}</span><button class="txt" id="cont" type="button">${t('cont')}</button></div>` : ''}${missed().length ? `<div class="strip"><span>${t('retry')} ${missed().length}</span><button class="txt" id="retry" type="button">${t('retryB')}</button></div>` : ''}</div>
    <section class="pick wrap" id="pick"><div class="top"><div><h2>${t('pick')}</h2><p id="psub"></p></div><button class="txt" id="all" type="button"></button></div>
    ${GROUPS.map(g => `<div class="grp"><h3>${g.name[l]}</h3><div class="tps c${TOPICS.filter(x => x.g === g.id).length}">${TOPICS.filter(x => x.g === g.id).map(x => { const qs = inTopic(x.id), ok = qs.filter(q => st.done[q.id] === 1).length; return `<button class="tp" type="button" data-t="${x.id}"><span class="bx">${ic.ok}</span><span><b>${x.name[l]}</b><small>${x.desc[l]}</small></span><span class="ct${ok === qs.length ? ' full' : ''}"><span class="ltr">${ok}/${qs.length}</span></span></button>`; }).join('')}</div></div>`).join('')}
    <button class="sw" type="button" role="switch" id="own" style="margin-top:20px"><i></i><span>${t('own')}</span></button></section>
    <div class="bar"><div class="wrap"><div class="f"><span>${t('count')}</span><div class="seg" role="group" aria-label="${t('count')}">${[5, 10, 20, 0].map(n => `<button type="button" data-n="${n}">${n || t('every')}</button>`).join('')}</div></div><div class="f"><span>${t('mode')}</span><div class="seg" role="group" aria-label="${t('mode')}">${['p', 'e'].map(m => `<button type="button" data-m="${m}" title="${t(m === 'p' ? 'modeP' : 'modeE')}">${t(m)}</button>`).join('')}</div></div><button class="btn main go" id="go" type="button"></button></div></div>`;
    const sync = () => {
      const all = st.sel.length === TOPICS.length, n = pool().length, k = st.n ? Math.min(st.n, n) : n;
      app.querySelectorAll('.tp').forEach(b => b.setAttribute('aria-pressed', st.sel.includes(b.dataset.t)));
      app.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === st.n)); app.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === st.mode));
      $('#own').setAttribute('aria-checked', st.own); $('#all').textContent = t(all ? 'none' : 'all');
      $('#psub').textContent = all ? t('pickSub') : st.sel.length ? t('pickSome')(st.sel.length) : t('pickNone');
      $('#go').disabled = !n; $('#go').textContent = n ? `${t('go')} ${cnt(k, l)}` : t('go'); save();
    };
    app.querySelectorAll('.tp').forEach(b => b.onclick = () => { const id = b.dataset.t, all = st.sel.length === TOPICS.length; st.sel = all ? [id] : st.sel.includes(id) ? st.sel.filter(x => x !== id) : [...st.sel, id]; sync(); });
    app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { st.n = +b.dataset.n; sync(); }); app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.mode = b.dataset.m; sync(); });
    $('#own').onclick = () => { st.own = !st.own; sync(); }; $('#all').onclick = () => { st.sel = st.sel.length === TOPICS.length ? [] : TOPICS.map(x => x.id); sync(); };
    $('#go').onclick = () => begin(choose(pool(), st.n), st.mode); $('#quick').onclick = () => begin(choose(BANK, 10), 'p');
    $('#tops').onclick = () => $('#pick').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    if (run) $('#cont').onclick = () => go('quiz'); if ($('#retry')) $('#retry').onclick = () => begin(shuf(missed()).slice(0, 20), 'p');
    sync(); toy($('#play'));
  }

  // the draggable data set on the start page
  let pts = [4, 6, 7, 9, 10, 12, 21];
  function toy(el) {
    const l = st.lang, W = 440, x = v => 20 + v / 30 * (W - 40);
    el.innerHTML = `<p class="hint">${t('hint')}</p><svg viewBox="0 0 ${W} 192" direction="ltr"><g class="b"></g><line x1="12" x2="${W - 12}" y1="144" y2="144" stroke="var(--vl)" stroke-width="2"/>${[0, 5, 10, 15, 20, 25, 30].map(v => `<text x="${x(v)}" y="186" text-anchor="middle" font-size="14">${v}</text>`).join('')}<g class="m"><path d="M0 147l10 16h-20z" fill="var(--v2)"/></g>${pts.map((_, i) => `<g class="dot" data-i="${i}" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="30" aria-label="${t('dot')} ${i + 1}"><circle r="22" fill="transparent"/><circle class="c" r="10" fill="var(--v1)"/></g>`).join('')}</svg><dl>${['mean', 'med', 'iqr'].map(k => `<div><dt>${X.a[k][l]}</dt><dd class="${k}"></dd></div>`).join('')}</dl><p class="say"></p>`;
    const svg = $('svg', el), mid = a => a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
    const upd = () => {
      const s = [...pts].sort((a, b) => a - b), h = s.length >> 1, q1 = mid(s.slice(0, h)), q2 = mid(s), q3 = mid(s.slice(-h)), i = q3 - q1, inn = s.filter(v => v >= q1 - 1.5 * i && v <= q3 + 1.5 * i), out = s.filter(v => !inn.includes(v)), m = s.reduce((a, b) => a + b) / s.length;
      $('.b', svg).innerHTML = `<path d="M${x(inn[0])} 44H${x(q1)}M${x(q3)} 44H${x(inn.at(-1))}M${x(inn[0])} 34v20M${x(inn.at(-1))} 34v20" stroke="#052b30" stroke-width="2.5" fill="none"/><rect x="${x(q1)}" y="18" width="${Math.max(3, x(q3) - x(q1))}" height="52" rx="6" fill="var(--vf)" stroke="#052b30" stroke-width="2.5"/><path d="M${x(q2)} 18v52" stroke="var(--v2)" stroke-width="5"/>` + out.map(v => `<circle cx="${x(v)}" cy="44" r="7" fill="none" stroke="var(--v2)" stroke-width="3"/>`).join('');
      $('.m', svg).setAttribute('transform', `translate(${x(m)} 0)`); const seen = {};
      el.querySelectorAll('.dot').forEach((g, k) => { const v = pts[k], c = seen[v] = (seen[v] || 0) + 1; g.setAttribute('transform', `translate(${x(v)} ${132 - (c - 1) * 19})`); g.setAttribute('aria-valuenow', v); $('.c', g).setAttribute('fill', out.includes(v) ? 'var(--v2)' : 'var(--v1)'); });
      $('.mean', el).textContent = Viz.num(m, 1); $('.med', el).textContent = q2; $('.iqr', el).textContent = Viz.num(i, 1); $('.say', el).textContent = out.length ? t('say1')(out.at(-1)) : t('say0');
    };
    el.querySelectorAll('.dot').forEach((g, k) => {
      const mv = e => { const r = svg.getBoundingClientRect(); pts[k] = Math.max(0, Math.min(30, Math.round(((e.clientX - r.left) / r.width * W - 20) / (W - 40) * 30))); upd(); };
      g.onpointerdown = e => { e.preventDefault(); g.focus({ preventScroll: true }); g.setPointerCapture(e.pointerId); g.onpointermove = mv; }; g.onpointerup = g.onpointercancel = () => g.onpointermove = null;
      g.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); pts[k] = Math.max(0, Math.min(30, pts[k] + d)); upd(); } };
    }); upd();
  }

  /* ---------- quiz ---------- */
  const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  // spread the picks evenly over topics, new questions first, then missed, then ones already solved
  function choose(from, n) {
    const by = {}; shuf(from).sort((a, b) => (st.done[a.id] === 1) - (st.done[b.id] === 1) || (st.done[a.id] === 0) - (st.done[b.id] === 0)).forEach(q => (by[q.t] ??= []).push(q));
    const out = [], keys = shuf(Object.keys(by)), want = n || from.length; while (out.length < want && keys.some(k => by[k].length)) for (const k of keys) if (by[k].length && out.length < want) out.push(by[k].shift()); return shuf(out);
  }
  function begin(qs, mode) { if (!qs.length) return; st.run = { ids: qs.map(q => q.id), perm: qs.map(() => shuf([0, 1, 2, 3])), a: qs.map(() => null), mode, i: 0, t: Date.now(), over: false }; save(); go('quiz'); }
  const good = (r, i) => r.a[i] === 0, record = (r, i) => { st.done[r.ids[i]] = good(r, i) ? 1 : 0; };

  function solution(el, q, a, chosen) { // a: chosen option index, -1 when shown without answering, null when skipped
    const l = solL(), T = k => X[k][l], ok = a === 0, w = q.opts[a]?.why;
    el.dir = l ? 'ltr' : 'rtl'; el.lang = l ? 'en' : 'ar';
    const lv = q.steps.map((s, i) => s[3] ?? i + 1), max = Math.max(1, ...lv);
    const v = Viz.draw(q.viz, l, el.clientWidth || 700, max, 0, Q.tableHTML);
    el.innerHTML = `<div class="verdict ${ok ? 'y' : a > 0 ? 'w' : 's'}"><b>${ok ? T('right') : a > 0 ? T('wrong') : a === -1 ? T('shown') : T('skipped')}</b>${w ? Q.rich(w[l]) : ''}</div>
    <div class="hd"><div class="ans"><span>${T('ans')}</span><span class="v">${Q.optHTML(q, 0, l, true)}</span></div><div class="seg" role="group" aria-label="${T('sol')}"><button type="button" data-s="0" lang="ar">عربي</button><button type="button" data-s="1" lang="en">English</button></div></div>
    <div class="vid"></div>
    <div class="how"><div><h3>${T('way')}: ${Q.rich(q.method[l])}</h3><div class="form tex" style="margin-top:10px">${Q.tex(q.f, true)}</div></div><div><h3>${T('why')}</h3><p>${Q.rich(q.cue[l])}</p></div></div>
    <div><h3>${T('steps')}</h3><ol class="steps">${q.steps.map(s => `<li><p>${Q.rich(s[l])}</p>${s[2] ? `<div class="tex">${Q.tex(s[2], true)}</div>` : ''}</li>`).join('')}</ol></div>
    ${v && q.viz.k !== 'chk' ? `<div class="vfig pic"><h3 style="margin-bottom:10px">${T('pic')}</h3>${v}</div>` : ''}
    <div class="trap"><h3>${T('trap')}</h3><p>${Q.rich(q.trap[l])}</p></div>`;
    const pic = $('.pic', el); if (pic) Viz.level(pic, 99);
    el.querySelectorAll('[data-s]').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.s === l); b.onclick = () => { Player.stop(); st.sol = +b.dataset.s; save(); solution(el, q, a); $(`[data-s="${st.sol}"]`, el).focus({ preventScroll: true }); }; });
    Player.mount($('.vid', el), q, l); Q.fit(el);
  }

  function quiz() {
    const r = st.run; if (!r) return go(''); if (r.over) return go('result');
    const l = st.lang, i = r.i, q = byId[r.ids[i]], n = r.ids.length, prac = r.mode === 'p', done = prac && r.a[i] !== null, last = i === n - 1;
    let k = 0; if (prac) for (let j = done ? i : i - 1; j >= 0 && good(r, j); j--) k++;
    app.innerHTML = `<div class="quiz"><div class="qtop"><span class="n">${t('q')} ${i + 1} ${t('of')} ${n}</span>${k > 1 ? `<span class="run">${t('streak')(k)}</span>` : ''}<button class="txt x" id="quit" type="button">${t(r.a.some(a => a !== null) ? 'quit' : 'leave')}</button></div>
    <div class="tick" aria-hidden="true">${n <= 40 ? r.ids.map((_, j) => `<i class="${j === i && !done ? 'cur' : r.a[j] === null ? '' : !prac ? 'a' : good(r, j) ? 'y' : 'w'}"></i>`).join('') : `<i class="cur" style="flex:${i + 1}"></i><i style="flex:${n - i - 1}"></i>`}</div>
    <div class="kind"><b>${top[q.t].name[l]}</b><span lang="${l ? 'ar' : 'en'}" dir="${l ? 'rtl' : 'ltr'}">${top[q.t].name[1 - l]}</span>${q.src ? `<span>${X.src[q.src][l]}</span>` : ''}</div>
    <h1 class="ask" tabindex="-1">${Q.rich(q.q[l])}</h1><div class="given"></div>
    <div class="opts">${r.perm[i].map((o, j) => `<button class="opt" type="button" data-o="${o}"><span class="k">${LT[l][j]}</span><span class="v">${Q.optHTML(q, o, l)}</span></button>`).join('')}</div>
    <div class="acts2"></div><p class="keys">${t('keys')}</p><div class="sol" hidden></div></div>`;
    const g = $('.given'), gh = Q.givenHTML(q, l, g.clientWidth || 700); gh ? g.innerHTML = gh : g.remove();
    const acts = $('.acts2'), sol = $('.sol'), left = r.a.filter(a => a === null).length;
    const paint = () => {
      const a = r.a[i], over = prac && a !== null;
      app.querySelectorAll('.opt').forEach(b => { const o = +b.dataset.o; b.disabled = over; if (over) { b.classList.toggle('y', o === 0); b.classList.toggle('w', o === a && o !== 0); if (o === 0 || o === a) $('.k', b).innerHTML = o === 0 ? ic.ok : ic.no; } else if (!prac) b.setAttribute('aria-pressed', o === a); });
      acts.innerHTML = prac ? (over ? `<button class="btn main" id="next" type="button">${t(last ? 'fin' : 'next')}</button>` : `<button class="btn line" id="show" type="button">${t('show')}</button>`) + (i ? `<button class="txt" id="prev" type="button">${t('prev')}</button>` : '')
        : `<button class="btn main" id="next" type="button">${t(last ? 'hand' : 'next')}</button>${i ? `<button class="txt" id="prev" type="button">${t('prev')}</button>` : ''}${last && left ? `<span class="end">${t('left')(r.a.filter(a => a === null).length)}</span>` : ''}`;
      if ($('#show')) $('#show').onclick = () => answer(-1); if ($('#next')) $('#next').onclick = () => last ? finish() : move(1); if ($('#prev')) $('#prev').onclick = () => move(-1);
      if (over) { sol.hidden = false; solution(sol, q, a); sol.nextElementSibling?.remove(); sol.insertAdjacentHTML('afterend', `<div class="acts2" style="margin-top:24px"><button class="btn main" type="button" id="next2">${t(last ? 'fin' : 'next')}</button></div>`); $('#next2').onclick = () => $('#next').click(); }
    };
    const answer = o => { if (prac && r.a[i] !== null) return; r.a[i] = o; if (prac) record(r, i); save(); paint(); if (prac) { const tk = app.querySelectorAll('.tick i'); if (n <= 40) tk[i].className = o === 0 ? 'y' : 'w'; $('#quit').textContent = t('quit'); $('#live').textContent = o === 0 ? t('right') : o > 0 ? t('wrong') : t('shown'); $('#next').focus({ preventScroll: true }); const y = $('.verdict').getBoundingClientRect(); if (y.bottom > innerHeight) acts.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } else if (last) { const e = $('.end'); if (e && !r.a.includes(null)) e.remove(); } };
    app.querySelectorAll('.opt').forEach(b => b.onclick = () => answer(+b.dataset.o));
    $('#quit').onclick = () => r.a.some(a => a !== null) ? finish() : (st.run = null, save(), go(''));
    paint();
  }
  const move = d => { Player.stop(); st.run.i += d; save(); quiz(); scrollTo(0, 0); $('.ask').focus({ preventScroll: true }); };
  function finish() { const r = st.run; r.over = true; r.end = Date.now(); if (r.mode === 'e') r.ids.forEach((_, i) => { if (r.a[i] !== null) record(r, i); }); else { const k = r.a.map((a, i) => a === null ? -1 : i).filter(i => i >= 0); for (const f of ['ids', 'perm', 'a']) r[f] = k.map(i => r[f][i]); } save(); go('result'); }

  addEventListener('keydown', e => {
    if (location.hash !== '#quiz' || !st.run || e.ctrlKey || e.metaKey || e.altKey) return; const el = e.target;
    if (/^[1-4]$/.test(e.key)) { const b = app.querySelectorAll('.opt')[e.key - 1]; if (b && !b.disabled) { e.preventDefault(); b.click(); } }
    else if (e.key === 'Enter' && !el.closest?.('button,[role=slider],summary') && $('#next')) { e.preventDefault(); $('#next').click(); }
  });

  /* ---------- results ---------- */
  function result() {
    const r = st.run; if (!r) return go(''); if (!r.over) return go('quiz');
    const l = st.lang, n = r.ids.length, s = r.a.filter(a => a === 0).length, sec = Math.round((r.end - r.t) / 1000), by = {};
    r.ids.forEach((id, i) => { const b = by[byId[id].t] ??= [0, 0]; b[1]++; if (good(r, i)) b[0]++; });
    const bad = r.ids.filter((_, i) => !good(r, i));
    app.innerHTML = `<div class="res"><div class="score"><div class="big"><span class="ltr">${s}<small> / ${n}</small></span></div><div><h1 tabindex="-1">${t('head')(s / n)}</h1><p>${r.mode === 'e' && sec < 21600 ? `${t('took')} <span class="ltr">${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}</span>` : ''}</p><div class="acts2">${bad.length ? `<button class="btn main" id="again" type="button">${t('again')}</button>` : ''}<button class="btn ${bad.length ? 'line' : 'main'}" id="fresh" type="button">${t('fresh')}</button></div></div></div>
    <h2>${t('by')}</h2><ul class="by">${Object.entries(by).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([k, v]) => `<li><span>${top[k].name[l]}</span><span class="t"><i style="width:${v[0] / v[1] * 100}%"></i></span><span class="c">${v[0]}/${v[1]}</span></li>`).join('')}</ul>
    <h2>${t('rev')}</h2><div class="rev">${r.ids.map((id, i) => `<details data-i="${i}"><summary><span class="mk ${good(r, i) ? 'y' : 'w'}">${good(r, i) ? ic.ok : ic.no}</span><span>${Q.rich(byId[id].q[l])}<small>${top[byId[id].t].name[l]}</small></span></summary><div class="body"><div class="given" style="margin:0"></div><div class="sol" style="margin-top:16px"></div></div></details>`).join('')}</div></div>`;
    app.querySelectorAll('.rev details').forEach(d => d.ontoggle = () => { const i = +d.dataset.i, sl = $('.sol', d); if (!d.open) { Player.stop(); return; } if (!sl.innerHTML) { const q = byId[r.ids[i]]; $('.given', d).innerHTML = Q.givenHTML(q, l, d.clientWidth - 40); solution(sl, q, r.a[i]); } });
    if (bad.length) $('#again').onclick = () => begin(shuf(bad.map(i => byId[i])), 'p'); $('#fresh').onclick = () => { st.run = null; save(); go(''); };
  }

  function route(keep) { Player.stop(); frame(); const h = location.hash.slice(1); (h === 'quiz' ? quiz : h === 'result' ? result : home)(); if (keep !== true) { scrollTo(0, 0); if (h) $('h1', app)?.focus({ preventScroll: true }); } }
  addEventListener('hashchange', route);
  let rw = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - rw) > 40) { rw = innerWidth; Q.fit(app); } });
  document.fonts?.ready.then(() => Q.fit(app));
  route();
}
