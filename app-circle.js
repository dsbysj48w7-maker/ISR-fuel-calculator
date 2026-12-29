/* ---------- Політ по колу ---------- */
(function () {
const norm = a => ((a % 360) + 360) % 360;
/*CIRCLE*/
const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;
const wrap180 = a => norm(a + 180) - 180;

function validate(p) {
  const e = [];
  const bad = (v) => !Number.isFinite(v);
  if (bad(p.mk) || p.mk < 0 || p.mk > 360) e.push('МКпос: число від 0 до 360°.');
  if (bad(p.vg) || p.vg <= 0) e.push('V горизонтального польоту: число більше 0.');
  if (bad(p.vz) || p.vz <= 0) e.push('V набору/зниження: число більше 0.');
  if (bad(p.dm) || p.dm < 0 || p.dm > 360) e.push('Напрямок вітру δм: число від 0 до 360°.');
  if (bad(p.u) || p.u < 0) e.push('Швидкість вітру U: число від 0 і більше.');
  ['s1', 's2', 's3', 's4', 's5'].forEach((k, i) => {
    if (bad(p[k]) || p[k] < 0) e.push('Довжина ділянки ' + (i + 1) + ': число від 0 і більше.');
  });
  return e;
}

function calcCircle(p) {
  const dir = p.dir === 'left' ? -1 : 1;
  const dn = norm(p.dm + 180);
  const uk = p.u * 3.6;
  const errors = [];
  const defs = [
    ['Зліт → 1р', 0, p.vg, p.s1],
    ['1р → 2р', 90, p.vz, p.s2],
    ['2р → 3р', 180, p.vg, p.s3],
    ['3р → 4р', 270, p.vz, p.s4],
    ['4р → посадка', 0, p.vg, p.s5]
  ];
  const Rt = [p.r14, p.r23, p.r23, p.r14], tan = p.useR ? [[0, Rt[0]], [Rt[0], Rt[1]], [Rt[1], Rt[2]], [Rt[2], Rt[3]], [Rt[3], 0]] : defs.map(() => [0, 0]);
  const stages = defs.map(([name, off, v, s0], si) => {
    const s = s0 - (tan[si][0] + tan[si][1]) / 1000;
    if (s < 0) errors.push('Етап «' + name + '»: відстань ' + f1(s0) + ' км менша за суму радіусів розворотів на кінцях (' + f1((tan[si][0] + tan[si][1]) / 1000) + ' км).');
    const zm = norm(p.mk + dir * off);
    const uv = wrap180(dn - zm);
    const cross = uk * Math.sin(rad(uv));
    if (Math.abs(cross) >= v) {
      errors.push('Етап «' + name + '»: складова вітру впоперек траси не менша за V, кут зносу не визначений.');
      return { name, zm, uv, v, s, kz: NaN, mk: NaN, w: NaN, t: NaN };
    }
    const kzRaw = p.method === 'exact' ? deg(Math.asin(cross / v)) : 60 * cross / v;
    const kz = Math.round(kzRaw) || 0;
    const w = p.method === 'exact' ? Math.sqrt(v * v - cross * cross) + uk * Math.cos(rad(uv)) : v + uk * Math.cos(rad(uv));
    if (w <= 0) {
      errors.push('Етап «' + name + '»: зустрічний вітер не менший за швидкість, шляхова швидкість не додатна.');
      return { name, zm, uv, v, s, kz, mk: norm(zm - kz), w, t: NaN };
    }
    return { name, zm, uv, v, s, kz, mk: norm(zm - kz), w, t: Math.round(s / w * 3600) };
  });
  let points = [];
  if (!errors.length) {
    const offs = [150, 90, 60, 15];
    const bases = dir === 1 ? [120, 90, 120, 75] : [240, 270, 240, 285];
    const legs = [stages[1], stages[2], stages[2], stages[3]];
    const names = ['2-й розворот', 'Траверз БПРМ', '3-й розворот', '4-й розворот'];
    points = names.map((name, i) => ({
      name,
      mpr: norm(p.mk - dir * offs[i]),
      kkr: norm(bases[i] + legs[i].kz),
      mk: legs[i].mk,
      kz: legs[i].kz
    }));
  }
  const vt = [p.v14, p.v23, p.v23, p.v14];
  const turns = p.useR ? [1, 2, 3, 4].map((n, i) => { const R = Rt[i], arc = Math.PI * R / 2, t = Math.round(arc / (vt[i] / 3.6)); return { n, R, v: vt[i], arc, t }; }) : [];
  const totalT = stages.reduce((a, s) => a + s.t, 0) + turns.reduce((a, t) => a + t.t, 0);
  const totalS = stages.reduce((a, s) => a + s.s, 0) + turns.reduce((a, t) => a + t.arc / 1000, 0);
  return { dir, dn, uk, stages, turns, points, errors, totalT, totalS, useR: p.useR };
}
/*END CIRCLE*/

const pad3 = n => String(Math.round(n)).padStart(3, '0');
const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + '°';
const fmtT = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
const num = id => parseFloat(String($(id).value).replace(',', '.').trim());
const f1 = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
let last = null;

function syncR() {
  const auto = $('c-rmode').value === 'auto', g = num('c-g');
  [['c-r14', 'c-w14'], ['c-r23', 'c-w23']].forEach(([id, vid]) => {
    const el = $(id), v = num(vid); el.readOnly = auto;
    if (auto) el.value = v > 0 && g > 0 && g < 85 ? String(Math.round(Math.pow(v / 3.6, 2) / (9.81 * Math.tan(g * Math.PI / 180)))) : '';
  });
}
$('c-f').addEventListener('input', syncR, true); $('c-f').addEventListener('change', syncR, true);
syncR();
function read() {
  return {
    mk: num('c-mk'), dir: document.querySelector('input[name="cdir"]:checked').value,
    vg: num('c-vg'), vz: num('c-vz'), dm: num('c-dm'), u: num('c-u'),
    s1: num('c-s1'), s2: num('c-s2'), s3: num('c-s3'), s4: num('c-s4'), s5: num('c-s5'),
    method: $('c-method').value,
    useR: $('c-rm').value === 'yes', r14: num('c-r14'), r23: num('c-r23'), v14: num('c-w14'), v23: num('c-w23')
  };
}

function drawCircle(r, p) {
  const dir = r.dir, L = 140, R = 330, T = 76, B = 206, rr = 22, H = T + B, mid = H / 2, cx0 = 235;
  const fy = y => (dir === 1 ? y : H - y);
  const rx0 = cx0 - 38, rx1 = cx0 + 38;
  const sideOf = y => (y > mid ? 'below' : 'above');
  const inner = y => (y > mid ? 'above' : 'below');
  const y0For = (n, lineY, where) => (where === 'below' ? lineY + 18 : lineY - 12 - 13 * (n - 1));
  const tb = (lines, x, anchor, y0) => lines.map((l, i) => '<text class="' + l[0] + '" x="' + x + '" y="' + (y0 + i * 13) + '" text-anchor="' + anchor + '">' + l[1] + '</text>').join('');
  const arrow = (x1, y1, x2, y2) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--ink)" stroke-width="2" marker-end="url(#c-ah)"/>';
  const d = [
    'M ' + rx0 + ' ' + fy(B), 'H ' + (L + rr),
    'Q ' + L + ' ' + fy(B) + ' ' + L + ' ' + fy(B - rr), 'V ' + fy(T + rr),
    'Q ' + L + ' ' + fy(T) + ' ' + (L + rr) + ' ' + fy(T), 'H ' + (R - rr),
    'Q ' + R + ' ' + fy(T) + ' ' + R + ' ' + fy(T + rr), 'V ' + fy(B - rr),
    'Q ' + R + ' ' + fy(B) + ' ' + (R - rr) + ' ' + fy(B), 'H ' + rx1
  ].join(' ');
  const c = rr * (1 - Math.SQRT1_2);
  const up = fy(B) > mid;
  const bBase = fy(B) + (up ? -9 : 9), bApex = bBase + (up ? -11 : 11), bCen = bBase + (up ? -5 : 5);
  const pts = r.points;
  const cps = [
    { n: '1р', x: L + c, y: B - c, ly: B, ax: 'end', ox: L - 6, q: null },
    { n: '2р', x: L + c, y: T + c, ly: T, ax: 'end', ox: L - 6, q: pts[0] },
    { n: '3р', x: R - c, y: T + c, ly: T, ax: 'start', ox: R + 6, q: pts[2] },
    { n: '4р', x: R - c, y: B - c, ly: B, ax: 'start', ox: R + 6, q: pts[3] }
  ];
  let s = '<svg viewBox="0 0 470 ' + H + '" role="img" aria-label="Схема кола: ' + (dir === 1 ? 'праве' : 'ліве') + ' коло, МКпос ' + pad3(p.mk) + '°">';
  s += '<defs><marker id="c-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="ah" d="M0 1 L9 5 L0 9z"/></marker>';
  s += '<marker id="c-wh" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path class="wh" d="M0 1 L9 5 L0 9z"/></marker></defs>';
  [[cps[1].x, fy(cps[1].y)], [cx0, fy(T)], [cps[2].x, fy(cps[2].y)], [cps[3].x, fy(cps[3].y)]].forEach(t => {
    s += '<line class="brg" x1="' + cx0 + '" y1="' + bCen + '" x2="' + t[0] + '" y2="' + t[1] + '"/>';
  });
  s += '<path class="track" d="' + d + '"/>';
  s += '<rect class="rw" x="' + rx0 + '" y="' + (fy(B) - 8) + '" width="' + (rx1 - rx0) + '" height="16" rx="2"/>';
  s += '<text class="dim" x="' + cx0 + '" y="' + (fy(B) + 4) + '" text-anchor="middle">ЗПС ' + pad3(p.mk) + '°</text>';
  s += '<polygon class="pt" points="' + (cx0 - 6) + ',' + bBase + ' ' + (cx0 + 6) + ',' + bBase + ' ' + cx0 + ',' + bApex + '"/>';
  s += arrow(181, fy(B), 180, fy(B)) + arrow(291, fy(B), 290, fy(B)) + arrow(191, fy(T), 192, fy(T));
  s += arrow(L, fy((T + B) / 2 + 1), L, fy((T + B) / 2)) + arrow(R, fy((T + B) / 2 - 1), R, fy((T + B) / 2));
  cps.forEach(k => {
    s += '<circle class="pt" cx="' + k.x + '" cy="' + fy(k.y) + '" r="4"/>';
    const lines = [['ptl', k.n]];
    if (k.q) { lines.push(['bp', 'МПР ' + pad3(k.q.mpr) + '°']); lines.push(['bp', 'ККР ' + pad3(k.q.kkr) + '°']); }
    s += tb(lines, k.ox, k.ax, y0For(lines.length, fy(k.ly), sideOf(fy(k.ly))));
  });
  const tq = pts[1];
  s += '<circle class="bc" cx="' + cx0 + '" cy="' + fy(T) + '" r="4"/>';
  s += tb([['dim', 'Траверз'], ['bp', 'МПР ' + pad3(tq.mpr) + '°'], ['bp', 'ККР ' + pad3(tq.kkr) + '°']], cx0, 'middle', y0For(3, fy(T), inner(fy(T))));
  const stl = st => [['m', 'МК ' + pad3(st.mk) + '°'], ['z', 'КЗ ' + sgn(st.kz)], ['', fmtT(st.t)]];
  const st = r.stages;
  s += tb(stl(st[0]), 180, 'middle', y0For(3, fy(B), sideOf(fy(B))));
  s += tb(stl(st[1]), L - 14, 'end', mid - 9);
  s += tb(stl(st[2]), cx0, 'middle', y0For(3, fy(T), sideOf(fy(T))));
  s += tb(stl(st[3]), R + 14, 'start', mid - 9);
  s += tb(stl(st[4]), 290, 'middle', y0For(3, fy(B), sideOf(fy(B))));
  const rel = rad(r.dn - p.mk), vx = -Math.cos(rel), vy = -Math.sin(rel), wx = 440, wy = 34;
  s += '<line class="wind" x1="' + (wx - vx * 14) + '" y1="' + (wy - vy * 14) + '" x2="' + (wx + vx * 14) + '" y2="' + (wy + vy * 14) + '" marker-end="url(#c-wh)"/>';
  s += '<text class="dim" x="' + wx + '" y="62" text-anchor="middle">δн ' + pad3(r.dn) + '°</text>';
  s += '</svg>';
  return s;
}

function render() {
  const out = $('c-out');
  const p = read();
  const issues = checksCircle();
  if (issues.some(i => i.block)) {
    last = null; paint('circle', issues);
    out.innerHTML = '<div class="panel">' + blockMsg(issues) + '</div>';
    return;
  }
  const r = calcCircle(p);
  if (r.errors.length) {
    last = null; r.errors.forEach(m => issues.push({ lvl: 'err', block: true, id: null, msg: m }));
    paint('circle', issues);
    out.innerHTML = '<div class="errbox"><strong>Розрахунок неможливий</strong><ul>' + r.errors.map(e => '<li>' + e + '</li>').join('') + '</ul></div>';
    return;
  }
  paint('circle', issues);
  last = { r, p };
  const rows = r.stages.map(s =>
    '<tr><td>' + s.name + '</td><td>' + pad3(s.zm) + '°</td><td class="kz">' + sgn(s.kz) + '</td><td class="mk">' + pad3(s.mk) + '°</td><td>' + f1(s.v) + '</td><td>' + f1(s.w) + '</td><td>' + f1(s.s) + '</td><td>' + fmtT(s.t) + '</td></tr>').join('');
  const prow = r.points.map(q =>
    '<tr><td>' + q.name + '</td><td class="mk">' + pad3(q.mpr) + '°</td><td>' + pad3(q.kkr) + '°</td><td>' + pad3(q.mk) + '°</td></tr>').join('');
  out.innerHTML =
    '<div class="panel summary">' +
      '<div><div class="k">Час кола</div><div class="big">' + fmtT(r.totalT) + '</div><div class="sub">хвилини : секунди</div></div>' +
      '<div><div class="k">Довжина кола</div><div class="mid">' + f1(r.totalS) + ' км</div><div class="sub">' + (r.useR ? 'прямі ділянки та дуги розворотів' : 'сума п’яти ділянок') + '</div></div>' +
      '<div><div class="k">Навігаційний вітер</div><div class="mid">' + pad3(r.dn) + '° · ' + f1(r.uk) + ' км/год</div><div class="sub">δн = δм ± 180°</div></div>' +
    '</div>' +
    '<div class="panel diagram"><h2>Схема кола</h2>' + drawCircle(r, p) + '<p class="note">Штрихові лінії показують пеленги з БПРМ. МПР і ККР підписані біля розворотів і траверза.</p></div>' +
    '<div class="panel"><h2>Етапи польоту</h2><div class="scroll"><table><thead><tr><th>Етап</th><th>ЗМШК</th><th>КЗ</th><th>МК</th><th>V</th><th>W</th><th>S, км</th><th>t, хв:с</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<p class="note">V і W у км/год. МК = ЗМШК − КЗ. t = S / W' + (r.useR ? '; S — пряма частина ділянки (відстань між точками розворотів мінус радіуси на кінцях)' : '') + '.</p></div>' +
    (r.turns.length ? '<div class="panel"><h2>Розвороти (90°)</h2><div class="scroll"><table><thead><tr><th>Розворот</th><th>R, м</th><th>V, км/год</th><th>Дуга, м</th><th>t, хв:с</th></tr></thead><tbody>' + r.turns.map(t => '<tr><td>' + t.n + '-й</td><td>' + Math.round(t.R) + '</td><td>' + f1(t.v) + '</td><td>' + Math.round(t.arc) + '</td><td>' + fmtT(t.t) + '</td></tr>').join('') + '</tbody></table></div><p class="note">t = πR / (2V) — за швидкістю відносно повітря, від вітру не залежить.</p></div>' : '') +
    '<div class="panel"><h2>Радіопеленги на БПРМ</h2><div class="scroll"><table><thead><tr><th>Точка</th><th>МПР</th><th>ККР</th><th>МК на ділянці</th></tr></thead><tbody>' + prow + '</tbody></table></div>' +
    '<p class="note">Перевірка: МПР = МК + ККР (за модулем 360°). МПР за табл. 3, ККР за табл. 4 методики.</p></div>' +
    '<div class="panel"><div class="btns"><button type="button" id="c-copy">Копіювати результат</button><span class="sub" id="c-copied" hidden>Скопійовано</span></div><textarea id="c-txt" hidden readonly aria-label="Текст результату"></textarea></div>' +
    '<div class="panel"><details><summary>Формули</summary><ul>' +
      '<li><code>δн = δм + 180°</code>, швидкість вітру U × 3,6 км/год</li>' +
      '<li><code>ЗМШК</code> = МКпос ± 90°, 180°, 270° (праве коло: плюс, ліве: мінус)</li>' +
      '<li><code>УВ = δн − ЗМШК</code></li>' +
      '<li>Спрощено: <code>КЗ = 60·U·sin(УВ) / V</code>, <code>W = V + U·cos(УВ)</code></li>' +
      '<li>Точно: <code>КЗ = arcsin(U·sin(УВ) / V)</code>, <code>W = √(V² − (U·sin УВ)²) + U·cos УВ</code></li>' +
      '<li><code>МК = ЗМШК − КЗ</code>, КЗ округлюється до цілого градуса</li>' +
      '<li>Розвороти: пряма частина ділянки = S − Rа − Rб (S між точками розворотів), дуга 90° = πR/2, <code>t = πR / (2V)</code>; R = V² / (g·tg γ): ≈ 311 м (розв. 1, 4; 120 км/год) і ≈ 473 м (розв. 2, 3; 148 км/год) при крені 20°</li>' +
      '<li>МПР праве коло: МКпос − 150°, 90°, 60°, 15°; ліве: плюс</li>' +
      '<li>ККР праве коло: 120°, 90°, 120°, 75° + КЗ; ліве: 240°, 270°, 240°, 285° + КЗ</li>' +
    '</ul></details></div>';
  $('c-copy').addEventListener('click', copyResult);
}


function checksCircle() {
  const { I, err, warn, val } = mkChecker();
  const rng = (id, label, v) => { if (Number.isFinite(v) && (v < 0 || v > 360)) err(id, label + ': має бути від 0 до 360° (введено ' + v + ').'); };
  rng('c-mk', 'МКпос', val('c-mk', 'МКпос'));
  { const g = val('c-g', 'Крен на розворотах', { gt0: true }); if (g > 0 && (g < 5 || g > 30)) warn('c-g', 'Крен ' + g + '° незвичний для кола (за схемою 20°, не більше 30°). Перевірте значення.'); }
  [['c-vg', 'V горизонтального польоту'], ['c-vz', 'V набору/зниження']].forEach(([id, n]) => {
    const v = val(id, n, { gt0: true });
    if (v > 0 && (v < 40 || v > 350)) warn(id, n + ' = ' + v + ' км/год — незвично. Перевірте, що це км/год.');
  });
  rng('c-dm', 'Напрямок вітру δм', val('c-dm', 'Напрямок вітру δм'));
  const u = val('c-u', 'Швидкість вітру U', { min: 0 });
  if (u > 25) warn('c-u', 'U = ' + u + ' м/с — дуже сильний вітер. Перевірте, що це м/с, а не км/год.');
  [['c-r14', 'R розворотів 1 і 4', 200, 1500], ['c-r23', 'R розворотів 2 і 3', 200, 1500]].forEach(([id, n, lo, hi]) => {
    const v = val(id, n, { gt0: true });
    if (v > 0 && (v < lo || v > hi)) warn(id, n + ' = ' + v + ' м — незвично (за схемою при крені 20° ≈ 311 і 473 м). Перевірте, що це метри.');
  });
  [['c-w14', 'V на розворотах 1 і 4'], ['c-w23', 'V на розворотах 2 і 3']].forEach(([id, n]) => {
    const v = val(id, n, { gt0: true });
    if (v > 0 && (v < 40 || v > 350)) warn(id, n + ' = ' + v + ' км/год — незвично. Перевірте, що це км/год.');
  });
  ['Зліт → 1р', '1р → 2р', '2р → 3р', '3р → 4р', '4р → посадка'].forEach((n, i) => {
    const id = 'c-s' + (i + 1), v = val(id, 'Ділянка «' + n + '»', { min: 0 });
    if (v === 0) warn(id, 'Ділянка «' + n + '»: 0 км — нульова довжина, час буде 0.');
    if (v > 30) warn(id, 'Ділянка «' + n + '»: ' + v + ' км — для кола незвично довго. Перевірте одиниці (км).');
  });
  return I;
}

function resultText() {
  const { r, p } = last;
  const L = [];
  L.push((r.dir === 1 ? 'Праве' : 'Ліве') + ' коло, МКпос ' + pad3(p.mk) + '°, вітер δм ' + pad3(p.dm) + '° / ' + p.u + ' м/с (δн ' + pad3(r.dn) + '°)');
  r.stages.forEach(s => L.push(s.name + ': ЗМШК ' + pad3(s.zm) + '°, КЗ ' + sgn(s.kz) + ', МК ' + pad3(s.mk) + '°, W ' + f1(s.w) + ' км/год, t ' + fmtT(s.t)));
  r.points.forEach(q => L.push(q.name + ': МПР ' + pad3(q.mpr) + '°, ККР ' + pad3(q.kkr) + '°'));
  r.turns.forEach(t => L.push(t.n + '-й розворот: R ' + Math.round(t.R) + ' м, V ' + f1(t.v) + ' км/год, t ' + fmtT(t.t)));
  L.push('Загальний час кола: ' + fmtT(r.totalT) + ', довжина ' + f1(r.totalS) + ' км');
  return L.join('\n');
}

function copyResult() {
  if (!last) return;
  const text = resultText();
  const showText = () => { const t = $('c-txt'); t.hidden = false; t.value = text; t.focus(); t.select(); };
  try {
    navigator.clipboard.writeText(text).then(() => {
      $('c-copied').hidden = false;
      setTimeout(() => { const c = $('c-copied'); if (c) c.hidden = true; }, 1800);
    }, showText);
  } catch (e) { showText(); }
}

$('c-f').addEventListener('input', render);
$('c-f').addEventListener('change', render);
$('c-f').addEventListener('submit', e => e.preventDefault());
render();

})();

