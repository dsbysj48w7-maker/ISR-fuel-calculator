/* ---------- Центрування ---------- */
const CG_AC = {
  h125: {
    name: 'H125 B3e', maxW: 2250, minW: 1310, latL: 0.18, latR: 0.14, fuelArm: 3.475, rho: 0.79,
    fwd: [[1310, 3.17], [2000, 3.17], [2250, 3.21]],
    aft: [[1310, 3.498], [1750, 3.49], [2250, 3.425]],
    arm: { front: 1.55, rear: 2.54, cabin: 2.25, side: 3.20, hold: 4.60 },
    y: { front: 0.36, rearIn: 0.207, rearOut: 0.62, side: 0.56 }
  }
};
function cgLim(tab, w) {
  if (w <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (w <= tab[i][0]) { const a = tab[i - 1], b = tab[i]; return a[1] + (b[1] - a[1]) * (w - a[0]) / (b[0] - a[0]); }
  return tab[tab.length - 1][1];
}
const f3 = n => n.toFixed(3).replace('.', ',').replace('-', '−');
const f1 = n => n.toFixed(1).replace('.', ',');
function cgRead() {
  const { I, err, warn, val } = mkChecker(), ac = CG_AC[$('cg-ac').value];
  const o = { min: 0 };
  const ew = val('cg-ew', 'Маса порожнього ПС', { gt0: true, min: 0 }), ex = val('cg-ex', 'Поздовжнє ЦТ порожнього'), ey = val('cg-ey', 'Бічне ЦТ порожнього', { optional: true });
  if (Number.isFinite(ex) && (ex < 2.5 || ex > 4.5)) warn('cg-ex', 'Поздовжнє ЦТ ' + ex + ' м виглядає нереалістично (для H125 звично близько 3,3–3,6 м). Перевірте, що введено метри, а не дюйми.');
  if (Number.isFinite(ey) && Math.abs(ey) > 0.3) warn('cg-ey', 'Бічне ЦТ порожнього ' + ey + ' м виглядає нереалістично (звично соті частки метра).');
  if (Number.isFinite(ew) && (ew < 1000 || ew > 1700)) warn('cg-ew', 'Маса порожнього ' + ew + ' кг незвична для H125 B3e (орієнтовно 1100–1450 кг). Перевірте значення.');
  const L = (id, label) => { const v = val(id, label, { optional: true, min: 0 }); return Number.isFinite(v) ? v : 0; };
  const y = ac.y, a = ac.arm, side = parseFloat($('cg-fcs').value);
  const items = [
    ['Порожнє ПС', Number.isFinite(ew) ? ew : 0, Number.isFinite(ex) ? ex : 0, Number.isFinite(ey) ? ey : 0],
    ['Переднє ліве', L('cg-fl', 'Переднє ліве сидіння'), a.front, -y.front],
    ['Переднє праве', L('cg-fr', 'Переднє праве сидіння'), a.front, y.front],
    ['Заднє ліве, край', L('cg-rl2', 'Заднє ліве (край)'), a.rear, -y.rearOut],
    ['Заднє ліве, середнє', L('cg-rl1', 'Заднє ліве (середнє)'), a.rear, -y.rearIn],
    ['Заднє праве, середнє', L('cg-rr1', 'Заднє праве (середнє)'), a.rear, y.rearIn],
    ['Заднє праве, край', L('cg-rr2', 'Заднє праве (край)'), a.rear, y.rearOut],
    ['Вантаж у кабіні', L('cg-fc', 'Вантаж у кабіні'), a.cabin, side],
    ['Лівий бічний відсік', L('cg-hl', 'Лівий бічний відсік'), a.side, -y.side],
    ['Правий бічний відсік', L('cg-hr', 'Правий бічний відсік'), a.side, y.side],
    ['Задній відсік', L('cg-hb', 'Задній відсік'), a.hold, 0]
  ];
  [1, 2].forEach(n => {
    const m = L('cg-x' + n + 'm', 'Обладнання ' + n + ': маса'), xr = $('cg-x' + n + 'x').value.trim(), yr = $('cg-x' + n + 'y').value.trim();
    if (m > 0 || xr || yr) {
      const x = val('cg-x' + n + 'x', 'Обладнання ' + n + ': плече X', { optional: m === 0 }), yy = val('cg-x' + n + 'y', 'Обладнання ' + n + ': плече Y', { optional: true });
      if (m > 0 && !Number.isFinite(x)) { /* val already reported */ }
      if (Number.isFinite(x) && (x < 0 || x > 6)) warn('cg-x' + n + 'x', 'Плече X ' + x + ' м виходить за габарит фюзеляжу (0–6 м). Перевірте.');
      items.push(['Обладнання ' + n, m, Number.isFinite(x) ? x : 0, Number.isFinite(yy) ? yy : 0]);
    }
  });
  const rho = val('cg-rho', 'Щільність палива', { gt0: true });
  if (Number.isFinite(rho) && (rho < 0.7 || rho > 0.9)) warn('cg-rho', 'Щільність ' + rho + ' кг/л незвична для авіаційного палива (0,75–0,85).');
  const unit = $('cg-fu').value, q1 = val('cg-fq', 'Паливо на зльоті', { min: 0 }), q2 = val('cg-fq2', 'Паливо на посадці', { min: 0 });
  if (Number.isFinite(q1) && Number.isFinite(q2) && q2 > q1) err('cg-fq2', 'Паливо на посадці (' + q2 + ') більше, ніж на зльоті (' + q1 + '). Перевірте значення.');
  const k = unit === 'l' ? (Number.isFinite(rho) ? rho : NaN) : 1;
  return { I, ac, items, fuelTo: q1 * k, fuelLd: q2 * k, unit, rho, q1, q2 };
}
function cgPoint(items, fuel, ac) {
  let m = 0, mx = 0, my = 0;
  items.forEach(it => { m += it[1]; mx += it[1] * it[2]; my += it[1] * it[3]; });
  m += fuel; mx += fuel * ac.fuelArm;
  return { m, x: mx / m, y: my / m, mx, my };
}
function cgCheck(P, ac) {
  const bad = [], w = Math.min(Math.max(P.m, ac.minW), ac.maxW), fwd = cgLim(ac.fwd, w), aft = cgLim(ac.aft, w);
  if (P.m > ac.maxW) bad.push('Маса ' + Math.round(P.m) + ' кг більша за максимальну ' + ac.maxW + ' кг на ' + Math.round(P.m - ac.maxW) + ' кг.');
  if (P.m < ac.minW) bad.push('Маса ' + Math.round(P.m) + ' кг менша за мінімальну ' + ac.minW + ' кг на ' + Math.round(ac.minW - P.m) + ' кг.');
  if (P.x < fwd) bad.push('ЦТ ' + f3(P.x) + ' м попереду передньої межі (' + f3(fwd) + ' м) на ' + f3(fwd - P.x) + ' м.');
  if (P.x > aft) bad.push('ЦТ ' + f3(P.x) + ' м позаду задньої межі (' + f3(aft) + ' м) на ' + f3(P.x - aft) + ' м.');
  if (P.y < -ac.latL) bad.push('Бічне ЦТ ' + f3(P.y) + ' м лівіше за межу (−' + f3(ac.latL).replace('−', '') + ' м).');
  if (P.y > ac.latR) bad.push('Бічне ЦТ ' + f3(P.y) + ' м правіше за межу (+' + f3(ac.latR) + ' м).');
  return { bad, fwd, aft, ok: !bad.length };
}
function cgCharts(ac, pts) {
  const W = 520, H = 330, L = 58, R = 14, T = 14, B = 44, X0 = 3.10, X1 = 3.55, Y0 = 1200, Y1 = 2300;
  const sx = x => L + (Math.min(Math.max(x, X0), X1) - X0) / (X1 - X0) * (W - L - R), sy = w => T + (Y1 - Math.min(Math.max(w, Y0), Y1)) / (Y1 - Y0) * (H - T - B);
  let g = '';
  for (let x = 3.10; x <= 3.5501; x += 0.05) g += '<line class="gl" x1="' + sx(x) + '" y1="' + T + '" x2="' + sx(x) + '" y2="' + (H - B) + '"/><text x="' + sx(x) + '" y="' + (H - B + 15) + '" text-anchor="middle">' + x.toFixed(2).replace('.', ',') + '</text>';
  for (let w = 1200; w <= 2300; w += 100) { g += '<line class="gl" x1="' + L + '" y1="' + sy(w) + '" x2="' + (W - R) + '" y2="' + sy(w) + '"/>'; if (w % 200 === 0) g += '<text x="' + (L - 6) + '" y="' + (sy(w) + 4) + '" text-anchor="end">' + w + '</text>'; }
  const poly = ac.fwd.map(p => [p[1], p[0]]).concat(ac.aft.slice().reverse().map(p => [p[1], p[0]])).map(p => sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ');
  g += '<polygon class="env" points="' + poly + '"/>';
  const ok = pts.every(p => p.ok);
  if (pts.length === 2) g += '<line x1="' + sx(pts[0].x) + '" y1="' + sy(pts[0].m) + '" x2="' + sx(pts[1].x) + '" y2="' + sy(pts[1].m) + '" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 3"/>';
  pts.forEach((p, i) => { const cx = sx(p.x), cy = sy(p.m); g += '<circle class="' + (p.ok ? (i ? 'p2' : 'p1') : 'pb') + '" cx="' + cx + '" cy="' + cy + '" r="7"/><text class="l' + (i + 1) + '" x="' + (cx + 11) + '" y="' + (cy + 4) + '">' + p.label + '</text>'; });
  g += '<text x="' + (W / 2) + '" y="' + (H - 6) + '" text-anchor="middle">Поздовжнє ЦТ, м</text><text transform="translate(12 ' + ((H - B) / 2) + ') rotate(-90)" text-anchor="middle">Маса, кг</text>';
  const lw = 520, lh = 86, lx0 = -0.30, lx1 = 0.30, lsx = y => 20 + (Math.min(Math.max(y, lx0), lx1) - lx0) / (lx1 - lx0) * (lw - 40);
  let l = '<rect class="band" x="' + lsx(-ac.latL) + '" y="22" width="' + (lsx(ac.latR) - lsx(-ac.latL)) + '" height="26"/>';
  [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].forEach(v => { l += '<line class="gl" x1="' + lsx(v) + '" y1="52" x2="' + lsx(v) + '" y2="58"/><text x="' + lsx(v) + '" y="72" text-anchor="middle">' + (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',').replace('-', '−') + '</text>'; });
  pts.forEach((p, i) => { l += '<circle class="' + (p.ok ? (i ? 'p2' : 'p1') : 'pb') + '" cx="' + lsx(p.y) + '" cy="35" r="7"/>'; });
  l += '<text x="20" y="14">← ліворуч</text><text x="' + (lw - 20) + '" y="14" text-anchor="end">праворуч →</text>';
  return '<div class="panel"><div class="k">Обмежувальна діаграма: маса і поздовжнє ЦТ</div><svg class="cgsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Діаграма маси та поздовжнього центрування з точками зльоту й посадки">' + g + '</svg>' +
    '<div class="k" style="margin-top:14px">Бічне ЦТ, м</div><svg class="cgsvg" viewBox="0 0 ' + lw + ' ' + lh + '" role="img" aria-label="Бічне положення центра ваги">' + l + '</svg></div>';
}
function renderCg() {
  const mi = $('cg-ac').value === 'mi24';
  $('cg-h125').hidden = mi; $('cg-mi24').hidden = !mi; $('cg-f-h125').hidden = mi; $('cg-f-m24').hidden = !mi;
  if (mi) return renderM24();
  const R = cgRead(), issues = R.I;
  const ac = R.ac;
  if (issues.some(i => i.block) || !Number.isFinite(R.fuelTo) || !Number.isFinite(R.fuelLd)) {
    paint('cg', issues); $('rcg').innerHTML = '<div class="panel">' + blockMsg(issues) + '</div>'; return;
  }
  const A = cgPoint(R.items, R.fuelTo, ac), B = cgPoint(R.items, R.fuelLd, ac), Z = cgPoint(R.items, 0, ac);
  const cA = cgCheck(A, ac), cB = cgCheck(B, ac);
  A.ok = cA.ok; B.ok = cB.ok; A.label = 'Зліт'; B.label = 'Посадка';
  if (!cA.ok) issues.push({ lvl: 'err', block: false, id: 'cg-fq', msg: 'Зліт: ' + cA.bad.join(' ') });
  if (!cB.ok) issues.push({ lvl: 'err', block: false, id: 'cg-fq2', msg: 'Посадка: ' + cB.bad.join(' ') });
  paint('cg', issues);
  const inch = x => f1(x / 0.0254) + ' дюйма';
  const card = (title, P, c) => '<div class="vd' + (c.ok ? '' : ' bad') + '"><b>' + (c.ok ? '✓ ' : '× ') + title + ': ' + (c.ok ? 'у межах обмежень' : 'ПОЗА ОБМЕЖЕННЯМИ') + '</b>' +
    '<span>Маса ' + Math.round(P.m) + ' кг · X ' + f3(P.x) + ' м (' + inch(P.x) + ') · Y ' + f3(P.y) + ' м</span>' +
    (c.ok ? '<span class="sub">Запас: до передньої межі ' + f3(P.x - c.fwd) + ' м, до задньої ' + f3(c.aft - P.x) + ' м, до максимальної маси ' + Math.round(ac.maxW - P.m) + ' кг.</span>' : '<ul>' + c.bad.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>') + '</div>';
  const rows = R.items.filter(it => it[1] > 0 || it[0] === 'Порожнє ПС').map(it => ({ n: it[0], m: it[1], x: it[2], y: it[3] }));
  rows.push({ n: 'Паливо (зліт)', m: R.fuelTo, x: ac.fuelArm, y: 0 });
  const body = rows.map(r => '<tr><td>' + esc(r.n) + '</td><td>' + f1(r.m) + '</td><td>' + f3(r.x) + '</td><td>' + f1(r.m * r.x) + '</td><td>' + f3(r.y) + '</td><td>' + f1(r.m * r.y) + '</td></tr>').join('') +
    '<tr><td><b>Разом (зліт)</b></td><td><b>' + f1(A.m) + '</b></td><td><b>' + f3(A.x) + '</b></td><td><b>' + f1(A.mx) + '</b></td><td><b>' + f3(A.y) + '</b></td><td><b>' + f1(A.my) + '</b></td></tr>';
  $('rcg').innerHTML =
    '<div class="panel summary">' +
      '<div><div class="k">Злітна маса</div><div class="big' + (A.m > ac.maxW || A.m < ac.minW ? ' neg' : '') + '">' + Math.round(A.m) + ' кг</div><div class="sub">без палива ' + Math.round(Z.m) + ' кг</div></div>' +
      '<div><div class="k">Поздовжнє ЦТ на зльоті</div><div class="big' + (A.x < cA.fwd || A.x > cA.aft ? ' neg' : '') + '">' + f3(A.x) + ' м</div><div class="sub">' + inch(A.x) + '</div></div>' +
      '<div><div class="k">Бічне ЦТ на зльоті</div><div class="big' + (A.y < -ac.latL || A.y > ac.latR ? ' neg' : '') + '">' + f3(A.y) + ' м</div><div class="sub">ліміт −' + f3(ac.latL).replace('−', '') + '…+' + f3(ac.latR) + ' м</div></div>' +
    '</div>' + card('Зліт', A, cA) + card('Посадка', B, cB) + cgCharts(ac, [A, B]) +
    '<div class="panel"><div class="scroll"><table class="ft"><thead><tr><th>Стаття</th><th>Маса, кг</th><th>X, м</th><th>Момент X</th><th>Y, м</th><th>Момент Y</th></tr></thead><tbody>' + body + '</tbody></table></div>' +
    '<p class="note" style="margin-top:10px">Таблиця — для зльоту. Посадка: те саме завантаження з паливом ' + Math.round(R.fuelLd) + ' кг.</p></div>';
}
/* ---------- Мі-24 П / ПУ1: центрування за табл. 2.1 КЛЕ ---------- */
const M24 = {
  rho: 0.775,
  rows: [
    ['pil', 'Льотчик з парашутом', 3400, 'crew'], ['op', 'Оператор з парашутом', 4750, 'crew'],
    ['oE', 'Мастило в баках двигунів', 2650, 'crew'], ['oR', 'Мастило в радіаторах і трубопроводах', 1065, 'crew'], ['oG', 'Мастило в головному редукторі', 128, 'crew'],
    ['fp', 'Дві рами на пілонах крила', -940, 'wpn'], ['ptp', 'Ракети 9М114 на пілонах', -940, 'wpn'],
    ['fb', 'Дві рами на балочних тримачах', -890, 'wpn'], ['ptb', 'Ракети 9М114 на балочних тримачах', -890, 'wpn'],
    ['uh', 'Ухвати', -890, 'wpn'], ['ub', 'Блоки УБ-32А-24', -920, 'wpn'], ['bm', 'Бомби', -920, 'wpn'],
    ['guv', 'ГУВ із гранатометами', -750, 'wpn'], ['s5', 'Ракети С-5МО', -855, 'wpn'],
    ['pt', 'Патрони для гармати 9-А-623К', 3300, 'wpn'], ['bk', 'Боєкомплект ГУВ', -1440, 'wpn'], ['pdt', 'Підвісні баки (порожні, залишок)', -920, 'wpn'],
    ['dsn', 'Десантне обладнання', 620, 'load'], ['brn', 'Броня центральної частини фюзеляжу (знімна)', 816, 'load'], ['troop', 'Десантники', 690, 'load'],
    ['san', 'Санітарне обладнання', 126, 'load'], ['med', 'Медпрацівник', 600, 'load'], ['wnd', 'Поранені (двоє сидячих і двоє носилкових)', 1000, 'load'],
    ['cab', 'Вантаж у вантажній кабіні', 21, 'load'], ['shk', 'Шкартовочне обладнання', 21, 'load']
  ],
  fuel: [['f12', 'Баки № 1 і 2', -1340, 496], ['f3', 'Бак № 3', -810, 345], ['f45', 'Баки № 4 і 5', 754, 722], ['fx', 'Підвісні баки', -920, 1360]],
  vars: [
    ['v1', '2×УБ-32А-24 + 250 патронів', { ptp: 183, fp: 39, uh: 5, ub: 206, s5: 318, pt: 238 }, [496, 122, 722, 0]],
    ['v2', '2×УБ-32А-24 + 250 патронів (з рамами на балочних)', { ptp: 183, ptb: 183, fp: 39, fb: 48, uh: 5, ub: 206, s5: 318, pt: 238 }, [496, 0, 613, 0]],
    ['v3', '2×УБ-32А-24 + 2×АБ-250 + 250 патронів', { ptp: 183, fp: 39, uh: 15, ub: 206, bm: 555, s5: 318, pt: 238 }, [496, 0, 279, 0]],
    ['v4', '2×АБ-500 + 250 патронів', { ptp: 183, fp: 39, uh: 10, bm: 1050, pt: 238 }, [496, 0, 313, 0]],
    ['v5', 'ГУВ з гранатометами + 250 патронів', { ptp: 183, fp: 39, uh: 10, guv: 624, pt: 238, bk: 472 }, [496, 0, 267, 0]],
    ['v6', '8 десантників + 126 патронів', { pt: 122, dsn: 24, brn: 46, troop: 800 }, [496, 119, 722, 0]],
    ['v7', '4 поранених + 1 медпрацівник', { med: 90, wnd: 380, brn: 46, san: 43 }, [496, 345, 722, 0]],
    ['v8', 'Вантаж 1500 кгс у кабіні + 126 патронів', { cab: 1500, shk: 34, pt: 122 }, [496, 0, 177, 0]],
    ['v9', 'Перегонний (з підвісними баками)', { uh: 20, pdt: 156 }, [450, 375, 722, 1360]]
  ]
};
const m24Landing = q => Math.round(q * 0.2 / 5) * 5;
function m24Apply(id) {
  const v = M24.vars.find(x => x[0] === id); if (!v) return;
  M24.rows.filter(r => r[3] !== 'crew').forEach(r => { const el = $('m24-' + r[0]), m = v[2][r[0]]; el.value = m ? String(m) : ''; if (m) el.dataset.touched = '1'; else delete el.dataset.touched; });
  M24.fuel.forEach((f, i) => {
    const a = $('m24-to-' + f[0]), b = $('m24-ld-' + f[0]), q = v[3][i];
    a.value = q ? String(q) : ''; b.value = q ? String(m24Landing(q)) : '';
    [a, b].forEach(el => { if (el.value) el.dataset.touched = '1'; else delete el.dataset.touched; });
  });
}
function m24Lim(w) { return { fr: w <= 10600 ? 290 : w <= 11500 ? 290 - 90 * (w - 10600) / 900 : 120, af: w <= 11500 ? -100 : -90 }; }
function m24Read() {
  const { I, err, warn, val } = mkChecker();
  const ew = val('m24-ew', 'Маса порожнього вертольота', { gt0: true, min: 0 }), ex = val('m24-ex', 'ЦТ порожнього вертольота, мм');
  if (Number.isFinite(ew) && (ew < 8000 || ew > 9500)) warn('m24-ew', 'Маса порожнього ' + ew + ' кгс незвична (у таблиці 2.1 прийнято 8680 кгс; фактичну беріть з формуляра).');
  if (Number.isFinite(ex) && (ex < -300 || ex > 500)) warn('m24-ex', 'ЦТ порожнього ' + ex + ' мм виглядає нереалістично. Потрібні міліметри від осі валу НГ, «+» — уперед.');
  const L = (id, label) => { const v = val(id, label, { optional: true, min: 0 }); return Number.isFinite(v) ? v : 0; };
  const items = [['Порожній вертоліт', Number.isFinite(ew) ? ew : 0, Number.isFinite(ex) ? ex : 0]];
  M24.rows.forEach(r => items.push([r[1], L('m24-' + r[0], r[1]), r[2]]));
  const om = L('m24-ox', 'Інший вантаж: маса'), oa = $('m24-oa').value.trim();
  if (om > 0 || oa) {
    const a = val('m24-oa', 'Інший вантаж: плече, мм', { optional: om === 0 });
    if (Number.isFinite(a) && Math.abs(a) > 6000) warn('m24-oa', 'Плече ' + a + ' мм виходить за габарит фюзеляжу. Потрібні міліметри.');
    items.push(['Інший вантаж', om, Number.isFinite(a) ? a : 0]);
  }
  const cab = items.find(i => i[0] === 'Вантаж у вантажній кабіні');
  if (cab && cab[1] > 1500) err('m24-cab', 'Вантаж у кабіні ' + cab[1] + ' кгс більший за максимально допустимі 1500 кгс.', false);
  const to = [], ld = [];
  M24.fuel.forEach(f => {
    const a = L('m24-to-' + f[0], 'Паливо на зльоті · ' + f[1]), b = L('m24-ld-' + f[0], 'Паливо на посадці · ' + f[1]);
    if (b > a) err('m24-ld-' + f[0], 'Паливо на посадці (' + b + ') більше, ніж на зльоті (' + a + ') — ' + f[1] + '.', false);
    if (a > f[3] * 1.001) warn('m24-to-' + f[0], f[1] + ': ' + a + ' кгс більше за ємність за таблицею 2.1 (' + f[3] + ' кгс).');
    to.push([f[1], f[2], a]); ld.push([f[1], f[2], b]);
  });
  return { I, items, to, ld };
}
function m24Point(items, fuel) {
  let m = 0, mx = 0;
  items.concat(fuel.map(f => [f[0], f[2], f[1]])).forEach(it => { m += it[1]; mx += it[1] * it[2]; });
  return { m, x: m > 0 ? mx / m : 0, mx };
}
function m24Check(P) {
  const bad = [], note = [], l = m24Lim(P.m);
  if (P.m > 12000) bad.push('Маса ' + Math.round(P.m) + ' кгс більша за максимальну в перегонному варіанті 12000 кгс на ' + Math.round(P.m - 12000) + ' кгс.');
  else if (P.m > 11500) note.push('Маса понад 11500 кгс допускається тільки в перегонному варіанті (до 12000 кгс); межі ЦТ — +120…−90 мм.');
  if (P.x > l.fr) bad.push('ЦТ ' + Math.round(P.x) + ' мм попереду передньої межі (+' + Math.round(l.fr) + ' мм) на ' + Math.round(P.x - l.fr) + ' мм.');
  if (P.x < l.af) bad.push('ЦТ ' + Math.round(P.x) + ' мм позаду задньої межі (' + String(Math.round(l.af)).replace('-', '−') + ' мм) на ' + Math.round(l.af - P.x) + ' мм.');
  else if (P.x - 20 < l.af) note.push('Після прибирання шасі ЦТ зміщується назад на 15–20 мм і може вийти за задню межу (' + String(Math.round(l.af)).replace('-', '−') + ' мм).');
  return { bad, note, fr: l.fr, af: l.af, ok: !bad.length };
}
function m24Chart(pts) {
  const W = 520, H = 330, L = 58, R = 14, T = 14, B = 44, X0 = -150, X1 = 320, Y0 = 9000, Y1 = 12200;
  const sx = x => L + (Math.min(Math.max(x, X0), X1) - X0) / (X1 - X0) * (W - L - R), sy = w => T + (Y1 - Math.min(Math.max(w, Y0), Y1)) / (Y1 - Y0) * (H - T - B);
  let g = '';
  for (let x = -150; x <= 300; x += 50) g += '<line class="gl" x1="' + sx(x) + '" y1="' + T + '" x2="' + sx(x) + '" y2="' + (H - B) + '"/><text x="' + sx(x) + '" y="' + (H - B + 15) + '" text-anchor="middle">' + (x > 0 ? '+' : '') + String(x).replace('-', '−') + '</text>';
  for (let w = 9000; w <= 12000; w += 500) g += '<line class="gl" x1="' + L + '" y1="' + sy(w) + '" x2="' + (W - R) + '" y2="' + sy(w) + '"/><text x="' + (L - 6) + '" y="' + (sy(w) + 4) + '" text-anchor="end">' + w + '</text>';
  const poly = [[290, 9000], [290, 10600], [200, 11500], [120, 11500], [120, 12000], [-90, 12000], [-90, 11500], [-100, 11500], [-100, 9000]].map(p => sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ');
  g += '<polygon class="env" points="' + poly + '"/>';
  if (pts.length === 2) g += '<line x1="' + sx(pts[0].x) + '" y1="' + sy(pts[0].m) + '" x2="' + sx(pts[1].x) + '" y2="' + sy(pts[1].m) + '" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 3"/>';
  pts.forEach((p, i) => { const cx = sx(p.x), cy = sy(p.m); g += '<circle class="' + (p.ok ? (i ? 'p2' : 'p1') : 'pb') + '" cx="' + cx + '" cy="' + cy + '" r="7"/><text class="l' + (i + 1) + '" x="' + (cx + 11) + '" y="' + (cy + 4) + '">' + p.label + '</text>'; });
  g += '<text x="' + (W / 2) + '" y="' + (H - 6) + '" text-anchor="middle">ЦТ від осі валу НГ, мм (+ уперед)</text><text transform="translate(12 ' + ((H - B) / 2) + ') rotate(-90)" text-anchor="middle">Маса, кгс</text>';
  return '<div class="panel"><div class="k">Обмежувальна діаграма: маса і центрування</div><svg class="cgsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Діаграма маси та центрування Мі-24 з точками зльоту й посадки">' + g + '</svg></div>';
}
function renderM24() {
  const R = m24Read(), issues = R.I;
  if (issues.some(i => i.block)) { paint('cg', issues); $('rcg').innerHTML = '<div class="panel">' + blockMsg(issues) + '</div>'; return; }
  const A = m24Point(R.items, R.to), B = m24Point(R.items, R.ld), cA = m24Check(A), cB = m24Check(B);
  A.ok = cA.ok; B.ok = cB.ok; A.label = 'Зліт'; B.label = 'Посадка';
  if (!cA.ok) issues.push({ lvl: 'err', block: false, id: 'm24-ew', msg: 'Зліт: ' + cA.bad.join(' ') });
  if (!cB.ok) issues.push({ lvl: 'err', block: false, id: 'm24-ew', msg: 'Посадка: ' + cB.bad.join(' ') });
  cA.note.forEach(t => issues.push({ lvl: 'warn', id: 'm24-ew', msg: 'Зліт: ' + t }));
  cB.note.filter(t => !cA.note.includes(t)).forEach(t => issues.push({ lvl: 'warn', id: 'm24-ew', msg: 'Посадка: ' + t }));
  paint('cg', issues);
  const sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n));
  const card = (title, P, c) => '<div class="vd' + (c.ok ? '' : ' bad') + '"><b>' + (c.ok ? '✓ ' : '× ') + title + ': ' + (c.ok ? 'у межах обмежень' : 'ПОЗА ОБМЕЖЕННЯМИ') + '</b>' +
    '<span>Маса ' + Math.round(P.m) + ' кгс · ЦТ ' + sg(P.x) + ' мм</span>' +
    (c.ok ? '<span class="sub">Запас: до передньої межі ' + Math.round(c.fr - P.x) + ' мм, до задньої ' + Math.round(P.x - c.af) + ' мм, до ' + (P.m > 11500 ? 12000 : 11500) + ' кгс — ' + Math.round((P.m > 11500 ? 12000 : 11500) - P.m) + ' кгс.</span>' : '<ul>' + c.bad.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>') +
    (c.note.length ? '<ul>' + c.note.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' : '') + '</div>';
  const rows = R.items.filter(it => it[1] > 0).map(it => ({ n: it[0], m: it[1], x: it[2] }));
  R.to.filter(f => f[2] > 0).forEach(f => rows.push({ n: 'Паливо: ' + f[0], m: f[2], x: f[1] }));
  const body = rows.map(r => '<tr><td>' + esc(r.n) + '</td><td>' + f1(r.m) + '</td><td>' + sg(r.x) + '</td><td>' + f1(r.m * r.x / 1000) + '</td></tr>').join('') +
    '<tr><td><b>Разом (зліт)</b></td><td><b>' + f1(A.m) + '</b></td><td><b>' + sg(A.x) + '</b></td><td><b>' + f1(A.mx / 1000) + '</b></td></tr>';
  $('rcg').innerHTML =
    '<div class="panel summary">' +
      '<div><div class="k">Злітна маса</div><div class="big' + (A.m > 12000 ? ' neg' : '') + '">' + Math.round(A.m) + ' кгс</div><div class="sub">норм. 11200 · макс. 11500</div></div>' +
      '<div><div class="k">ЦТ на зльоті</div><div class="big' + (cA.ok ? '' : ' neg') + '">' + sg(A.x) + ' мм</div><div class="sub">межі ' + sg(cA.af) + '…' + sg(cA.fr) + ' мм</div></div>' +
      '<div><div class="k">Маса / ЦТ на посадці</div><div class="big' + (cB.ok ? '' : ' neg') + '">' + Math.round(B.m) + ' кгс</div><div class="sub">ЦТ ' + sg(B.x) + ' мм</div></div>' +
    '</div>' + card('Зліт', A, cA) + card('Посадка', B, cB) + m24Chart([A, B]) +
    '<div class="panel"><div class="scroll"><table class="ft"><thead><tr><th>Стаття</th><th>Маса, кгс</th><th>Плече, мм</th><th>Момент, кгс·м</th></tr></thead><tbody>' + body + '</tbody></table></div>' +
    '<p class="note" style="margin-top:10px">Таблиця — для зльоту. Посадка: те саме навантаження з паливом за полями «на посадці» (боєприпаси вважаються не витраченими; якщо витрачені — змініть масу й перерахуйте).</p></div>';
}

$('m24-var').addEventListener('change', e => { if (e.target.value !== 'custom') m24Apply(e.target.value); });
$('cg-mi24').addEventListener('input', e => { if (e.target.id !== 'm24-var') $('m24-var').value = 'custom'; });
$('cgf').addEventListener('input', renderCg);
$('cgf').addEventListener('change', renderCg);
