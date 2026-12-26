// Drawings. Each takes a spec and returns markup; parts tagged data-l="n" appear from level n on.
const Viz = (() => {
  const num = (x, d = 2) => String(+(+x).toFixed(d));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const step = span => { const p = 10 ** Math.floor(Math.log10(span / 5)), r = span / 5 / p; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p; };
  const iso = s => `\u2066${s}\u2069`; // keeps signs on the correct side of a number inside Arabic text
  const L = n => ` data-l="${n}"`;
  const tx = (x, y, s, o = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="15" ${o}>${esc(s)}</text>`;
  const svg = (W, H, b, label) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label || '')}" direction="ltr">${b}</svg>`;
  const pick = (a, l) => Array.isArray(a) ? a[l] : a;
  const words = { mean: ['المتوسط', 'Mean'], med: ['الوسيط', 'Median'], lo: ['الحد الأدنى', 'Lower limit'], up: ['الحد الأعلى', 'Upper limit'], out: ['متطرفة', 'Outlier'], time: ['الوقت اللي أخذته', 'Time taken'], dist: ['نفس المسافة', 'Same distance'], avg: ['متوسط السرعة', 'Average speed'], start: ['البداية', 'Start'], pt: ['نقطة المتوسطين', 'Point of means'], res: ['الباقي', 'Residual'], kmh: ['كم/س', 'km/h'] };
  const w = (k, l) => words[k][l];

  const V = {
    bars(s, l, W, max) {
      const H = 230, n = s.data.length, top = Math.max(...s.data, s.m) * 1.18, y = v => 196 - v / top * 170, bw = Math.min(64, (W - 110) / n * .66), gap = (W - 110) / n;
      let b = `<line x1="20" x2="${W - 90}" y1="196" y2="196" stroke="var(--vl)" stroke-width="1.5"/>`;
      s.data.forEach((v, i) => { const x = 20 + gap * (i + .5), miss = s.miss === i; b += `<g${miss ? L(max) : ''}><rect x="${x - bw / 2}" y="${y(v)}" width="${bw}" height="${196 - y(v)}" rx="6" fill="${miss ? 'var(--v2)' : 'var(--vf)'}"/>${tx(x, 188, num(v), 'font-weight="600"' + (miss ? ' style="fill:var(--v2t)"' : ''))}</g>${miss ? `<g class="q" ${L(0)}>${tx(x, 216, '?', 'font-weight="700"')}</g>` : ''}`; if (s.lab) b += tx(x, 216, s.lab[i]); });
      const ml = s.miss != null ? 0 : max;
      b += `<g${L(ml)}><line x1="20" x2="${W - 88}" y1="${y(s.m)}" y2="${y(s.m)}" stroke="var(--v2)" stroke-width="3" stroke-dasharray="7 5"/><text x="${W - 82}" y="${y(s.m) - 2}" font-size="15">${w('mean', l)}</text><text x="${W - 82}" y="${y(s.m) + 18}" font-size="17" font-weight="700">${num(s.m)}</text></g>`;
      return svg(W, H, b, w('mean', l) + ' ' + num(s.m));
    },
    dev(s, l, W, max) {
      const H = 240, lo = Math.min(...s.data, s.m - s.s), hi = Math.max(...s.data, s.m + s.s), pad = (hi - lo) * .16, y = v => 222 - (v - lo + pad) / (hi - lo + 2 * pad) * 206, gap = (W - 120) / s.data.length;
      let b = `<g${L(max)}><rect x="16" y="${y(s.m + s.s)}" width="${W - 116}" height="${y(s.m - s.s) - y(s.m + s.s)}" rx="8" fill="var(--vf)" opacity=".7"/><text x="${W - 92}" y="${y(s.m + s.s) + 5}" font-size="14">+${num(s.s)}</text><text x="${W - 92}" y="${y(s.m - s.s) + 5}" font-size="14">-${num(s.s)}</text></g>`;
      b += `<g${L(1)}><line x1="16" x2="${W - 100}" y1="${y(s.m)}" y2="${y(s.m)}" stroke="var(--v2)" stroke-width="2.5"/><text x="${W - 92}" y="${y(s.m) + 5}" font-size="15" font-weight="700">${w('mean', l)} ${num(s.m)}</text></g>`;
      s.data.forEach((v, i) => { const x = 16 + gap * (i + .5), d = v - s.m; if (d) b += `<line${L(2)} x1="${x}" x2="${x}" y1="${y(v)}" y2="${y(s.m)}" stroke="var(--v1)" stroke-width="3" stroke-dasharray="4 4"/>`; b += `<circle cx="${x}" cy="${y(v)}" r="7" fill="var(--v1)"/><text x="${x + 12}" y="${y(v) + (d < 0 ? 14 : -4)}" font-size="15" font-weight="600">${num(v)}</text>`; });
      return svg(W, H, b, 'SD ' + num(s.s));
    },
    pmf(s, l, W, max) {
      let lab = ''; const H = 230, n = s.xs.length, top = Math.max(...s.ps) * 1.16, gap = (W - 24) / n, bw = Math.min(58, gap * .72), y = v => 186 - v / top * 160, few = gap > 44;
      let b = `<line x1="12" x2="${W - 12}" y1="186" y2="186" stroke="var(--vl)" stroke-width="1.5"/>`;
      s.xs.forEach((x, i) => { const cx = 12 + gap * (i + .5), p = s.ps[i], h = Math.max(p > 0 ? 1.5 : 0, 186 - y(p)), on = (s.hl || []).includes(x); b += `<rect x="${cx - bw / 2}" y="${186 - h}" width="${bw}" height="${h}" rx="${Math.min(5, h / 2)}" fill="var(--vf)"/>`; if (on) b += `<rect${L(Math.min(1, max))} x="${cx - bw / 2}" y="${186 - h}" width="${bw}" height="${h}" rx="${Math.min(5, h / 2)}" fill="var(--v1)"/>`; if (few) lab += tx(cx, 180 - h, s.cnt ? num(p) : p > 0 && p < .0005 ? '≈0' : num(p, 3), 'class="halo"'); if (gap > 20 || i % 2 === 0) b += tx(cx, 221, x, 'font-weight="600"'); });
      if (s.m != null) { let i = s.xs.findIndex(x => x >= s.m); if (i < 1) i = 1; const t = i - 1 + (s.m - s.xs[i - 1]) / (s.xs[i] - s.xs[i - 1]), cx = 12 + gap * (t + .5); b += `<g${L(max)}><path d="M${cx} 188l9 15h-18z" fill="var(--v2)"/><line x1="${cx}" x2="${cx}" y1="24" y2="186" stroke="var(--v2)" stroke-width="2.5" stroke-dasharray="6 5"/><text x="${Math.min(Math.max(cx, 56), W - 56)}" y="16" text-anchor="middle" font-size="15" font-weight="700">${w('mean', l)} ${num(s.m, 3)}</text></g>`; }
      return svg(W, H, b + lab, 'P(X = x)');
    },
    grow(s, l, W, max) {
      const c = [1]; s.fs.forEach(f => c.push(c.at(-1) * f)); const H = 230, n = c.length, g = c.at(-1) ** (1 / s.fs.length), top = Math.max(...c, g ** s.fs.length) * 1.15, gap = (W - 30) / n, y = v => 194 - v / top * 170, X = i => 15 + gap * (i + .5), bw = Math.min(70, gap * .6);
      let b = `<line x1="12" x2="${W - 12}" y1="194" y2="194" stroke="var(--vl)" stroke-width="1.5"/>`;
      c.forEach((v, i) => { b += `<g${i ? L(Math.min(2, max)) : ''}><rect x="${X(i) - bw / 2}" y="${y(v)}" width="${bw}" height="${194 - y(v)}" rx="6" fill="var(--vf)"/>${tx(X(i), y(v) + 21, num(v, 3), 'font-weight="600"')}</g>` + (i ? `<g${L(1)}>${tx((X(i) + X(i - 1)) / 2, 216, '×' + num(s.fs[i - 1]), 'font-weight="600"')}</g>` : ''); });
      b += `<g${L(Math.min(3, max))}><polyline points="${c.map((_, i) => X(i) + ',' + y(g ** i)).join(' ')}" fill="none" stroke="var(--v2)" stroke-width="3" stroke-dasharray="7 5"/>${tx(X(0) + 34, 16, iso('×' + num(g, 3)) + (l ? ' each year' : ' كل سنة'), 'font-weight="700"')}</g>`;
      return svg(W, H, b, '×' + num(g, 3));
    },
    road(s, l, W, max) {
      const H = 210, n = s.v.length, seg = (W - 20) / n, t = s.v.map(v => 1 / v), T = t.reduce((a, b) => a + b); let b = `<text x="10" y="18" font-size="15">${w('dist', l)}</text>`, x = 10;
      s.v.forEach((v, i) => { b += `<rect x="${10 + seg * i + 2}" y="28" width="${seg - 4}" height="42" rx="8" fill="var(--vf)"/>` + tx(10 + seg * (i + .5), 55, `${v} ${w('kmh', l)}`, 'font-weight="600"'); });
      b += `<g${L(2)}><text x="10" y="104" font-size="15">${w('time', l)}</text>`; s.v.forEach((v, i) => { const wd = t[i] / T * (W - 20); b += `<rect x="${x + 2}" y="114" width="${wd - 4}" height="42" rx="8" fill="${i ? 'var(--vl)' : 'var(--v1)'}" opacity="${i ? 1 - i * .25 : 1}"/>` + tx(x + wd / 2, 141, num(t[i] / T * 100, 0) + '%', 'font-weight="700"'); x += wd; });
      b += `</g><g${L(max)}>${tx(W / 2, 196, `${w('avg', l)} ${num(s.m)} ${w('kmh', l)}`, 'font-weight="700" style="font-size:19px"')}</g>`;
      return svg(W, H, b, w('avg', l));
    },
    line(s, l, W, max) {
      const H = 170, xs = s.pts.map(p => p[0]).concat(s.marks.map(m => m[0])), lo = Math.min(...xs), hi = Math.max(...xs), x = v => 40 + (v - lo) / (hi - lo) * (W - 80);
      let b = `<line x1="28" x2="${W - 28}" y1="100" y2="100" stroke="var(--vl)" stroke-width="3" stroke-linecap="round"/>`;
      s.pts.forEach(p => b += `<circle cx="${x(p[0])}" cy="100" r="7" fill="var(--vl)"/>` + tx(x(p[0]), 130, p[0], 'font-weight="600"'));
      s.marks.forEach((m, i) => { const up = 74 - (s.marks.length > 1 ? (i % 2) * 30 : 0); b += `<g${L(Math.min(m[2], max))}><line x1="${x(m[0])}" x2="${x(m[0])}" y1="${up + 6}" y2="100" stroke="var(--v2)" stroke-width="2"/><circle cx="${x(m[0])}" cy="100" r="9" fill="var(--v2)"/>${tx(Math.min(Math.max(x(m[0]), 44), W - 44), up, m[1] + (s.bare ? '' : ' = ' + num(m[0])), 'font-weight="700"')}</g>`; });
      return svg(W, H, b, s.marks.map(m => m[1]).join(', '));
    },
    ratio(s, l, W, max) {
      const rh = s.r.length > 1 ? 100 : 110, H = rh * s.r.length + 6, top = Math.max(...s.r.map(r => r[1])); let b = '';
      s.r.forEach((r, i) => { const y0 = i * rh + 28, wd = (W - 110) * r[1] / top, a = wd * r[0] / r[1]; b += `<text x="10" y="${y0 - 8}" font-size="15" font-weight="600">${esc(pick(r[2], l) || '')}</text><rect x="10" y="${y0}" width="${wd}" height="44" rx="8" fill="var(--vf)"/><text x="${10 + wd}" y="${y0 + 62}" text-anchor="end" font-size="15">${num(r[1])}</text><g${L(1)}><rect x="10" y="${y0}" width="${Math.max(a, 6)}" height="44" rx="8" fill="var(--v1)"/><text x="${10 + Math.max(a / 2, 4)}" y="${y0 + 62}" text-anchor="middle" font-size="15">${num(r[0])}</text></g><text${L(max)} x="${W - 92}" y="${y0 + 29}" font-size="20" font-weight="700">${num(r[0] / r[1] * 100)}%</text>`; });
      return svg(W, H, b, s.r.map(r => num(r[0] / r[1] * 100) + '%').join(', '));
    },
    box(s, l, W, max, fig) {
      const sm = fig === 2, H = sm ? 92 : 214, [q1, q2, q3] = s.q, lim = max >= 4 && !s.nl && !fig, all = [...s.s, ...s.out, q1, q3, ...(s.nw ? [] : s.w), ...(lim ? s.fe : [])];
      let lo = Math.min(...all), hi = Math.max(...all); const p = (hi - lo) * .07; lo -= p; hi += p; if (s.dom)[lo, hi] = s.dom;
      const x = v => 22 + (v - lo) / (hi - lo) * (W - 44), cy = sm ? 34 : 104, h = sm ? 17 : 26, ax = sm ? 64 : 172, st = sm ? 2 : step(hi - lo), lv = (n) => fig ? '' : L(Math.min(n, max));
      let b = `<line x1="14" x2="${W - 14}" y1="${ax}" y2="${ax}" stroke="var(--vl)" stroke-width="1.5"/>`;
      if (!s.nl) for (let t = Math.ceil(lo / st - 1e-9) * st; t <= hi + 1e-9; t += st) b += `<line x1="${x(t)}" x2="${x(t)}" y1="${ax}" y2="${ax + 6}" stroke="var(--vl)" stroke-width="1.5"/>` + tx(x(t), ax + 23, num(t), 'style="font-size:14px" opacity=".85"');
      if (s.s.length && !fig) { const seen = {}; s.s.forEach(v => { const k = seen[v] = (seen[v] || 0) + 1; b += `<circle cx="${x(v)}" cy="${ax - 8 - (k - 1) * 11}" r="4.5" fill="var(--v1)"/>`; }); }
      if (!s.nw) b += `<g${lv(3)} stroke="var(--vt)" stroke-width="2"><line x1="${x(s.w[0])}" x2="${x(q1)}" y1="${cy}" y2="${cy}"/><line x1="${x(q3)}" x2="${x(s.w[1])}" y1="${cy}" y2="${cy}"/><line x1="${x(s.w[0])}" x2="${x(s.w[0])}" y1="${cy - 9}" y2="${cy + 9}"/><line x1="${x(s.w[1])}" x2="${x(s.w[1])}" y1="${cy - 9}" y2="${cy + 9}"/></g>`;
      b += `<rect${lv(3)} x="${x(q1)}" y="${cy - h}" width="${x(q3) - x(q1)}" height="${2 * h}" rx="4" fill="var(--vf)" stroke="var(--vt)" stroke-width="2"/>`;
      if (!s.nm) b += `<line${lv(2)} x1="${x(q2)}" x2="${x(q2)}" y1="${cy - h}" y2="${cy + h}" stroke="var(--v2)" stroke-width="4"/>`;
      s.out.forEach(v => b += `<circle${lv(4)} cx="${x(v)}" cy="${cy}" r="6.5" fill="none" stroke="var(--v2)" stroke-width="3"/>`);
      if (sm) return svg(W, H, b, '');
      const lab = (v, t, n, up, bold) => `<g${lv(n)}>${tx(Math.min(Math.max(x(v), 30), W - 30), up ? cy - h - 10 : cy + h + 18, t, bold ? 'font-weight="700"' : '')}</g>`;
      if (fig) { b += lab(q1, num(q1), 0, 1) + lab(q2, num(q2), 0, 0) + lab(q3, num(q3), 0, 1) + (s.w ? tx(x(s.w[0]), cy - 18, num(s.w[0])) + tx(x(s.w[1]), cy - 18, num(s.w[1])) : ''); s.out.forEach(v => b += tx(x(v), cy - 18, num(v))); return svg(W, H, b, 'box plot'); }
      const tight = x(q3) - x(q1) < 92, v = q => s.nl ? '' : ' ' + num(q); const top = (q, name, n, on, dy) => `<g${lv(n)}>${tx(x(q), cy - h - 10 - dy, name + v(q), on ? 'font-weight="700"' : '')}</g>`;
      b += top(q1, 'Q1', 2, s.hl === 1 || s.hl === 4, 0) + top(q3, 'Q3', 3, s.hl === 3 || s.hl === 4, tight ? 19 : 0); if (!s.nm) b += lab(q2, 'Q2' + v(q2), 2, 0, s.hl === 2);
      if (lim) s.fe.forEach((v, i) => { const X = x(v); b += `<g${lv(4)}><line x1="${X}" x2="${X}" y1="30" y2="${ax}" stroke="var(--v2)" stroke-width="2" stroke-dasharray="5 5"/><text x="${i ? W - 4 : 4}" y="20" text-anchor="${i ? 'end' : 'start'}" font-size="14" font-weight="600">${w(i ? 'up' : 'lo', l)} ${iso(num(v))}</text></g>`; });
      return svg(W, H, b, `Q1 ${num(q1)}, Q2 ${num(q2)}, Q3 ${num(q3)}`);
    },
    scat(s, l, W, max) {
      const H = 240, f = x => s.a + s.b * x, xm = s.pts ? Math.max(...s.pts.map(p => p[0])) * 1.15 : s.mx * 1.8, ys = (s.pts || []).map(p => p[1]).concat([f(0), f(xm), s.my, s.res || s.my]), y0 = Math.min(0, ...ys), y1 = Math.max(...ys) * 1.08, X = x => 40 + x / xm * (W - 60), Y = y => 208 - (y - y0) / (y1 - y0) * 192, sx = step(xm), sy = step(y1 - y0);
      let b = ''; for (let t = Math.ceil(y0 / sy) * sy; t <= y1; t += sy) b += `<line x1="40" x2="${W - 16}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--vl)" opacity=".35"/><text x="33" y="${Y(t) + 5}" text-anchor="end" font-size="13">${num(t)}</text>`;
      for (let t = 0; t <= xm + 1e-9; t += sx) b += tx(X(t), 228, num(t), 'style="font-size:13px"');
      const last = Math.min(3, max); b += `<line${L(last)} x1="${X(0)}" y1="${Y(f(0))}" x2="${X(xm)}" y2="${Y(f(xm))}" stroke="var(--v2)" stroke-width="3.5"/><g${L(last)}><circle cx="${X(0)}" cy="${Y(s.a)}" r="6" fill="var(--v2)"/></g>`;
      (s.pts || []).forEach(p => b += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="6.5" fill="var(--v1)"/>`);
      b += `<g${L(1)}><path d="M${X(s.mx)} ${Y(s.my) - 9}l9 9-9 9-9-9z" fill="var(--vt)"/>${s.res != null || s.at ? '' : `<text x="${X(s.mx) + 14}" y="${Y(s.my) + (s.b < 0 ? -10 : 22)}" font-size="14">(${num(s.mx)}, ${num(s.my)})</text>`}</g>`;
      if (s.at != null) b += `<g${L(last)}><circle cx="${X(s.at)}" cy="${Y(f(s.at))}" r="8" fill="none" stroke="var(--v2)" stroke-width="3"/><text x="${X(s.at) + 14}" y="${Y(f(s.at)) + 20}" font-size="15" font-weight="700">${num(f(s.at))}</text></g>`;
      if (s.res != null) b += `<g${L(max)}><line x1="${X(s.at)}" x2="${X(s.at)}" y1="${Y(f(s.at))}" y2="${Y(s.res)}" stroke="var(--vt)" stroke-width="4"/><text x="${X(s.at) - 12}" y="${Y((s.res + f(s.at)) / 2) + 5}" text-anchor="end" font-size="15" font-weight="700">${w('res', l)} ${num(s.res - f(s.at))}</text></g>`;
      return svg(W, H, b, `y = ${num(s.a)} + ${num(s.b)}x`);
    },
    venn(s, l, W, max, _f, id) {
      const H = 230, r = 78, c = W / 2, a = c - 46, b2 = c + 46, y = 112, on = k => s.hl.includes(k), lv = Math.min(2, max), only = [s.a - s.ab, s.ab, s.b - s.ab, 1 - s.a - s.b + s.ab];
      const cA = `<circle cx="${a}" cy="${y}" r="${r}"`, cB = `<circle cx="${b2}" cy="${y}" r="${r}"`;
      let b = `<defs><clipPath id="${id}a">${cA}/></clipPath><mask id="${id}na"><rect width="${W}" height="${H}" fill="#fff"/>${cA} fill="#000"/></mask><mask id="${id}nb"><rect width="${W}" height="${H}" fill="#fff"/>${cB} fill="#000"/></mask></defs><g${L(lv)}>`;
      if (on('n')) b += `<g mask="url(#${id}na)"><rect x="12" y="8" width="${W - 24}" height="${H - 16}" rx="12" fill="var(--v1)" opacity=".75" mask="url(#${id}nb)"/></g>`;
      if (on('a')) b += `${cA} fill="var(--v1)" opacity=".75" mask="url(#${id}nb)"/>`; if (on('b')) b += `${cB} fill="var(--v1)" opacity=".75" mask="url(#${id}na)"/>`; if (on('i')) b += `${cB} fill="var(--v1)" opacity=".75" clip-path="url(#${id}a)"/>`;
      b += `</g><rect x="12" y="8" width="${W - 24}" height="${H - 16}" rx="12" fill="none" stroke="var(--vl)" stroke-width="2"/>${cA} fill="none" stroke="var(--vt)" stroke-width="2.5"/>${cB} fill="none" stroke="var(--vt)" stroke-width="2.5"/>` + tx(a - 58, 44, 'A', 'font-weight="700" style="font-size:19px"') + tx(b2 + 58, 44, 'B', 'font-weight="700" style="font-size:19px"');
      b += `<g${L(1)}>` + [[a - 34, only[0]], [c, only[1]], [b2 + 34, only[2]]].map(p => tx(p[0], y + 6, num(p[1]), 'font-weight="700" style="font-size:17px"')).join('') + tx(W - 40, H - 22, num(only[3]), 'font-weight="700" style="font-size:17px"') + '</g>';
      return svg(W, H, b, 'Venn');
    },
    tree(s, l, W, max) {
      const n = s.br.length, rh = n > 2 ? 72 : 92, H = rh * n + 30, ry = H / 2 + 8, x1 = W * .36, x2 = W * .72; let b = `<circle cx="18" cy="${ry}" r="7" fill="var(--vt)"/>`;
      const out = s.comp ? s.out[1] : s.out[0]; b += tx(x2 + 6, 16, pick(out, l), 'style="font-size:14px"');
      s.br.forEach((r, i) => { const y = 26 + rh * (i + .5), hot = s.hl.includes(i), q = s.comp ? num(1 - r[2]) : r[4], p = r[1] * (s.comp ? 1 - r[2] : r[2]);
        const path = (x0, y0, xe, ye, c, sw) => `<path d="M${x0} ${y0}C${(x0 + xe) / 2} ${y0} ${(x0 + xe) / 2} ${ye} ${xe} ${ye}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;
        b += path(25, ry, x1 - 8, y, 'var(--vl)', 2) + path(x1 + 8, y, x2 - 8, y, 'var(--vl)', 2);
        if (hot) b += `<g${L(Math.min(s.one ? 1 : max, max))}>${path(25, ry, x1 - 8, y, 'var(--v2)', 4)}${path(x1 + 8, y, x2 - 8, y, 'var(--v2)', 4)}</g>`;
        b += `<circle cx="${x1}" cy="${y}" r="7" fill="var(--v1)"/><circle cx="${x2}" cy="${y}" r="7" fill="var(--v1)"/>` + tx(x1, y - 14, pick(r[0], l), 'font-weight="600" style="font-size:14px"') + tx(x1, y + 24, r[3], 'font-weight="600"') + tx((x1 + x2) / 2 + 14, y - 9, q, 'font-weight="600"');
        if (!s.one || !i) b += `<text${L(s.one ? max : 1)} x="${x2 + 16}" y="${y + 6}" font-size="17" font-weight="700">${num(p, 4)}</text>`; });
      return svg(W, H, b, 'tree');
    },
    tab(s, l, W, max, _f, id, tbl) { return tbl(s.t, l, s); },
    chk(s, l, W, max) { return `<ul class="chk">${s.it.map((t, i) => `<li${L(i + 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 11l4 4 8-10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(t[l])}</li>`).join('')}</ul>`; },
    none() { return ''; },
  };
  let uid = 0;
  // fig: 1 = shown inside a question (no answers labelled), 2 = small option plot
  const draw = (s, l, width, max, fig, tbl) => V[s.k](s, l, fig === 2 ? 300 : width < 480 ? 390 : 620, max, fig, 'z' + (++uid), tbl);
  const level = (root, n) => root.querySelectorAll('[data-l]').forEach(e => { const q = e.classList.contains('q'); e.classList.toggle('off', q ? n >= 90 : +e.dataset.l > n); });
  return { draw, level, num, esc };
})();
