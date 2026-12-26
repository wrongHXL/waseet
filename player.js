// The explanation player: narrated scenes, drawn live, in step with one audio file per question and language.
const Player = (() => {
  let open = null;
  const S = { ar: { t: 'شاهد شرح هالمسألة', s: 'ثانية، بالصوت والرسم', play: 'تشغيل', pause: 'إيقاف مؤقت', sp: 'سرعة الصوت', seek: 'مكان الشرح', need: 'المطلوب', clue: 'كيف نعرف الطريقة؟', way: 'الطريقة', step: 'خطوة', end: 'انتبه لهالنقطة', ans: 'الجواب', mute: 'الصوت ما اشتغل على جهازك، فالشرح ماشي بالنص والرسم.' },
    en: { t: 'Watch this one explained', s: 'seconds, with voice and drawings', play: 'Play', pause: 'Pause', sp: 'Playback speed', seek: 'Position', need: 'What we need', clue: 'How do we know the method?', way: 'The method', step: 'Step', end: 'Watch out for this', ans: 'Answer', mute: 'Sound did not start on your device, so this is playing with text and drawings.' } };
  const I = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor"/></svg>' };
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const stop = () => { if (open) { open.kill(); open = null; } };

  function mount(el, q, l) {
    const t = S[l ? 'en' : 'ar'], T = TIMES[q.id][l], total = T.at(-1), n = T.length - 1;
    el.className = 'vid'; el.dir = l ? 'ltr' : 'rtl'; el.lang = l ? 'en' : 'ar';
    el.innerHTML = `<button class="poster" type="button"><i>${I.play}</i><span><b>${t.t}</b><span>${Math.round(total)} ${t.s}</span></span></button>`;
    el.querySelector('.poster').onclick = () => { stop(); open = run(el, q, l, t, T, total, n); };
  }

  function run(el, q, l, t, T, total, n) {
    const steps = q.steps, lv = steps.map((s, i) => s[3] ?? i + 1), max = Math.max(1, ...lv), ansHTML = Q.optHTML(q, 0, l, true);
    el.innerHTML = `<div class="stage"><div class="cap0"></div><div class="v"></div><div class="cc"></div></div><div class="ctl"><button type="button" class="pp"></button><div class="trk" role="slider" tabindex="0" aria-label="${t.seek}" aria-valuemin="0" aria-valuemax="${Math.round(total)}">${T.slice(0, n).map((s, i) => `<span style="flex:${T[i + 1] - s}"><i></i></span>`).join('')}</div><span class="tm"></span><button type="button" class="sp" aria-label="${t.sp}">1×</button></div>`;
    const $ = s => el.querySelector(s), v = $('.v'), cap0 = $('.cap0'), cc = $('.cc'), pp = $('.pp'), trk = $('.trk'), bars = [...el.querySelectorAll('.trk i')], tm = $('.tm');
    const au = new Audio(`audio/${q.id}-${l ? 'en' : 'ar'}.mp3`); au.preload = 'auto';
    let cur = -1, raf = 0, silent = false, pos = 0, last = 0, playing = false, rate = 1, vizEl = null, dead = false;
    const width = () => v.clientWidth, hasViz = q.viz.k !== 'none';

    const viz = () => { const d = document.createElement('div'); d.innerHTML = Viz.draw(q.viz, l, width(), max, 0, Q.tableHTML); return d; };
    function scene(i) {
      const back = i < cur; cur = i; const k = i - 3, isStep = k >= 0 && k < steps.length;
      if (i < 3 || i === n - 1 || !vizEl || !vizEl.isConnected || back) { v.innerHTML = ''; vizEl = null; }
      if (i === 0) { cap0.textContent = t.need; v.innerHTML = `<div class="big">${Q.rich(q.goal[l][0].toUpperCase() + q.goal[l].slice(1))}</div>${Q.givenHTML(q, l, width(), 1)}`; }
      else if (i === 1) { cap0.textContent = t.clue; v.innerHTML = Q.givenHTML(q, l, width(), 1) || `<div class="big" style="font-size:18px;font-weight:500">${Q.rich(q.q[l])}</div>`; }
      else if (i === 2) { cap0.textContent = t.way; v.innerHTML = `<div class="big">${Q.rich(q.method[l])}</div><div class="tex eq now">${Q.tex(q.f, true)}</div>`; }
      else if (isStep) {
        cap0.textContent = `${t.step} ${k + 1} / ${steps.length}`;
        if (hasViz) { if (!vizEl) { vizEl = viz(); v.append(vizEl); Viz.level(vizEl, k ? lv[k - 1] : 0); vizEl.getBoundingClientRect(); } Viz.level(vizEl, k === steps.length - 1 ? 99 : lv[k]); v.querySelectorAll('.eq').forEach(e => e.remove()); }
        else { v.innerHTML = steps.slice(0, k).filter(s => s[2]).map(s => `<div class="tex eq old">${Q.tex(s[2], true)}</div>`).join(''); }
        if (steps[k][2]) v.insertAdjacentHTML('beforeend', `<div class="tex eq now">${Q.tex(steps[k][2], true)}</div>`);
      } else { cap0.textContent = t.end; v.innerHTML = `<div class="big">${t.ans}</div><div class="res">${ansHTML}</div>`; }
      cc.innerHTML = Q.rich([q.goal, q.cue, null, ...steps, q.trap][i]?.[l] ?? q.method[l]);
      if (i === 0) cc.textContent = l ? `This one is about ${TOPICS.find(x => x.id === q.t).name[1]}.` : `السؤال من قسم ${TOPICS.find(x => x.id === q.t).name[0]}.`;
      Q.fit(v); squeeze();
    }
    // everything in a scene has to fit the stage: drop the oldest lines first, then make the drawing smaller
    const over = () => [...v.children].reduce((s, c) => s + c.offsetHeight, 12 * (v.children.length - 1)) - v.clientHeight;
    function squeeze() {
      const g = v.querySelector('svg'); if (g) g.style.maxHeight = '';
      while (over() > 0 && v.querySelector('.old')) v.querySelector('.old').remove();
      const o = over(); if (o > 0 && g) g.style.maxHeight = Math.max(120, g.getBoundingClientRect().height - o) + 'px';
    }
    const now = () => silent ? pos : au.currentTime;
    function paint() {
      const c = Math.min(now(), total); let i = n - 1; while (i > 0 && c < T[i] - .05) i--;
      if (i !== cur) scene(i);
      bars.forEach((b, j) => b.style.transform = `scaleX(${Math.max(0, Math.min(1, (c - T[j]) / (T[j + 1] - T[j])))})`);
      tm.textContent = `${mmss(c)} / ${mmss(total)}`; trk.setAttribute('aria-valuenow', Math.round(c)); trk.setAttribute('aria-valuetext', mmss(c));
    }
    function btn() { pp.innerHTML = playing ? I.pause : I.play; pp.setAttribute('aria-label', playing ? t.pause : t.play); }
    function loop(ts) { if (dead) return; if (silent && playing) { pos += (ts - last) / 1000 * rate; if (pos >= total) { pos = total; playing = false; btn(); } } last = ts; paint(); if (playing) raf = requestAnimationFrame(loop); }
    const start = () => { playing = true; btn(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); };
    function mute() { if (silent || dead) return; pos = au.currentTime || 0; silent = true; au.removeAttribute('src'); if (!el.querySelector('.note')) el.insertAdjacentHTML('beforeend', `<div class="note">${t.mute}</div>`); start(); }
    function play() { if (now() >= total - .15) seek(0); if (silent) return start(); au.playbackRate = rate; const p = au.play(); start(); if (p) p.catch(e => { if (e.name !== 'AbortError') mute(); }); }
    function pause() { playing = false; if (!silent) au.pause(); btn(); }
    function seek(x) { x = Math.max(0, Math.min(total - .05, x)); if (silent) pos = x; else try { au.currentTime = x; } catch { } paint(); }
    au.onerror = () => { if (!silent) mute(); };
    au.onended = () => { playing = false; btn(); paint(); };
    au.onpause = () => { if (playing && !silent && !au.ended) { playing = false; btn(); } };
    pp.onclick = () => playing ? pause() : play();
    $('.sp').onclick = e => { rate = { 1: 1.25, 1.25: 1.5, 1.5: .75, .75: 1 }[rate]; au.playbackRate = rate; e.currentTarget.textContent = rate + '×'; };
    const at = e => { const r = trk.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * total); };
    trk.onpointerdown = e => { trk.setPointerCapture(e.pointerId); at(e); trk.onpointermove = at; }; trk.onpointerup = trk.onpointercancel = () => trk.onpointermove = null;
    trk.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const i = Math.max(0, Math.min(n - 1, cur + d)); seek(T[i] + .01); } };
    btn(); scene(0); paint(); play(); pp.focus({ preventScroll: true });
    if (el.getBoundingClientRect().bottom > innerHeight - 12) el.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return { kill() { dead = true; playing = false; cancelAnimationFrame(raf); au.onerror = au.onpause = au.onended = null; au.pause(); au.removeAttribute('src'); if (el.isConnected) mount(el, q, l); } };
  }
  return { mount, stop };
})();
