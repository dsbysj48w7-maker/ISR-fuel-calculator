/* fuel */
const DEF = [['Бережці', NaN], ['Височьк', 8], ['Кладнів', 6], ['Мосир', 10], ['Ставки', 9], ['Радехів', 7], ['Кусниця', 13], ['Головне', 14], ['Полапи', 7],
  ['Згорани', 10], ['Рогові смоли', 7], ['Новогрузьк', 13], ['Вишнівка', 10], ['Гуща', 5], ['Рівне', 4], ['ЗПМ', 5], ['Посадка', 3]];
let pts = DEF.map(([name, s]) => ({ name, s, h: NaN, m: NaN }));
function renderPts() {
  if (pts.some(q => Number.isFinite(q.v))) $('f-vary').checked = true;
  $('pts').classList.toggle('usev', $('f-vary').checked); $('ptshead').classList.toggle('usev', $('f-vary').checked);
  $('pts').innerHTML = pts.map((q, i) =>
    '<div class="pt"><span class="no">' + (i + 1) + '</span>' +
    '<input type="text" class="txt nm" id="nm' + i + '" data-i="' + i + '" value="' + esc(q.name) + '" aria-label="Назва рубежу ' + (i + 1) + '">' +
    '<input type="text" class="sk" id="sk' + i + '" data-i="' + i + '" inputmode="decimal" ' + (i ? 'value="' + (Number.isFinite(q.s) ? String(q.s).replace('.', ',') : '') + '" placeholder="S, км"' : 'value="" placeholder="старт" disabled') + ' aria-label="Відстань до рубежу ' + (i + 1) + ', км">' +
    '<input type="text" class="hk" id="hk' + i + '" data-i="' + i + '" inputmode="decimal" value="' + (Number.isFinite(q.h) ? String(q.h).replace('.', ',') : '') + '" placeholder="Hрел" aria-label="Hрел на рубежі ' + (i + 1) + ', м">' +
    (i ? '<input type="text" class="vk" id="vk' + i + '" data-i="' + i + '" inputmode="decimal" value="' + (Number.isFinite(q.v) ? String(q.v).replace('.', ',') : '') + '" placeholder="V на плечі, км/год" aria-label="Швидкість на плечі до рубежу ' + (i + 1) + ', км/год">' : '') +
    '<input type="text" class="mk" style="color:var(--red)" id="mk' + i + '" data-i="' + i + '" inputmode="decimal" value="' + (Number.isFinite(q.m) ? String(q.m).replace('.', ',') : '') + '" placeholder="HмБ" aria-label="HмБ на рубежі ' + (i + 1) + ', м">' +
    '<span class="ctl"><button type="button" data-up="' + i + '" aria-label="Підняти рубіж ' + (i + 1) + '"' + (i ? '' : ' disabled') + '>↑</button><button type="button" data-down="' + i + '" aria-label="Опустити рубіж ' + (i + 1) + '"' + (i < pts.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" data-del="' + i + '" aria-label="Видалити рубіж ' + (i + 1) + '">×</button></span></div>').join('');
}
$('f-vary').addEventListener('change', () => { if (!$('f-vary').checked) pts.forEach(q => { q.v = NaN; }); renderPts(); renderFuel(); });
$('pts').addEventListener('input', e => {
  const t = e.target, i = +t.dataset.i;
  if (t.classList.contains('nm')) pts[i].name = t.value; else if (t.classList.contains('sk')) pts[i].s = parseNum(t.value); else if (t.classList.contains('hk')) pts[i].h = parseNum(t.value); else if (t.classList.contains('mk')) pts[i].m = parseNum(t.value); else if (t.classList.contains('vk')) pts[i].v = parseNum(t.value);
  renderFuel();
});
$('pts').addEventListener('click', e => {
  const u = e.target.closest('[data-up],[data-down]');
  if (u) {
    const i = +(u.dataset.up ?? u.dataset.down), j = u.dataset.up != null ? i - 1 : i + 1;
    if (j < 0 || j >= pts.length) return;
    ['name', 'h', 'm', 'v', 'lat', 'lon'].forEach(k => { const t = pts[i][k]; pts[i][k] = pts[j][k]; pts[j][k] = t; });
    renderPts(); renderFuel();
    const nb = $((u.dataset.up != null ? 'nm' : 'nm') + j); if (nb) nb.focus();
    return;
  }
  const b = e.target.closest('[data-del]');
  if (!b || pts.length <= 2) return;
  pts.splice(+b.dataset.del, 1); renderPts(); renderFuel();
});
$('pts').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.dataset.i) return;
  e.preventDefault();
  const i = +e.target.dataset.i, pre = e.target.id.replace(/\d+$/, ''), nx = $(pre + (i + 1));
  if (nx && !nx.disabled) { nx.focus(); nx.select(); }
});
function fillNames(list, from) {
  list.forEach((n, k) => {
    const i = from + k;
    if (i >= pts.length) pts.push({ name: n, s: 5, h: NaN, m: NaN }); else pts[i].name = n;
  });
  renderPts(); renderFuel();
}
/* route import: KML (Guru Maps routePoint / Placemark Point), FPL (Garmin), GPX */
function geoKm(a, b) {
  const R = 6371.0088, r = Math.PI / 180, p1 = a.lat * r, p2 = b.lat * r, dl = (b.lon - a.lon) * r;
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function parseRouteFile(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Файл не схожий на KML, FPL або GPX.');
  const all = n => Array.from(doc.getElementsByTagNameNS('*', n));
  const kid = (el, n) => { const c = Array.from(el.getElementsByTagNameNS('*', n))[0]; return c ? c.textContent.trim() : ''; };
  const P = [], root = doc.documentElement.localName.toLowerCase();
  let name = '';
  if (root === 'flight-plan') {
    const wp = {}; all('waypoint').forEach(w => { wp[kid(w, 'identifier')] = { lat: +kid(w, 'lat'), lon: +kid(w, 'lon'), alt: kid(w, 'altitude-ft') === '' ? NaN : +kid(w, 'altitude-ft') * 0.3048 }; });
    all('route-point').forEach(r => { const id = kid(r, 'waypoint-identifier'), w = wp[id]; if (w) P.push({ name: id, lat: w.lat, lon: w.lon, alt: w.alt }); });
    name = kid(doc.documentElement, 'route-name');
  } else if (root === 'gpx') {
    let src = all('rtept'); if (!src.length) src = all('wpt');
    src.forEach(w => { const e = kid(w, 'ele'); P.push({ name: kid(w, 'name'), lat: +w.getAttribute('lat'), lon: +w.getAttribute('lon'), alt: e === '' ? NaN : +e }); });
    name = (all('rte')[0] && kid(all('rte')[0], 'name')) || '';
  } else if (root === 'kml') {
    const tr = [];
    all('coordinates').forEach(c => c.textContent.trim().split(/\s+/).forEach(t => { const [lo, la, al] = t.split(',').map(Number); if (Number.isFinite(lo) && Number.isFinite(la)) tr.push({ lat: la, lon: lo, alt: Number.isFinite(al) ? al : NaN }); }));
    if (!tr.length) all('coord').forEach(c => { const [lo, la, al] = c.textContent.trim().split(/\s+/).map(Number); if (Number.isFinite(lo) && Number.isFinite(la)) tr.push({ lat: la, lon: lo, alt: Number.isFinite(al) ? al : NaN }); });
    const nearAlt = p => { let best = null, bd = Infinity; tr.forEach(t => { if (!Number.isFinite(t.alt)) return; const d = (t.lat - p.lat) ** 2 + ((t.lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; best = t; } }); return best && bd < 4e-6 ? best.alt : NaN; };
    all('routePoint').forEach(r => { const p = { name: kid(r, 'name'), lat: +r.getAttribute('lat'), lon: +r.getAttribute('lon') }; p.alt = nearAlt(p); P.push(p); });
    if (!P.length) all('Placemark').forEach(pm => { const c = Array.from(pm.getElementsByTagNameNS('*', 'Point'))[0]; if (!c) return; const [lo, la, al] = kid(c, 'coordinates').split(',').map(Number); P.push({ name: kid(pm, 'name'), lat: la, lon: lo, alt: al > 0 ? al : NaN }); });
    const pm0 = all('Placemark')[0]; name = pm0 ? kid(pm0, 'name') : '';
    if (P.length < 2 && tr.length > 1) return { name, track: true, pts: tr };
  } else throw new Error('Невідомий формат файлу.');
  const R = P.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (R.length < 2) throw new Error('У файлі менше двох точок маршруту.');
  return { name, pts: R };
}
/* вибір точок маршруту при імпорті: проміжні точки (без власної назви, або з автоназвою «… громада, … район») не потрапляють у таблицю,
   але їхня відстань додається до плеча між залишеними точками */
const RT = { r: null, keep: [], cum: [] };
const isAutoName = (n, i, last) => { n = (n || '').trim(); return !n || /^[\d\s.,;:°'"-]*$/.test(n) || /безімен/i.test(n) || (/,/.test(n) && /(громада|район|область|україна|oblast|district|county)/i.test(n)); };
function rdp(P, tol) {
  const n = P.length, k = new Array(n).fill(false); k[0] = k[n - 1] = true;
  const kx = Math.cos(P[0].lat * Math.PI / 180) * 111.195, ky = 111.195, X = P.map(p => [p.lon * kx, p.lat * ky]);
  const st = [[0, n - 1]];
  while (st.length) {
    const [a, b] = st.pop(); if (b <= a + 1) continue;
    const [x1, y1] = X[a], dx = X[b][0] - x1, dy = X[b][1] - y1, L = Math.hypot(dx, dy) || 1e-9;
    let m = -1, md = 0;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * (X[i][0] - x1) - dx * (X[i][1] - y1)) / L; if (d > md) { md = d; m = i; } }
    if (md > tol) { k[m] = true; st.push([a, m], [m, b]); }
  }
  return k;
}
function pickAuto() {
  const r = RT.r, n = r.pts.length;
  if (r.track) { const tol = Math.max(0.1, parseNum($('rt-tol').value) || 2); RT.keep = rdp(r.pts, tol); }
  else RT.keep = r.pts.map((p, i) => i === 0 || i === n - 1 || !isAutoName(p.name));
}
function pickRender() {
  const r = RT.r, box = $('rt-list');
  box.innerHTML = r.pts.map((p, i) => '<label class="rtrow"><input type="checkbox" data-k="' + i + '"' + (RT.keep[i] ? ' checked' : '') + (i === 0 || i === r.pts.length - 1 ? ' disabled' : '') + '><span class="rtn">' + (i + 1) + '</span><span class="rtt">' + esc((p.name || '').trim() || (r.track ? 'точка треку' : 'без назви')) + '</span><span class="rtk">' + String(Math.round(RT.cum[i] * 10) / 10).replace('.', ',') + ' км</span></label>').join('');
  pickSum();
}
function pickSum() {
  const c = RT.keep.filter(Boolean).length;
  $('rt-sum').textContent = 'Усього точок у файлі: ' + RT.r.pts.length + ', залишити в маршруті: ' + c + ', довжина по всіх точках ' + String(Math.round(RT.cum[RT.cum.length - 1] * 10) / 10).replace('.', ',') + ' км.';
  $('rt-ok').disabled = c < 2;
}
function openPick(r) {
  RT.r = r; RT.cum = [0];
  for (let i = 1; i < r.pts.length; i++) RT.cum.push(RT.cum[i - 1] + geoKm(r.pts[i - 1], r.pts[i]));
  $('rt-tolw').hidden = !r.track;
  $('rt-hint').textContent = r.track ? 'У файлі лише записаний трек без названих точок. Залишено початок, кінець і повороти (точність вище = менше точок). Відстань між ними додає всі проміжні точки.' : 'Зміни одразу потрапляють у таблицю нижче й на скріншот ШПП. Точки з власною назвою, перша й остання залишені. Безіменні та з автоназвою (громада, район) вважаються проміжними: їхня відстань додається до плеча.';
  RT.bak = { pts: pts, to: $('to-h').value, name: $('fu-route') ? $('fu-route').value : '' };
  pickAuto(); pickRender(); pickApply(false); $('rt-pick').hidden = false;
  $('rt-pick').scrollIntoView({ block: 'nearest' });
}
function pickApply(close) {
  const r = RT.r, idx = []; r.pts.forEach((p, i) => { if (RT.keep[i]) idx.push(i); });
  let tn = 0;
  pts = idx.map((k, j) => { const p = r.pts[k]; let nm = (p.name || '').trim(); if (r.track) nm = j === 0 ? 'Зліт' : j === idx.length - 1 ? 'Посадка' : 'Т' + (++tn); else if (isAutoName(nm)) nm = j === 0 ? 'Зліт' : j === idx.length - 1 ? 'Посадка' : ''; const via = []; if (j) { let last = null; for (let m = idx[j - 1] + 1; m < k; m++) { const q = r.pts[m]; if (!last || geoKm(last, q) >= 0.4) { via.push([Math.round(q.lat * 1e5) / 1e5, Math.round(q.lon * 1e5) / 1e5]); last = q; } } } return { lat: p.lat, lon: p.lon, via, name: nm, s: j ? Math.round((RT.cum[k] - RT.cum[idx[j - 1]]) * 10) / 10 : NaN, h: Number.isFinite(p.alt) ? Math.round(p.alt) : NaN, m: NaN }; });
  $('to-h').value = Number.isFinite(pts[0].h) ? String(pts[0].h) : ''; $('to-m').value = '';
  if (r.name && $('fu-route') && !r.track) $('fu-route').value = (r.name.length > 60 ? '' : r.name).trim() || $('fu-route').value;
  NP.pos = []; NP.placing = !!NP.img; if (NP.img) { npDraw(); npMsg(); }
  renderPts(); renderFuel();
  const tot = pts.reduce((a, p) => a + (Number.isFinite(p.s) ? p.s : 0), 0), nh = pts.filter(p => Number.isFinite(p.h)).length;
  if (close !== false) $('rt-pick').hidden = true;
  $('rt-st').textContent = 'Завантажено точок: ' + pts.length + ' (з ' + r.pts.length + ' у файлі), довжина ' + String(Math.round(tot * 10) / 10).replace('.', ',') + ' км' + (nh ? ', Hрел є для ' + nh + ' точок (з карти, наближено, перевірте)' : ', висот у файлі немає');
}
$('rt-list').addEventListener('change', e => { const k = e.target.dataset.k; if (k == null) return; RT.keep[+k] = e.target.checked; pickSum(); pickApply(false); });
$('rt-tol').addEventListener('change', () => { pickAuto(); pickRender(); pickApply(false); });
$('rt-ok').addEventListener('click', () => pickApply(true));
$('rt-cancel').addEventListener('click', () => { if (RT.bak) { pts = RT.bak.pts; $('to-h').value = RT.bak.to; if ($('fu-route')) $('fu-route').value = RT.bak.name; NP.pos = []; renderPts(); renderFuel(); $('rt-st').textContent = 'Імпорт скасовано, повернуто попередній маршрут.'; } $('rt-pick').hidden = true; });
$('rt-file').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0], st = $('rt-st'); e.target.value = '';
  if (!f) return;
  try {
    if (/\.kmz$/i.test(f.name)) throw new Error('Це KMZ (архів). Збережіть маршрут як KML.');
    const r = parseRouteFile(await f.text());
    openPick(r);
  } catch (err) { st.textContent = 'Помилка: ' + (err && err.message || err); }
});
/* штурманський план: скріншоти, точки, підписи, лінії, план зв'язку, примітки, розкладка */
const PLAN_KEY = 'ishr-plan-v1';
const PLAN = { layout: 'A', slots: ['comm', 'notes', 'af1', 'af2'], comm: [{ n: '', f: '' }, { n: '', f: '' }, { n: '', f: '' }, { n: '', f: '' }], notes: '', cap1: '', cap2: '' };
(function () {
  try {
    const o = JSON.parse(localStorage.getItem(PLAN_KEY) || 'null');
    if (o && typeof o === 'object') {
      if (['A', 'B', 'C', 'D'].includes(o.layout)) PLAN.layout = o.layout;
      if (Array.isArray(o.slots) && o.slots.length === 4) PLAN.slots = o.slots.map(x => ['comm', 'notes', 'af1', 'af2'].includes(x) ? x : '');
      if (Array.isArray(o.comm) && o.comm.length) PLAN.comm = o.comm.map(r => ({ n: String(r && r.n || ''), f: String(r && r.f || '') }));
      PLAN.notes = String(o.notes || ''); PLAN.cap1 = String(o.cap1 || ''); PLAN.cap2 = String(o.cap2 || '');
    }
  } catch (e) {}
})();
const planSave = () => { try { localStorage.setItem(PLAN_KEY, JSON.stringify(PLAN)); } catch (e) {} };
const SLOTNAME = { comm: 'План зв’язку', notes: 'Примітки', af1: 'Аеродром 1', af2: 'Аеродром 2' };

const ACOL = { r: ['#c62828', '0.78 0.06 0.06'], k: ['#000000', '0 0 0'], b: ['#1565c0', '0.08 0.4 0.75'], g: ['#2e7d32', '0.18 0.49 0.2'] };
const ASZ = { s: 0.75, m: 1, l: 1.5 };
const ASHAPE = ['arrow', 'rect', 'oval'];
function mkAnn(X, isMap) {
  const A = { X, isMap, img: null, cv: null, pos: [], placing: false, labels: [], strokes: [], mode: '', sel: -1, drag: null, cur: null, raf: 0, crop: null, k: 1 };
  const el = s => $(X + '-' + s);
  const clamp = v => Math.min(1, Math.max(0, v));
  const colV = () => (ACOL[el('col').value] ? el('col').value : 'r'), szV = () => (ASZ[el('sz').value] ? el('sz').value : 'm');
  A.status = t => { el('st').textContent = t; };
  A.sync = () => {
    ['modes', 'style', 'txtw'].forEach(n => { el(n).hidden = !A.img; });
    el('modes').querySelectorAll('button[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === A.mode));
    el('cv').style.touchAction = (A.placing || A.mode) ? 'none' : 'pan-y pinch-zoom';
  };
  A.msg = () => {
    if (!A.img) return;
    let t;
    if (A.placing) t = 'Торкніться точки ' + (A.pos.length + 1) + ' з ' + pts.length + ' на скріншоті: «' + (pts[A.pos.length].name || (A.pos.length + 1)) + '».';
    else if (A.mode === 'move') t = 'Тягніть точку або напис пальцем, над пальцем з’явиться збільшення. Щоб знову прокручувати сторінку, натисніть «Пересувати» ще раз.';
    else if (A.mode === 'label') t = 'Введіть текст напису вище й торкніться місця на скріншоті.';
    else if (A.mode === 'pen') t = 'Проведіть пальцем по скріншоту, щоб намалювати лінію.';
    else if (ASHAPE.includes(A.mode)) t = 'Проведіть пальцем від початку до кінця: ' + (A.mode === 'arrow' ? 'стрілка' : A.mode === 'rect' ? 'рамка' : 'коло') + ' намалюється за вашим рухом.';
    else if (A.mode === 'crop') t = 'Проведіть пальцем рамку, яку треба залишити, потім натисніть «Застосувати обрізання».';
    else if (A.isMap && A.pos.length === pts.length) t = 'Точки розставлено. У PDF біля кожної ділянки буде S / t' + (npGeo() ? ' і МК' : '') + '. Щоб підправити, натисніть «Пересувати» й потягніть точку.';
    else if (A.isMap) t = 'Точки не розставлено (' + A.pos.length + ' з ' + pts.length + '). Натисніть «Розставити точки».';
    else t = 'Скріншот додано. «+ Напис», «Лінія», «Стрілка», «Рамка», «Коло» дозволяють позначити на ньому потрібне.';
    A.status(t);
  };
  const labelFs = (W, l) => Math.max(10, Math.round(W * 0.017 * ASZ[l.s || 'm']));
  let loupeCv = null;
  function loupe(c, W, H) {
    const d = A.drag; if (!d) return;
    const o = d.h.t === 'p' ? A.pos[d.h.i] : A.labels[d.h.i]; if (!o) return;
    const cx = o.x * W, cy = o.y * H, R = Math.round(W * 0.09), z = 2.5, off = R + 44 * A.k;
    let lx = Math.min(W - R - 4, Math.max(R + 4, cx)), ly = cy - off; if (ly - R < 4) ly = cy + off;
    const sw = 2 * R / z; loupeCv = loupeCv || document.createElement('canvas'); loupeCv.width = loupeCv.height = 2 * R;
    loupeCv.getContext('2d').drawImage(c.canvas, cx - sw / 2, cy - sw / 2, sw, sw, 0, 0, 2 * R, 2 * R);
    c.save(); c.beginPath(); c.arc(lx, ly, R, 0, 7); c.clip(); c.drawImage(loupeCv, lx - R, ly - R); c.restore();
    c.lineWidth = 4; c.strokeStyle = '#fff'; c.beginPath(); c.arc(lx, ly, R, 0, 7); c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#000'; c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = '#1d5f7d'; const g = 5;
    c.beginPath(); c.moveTo(lx - 14, ly); c.lineTo(lx - g, ly); c.moveTo(lx + g, ly); c.lineTo(lx + 14, ly); c.moveTo(lx, ly - 14); c.lineTo(lx, ly - g); c.moveTo(lx, ly + g); c.lineTo(lx, ly + 14); c.stroke();
  }
  A.draw = () => {
    const cv = el('cv');
    if (!A.cv) { cv.hidden = true; return; }
    const sc = Math.min(1, 900 / A.cv.width); cv.width = Math.round(A.cv.width * sc); cv.height = Math.round(A.cv.height * sc); cv.hidden = false;
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, lw = Math.max(3, W * 0.0045);
    c.drawImage(A.cv, 0, 0, W, H);
    c.lineCap = 'round'; c.lineJoin = 'round';
    A.strokes.forEach(m => {
      c.strokeStyle = ACOL[m.c || 'r'][0]; c.lineWidth = lw; c.beginPath();
      const q = m.p.map(a => [a[0] * W, a[1] * H]);
      if (m.t === 'pen') { q.forEach((a, i) => (i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1]))); if (q.length === 1) c.lineTo(q[0][0] + 0.1, q[0][1]); }
      else if (m.t === 'arrow') {
        const [a, b] = q, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hl = Math.max(12, W * 0.022);
        c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
        c.moveTo(b[0] - hl * Math.cos(ang - 0.45), b[1] - hl * Math.sin(ang - 0.45)); c.lineTo(b[0], b[1]); c.lineTo(b[0] - hl * Math.cos(ang + 0.45), b[1] - hl * Math.sin(ang + 0.45));
      } else if (m.t === 'rect') c.rect(Math.min(q[0][0], q[1][0]), Math.min(q[0][1], q[1][1]), Math.abs(q[1][0] - q[0][0]), Math.abs(q[1][1] - q[0][1]));
      else if (m.t === 'oval') c.ellipse((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2, Math.max(1, Math.abs(q[1][0] - q[0][0]) / 2), Math.max(1, Math.abs(q[1][1] - q[0][1]) / 2), 0, 0, 7);
      c.stroke();
    });
    if (A.isMap) {
      const xy = A.pos.map(q => [q.x * W, q.y * H]);
      c.lineWidth = 3; c.strokeStyle = '#c62828';
      const vn = viaNorm(pts, A.pos, A.cv.width, A.cv.height);
      c.beginPath(); xy.forEach((q, i) => { if (i) (vn && vn[i] || []).forEach(v => c.lineTo(v.x * W, v.y * H)); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke();
      xy.forEach((q, i) => { c.beginPath(); c.arc(q[0], q[1], 9, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#000'; c.stroke(); c.fillStyle = '#000'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), q[0], q[1]); });
    }
    c.textAlign = 'left'; c.textBaseline = 'middle';
    A.labels.forEach((l, i) => {
      const fs = labelFs(W, l), x = l.x * W, y = l.y * H; c.font = 'bold ' + fs + 'px sans-serif';
      c.lineWidth = 4; c.strokeStyle = '#fff'; c.strokeText(l.t, x, y); c.fillStyle = ACOL[l.c || 'r'][0]; c.fillText(l.t, x, y);
      if (i === A.sel) { const w = c.measureText(l.t).width; c.lineWidth = 2; c.strokeStyle = '#1d5f7d'; c.strokeRect(x - 3, y - fs / 2 - 3, w + 6, fs + 6); }
    });
    if (A.mode === 'crop' && A.crop) {
      const r = A.crop, x0 = Math.min(r.x1, r.x2) * W, y0 = Math.min(r.y1, r.y2) * H, x1 = Math.max(r.x1, r.x2) * W, y1 = Math.max(r.y1, r.y2) * H;
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, W, y0); c.fillRect(0, y1, W, H - y1); c.fillRect(0, y0, x0, y1 - y0); c.fillRect(x1, y0, W - x1, y1 - y0);
      c.lineWidth = 2; c.strokeStyle = '#fff'; c.setLineDash([8, 6]); c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.setLineDash([]);
    }
    loupe(c, W, H);
  };
  A.redraw = () => { if (A.raf) return; A.raf = requestAnimationFrame(() => { A.raf = 0; A.draw(); }); };
  A.setMode = m => {
    if (A.placing) A.placing = false;
    A.mode = A.mode === m ? '' : m;
    if (A.mode === 'label') A.sel = -1;
    if (A.mode !== 'crop') A.crop = null;
    A.sync(); A.draw(); A.msg();
  };
  A.reset = () => { A.img = null; A.cv = null; A.pos = []; A.placing = false; A.labels = []; A.strokes = []; A.mode = ''; A.sel = -1; A.crop = null; A.sync(); A.draw(); };
  const toImg = async cv => {
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) throw new Error('Не вдалося обробити зображення.');
    return { bytes: new Uint8Array(await blob.arrayBuffer()), w: cv.width, h: cv.height };
  };
  A.load = async f => {
    try {
      let bmp;
      try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); }
      catch (e) { bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(f); }); }
      const W = bmp.width || bmp.naturalWidth, H = bmp.height || bmp.naturalHeight, k = Math.min(1, 1800 / Math.max(W, H));
      const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(bmp, 0, 0, cv.width, cv.height);
      A.img = await toImg(cv); A.cv = cv;
      A.pos = []; A.labels = []; A.strokes = []; A.mode = ''; A.sel = -1; A.crop = null; A.placing = A.isMap && pts.length >= 2;
      A.sync(); A.draw(); A.msg();
    } catch (err) { A.status('Помилка: ' + (err && err.message || 'не вдалося прочитати зображення.')); }
  };
  A.applyCrop = async () => {
    const r = A.crop;
    if (!A.img || !r || Math.abs(r.x2 - r.x1) < 0.05 || Math.abs(r.y2 - r.y1) < 0.05) { A.status('Спершу проведіть пальцем рамку в режимі «Обрізати».'); return; }
    try {
      const x0 = Math.min(r.x1, r.x2), x1 = Math.max(r.x1, r.x2), y0 = Math.min(r.y1, r.y2), y1 = Math.max(r.y1, r.y2);
      const nc = document.createElement('canvas'); nc.width = Math.max(10, Math.round((x1 - x0) * A.cv.width)); nc.height = Math.max(10, Math.round((y1 - y0) * A.cv.height));
      nc.getContext('2d').drawImage(A.cv, x0 * A.cv.width, y0 * A.cv.height, (x1 - x0) * A.cv.width, (y1 - y0) * A.cv.height, 0, 0, nc.width, nc.height);
      A.img = await toImg(nc); A.cv = nc;
      const fx = v => clamp((v - x0) / (x1 - x0)), fy = v => clamp((v - y0) / (y1 - y0));
      A.pos.forEach(q => { q.x = fx(q.x); q.y = fy(q.y); }); A.labels.forEach(q => { q.x = fx(q.x); q.y = fy(q.y); });
      A.strokes.forEach(m => m.p.forEach(a => { a[0] = fx(a[0]); a[1] = fy(a[1]); }));
      A.crop = null; A.mode = ''; A.sync(); A.draw(); A.status('Скріншот обрізано.');
    } catch (err) { A.status('Помилка: ' + (err && err.message || err)); }
  };
  const P = e => { const r = el('cv').getBoundingClientRect(); A.k = el('cv').width / r.width; return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height), k: A.k }; };
  const hit = p => {
    const cv = el('cv'), W = cv.width, H = cv.height, thr = 24 * p.k, c = cv.getContext('2d');
    let best = null, bd = thr;
    A.pos.forEach((q, i) => { const d = Math.hypot(q.x * W - p.x * W, q.y * H - p.y * H); if (d < bd) { bd = d; best = { t: 'p', i }; } });
    if (best) return best;
    for (let i = A.labels.length - 1; i >= 0; i--) {
      const l = A.labels[i], fs = labelFs(W, l); c.font = 'bold ' + fs + 'px sans-serif';
      const w = c.measureText(l.t).width, x = l.x * W, y = l.y * H, m = 10 * p.k;
      if (p.x * W >= x - m && p.x * W <= x + w + m && p.y * H >= y - fs / 2 - m && p.y * H <= y + fs / 2 + m) return { t: 'l', i };
    }
    return null;
  };
  const cvEl = el('cv');
  cvEl.addEventListener('pointerdown', e => {
    if (!A.img) return;
    const p = P(e);
    if (A.placing) {
      e.preventDefault();
      A.pos.push({ x: p.x, y: p.y });
      if (A.pos.length >= pts.length) { A.placing = false; A.mode = 'move'; A.sync(); }
      A.draw(); A.msg(); return;
    }
    if (!A.mode) return;
    e.preventDefault();
    try { cvEl.setPointerCapture(e.pointerId); } catch (x) {}
    if (A.mode === 'label') {
      const t = el('txt').value.trim();
      if (!t) { A.status('Спершу введіть текст напису в полі вище.'); return; }
      A.labels.push({ t, x: p.x, y: p.y, c: colV(), s: szV() }); A.sel = A.labels.length - 1; A.mode = 'move'; A.sync(); A.draw(); A.msg(); return;
    }
    if (A.mode === 'pen') { A.cur = { t: 'pen', c: colV(), p: [[p.x, p.y]] }; A.strokes.push(A.cur); A.draw(); return; }
    if (ASHAPE.includes(A.mode)) { A.cur = { t: A.mode, c: colV(), p: [[p.x, p.y], [p.x, p.y]] }; A.strokes.push(A.cur); A.draw(); return; }
    if (A.mode === 'crop') { A.crop = { x1: p.x, y1: p.y, x2: p.x, y2: p.y }; A.cropping = true; A.draw(); return; }
    if (A.mode === 'move') {
      const h = hit(p);
      if (h) {
        const o = h.t === 'p' ? A.pos[h.i] : A.labels[h.i];
        A.drag = { h, dx: o.x - p.x, dy: o.y - p.y };
        A.sel = h.t === 'l' ? h.i : -1;
        if (h.t === 'l') { const l = A.labels[h.i]; el('txt').value = l.t; el('col').value = l.c || 'r'; el('sz').value = l.s || 'm'; }
        A.draw();
      } else { A.sel = -1; A.draw(); }
    }
  });
  cvEl.addEventListener('pointermove', e => {
    if (A.cur) {
      const p = P(e), m = A.cur;
      if (m.t === 'pen') { const q = m.p[m.p.length - 1]; if (Math.hypot(p.x - q[0], p.y - q[1]) > 0.004) { m.p.push([p.x, p.y]); A.redraw(); } }
      else { m.p[1] = [p.x, p.y]; A.redraw(); }
      return;
    }
    if (A.mode === 'crop' && A.cropping && A.crop) { const p = P(e); A.crop.x2 = p.x; A.crop.y2 = p.y; A.redraw(); return; }
    if (A.mode === 'move' && A.drag) {
      const p = P(e), o = A.drag.h.t === 'p' ? A.pos[A.drag.h.i] : A.labels[A.drag.h.i];
      o.x = clamp(p.x + A.drag.dx); o.y = clamp(p.y + A.drag.dy); A.redraw();
    }
  });
  const end = () => {
    if (A.cur && A.cur.t !== 'pen') { const a = A.cur.p[0], b = A.cur.p[1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.012) A.strokes.pop(); }
    const had = A.drag || A.cur; A.drag = null; A.cur = null; A.cropping = false; if (had) A.draw();
  };
  cvEl.addEventListener('pointerup', end); cvEl.addEventListener('pointercancel', end);
  el('file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) A.load(f); });
  el('rm').addEventListener('click', () => { A.reset(); A.status('Скріншот прибрано.'); });
  el('modes').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m) A.setMode(b.dataset.m);
    else if (b.dataset.a === 'undopen') { A.strokes.pop(); A.draw(); }
    else if (b.dataset.a === 'delsel') { if (A.sel >= 0) { A.labels.splice(A.sel, 1); A.sel = -1; A.draw(); } else A.status('Спершу торкніться напису в режимі «Пересувати».'); }
    else if (b.dataset.a === 'applycrop') A.applyCrop();
  });
  el('txt').addEventListener('input', () => { if (A.mode !== 'label' && A.sel >= 0 && A.labels[A.sel]) { A.labels[A.sel].t = el('txt').value; A.draw(); } });
  ['col', 'sz'].forEach(n => el(n).addEventListener('change', () => { if (A.mode !== 'label' && A.sel >= 0 && A.labels[A.sel]) { A.labels[A.sel].c = colV(); A.labels[A.sel].s = szV(); A.draw(); } }));
  if (isMap) {
    el('place').addEventListener('click', () => { if (!A.img) { A.status('Спершу додайте скріншот.'); return; } A.pos = []; A.mode = ''; A.placing = true; A.sync(); A.draw(); A.msg(); });
    el('undo').addEventListener('click', () => { if (!A.img || !A.pos.length) return; A.pos.pop(); A.mode = ''; A.placing = true; A.sync(); A.draw(); A.msg(); });
  }
  return A;
}
const NP = mkAnn('np', true), AF = { af1: mkAnn('a1', false), af2: mkAnn('a2', false) };
const npGeo = () => pts.length >= 2 && pts.every(q => Number.isFinite(q.lat) && Number.isFinite(q.lon));
const npDecl = () => { const v = parseNum($('np-decl').value); return Number.isFinite(v) ? v : 7; };
const npMsg = () => NP.msg(), npDraw = () => NP.draw();

/* розкладка, слоти, план зв'язку, примітки */
function npItems() {
  const out = [];
  PLAN.slots.forEach(k => {
    if (!k || (PLAN.layout === 'C')) return;
    if (k === 'comm') { const rows = PLAN.comm.filter(r => r.n.trim() || r.f.trim()); if (rows.length) out.push({ key: k, title: 'ПЛАН ЗВ’ЯЗКУ', rows }); }
    else if (k === 'notes') { if (PLAN.notes.trim()) out.push({ key: k, title: 'ПРИМІТКИ', text: PLAN.notes }); }
    else { const a = AF[k]; if (a.img) out.push({ key: k, title: (k === 'af1' ? PLAN.cap1 : PLAN.cap2).trim() || SLOTNAME[k], img: a.img, labels: a.labels, strokes: a.strokes }); }
  });
  return out;
}
function renderComm() {
  $('np-comm').innerHTML = PLAN.comm.map((r, i) => '<div class="commrow"><input type="text" class="txt nosave" data-i="' + i + '" data-k="n" value="' + esc(r.n) + '" placeholder="Назва (позивний, пункт)" aria-label="Назва"><input type="text" class="txt nosave" data-i="' + i + '" data-k="f" value="' + esc(r.f) + '" placeholder="Частота" inputmode="decimal" aria-label="Частота"><button type="button" data-del="' + i + '" aria-label="Видалити рядок">×</button></div>').join('');
}
function renderPrev() {
  const items = PLAN.slots.filter(Boolean), k = PLAN.layout === 'C' ? 0 : items.length, R = planRects(PLAN.layout, k);
  const rc = (r, t, fill) => '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" rx="2" style="fill:' + (fill || 'var(--soft)') + ';stroke:var(--muted);stroke-width:0.8"/><text x="' + (r.x + r.w / 2) + '" y="' + (r.y + r.h / 2 + 4) + '" text-anchor="middle" style="fill:var(--ink);font:500 11px var(--sans)">' + esc(t) + '</text>';
  let g = '<rect x="2" y="2" width="293" height="206" rx="3" style="fill:var(--surface);stroke:var(--line)"/>' + rc(R.map, 'Маршрут', 'color-mix(in srgb, var(--accent) 22%, var(--surface))');
  if (!R.page2) items.slice(0, k).forEach((s, i) => { g += rc(R.rects[i], SLOTNAME[s]); });
  let w = 297;
  if (R.page2) {
    w = 624; g += '<rect x="327" y="2" width="293" height="206" rx="3" style="fill:var(--surface);stroke:var(--line)"/>';
    items.slice(0, k).forEach((s, i) => { const r = R.rects[i]; g += rc({ x: r.x + 325, y: r.y, w: r.w, h: r.h }, SLOTNAME[s]); });
  }
  $('np-prev').innerHTML = '<svg viewBox="0 0 ' + w + ' 210" role="img" aria-label="Схема розкладки сторінки" style="width:100%;max-width:' + (R.page2 ? 520 : 300) + 'px;height:auto">' + g + '</svg>';
}
function syncPlanUi() {
  $('np-lay').value = PLAN.layout;
  for (let i = 0; i < 4; i++) { $('np-s' + (i + 1)).value = PLAN.slots[i] || ''; $('np-s' + (i + 1)).closest('label').hidden = PLAN.layout === 'C'; }
  $('np-cap1').value = PLAN.cap1; $('np-cap2').value = PLAN.cap2; $('np-notes').value = PLAN.notes;
  renderPrev();
}
$('np-lay').addEventListener('change', () => { PLAN.layout = $('np-lay').value; planSave(); syncPlanUi(); });
[1, 2, 3, 4].forEach(n => $('np-s' + n).addEventListener('change', () => {
  const v = $('np-s' + n).value;
  PLAN.slots[n - 1] = v;
  if (v) PLAN.slots = PLAN.slots.map((x, i) => (i !== n - 1 && x === v ? '' : x));
  planSave(); syncPlanUi();
}));
$('np-cap1').addEventListener('input', () => { PLAN.cap1 = $('np-cap1').value; planSave(); });
$('np-cap2').addEventListener('input', () => { PLAN.cap2 = $('np-cap2').value; planSave(); });
$('np-notes').addEventListener('input', () => { PLAN.notes = $('np-notes').value; planSave(); });
$('np-comm').addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.k) { PLAN.comm[+t.dataset.i][t.dataset.k] = t.value; planSave(); } });
$('np-comm').addEventListener('click', e => { const b = e.target.closest('button[data-del]'); if (!b) return; PLAN.comm.splice(+b.dataset.del, 1); if (!PLAN.comm.length) PLAN.comm.push({ n: '', f: '' }); planSave(); renderComm(); });
$('np-commadd').addEventListener('click', () => { PLAN.comm.push({ n: '', f: '' }); planSave(); renderComm(); const ins = $('np-comm').querySelectorAll('input'); if (ins.length) ins[ins.length - 2].focus(); });
renderComm(); syncPlanUi();
const splitNames = t => t.split(/[\n;]+/).map(x => x.trim()).filter(Boolean);
$('pts').addEventListener('paste', e => {
  const t = e.target;
  if (!t.classList || !t.classList.contains('nm')) return;
  const txt = (e.clipboardData || window.clipboardData).getData('text'), list = splitNames(txt);
  if (list.length < 2) return;
  e.preventDefault(); fillNames(list, +t.dataset.i);
});
$('applyn').addEventListener('click', () => fillNames(splitNames($('npaste').value), 0));
$('addpt').addEventListener('click', () => { pts.push({ name: 'Рубіж ' + (pts.length + 1), s: 5, h: NaN, m: NaN }); renderPts(); renderFuel(); });
$('resetpts').addEventListener('click', () => { pts = DEF.map(([name, s]) => ({ name, s, h: NaN, m: NaN })); renderPts(); renderFuel(); });

function setHeights(list, key) { pts.forEach((q, i) => { q[key] = i < list.length ? list[i] : NaN; }); renderPts(); renderFuel(); }
const listH = () => $('hpaste').value.split(/[\s;]+/).filter(Boolean).map(parseNum);
$('applyh').addEventListener('click', () => setHeights(listH(), 'h'));
$('applym').addEventListener('click', () => setHeights(listH(), 'm'));
$('autom').addEventListener('click', () => { const m = num('madd'); if (bad(m)) { $('madd').setAttribute('aria-invalid', 'true'); return; } $('madd').setAttribute('aria-invalid', 'false'); pts.forEach((q, i) => { q.m = Number.isFinite(q.h) ? q.h + (i === 0 || i === pts.length - 1 ? 0 : m) : NaN; }); { const th = num('to-h'); $('to-m').value = Number.isFinite(th) ? String(th).replace('.', ',') : ''; } renderPts(); renderFuel(); });
$('clearh').addEventListener('click', () => { $('hpaste').value = ''; $('to-h').value = ''; $('to-m').value = ''; pts.forEach(q => { q.h = NaN; q.m = NaN; }); renderPts(); renderFuel(); });
function profileSvg(r) {
  const PS = r.rows.filter(x => !x.start);
  const sh = PS.filter(x => Number.isFinite(x.h)), sm = PS.filter(x => Number.isFinite(x.m));
  if (sh.length < 2 && sm.length < 2) return '';
  const W = 640, H = 210, L = 44, R = 14, T = 22, B = 34;
  const all = sh.map(x => x.h).concat(sm.map(x => x.m));
  const lo = Math.min(0, Math.floor(Math.min(...all) / 50) * 50), hi = Math.ceil((Math.max(...all) + 30) / 200) * 200;
  const tot = r.tot.S || 1, X = x => L + (x.cumS || 0) / tot * (W - L - R), Y = h => T + (hi - h) / (hi - lo) * (H - T - B);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + I(v) + '</text>'; }
  const series = (P, key, col, below, fill) => {
    if (P.length < 2) return '';
    const line = P.map(x => X(x) + ',' + Y(x[key])).join(' ');
    const step = Math.ceil(P.length / 9);
    const dots = P.map((x, i) => '<circle cx="' + X(x) + '" cy="' + Y(x[key]) + '" r="3" fill="' + col + '"/>' +
      (i % step === 0 || i === P.length - 1 ? '<text x="' + X(x) + '" y="' + (Y(x[key]) + (below ? 14 : -7)) + '" text-anchor="middle" font-size="10" fill="' + col + '">' + I(x[key]) + '</text>' : '')).join('');
    const area = fill ? '<polygon points="' + L + ',' + (H - B) + ' ' + line + ' ' + X(P[P.length - 1]) + ',' + (H - B) + '" fill="' + col + '" opacity="0.10"/>' : '';
    return area + '<polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="2"/>' + dots;
  };
  const step = Math.ceil(PS.length / 9);
  const names = PS.map((x, i) => i % step === 0 || i === PS.length - 1 ? '<text x="' + X(x) + '" y="' + (H - 16) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' + esc(x.name) + '</text>' : '').join('');
  const leg = '<text x="' + L + '" y="12" font-size="11" font-weight="600" fill="var(--ink)">Hрел</text><text x="' + (L + 50) + '" y="12" font-size="11" font-weight="600" fill="var(--red)">HмБ</text>';
  return '<div class="panel"><div class="k">Графік висот по маршруту, м</div><div class="scroll"><svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;min-width:520px;height:auto" role="img" aria-label="Графік Hрел і HмБ по рубежах">' + g + leg +
    series(sh, 'h', 'var(--ink)', true, true) + series(sm, 'm', 'var(--red)', false, false) + names + '</svg></div></div>';
}
function readFuel() {
  const l = String($('f-l').value).trim();
  return { empty: num('f-empty'), crew: num('f-crew'), cargo: num('f-cargo'), fuelKg: num('f-kg'), fuelL: l === '' ? 0 : num('f-l'),
    toH: num('to-h'), toM: num('to-m'), v: num('f-v'), q: num('f-q'), qTo: num('f-qto'), tTo: num('f-tto'), vary: $('f-vary').checked, pts: pts.map(x => ({ name: x.name, s: x.s, h: x.h, m: x.m, v: x.v, via: x.via })) };
}
function checksFuel() {
  const { I, err, warn, val } = mkChecker();
  val('f-empty', 'Вага оснащеного ПС', { min: 0 }); val('f-crew', 'Вага екіпажу', { min: 0 }); val('f-cargo', 'Вага вантажу', { min: 0 });
  const kg = val('f-kg', 'Паливо, кг', { min: 0 }), l = val('f-l', 'Паливо, л', { min: 0, optional: true });
  if (Number.isFinite(kg) && Number.isFinite(l) && l > 0) {
    const d = kg / l;
    if (d < 0.74 || d > 0.86) warn('f-l', 'Щільність палива ' + d.toFixed(3).replace('.', ',') + ' кг/л: для авіаційного керосину звично 0,78–0,82. Перевірте кг і літри.');
  }
  const v = val('f-v', 'V пр (швидкість)', { gt0: true });
  if (Number.isFinite(v) && v > 0 && (v < 50 || v > 300)) warn('f-v', 'V пр = ' + v + ' км/год — незвично для вертольота. Перевірте, що це км/год, а не м/с чи вузли.');
  const q = val('f-q', 'Q маршрут', { min: 0 }); val('f-qto', 'Q зліт', { min: 0 }); const tt = val('f-tto', 'Час зльоту', { min: 0 });
  if (q === 0) warn('f-q', 'Q маршрут = 0: витрата палива на маршруті буде нульовою.');
  if (Number.isFinite(tt) && tt > 15) warn('f-tto', 'Час зльоту ' + tt + ' хв — незвично довго.');
  if (pts.length < 2) err(null, 'Потрібно щонайменше два рубежі (вильот і посадка).');
  const low = [], moc = num('moc'), hasH = pts.filter(x => Number.isFinite(x.h)).length, hasM = pts.filter(x => Number.isFinite(x.m)).length;
  {
    const h = val('to-h', 'Зліт: Hрел', { min: 0, optional: true, block: false }), m = val('to-m', 'Зліт: HмБ', { min: 0, optional: true, block: false });
    if (h > 1800) warn('to-h', 'Зліт: Hрел ' + h + ' м вище за шкалу бланка (1800 м).');
    if (m > 1800) warn('to-m', 'Зліт: HмБ ' + m + ' м вище за шкалу бланка (1800 м).');
    if (Number.isFinite(h) && Number.isFinite(m)) {
      if (m < h) err('to-m', 'Зліт: HмБ (' + m + ' м) нижче за Hрел (' + h + ' м) — політ під рельєфом.', false);
    }
  }
  pts.forEach((x, i) => {
    const nm = 'Рубіж ' + (i + 1) + (x.name.trim() ? ' «' + x.name.trim() + '»' : '');
    if (!x.name.trim() && pts.some(y => y.name.trim())) warn('nm' + i, nm + ': порожня назва — у PDF клітинка буде порожня.');
    if (i > 0) {
      const s = val('sk' + i, nm + ': відстань S', { min: 0 });
      if (s === 0) warn('sk' + i, nm + ': S = 0 км — ділянка нульової довжини.');
      if (s > 100) warn('sk' + i, nm + ': S = ' + s + ' км на одній ділянці — перевірте.');
    }
    const h = val('hk' + i, nm + ': Hрел', { min: 0, optional: true, block: false }), m = val('mk' + i, nm + ': HмБ', { min: 0, optional: true, block: false });
    if (h > 1800) warn('hk' + i, nm + ': Hрел ' + h + ' м вище за шкалу бланка (1800 м) — у PDF точка стане на верхню межу.');
    if (m > 1800) warn('mk' + i, nm + ': HмБ ' + m + ' м вище за шкалу бланка (1800 м) — у PDF точка стане на верхню межу.');
    if (Number.isFinite(h) && Number.isFinite(m)) {
      if (m < h) err('mk' + i, nm + ': HмБ (' + m + ' м) нижче за Hрел (' + h + ' м) — політ під рельєфом.', false);
      else if (i > 0 && i < pts.length - 1 && Number.isFinite(moc) && moc > 0 && m - h < moc) low.push({ id: 'mk' + i, d: m - h, nm });
    }
  });
  if (low.length) {
    const mn = low.reduce((a, b) => b.d < a.d ? b : a);
    I.push({ lvl: 'warn', id: low[0].id, ids: low.map(x => x.id), msg: 'Запас HмБ над рельєфом менший за МОС (' + moc + ' м) на ' + low.length + ' ' + plural(low.length, 'рубежі', 'рубежах', 'рубежах') + '. Найменший — ' + fm(mn.d) + ' м (' + mn.nm + '). Позначені поля HмБ.' });
  }
  if (hasH && hasH < pts.length) warn('hk' + pts.findIndex(x => !Number.isFinite(x.h)), 'Hрел вказана на ' + hasH + ' з ' + pts.length + ' рубежів — на графіку й у PDF рубежі без висоти пропускаються.');
  if (hasM && hasM < pts.length) warn('mk' + pts.findIndex(x => !Number.isFinite(x.m)), 'HмБ вказана на ' + hasM + ' з ' + pts.length + ' рубежів — на графіку й у PDF рубежі без висоти пропускаються.');
  return I;
}
function minLine(t, p) {
  const mn = num('f-min'), mu = $('f-minu').value;
  if (!(Number.isFinite(mn) && mn > 0) || t.remKg < 0) return '';
  const have = mu === 'kg' ? t.remKg : mu === 'l' ? t.remL : t.endSec / 60, un = mu === 'min' ? 'хв' : mu === 'l' ? 'л' : 'кг';
  return '<div class="sub">Мін. залишок ' + nf(mn) + ' ' + un + ': ' + (have >= mn ? 'запас +' + I(have - mn) + ' ' + un : 'бракує ' + I(mn - have) + ' ' + un) + '</div>';
}
function renderFuel() {
  const p = readFuel(), issues = checksFuel();
  if (issues.some(i => i.block)) {
    lastFuel = null; paint('fuel', issues);
    $('rf').innerHTML = '<div class="panel">' + blockMsg(issues) + '</div>'; return;
  }
  const r = calcFuel(p); lastFuel = { r, p };
  {
    const t = r.tot;
    if (t.remKg < 0) issues.push({ lvl: 'err', block: false, id: 'f-kg', msg: 'Палива не вистачає: потрібно ' + I(t.burnKg) + ' кг (зліт + маршрут), заправлено ' + I(p.fuelKg) + ' кг — бракує ' + I(-t.remKg) + ' кг.' });
    const mn = num('f-min'), mu = $('f-minu').value;
    if (Number.isFinite(mn) && mn > 0) {
      const have = mu === 'kg' ? t.remKg : mu === 'l' ? t.remL : t.endSec / 60, un = mu === 'min' ? 'хв' : mu === 'l' ? 'л' : 'кг';
      if (have < mn) issues.push({ lvl: 'err', block: false, id: 'f-min', msg: 'Залишок на кінець маршруту (' + I(have) + ' ' + un + ') менший за мінімальний (' + nf(mn) + ' ' + un + ') — бракує ' + I(mn - have) + ' ' + un + '.' });
    }
    paint('fuel', issues);
  }
  const t = r.tot, neg = t.remKg < 0;
  const hm = sec => Math.floor(sec / 3600) + ' год ' + pad2(Math.floor(sec % 3600 / 60)) + ' хв';
  const body = r.rows.map(rw => {
    if (rw.start) return '<tr><td>Запуск (повний бак)</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td class="rem">' + I(rw.remKg) + '</td><td>' + I(rw.remL) + '</td><td>' + I(rw.weight) + '</td></tr>';
    return '<tr' + (rw.remKg < 0 ? ' class="neg"' : '') + '><td>' + esc(rw.name) + '</td><td>' + (rw.s == null ? '—' : nf(rw.s)) + '</td><td>' + hms(rw.t, false) + '</td><td>' + I(rw.kg) + '</td><td>' + I(rw.l) +
      '</td><td>' + (rw.cumS == null ? '—' : nf(rw.cumS)) + '</td><td>' + (rw.cumT == null ? '—' : hms(rw.cumT, true)) + '</td><td>' + I(rw.cumKg) + '</td><td>' + I(rw.cumL) +
      '</td><td class="rem">' + I(rw.remKg) + '</td><td>' + I(rw.remL) + '</td><td>' + I(rw.weight) + '</td></tr>';
  }).join('');
  $('rf').innerHTML =
    '<div class="panel summary">' +
      '<div><div class="k">Маршрут</div><div class="big">' + nf(t.S) + ' км</div><div class="sub">' + hms(t.flightT, true) + ' у польоті + ' + hms(p.tTo * 60, false) + ' зліт</div></div>' +
      '<div><div class="k">Витрата палива</div><div class="big">' + I(t.burnKg) + ' кг</div><div class="sub">' + I(t.burnL) + ' л</div></div>' +
      '<div><div class="k">Залишок на кінець</div><div class="big' + (neg ? ' neg' : '') + '">' + I(t.remKg) + ' кг</div><div class="sub">' + (neg ? 'Палива не вистачає' : I(t.remL) + ' л · ще ' + hm(t.endSec) + ' польоту') + minLine(t, p) + '</div></div>' +
    '</div>' +
    profileSvg(r) +
    '<div class="panel"><div class="scroll"><table class="ft"><thead><tr><th rowspan="2">Рубіж</th><th class="grp" colspan="4">На ділянці</th><th class="grp" colspan="4">Наростаючим підсумком</th><th class="grp" colspan="2">Залишок</th><th rowspan="2">Вага, кг</th></tr>' +
    '<tr><th>S, км</th><th>t, хв:с</th><th>кг</th><th>л</th><th>S, км</th><th>t</th><th>кг</th><th>л</th><th>кг</th><th>л</th></tr></thead><tbody>' + body + '</tbody></table></div>' +
    '<p class="note" style="margin-top:10px">Щільність ' + r.kgPerL.toFixed(3).replace('.', ',') + ' кг/л. Значення округлені до цілих, тому сума ділянок може відрізнятися від підсумку на 1 кг або 1 л.</p></div>' +
    '<div class="panel"><div class="btns"><button type="button" class="primary" id="pdf-fuel">Зберегти PDF</button><span class="sub" id="st-fuel" aria-live="polite"></span></div></div>';
  $('pdf-fuel').addEventListener('click', () => exportPdf('fuel'));
}
['f-empty', 'f-crew', 'f-cargo', 'f-kg', 'f-l', 'f-v', 'f-q', 'f-qto', 'f-tto', 'f-min', 'to-h', 'to-m'].forEach(id => $(id).addEventListener('input', renderFuel));
$('f-minu').addEventListener('change', renderFuel);

/* PDF export */
let fontsP = null;
function loadFonts() {
  if (!fontsP) {
    fontsP = Promise.all(['LiberationSerif-Regular', 'LiberationSerif-Bold'].map(n =>
      fetch(n + '.ttf').then(r => { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); })))
      .then(([a, b]) => ({ reg: new Uint8Array(a), bold: new Uint8Array(b) }));
    fontsP.catch(() => { fontsP = null; });
  }
  return fontsP;
}
/*DELIVER*/
async function deliver(filename, bytes, mime, label) {
  if (mime === 'application/pdf' && label !== false && window.pdfSave) { try { window.pdfSave(filename, bytes, label); } catch (e) {} }
  const file = new File([bytes], filename, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; throw e; }
  } else {
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return 'saved';
}
/*END DELIVER*/
async function exportPdf(kind) {
  const st = $(kind === 'fuel' ? 'st-fuel' : 'st-moc'), btn = $(kind === 'fuel' ? 'pdf-fuel' : 'pdf-moc');
  const src = kind === 'fuel' ? lastFuel : lastMoc;
  if (!src) return;
  btn.disabled = true; st.textContent = 'Готую PDF…';
  try {
    const fb = await loadFonts(), pre = kind === 'fuel' ? 'fu' : 'mo';
    const meta = { date: $(pre + '-date').value.trim(), type: $(pre + '-type').value.trim(), route: $(pre + '-route').value.trim() };
    let plan = null;
    if (kind === 'fuel' && ($('np-on').checked || $('np-memo').checked)) {
      const geo = npGeo(), hasImg = !!NP.img, wantPage = $('np-on').checked;
      plan = { page: wantPage && (hasImg || geo), memo: $('np-memo').checked, img: NP.img, pos: NP.pos, labels: NP.labels, strokes: NP.strokes, arrows: $('np-arrows').checked, layout: PLAN.layout, items: npItems(), geo, pts: pts.map(q => ({ name: q.name, lat: q.lat, lon: q.lon, via: q.via })), via: (hasImg && NP.cv && NP.pos.length === pts.length) ? viaNorm(pts, NP.pos, NP.cv.width, NP.cv.height) : null, decl: npDecl() };
      if (wantPage && !plan.page) st.textContent = 'Сторінку плану не додано: немає ні скріншота, ні координат точок (завантажте маршрут з файлу).';
    }
    const out = kind === 'fuel' ? buildFuelPdf(fb, src.r, src.p, meta, plan) : buildMocPdf(fb, src.a, src.n, src.p, meta);
    const res = await deliver(kind === 'fuel' ? 'palyvo-rozrahunok.pdf' : 'bezpechna-vysota.pdf', out.bytes, 'application/pdf', (kind === 'fuel' ? 'Паливо' : 'Безпечна висота') + (meta.route ? ' · ' + meta.route : '') + (meta.date ? ' · ' + meta.date : ''));
    if (res !== 'cancelled') st.textContent = 'Збережено.' + (kind === 'fuel' && NP.img && NP.pos.length !== pts.length ? ' Точки на скріншоті не розставлено, підписів на ньому немає.' : '');
    else st.textContent = '';
  } catch (e) {
    st.textContent = e && e.code === 'unavailable' ? 'Збереження файлів недоступне в цьому вікні. Відкрийте сторінку в браузері.' : e && e.code === 'host_unavailable' ? 'Цей застосунок не вміє зберігати файли. Відкрийте сторінку в браузері.' : 'Не вдалося створити PDF.';
  } finally { btn.disabled = false; }
}
$('pdf-moc').addEventListener('click', () => exportPdf('moc'));

renderPts(); applyTable(); renderMoc(); renderFuel();


