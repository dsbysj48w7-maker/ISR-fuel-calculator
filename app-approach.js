/* ---------- Захід на посадку ---------- */
const apN = a => ((a % 360) + 360) % 360, apW = a => apN(a + 180) - 180, apRad = d => d * Math.PI / 180, apDeg = r => r * 180 / Math.PI;
const apMk = a => String(Math.round(apN(a)) % 360).padStart(3, '0') + '°';
const apT = s => !Number.isFinite(s) ? '—' : s < 0 ? '< 0' : s >= 60 ? Math.floor(s / 60) + ' хв ' + String(Math.round(s % 60)).padStart(2, '0') + ' с' : Math.round(s) + ' с';
const AP_NAME = { ru: 'На розрахунковий кут (РУ)', box: 'По малій коробочці', t180: 'Двома розворотами на 180°' };
function apSector(d) { return d < 60 ? 't180' : d < 120 ? 'box' : 'ru'; }
function apLeg(Z, Vk, wd, u) {
  const V = Vk / 3.6, x = V > 0 ? u * Math.sin(apRad(Z - wd)) / V : 0, us = apDeg(Math.asin(Math.max(-1, Math.min(1, x))));
  return { mk: apN(Z - us), us, w: V * Math.cos(apRad(us)) - u * Math.cos(apRad(wd - Z)) };
}
function apRead() {
  const { I, err, warn, val } = mkChecker();
  const P = val('ap-pmpu', 'ПМПУ', { min: 0 }), inn = val('ap-in', 'Курс виходу на площадку', { min: 0 }), u = val('ap-wu', 'Швидкість вітру', { min: 0 });
  const wdRaw = $('ap-wd').value.trim(), wd = val('ap-wd', 'Напрям вітру', { optional: !(u > 0), min: 0 });
  const v = val('ap-v', 'Швидкість польоту', { gt0: true }), g = val('ap-g', 'Крен на розвороті', { gt0: true }), S = val('ap-s', 'Відстань S до площадки', { gt0: true });
  [[P, 'ap-pmpu', 'ПМПУ'], [inn, 'ap-in', 'Курс виходу'], [wd, 'ap-wd', 'Напрям вітру']].forEach(([x, id, n]) => { if (Number.isFinite(x) && x > 360) err(id, n + ': кут має бути від 0 до 360° (введено ' + x + ').'); });
  if (Number.isFinite(v) && (v < 40 || v > 250)) warn('ap-v', 'Швидкість ' + v + ' км/год незвична для заходу. Потрібні км/год (у схемі 80 або 100).');
  if (Number.isFinite(g) && g > 0 && (g < 5 || g > 30)) warn('ap-g', 'Крен ' + g + '° незвичний для розвороту на заході (у схемі 10° або 15°).');
  if (Number.isFinite(S) && S > 0 && (S < 300 || S > 5000)) warn('ap-s', 'S = ' + S + ' м незвична (у схемі 1000 м). Перевірте метри.');
  if (Number.isFinite(u) && u > 0 && !Number.isFinite(wd) && wdRaw === '') { /* val already reported */ }
  if (Number.isFinite(u) && Number.isFinite(v) && v > 0 && u > v / 3.6 * 0.5) warn('ap-wu', 'Вітер ' + u + ' м/с — понад половину швидкості польоту; кути зносу й час можуть бути недостовірні.');
  const mode = $('ap-mode').value, method = $('ap-method').value, side = $('ap-side').value;
  let H = NaN, vv = NaN, vsn = NaN;
  if (mode === 'ins') {
    H = val('ap-h', 'Висота початку зниження (ТНС)', { gt0: true }); vv = val('ap-vv', 'Вертикальна швидкість зниження', { gt0: true }); vsn = val('ap-vsn', 'Швидкість зниження на посадковому курсі', { gt0: true });
    if (Number.isFinite(H) && H <= 100) err('ap-h', 'Висота ТНС має бути більшою за 100 м (висота проходу ОПРС).');
    if (Number.isFinite(vv) && vv > 6) warn('ap-vv', 'Vв = ' + vv + ' м/с — понад 6 м/с; перевірте значення.');
  }
  return { I, p: { P, inn, wd: Number.isFinite(wd) ? wd : 0, u: Number.isFinite(u) ? u : 0, v, g, S, mode, method, side, H, vv, vsn } };
}
function apCalc(p) {
  const V = Math.round(p.v / 3.6 * 10) / 10, tg = Math.tan(apRad(p.g)); let R = V * V / (9.81 * tg), t360 = 2 * Math.PI * R / V;
  const SL = { '80,15': [190, 54], '80,10': [285, 80], '100,15': [295, 66], '100,10': [445, 100] }[p.v + ',' + p.g]; if (SL) { R = SL[0]; t360 = SL[1]; } /* значення зі слайда */
  const uh = p.u * Math.cos(apRad(p.wd - p.P));
  const delta = Math.abs(apW(p.inn - p.P)), sec = apSector(delta), m = p.method === 'auto' ? sec : p.method;
  let s = p.side === 'L' ? -1 : p.side === 'R' ? 1 : 0;
  if (!s) {
    const dev = m === 'ru' ? apW(p.P + 180 - p.inn) : apW(p.inn - p.P);
    s = dev < 0 ? -1 : 1;
  }
  const sn = s > 0 ? 'праворуч' : 'ліворуч', fin = apLeg(p.P, p.v, p.wd, p.u), rev = apLeg(p.P + 180, p.v, p.wd, p.u);
  const out = { R, t360, uh, delta, sec, m, s, sn, fin, rows: [], extra: [], warn: [] };
  const finRow = (n, len) => [n, 'Прямий до площадки (S = ' + Math.round(len) + ' м)', apMk(fin.mk), apT(len / Math.max(fin.w, 1))];
  if (m === 't180') {
    const t = (p.S - uh * t360) / (V + uh) + 5; out.tgp = t; out.mk1 = rev.mk;
    out.rows = [[1, 'Траверз площадки: розворот на 180° ' + sn, apMk(rev.mk), apT(t360 / 2)], [2, 'Політ від площадки назад (tгп)', apMk(rev.mk), apT(t)], [3, 'Розворот на 180° ' + sn + ' на посадковий курс', apMk(fin.mk), apT(t360 / 2)], finRow(4, p.S)];
  } else if (m === 'box') {
    const t = (p.S - uh * 0.75 * t360 - R) / (V + uh) + 5, t1 = R / V, z1 = p.P + s * 90, l1 = apLeg(z1, p.v, p.wd, p.u); out.tgp = t; out.t1 = t1;
    out.rows = [[1, 'Після траверза: МК = ПМПУ ' + (s > 0 ? '+' : '−') + ' 90° − УС, політ t1 = R/V', apMk(l1.mk), apT(t1)], [2, 'Розворот на 90° ' + sn + ' на зворотний курс', apMk(rev.mk), apT(t360 / 4)], [3, 'Політ уздовж зворотного курсу (tгп)', apMk(rev.mk), apT(t)], [4, 'Розворот на 180° ' + sn + ' на посадковий курс', apMk(fin.mk), apT(t360 / 2)], finRow(5, p.S)];
  } else if (p.mode === 'ins') {
    const tsn = (p.H - 100) / p.vv, wsn = apLeg(p.P, p.vsn, p.wd, p.u).w, Ssn = wsn * tsn, ru = apDeg(Math.atan(2 * R / Ssn));
    const o = apLeg(p.P + 180 - s * ru, p.v, p.wd, p.u), tgp = (p.H - 100) * wsn / (o.w * p.vv) + 30;
    out.ru = ru; out.tgp = tgp; out.tsn = tsn; out.Ssn = Ssn; out.wsn = wsn;
    out.rows = [[1, 'Траверз ОПРС: МК = ПМПУ ± 180° ∓ РУ − УС, політ tгп', apMk(o.mk), apT(tgp)], [2, 'Розворот на посадковий курс (' + Math.round(180 + ru) + '°) ' + sn + ', зі зниженням не менше 200 м', apMk(fin.mk), apT((180 + ru) / 360 * t360)], [3, 'Зниження на посадковому курсі до проходу ОПРС на 100 м (Sсн = ' + Math.round(Ssn) + ' м)', apMk(fin.mk), apT(tsn)]];
    out.extra.push('Sсн = Wсн · tсн = ' + Math.round(wsn * 3.6) + ' км/год · ' + apT(tsn) + '; tg РУ = 2R / Sсн.');
    if (ru > 60) out.warn.push('РУ = ' + Math.round(ru) + '° більший за 60°: спосіб РУ застосовується при виході на ОПРС з курсом, що відрізняється від зворотного не більше ніж на 60°; змініть висоту або швидкість зниження.');
  } else {
    let ru = Math.atan(2 * R / p.S), tt = 0;
    for (let i = 0; i < 60; i++) { tt = (180 + apDeg(ru)) / 360 * t360; const Se = p.S - uh * tt; ru = Se > 0 ? Math.atan(2 * R / Se) : Math.PI / 2 - 0.01; }
    const o = apLeg(p.P + 180 - s * apDeg(ru), p.v, p.wd, p.u), t = (p.S - tt * uh) / (V + uh * Math.cos(ru)) + 5;
    out.ru = apDeg(ru); out.tgp = t;
    out.rows = [[1, 'Траверз площадки: МК = ПМПУ ± 180° ∓ РУ − УС, політ tгп', apMk(o.mk), apT(t)], [2, 'Розворот на посадковий курс (' + Math.round(180 + out.ru) + '°) ' + sn, apMk(fin.mk), apT(tt)], finRow(3, p.S)];
    if (out.ru > 60) out.warn.push('РУ = ' + Math.round(out.ru) + '° більший за 60°: за таких V, крену й вітру спосіб РУ непридатний.');
  }
  if (out.tgp <= 0) out.warn.push('Розрахунковий час tгп ≤ 0 (' + Math.round(out.tgp) + ' с): при заданих S, швидкості й вітрі цей спосіб не вкладається — оберіть інший спосіб або збільште S.');
  if (V + uh <= 0) out.warn.push('Попутний вітер на посадковому курсі більший за швидкість польоту — розрахунок неможливий.');
  if (uh < -3) out.warn.push('На посадковому курсі попутний вітер ' + Math.abs(uh).toFixed(1).replace('.', ',') + ' м/с: посадка з попутним вітром небажана.');
  return out;
}
function apPath(o, p) {
  const R = o.R, S = p.S, s = o.s, pts = [], segs = [];
  let x = 0, y = 0, th = 0;
  const line = (len, row) => { const i0 = pts.length - 1; x += len * Math.cos(th); y += len * Math.sin(th); pts.push([x, y]); segs.push({ a: i0, b: pts.length - 1, row }); };
  const turn = (ang, row) => { const i0 = pts.length - 1, dir = s > 0 ? 1 : -1, cx = x + R * Math.cos(th + dir * Math.PI / 2), cy = y + R * Math.sin(th + dir * Math.PI / 2), n = Math.max(6, Math.ceil(ang / 8)); const a0 = Math.atan2(y - cy, x - cx);
    for (let i = 1; i <= n; i++) { const a = a0 + dir * apRad(ang) * i / n; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } x = pts[pts.length - 1][0]; y = pts[pts.length - 1][1]; th += dir * apRad(ang); segs.push({ a: i0, b: pts.length - 1, row }); };
  pts.push([0, 0]);
  if (o.m === 't180') { turn(180, 0); line(S, 1); turn(180, 2); line(S, 3); }
  else if (o.m === 'box') { th = s * Math.PI / 2; line(R, 0); turn(90, 1); line(Math.max(S - R, 0), 2); turn(180, 3); line(S, 4); }
  else { const ru = apRad(o.ru); th = Math.PI - s * ru; line(R * (1 + Math.cos(ru)) / Math.sin(ru), 0); turn(180 + o.ru, 1); line(o.Ssn != null ? o.Ssn : S, 2); }
  return { pts, segs };
}
function apSchema(o, p) {
  const pa = apPath(o, p), pts = pa.pts, W = 640, H = 320, padL = 118, padR = 120, padY = 46;
  const all = pts.concat([[0, 0], [-p.S * 0.1, 0]]);
  let x0 = Math.min(...all.map(q => q[0])), x1 = Math.max(...all.map(q => q[0]), 0), y0 = Math.min(...all.map(q => q[1])), y1 = Math.max(...all.map(q => q[1]));
  const sc = Math.min((W - padL - padR) / Math.max(x1 - x0, 1), (H - 2 * padY) / Math.max(y1 - y0, 1)), tx = q => padL + (q[0] - x0) * sc, ty = q => padY + (q[1] - y0) * sc;
  const d = pts.map((q, i) => (i ? 'L' : 'M') + tx(q).toFixed(1) + ' ' + ty(q).toFixed(1)).join(' ');
  const h = [tx([0, 0]), ty([0, 0])];
  const ccx = pts.reduce((t, q) => t + tx(q), 0) / pts.length, ccy = pts.reduce((t, q) => t + ty(q), 0) / pts.length;
  let wind = '', marks = '', ang = '';
  if (p.u > 0) {
    const rel = apRad(p.wd - p.P + 180), dx = Math.cos(rel), dy = Math.sin(rel), cx = 76, cy = 30;
    wind = '<g class="ap-wind"><line x1="' + (cx - dx * 18) + '" y1="' + (cy - dy * 18) + '" x2="' + (cx + dx * 18) + '" y2="' + (cy + dy * 18) + '" marker-end="url(#apa)"/><text x="' + cx + '" y="' + (cy + 34) + '" text-anchor="middle">вітер ' + Math.round(p.wd) + '° · ' + String(p.u).replace('.', ',') + ' м/с</text></g>';
  }
  pa.segs.forEach(sg => {
    const row = o.rows[sg.row]; if (!row) return;
    const mid = sg.b - sg.a === 1 ? [(pts[sg.a][0] + pts[sg.b][0]) / 2, (pts[sg.a][1] + pts[sg.b][1]) / 2] : pts[Math.round((sg.a + sg.b) / 2)], mx = tx(mid), my = ty(mid);
    let vx = mx - ccx, vy = my - ccy; const n = Math.hypot(vx, vy) || 1; vx /= n; vy /= n;
    const lx = mx + vx * 20, ly = my + vy * 20, an = vx > 0.35 ? 'start' : vx < -0.35 ? 'end' : 'middle', dyy = vy > 0.35 ? 8 : vy < -0.35 ? -2 : 4;
    marks += '<g class="ap-seg"><circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="8"/><text class="ap-num" x="' + mx.toFixed(1) + '" y="' + (my + 3.5).toFixed(1) + '" text-anchor="middle">' + row[0] + '</text>' +
      '<text class="ap-val" x="' + lx.toFixed(1) + '" y="' + (ly + dyy).toFixed(1) + '" text-anchor="' + an + '">' + row[2] + ' · ' + row[3] + '</text></g>';
  });
  if (o.m === 'ru' && o.ru != null) {
    const r0 = 30, th2 = Math.PI - o.s * apRad(o.ru), ex = h[0] + r0 * Math.cos(th2), ey = h[1] + r0 * Math.sin(th2);
    ang = '<path class="ap-ang" d="M' + (h[0] - r0) + ' ' + h[1] + 'A' + r0 + ' ' + r0 + ' 0 0 ' + (o.s > 0 ? 0 : 1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + '"/><text class="ap-angt" x="' + (h[0] + 12) + '" y="' + (h[1] + (o.s > 0 ? 22 : -14)) + '" text-anchor="start">РУ = ' + Math.round(o.ru) + '°</text>';
  }
  return '<svg class="apsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Схема заходу: ' + AP_NAME[o.m] + '"><defs><marker id="apa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>' +
    '<line class="ap-ax" x1="' + (padL - 40) + '" y1="' + h[1] + '" x2="' + (h[0] + 60) + '" y2="' + h[1] + '"/>' +
    '<path class="ap-path" d="' + d + '" marker-end="url(#apa)"/>' +
    '<g transform="translate(' + (h[0] + 22) + ' ' + h[1] + ')"><rect class="ap-vpp" x="0" y="-7" width="36" height="14" rx="3"/><text x="18" y="4" text-anchor="middle">ВПП</text></g>' +
    '<path class="ap-pad" d="M' + h[0] + ' ' + (h[1] - 9) + 'l8 16h-16z"/>' + ang + marks + wind +
    '<text class="ap-lbl" x="' + (padL - 40) + '" y="' + (h[1] - 8) + '">посадковий курс →</text></svg>';
}
function apRose(o, p) {
  const C = 130, r = 104, pt = (a, rr) => [C + rr * Math.sin(apRad(a)), C - rr * Math.cos(apRad(a))];
  const sec = (a0, a1, cls) => { const A = pt(a0, r), B = pt(a1, r); return '<path class="' + cls + '" d="M' + C + ' ' + C + 'L' + A[0].toFixed(1) + ' ' + A[1].toFixed(1) + 'A' + r + ' ' + r + ' 0 0 1 ' + B[0].toFixed(1) + ' ' + B[1].toFixed(1) + 'z"/>'; };
  const P = p.P, lab = (a, t) => { const q = pt(a, r * 0.62); return '<text class="rl" x="' + q[0].toFixed(1) + '" y="' + q[1].toFixed(1) + '" text-anchor="middle">' + t + '</text>'; };
  let g = sec(P - 60, P + 60, 's-t180 ' + (o.sec === 't180' ? 'on' : '')) + sec(P + 60, P + 120, 's-box ' + (o.sec === 'box' ? 'on' : '')) + sec(P - 120, P - 60, 's-box ' + (o.sec === 'box' ? 'on' : '')) + sec(P + 120, P + 240, 's-ru ' + (o.sec === 'ru' ? 'on' : ''));
  g += '<circle class="rim" cx="' + C + '" cy="' + C + '" r="' + r + '"/>';
  [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([t, a]) => { const q = pt(a, r + 14); g += '<text class="rc" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '" text-anchor="middle">' + t + '</text>'; });
  g += lab(P, '2×180°') + lab(P + 90, 'коробочка') + lab(P - 90, 'коробочка') + lab(P + 180, 'РУ');
  const a1 = pt(P, r), a0 = pt(P + 180, 0), hd = pt(p.inn + 180, r - 2), cc = pt(p.inn, 0);
  g += '<line class="rp" x1="' + C + '" y1="' + C + '" x2="' + a1[0].toFixed(1) + '" y2="' + a1[1].toFixed(1) + '"/>' +
    '<line class="ri" x1="' + hd[0].toFixed(1) + '" y1="' + hd[1].toFixed(1) + '" x2="' + C + '" y2="' + C + '" marker-end="url(#rmb)"/>' +
    '<path class="ap-pad" d="M' + C + ' ' + (C - 8) + 'l7 14h-14z"/>';
  const q1 = pt(P, r + 2);
  return '<svg class="rose" viewBox="-10 -6 280 272" role="img" aria-label="Коло секторів: сектор курсу виходу визначає спосіб заходу" data-c="' + C + '"><defs><marker id="rma" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--ink)"/></marker><marker id="rmb" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--signal)"/></marker></defs>' + g + '</svg>';
}
function renderAp() {
  const R0 = apRead(), issues = R0.I;
  if (issues.some(i => i.block)) { paint('app', issues); $('rap').innerHTML = '<div class="panel">' + blockMsg(issues) + '</div>'; $('ap-ins').hidden = $('ap-mode').value !== 'ins'; return; }
  const p = R0.p, o = apCalc(p);
  $('ap-ins').hidden = $('ap-mode').value !== 'ins';
  if (p.method !== 'auto' && p.method !== o.sec) issues.push({ lvl: 'warn', id: 'ap-method', msg: 'Курс виходу ' + Math.round(p.inn) + '° (відхилення від ПМПУ ' + Math.round(o.delta) + '°) за сектором відповідає способу «' + AP_NAME[o.sec] + '», а вибрано «' + AP_NAME[p.method] + '».' });
  [60, 120].forEach(b => { if (Math.abs(o.delta - b) <= 3) issues.push({ lvl: 'warn', id: 'ap-in', msg: 'Курс виходу на межі секторів (' + b + '° від ПМПУ): допустимі обидва сусідні способи, виберіть за обстановкою.' }); });
  o.warn.forEach(t => issues.push({ lvl: 'warn', id: 'ap-wu', msg: t }));
  paint('app', issues);
  const sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1).replace('.', ',');
  const rows = o.rows.map(r => '<tr><td>' + r[0] + '</td><td>' + esc(r[1]) + '</td><td class="mono">' + r[2] + '</td><td class="mono">' + r[3] + '</td></tr>').join('');
  const kv = [['Сектор курсу виходу', AP_NAME[o.sec] + ' (відхилення від ПМПУ ' + Math.round(o.delta) + '°)'], ['Сторона розворотів', o.sn], ['Радіус розвороту R', Math.round(o.R) + ' м · t360° = ' + apT(o.t360)], ['Складова вітру вздовж посадки', (o.uh >= 0 ? 'зустрічна ' : 'попутна ') + Math.abs(o.uh).toFixed(1).replace('.', ',') + ' м/с'], ['Кут зносу на посадці УС', sg(o.fin.us) + '° · МК пос = ' + apMk(o.fin.mk)]];
  if (o.ru != null) kv.splice(2, 0, ['Розрахунковий кут РУ', Math.round(o.ru) + '°']);
  if (o.t1 != null) kv.push(['Перший етап після траверза t1 = R/V', apT(o.t1) + ' (за слайдом: 9 с при γ = 15°, 4 с при γ = 10° для V = 80 км/год)']);
  $('rap').innerHTML =
    '<div class="vd"><b>Спосіб заходу: ' + AP_NAME[o.m] + '</b><span>tгп = ' + apT(o.tgp) + ' · ' + (o.m === 'ru' && o.ru != null ? 'РУ = ' + Math.round(o.ru) + '° · ' : '') + 'МК виходу від площадки ' + (o.rows[0][2]) + '</span>' + (o.extra.length ? '<span class="sub">' + esc(o.extra.join(' ')) + '</span>' : '') + '</div>' +
    '<div class="panel aplay"><div><div class="k">Коло секторів</div>' + apRose(o, p) + '<p class="note">Підсвічено сектор вашого курсу виходу. Натисніть на колі, щоб задати курс. Жовта стрілка — вхід у точку з курсом виходу, пунктир — напрям ПМПУ.</p></div><div><div class="k">Схема заходу (орієнтовна, без масштабу між способами)</div>' + apSchema(o, p) + '<p class="note">На схемі: номер у кружку — етап із таблиці, поруч магнітний курс (з урахуванням зносу) і час етапу' + (o.m === 'ru' ? '; РУ — розрахунковий кут між зворотним курсом і курсом від площадки' : '') + '.</p></div></div>' +
    '<div class="panel"><div class="scroll"><table class="ft"><thead><tr><th>№</th><th>Етап</th><th>МК</th><th>Час</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '<div class="panel"><table class="calc apkv"><tbody>' + kv.map(r => '<tr><th scope="row">' + r[0] + '</th><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></div>';
}
$('apf').addEventListener('input', renderAp);
$('apf').addEventListener('change', renderAp);
$('rap').addEventListener('click', e => {
  const svg = e.target.closest('svg.rose'); if (!svg) return;
  const b = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, sx = vb.width / b.width, C = +svg.dataset.c;
  const x = (e.clientX - b.left) * sx + vb.x - C, y = (e.clientY - b.top) * (vb.height / b.height) + vb.y - C;
  if (Math.hypot(x, y) < 6) return;
  $('ap-in').value = String(Math.round(apN(apDeg(Math.atan2(x, -y))) + 0) % 360); $('ap-in').dataset.touched = '1'; renderAp();
});


/* ± for temperature */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pm]'); if (!b) return;
  const el = $(b.dataset.pm), v = el.value.trim().replace('−', '-');
  el.value = v.startsWith('-') ? v.slice(1) : '-' + v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus();
});

/* clear / example / saved routes */
const SCOPES = ['circle', 'moc', 'fuel', 'cg', 'app'];
const REFRESH = { circle: () => $('c-f').dispatchEvent(new Event('input', { bubbles: true })), moc: () => renderMoc(), fuel: () => renderFuel(), cg: () => renderCg(), app: () => renderAp() };
const sectionInputs = scope => Array.from($('p-' + scope).querySelectorAll('input[type="text"], select, input[type="radio"]'))
  .filter(el => !el.closest('.saved, .tools, #pts') && !el.classList.contains('nosave'));
function clearScope(scope) {
  sectionInputs(scope).forEach(el => {
    if (el.type === 'text' && !el.classList.contains('meta') && el.id !== 'madd') { el.value = ''; delete el.dataset.touched; }
  });
  if (scope === 'fuel') { pts = [0, 1].map(() => ({ name: '', s: NaN, h: NaN, m: NaN })); $('hpaste').value = ''; $('npaste').value = ''; renderPts(); }
  REFRESH[scope]();
}
function resetScope(scope) {
  sectionInputs(scope).forEach(el => {
    if (el.type === 'text') { if (!el.classList.contains('meta')) { el.value = el.defaultValue; delete el.dataset.touched; } }
    else if (el.type === 'radio') el.checked = el.defaultChecked;
    else if (el.tagName === 'SELECT') { const o = Array.from(el.options).findIndex(x => x.defaultSelected); el.selectedIndex = o < 0 ? 0 : o; }
  });
  if (scope === 'moc') applyTable();
  if (scope === 'fuel') { pts = DEF.map(([name, s]) => ({ name, s, h: NaN, m: NaN })); renderPts(); }
  REFRESH[scope]();
}
let mem = null;
function loadStore() {
  try { const t = localStorage.getItem('ishr-routes-v1'); if (t) { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } } catch (e) {}
  return mem || { circle: [], moc: [], fuel: [] };
}
function saveStore(o) {
  mem = o;
  try { localStorage.setItem('ishr-routes-v1', JSON.stringify(o)); return true; } catch (e) { return false; }
}
function snapshot(scope) {
  const v = {}, r = {};
  sectionInputs(scope).forEach(el => {
    if (el.type === 'radio') { if (el.checked) r[el.name] = el.value; }
    else if (el.id) v[el.id] = el.value;
  });
  const d = { v, r };
  if (scope === 'fuel') d.pts = pts.map(x => ({ lat: Number.isFinite(x.lat) ? x.lat : null, lon: Number.isFinite(x.lon) ? x.lon : null, name: x.name, s: Number.isFinite(x.s) ? x.s : null, h: Number.isFinite(x.h) ? x.h : null, m: Number.isFinite(x.m) ? x.m : null, v: Number.isFinite(x.v) ? x.v : null, via: x.via && x.via.length ? x.via : null }));
  return d;
}
function restore(scope, d) {
  sectionInputs(scope).forEach(el => {
    if (el.type === 'radio') { if (d.r && d.r[el.name] != null) el.checked = el.value === d.r[el.name]; }
    else if (el.id && d.v && d.v[el.id] != null) { el.value = d.v[el.id]; if (el.value !== '') el.dataset.touched = '1'; else delete el.dataset.touched; }
  });
  if (scope === 'fuel' && Array.isArray(d.pts) && d.pts.length >= 2) {
    pts = d.pts.map(x => ({ lat: x.lat == null ? undefined : x.lat, lon: x.lon == null ? undefined : x.lon, name: x.name || '', s: x.s == null ? NaN : x.s, h: x.h == null ? NaN : x.h, m: x.m == null ? NaN : x.m, v: x.v == null ? NaN : x.v, via: x.via || undefined }));
    $('f-vary').checked = false; renderPts();
  }
  if (scope === 'moc') { applyTable(); if (d.v && d.v.moc != null) $('moc').value = d.v.moc; }
  REFRESH[scope]();
}
const fmtDate = ts => new Date(ts).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const savedUi = {};
function savedBox(scope) { return document.querySelector('.saved[data-scope="' + scope + '"]'); }
function setStatus(scope, msg) { savedBox(scope).querySelector('.status').textContent = msg; }
function renderSaved(scope) {
  const box = savedBox(scope), st = savedUi[scope] || (savedUi[scope] = { q: '', ren: null, del: null });
  const list = (loadStore()[scope] || []).slice().sort((a, b) => b.ts - a.ts);
  document.querySelector('.tools[data-scope="' + scope + '"] .cnt').textContent = list.length;
  const q = st.q.trim().toLowerCase(), shown = q ? list.filter(x => x.name.toLowerCase().includes(q)) : list;
  const search = box.querySelector('[data-role="search"]'); search.hidden = list.length <= 6;
  box.querySelector('.slist').innerHTML = list.length ? (shown.length ? shown.map(x => st.ren === x.id
    ? '<div class="sitem" data-id="' + x.id + '"><input type="text" class="txt nosave" data-role="rename" value="' + esc(x.name) + '" aria-label="Нова назва"><span class="sbtns"><button type="button" class="primary" data-a="renok">OK</button><button type="button" data-a="rencancel">Скасувати</button></span></div>'
    : '<div class="sitem" data-id="' + x.id + '"><span class="sname"><b>' + esc(x.name) + '</b><span class="sub">' + fmtDate(x.ts) + '</span></span><span class="sbtns"><button type="button" class="primary" data-a="open">Відкрити</button><button type="button" data-a="dup">Дублювати</button><button type="button" data-a="ren">Назва</button><button type="button" data-a="del"' + (st.del === x.id ? ' class="confirm"' : '') + '>' + (st.del === x.id ? 'Точно видалити?' : 'Видалити') + '</button></span></div>').join('')
    : '<p class="note">Нічого не знайдено.</p>') : '<p class="note">Збережених розрахунків ще немає. Введіть назву і натисніть «Зберегти».</p>';
}
function doSave(scope) {
  const box = savedBox(scope), inp = box.querySelector('[data-role="name"]');
  const pre = scope === 'moc' ? 'mo' : scope === 'fuel' ? 'fu' : null;
  let name = inp.value.trim() || (pre && $(pre + '-route').value.trim()) || 'Розрахунок ' + new Date().toLocaleDateString('uk-UA');
  const o = loadStore(), arr = o[scope] = o[scope] || [], ex = arr.find(x => x.name.toLowerCase() === name.toLowerCase());
  const data = snapshot(scope);
  if (ex) { ex.data = data; ex.ts = Date.now(); } else arr.push({ id: uid(), name, ts: Date.now(), data });
  const ok = saveStore(o); inp.value = '';
  renderSaved(scope);
  setStatus(scope, (ex ? 'Оновлено «' + name + '».' : 'Збережено «' + name + '».') + (ok ? '' : ' Увага: у цьому вікні браузер не дозволяє зберігати надовго, дані діють лише до закриття.'));
}
function showSaved(scope, open) { const b = savedBox(scope); b.hidden = open === undefined ? !b.hidden : !open; if (!b.hidden) renderSaved(scope); return !b.hidden; }
document.querySelectorAll('.tools').forEach(t => {
  const scope = t.dataset.scope;
  t.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'saved') showSaved(scope);
    else if (a === 'save') { showSaved(scope, true); const i = savedBox(scope).querySelector('[data-role="name"]'); i.focus(); }
    else if (a === 'clear') { clearScope(scope); }
    else if (a === 'reset') { resetScope(scope); }
  });
});
document.querySelectorAll('.saved').forEach(box => {
  const scope = box.dataset.scope;
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-act],[data-a]'); if (!b) return;
    const st = savedUi[scope] || (savedUi[scope] = { q: '', ren: null, del: null });
    if (b.dataset.act === 'dosave') return doSave(scope);
    if (b.dataset.act === 'export') {
      try {
        const o = loadStore(), data = JSON.stringify({ app: 'ishr', v: 1, routes: o }, null, 1);
        const res = await deliver('ishr-marshruty-' + new Date().toISOString().slice(0, 10) + '.json', new TextEncoder().encode(data), 'application/json');
        setStatus(scope, res === 'cancelled' ? '' : 'Файл збережено.');
      } catch (err) { setStatus(scope, err && err.code === 'unavailable' ? 'Збереження файлів недоступне в цьому вікні.' : 'Не вдалося зберегти файл.'); }
      return;
    }
    const row = b.closest('.sitem'); if (!row) return;
    const o = loadStore(), arr = o[scope] || [], it = arr.find(x => x.id === row.dataset.id); if (!it) return;
    const a = b.dataset.a;
    if (a === 'open') { restore(scope, it.data); setStatus(scope, 'Відкрито «' + it.name + '».'); window.scrollTo(0, 0); }
    else if (a === 'dup') { arr.push({ id: uid(), name: it.name + ' (копія)', ts: Date.now(), data: JSON.parse(JSON.stringify(it.data)) }); saveStore(o); renderSaved(scope); }
    else if (a === 'ren') { st.ren = it.id; renderSaved(scope); const i = box.querySelector('[data-role="rename"]'); if (i) { i.focus(); i.select(); } }
    else if (a === 'rencancel') { st.ren = null; renderSaved(scope); }
    else if (a === 'renok') {
      const v = row.querySelector('[data-role="rename"]').value.trim();
      if (v) { it.name = v; saveStore(o); } st.ren = null; renderSaved(scope);
    } else if (a === 'del') {
      if (st.del === it.id) { o[scope] = arr.filter(x => x.id !== it.id); saveStore(o); st.del = null; renderSaved(scope); }
      else { st.del = it.id; renderSaved(scope); setTimeout(() => { if (st.del === it.id) { st.del = null; renderSaved(scope); } }, 3500); }
    }
  });
  box.addEventListener('input', e => {
    if (e.target.dataset.role === 'search') { (savedUi[scope] = savedUi[scope] || { q: '', ren: null, del: null }).q = e.target.value; renderSaved(scope); }
  });
  box.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (e.target.dataset.role === 'name') { e.preventDefault(); doSave(scope); }
    if (e.target.dataset.role === 'rename') { e.preventDefault(); box.querySelector('[data-a="renok"]').click(); }
  });
  box.querySelector('[data-role="file"]').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== 'ishr' || !j.routes) throw new Error('format');
      const o = loadStore(); let added = 0;
      SCOPES.forEach(sc => (j.routes[sc] || []).forEach(x => {
        if (!x || !x.id || !x.data || (o[sc] = o[sc] || []).some(y => y.id === x.id)) return;
        o[sc].push({ id: x.id, name: String(x.name || 'Без назви'), ts: +x.ts || Date.now(), data: x.data }); added++;
      }));
      saveStore(o); SCOPES.forEach(renderSaved);
      setStatus(scope, 'Завантажено нових розрахунків: ' + added + '.');
    } catch (err) { setStatus(scope, 'Не вдалося прочитати файл. Потрібен файл, збережений цим калькулятором.'); }
  });
});
SCOPES.forEach(renderSaved);
renderCg();
renderAp();
$('ver').textContent = 'Калькулятор ІШР · версія ' + APP_VERSION;

