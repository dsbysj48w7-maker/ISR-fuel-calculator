/* ---------- Облік нальоту ---------- */
(function () {
const KEY = 'ishr-log-v1';
const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const KINDS = { crew: 'У складі екіпажу', onb: 'У складі екіпажу ОНБ', ctrl: 'Контрольні' };
const DEF_AC = ['H125', 'Мі-8', 'Мі-2', 'R44', 'Мі-24'], DEF_EX = '1;201;2;3;203;5;11;11в;211;211в;16;216;25;26;27;28;227;228;51;251;29;229;30;230;34;35;234;235;53;253'.split(';'), OLD_EX = ['1', '51', '251'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const p2 = n => String(n).padStart(2, '0');
let memLog = null;

/* time and date helpers */
const pT = s => {
  s = String(s).trim().replace(/[.,;]/g, ':');
  const m = /^(\d{1,2}):(\d{2})$/.exec(s) || /^(\d{1,2})(\d{2})$/.exec(s);
  if (!m) return NaN;
  const h = +m[1], mi = +m[2];
  return h > 23 || mi > 59 ? NaN : h * 60 + mi;
};
const fT = m => Math.floor(m / 60) + ':' + p2(m % 60);
const dur = (d, a) => (((a - d) % 1440) + 1440) % 1440;
const pD = s => {
  const m = /^(\d{1,2})[./\-](\d{1,2})[./\-](\d{2}|\d{4})$/.exec(String(s).trim());
  if (!m) return '';
  let y = +m[3]; if (y < 100) y += 2000;
  const mo = +m[2], d = +m[1], t = new Date(y, mo - 1, d);
  if (t.getFullYear() !== y || t.getMonth() !== mo - 1 || t.getDate() !== d) return '';
  return y + '-' + p2(mo) + '-' + p2(d);
};
const fD = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
const dayNo = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
const pHM = s => {
  s = String(s).trim();
  if (s === '') return 0;
  let m = /^(\d+):([0-5]\d)$/.exec(s);
  if (m) return +m[1] * 60 + +m[2];
  m = /^\d+$/.exec(s);
  return m ? +s * 60 : NaN;
};

/* storage */
function norm(o) {
  o = o && typeof o === 'object' ? o : {};
  const flights = (Array.isArray(o.flights) ? o.flights : []).filter(f => f && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && ((Number.isFinite(f.dep) && Number.isFinite(f.arr)) || +f.m > 0))
    .map(f => ({ id: String(f.id || uid()), date: f.date, tod: f.tod === 'Н' ? 'Н' : 'Д', ac: String(f.ac || ''), kind: KINDS[f.kind] ? f.kind : 'crew', ex: String(f.ex || ''),
      n: Math.max(1, parseInt(f.n) || 1), dep: Number.isFinite(f.dep) ? f.dep : null, arr: Number.isFinite(f.arr) ? f.arr : null, m: +f.m > 0 ? Math.round(+f.m) : dur(f.dep, f.arr), place: String(f.place || ''), np: String(f.np || ''), npu: f.npu === 'фт' ? 'фт' : 'м', note: String(f.note || '') }));
  const list = (a, d) => Array.isArray(a) ? a.map(String) : d.slice();
  const prev = (Array.isArray(o.prev) ? o.prev : []).filter(r => r && Number.isFinite(+r.m) && +r.m > 0).map(r => ({ id: String(r.id || uid()), label: String(r.label || ''), ac: String(r.ac || ''), m: Math.round(+r.m) }));
  if (!Array.isArray(o.prev) && o.prior && typeof o.prior === 'object') Object.keys(o.prior).forEach(k => { const v = +o.prior[k]; if (Number.isFinite(v) && v > 0) prev.push({ id: 'prior-' + k, label: 'До початку обліку', ac: k, m: Math.round(v) }); });
  return { v: 1, flights, ac: list(o.ac, DEF_AC), ex: (Array.isArray(o.ex) && o.ex.length === OLD_EX.length && o.ex.every((x, i) => x === OLD_EX[i])) ? DEF_EX.slice() : list(o.ex, DEF_EX), prev };
}
function load() {
  try { const t = localStorage.getItem(KEY); if (t) return norm(JSON.parse(t)); } catch (e) {}
  return memLog ? norm(memLog) : norm({});
}
let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); memLog = null; return true; }
  catch (e) { memLog = S; return false; }
}

/* state */
const now = new Date();
const view = { y: now.getFullYear(), m: now.getMonth() };
let editId = null, sumAc = '', delTimer = null;

const types = () => { const t = S.ac.slice(); S.flights.concat(S.prev).forEach(f => { if (f.ac && !t.includes(f.ac)) t.push(f.ac); }); return t; };
const inView = f => +f.date.slice(0, 4) === view.y && +f.date.slice(5, 7) - 1 === view.m && (!sumAc || f.ac === sumAc);
const sorter = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.dep == null ? -1 : a.dep) - (b.dep == null ? -1 : b.dep));

/* aggregation */
function agg(list) {
  const z = () => ({ n: 0, m: 0 });
  const a = { d: { crew: z(), onb: z(), ctrl: z(), tot: z() }, n: { crew: z(), onb: z(), ctrl: z(), tot: z() }, all: z() };
  list.forEach(f => {
    const side = f.tod === 'Н' ? a.n : a.d, m = f.m;
    [side[f.kind], side.tot, a.all].forEach(x => { x.n += f.n; x.m += m; });
  });
  return a;
}
const colsOf = a => [a.d.crew, a.d.ctrl, a.d.tot, a.n.crew, a.n.onb, a.n.ctrl, a.n.tot, a.all];
function sumRows(a) {
  const r = [['Д', KINDS.crew, a.d.crew, 'd'], ['Д', KINDS.ctrl, a.d.ctrl, 'd']];
  if (a.d.onb.n) r.splice(1, 0, ['Д', KINDS.onb, a.d.onb, 'd']);
  r.push(['', 'Загальне день', a.d.tot, 'tot'], ['Н', KINDS.crew, a.n.crew, 'nt'], ['Н', KINDS.onb, a.n.onb, 'nt'], ['Н', KINDS.ctrl, a.n.ctrl, 'nt'],
    ['', 'Загальне ніч', a.n.tot, 'tot'], ['', 'Загальне місяць', a.all, 'all']);
  return r;
}
const byPlace = list => {
  const o = { 'Л': { n: 0, m: 0 }, 'П': { n: 0, m: 0 }, 'не вказано': { n: 0, m: 0 } };
  list.forEach(f => { const k = f.place === 'Л' || f.place === 'П' ? f.place : 'не вказано'; o[k].n += f.n; o[k].m += f.m; });
  return Object.keys(o).filter(k => k !== 'не вказано' || o[k].n).map(k => [k, o[k]]);
};
const seatHtml = list => '<tr><th>Місце</th><th>Кіл. пол.</th><th>Наліт</th></tr>' + byPlace(list).map(r => '<tr><td class="l">' + (r[0] === 'Л' ? 'Л — ліве' : r[0] === 'П' ? 'П — праве' : r[0]) + '</td><td>' + r[1].n + '</td><td>' + fT(r[1].m) + '</td></tr>').join('');
const byType = list => {
  const o = {};
  list.forEach(f => { const k = f.ac || '—'; (o[k] = o[k] || { n: 0, m: 0 }); o[k].n += f.n; o[k].m += f.m; });
  return Object.keys(o).sort().map(k => [k, o[k]]);
};

/* form */
const F = id => $('lg-' + id);
function readForm() {
  const dateS = F('date').value.trim(), depS = F('dep').value.trim(), arrS = F('arr').value.trim(), nS = F('n').value.trim(), mS = F('man').value.trim();
  return { dateS, date: /^\d{4}-\d{2}-\d{2}$/.test(dateS) ? dateS : '', tod: F('tod').value, ac: F('ac').value, kind: F('kind').value, ex: F('ex').value.trim(),
    nS, n: /^\d+$/.test(nS) ? +nS : NaN, depS, dep: pT(depS), arrS, arr: pT(arrS), mS, m: pT(mS), place: F('place').value.trim(), np: F('np').value.trim(), npu: F('npu').value, note: F('note').value.trim() };
}
function check() {
  const f = readForm(), c = mkChecker(), pristine = !editId && !F('dep').dataset.touched && !F('arr').dataset.touched && !F('man').dataset.touched && !F('date').dataset.touched;
  const silentErr = (id, msg) => c.I.push({ lvl: 'err', block: true, silent: pristine, id, msg });
  if (f.dateS === '') silentErr('lg-date', 'Дата зльоту: поле порожнє.');
  else if (!f.date) c.err('lg-date', 'Дата зльоту: оберіть дату в календарі.');
  if (!f.ac) c.err('lg-ac', 'Тип ПС: список порожній — додайте типи внизу сторінки.');
  if (f.nS === '' || !(f.n >= 1)) c.err('lg-n', 'Кількість польотів: потрібне ціле число від 1.');
  else if (f.n > 30) c.warn('lg-n', 'Кількість польотів ' + f.n + ' — перевірте, чи це не помилка.');
  const hasD = f.depS !== '', hasA = f.arrS !== '', hasM = f.mS !== '';
  if (hasM && !(f.m > 0)) c.err('lg-man', Number.isNaN(f.m) ? 'Наліт вручну: «' + f.mS + '» не схоже на час. Формат год:хв, наприклад 1:49 або 149.' : 'Наліт вручну: має бути більше 0:00.');
  if (!hasD && !hasA && !hasM) { silentErr('lg-dep', 'Вкажіть зліт і посадку або наліт вручну.'); c.I[c.I.length - 1].ids = ['lg-dep', 'lg-arr', 'lg-man']; }
  if (hasD && Number.isNaN(f.dep)) c.err('lg-dep', 'Зліт: «' + f.depS + '» не схоже на час. Формат год:хв, наприклад 22:14 або 2214.');
  if (hasA && Number.isNaN(f.arr)) c.err('lg-arr', 'Посадка: «' + f.arrS + '» не схоже на час. Формат год:хв, наприклад 0:03 або 0003.');
  if (hasD !== hasA) c.err(hasD ? 'lg-arr' : 'lg-dep', (hasD ? 'Посадка' : 'Зліт') + ': вкажіть і зліт, і посадку або залиште обидва поля порожніми (тоді введіть наліт вручну).');
  const timesOk = Number.isFinite(f.dep) && Number.isFinite(f.arr), manOk = hasM && f.m > 0;
  const calc = timesOk ? dur(f.dep, f.arr) : NaN, d = manOk ? f.m : calc;
  if (timesOk) {
    if (calc === 0 && !manOk) { c.err('lg-dep', 'Зліт і посадка однакові — наліт 0:00. Перевірте час.'); c.I[c.I.length - 1].ids = ['lg-dep', 'lg-arr']; }
    else if (manOk && calc !== f.m) c.warn('lg-man', 'Наліт вручну ' + fT(f.m) + ' відрізняється від розрахованого за часом ' + fT(calc) + '. Буде записано значення, введене вручну.');
    const h = Math.floor(f.dep / 60);
    if (f.tod === 'Д' && (h >= 22 || h < 3)) c.warn('lg-tod', 'Позначено «День», але зліт о ' + fT(f.dep) + '. Перевірте час доби.');
    if (f.tod === 'Н' && h >= 9 && h < 15) c.warn('lg-tod', 'Позначено «Ніч», але зліт о ' + fT(f.dep) + '. Перевірте час доби.');
  }
  if (d > 360) c.warn(manOk ? 'lg-man' : 'lg-arr', 'Наліт ' + fT(d) + ' — понад 6 год. Перевірте значення' + (manOk ? '.' : ' (політ через північ рахується автоматично).'));
  if (f.kind === 'onb' && f.tod === 'Д') { c.err('lg-kind', 'ОНБ можливий лише вночі: змініть час доби на «Н» або вид польоту.'); c.I[c.I.length - 1].ids = ['lg-kind', 'lg-tod']; }
  if (timesOk && f.date && calc > 0) {
    const s0 = dayNo(f.date) * 1440 + f.dep, e0 = s0 + calc;
    const hit = S.flights.find(o => o.id !== editId && o.dep != null && (() => { const s1 = dayNo(o.date) * 1440 + o.dep, e1 = s1 + o.m; return s0 < e1 && s1 < e0; })());
    if (hit) { c.warn('lg-dep', 'Перетинається з польотом ' + fD(hit.date) + ' ' + fT(hit.dep) + '–' + fT(hit.arr) + (hit.ac ? ' (' + hit.ac + ')' : '') + '. Можливо, дубль.'); c.I[c.I.length - 1].ids = ['lg-dep', 'lg-arr']; }
  }
  F('dur').textContent = d > 0 ? fT(d) : '—';
  paint('log', c.I);
  return { f, issues: c.I, d };
}

function fillTypes() {
  const t = types(), cur = F('ac').value;
  F('ac').innerHTML = t.map(x => '<option>' + esc(x) + '</option>').join('');
  if (t.includes(cur)) F('ac').value = cur;
  const sel = F('sumac'); sel.innerHTML = '<option value="">Усі типи</option>' + t.map(x => '<option>' + esc(x) + '</option>').join('');
  sel.value = t.includes(sumAc) ? sumAc : ''; sumAc = sel.value;
  F('pac').innerHTML = t.map(x => '<option>' + esc(x) + '</option>').join('');
  F('exdl').innerHTML = S.ex.map(x => '<option value="' + esc(x) + '"></option>').join('');
}
function setEdit(f) {
  editId = f ? f.id : null;
  F('legend').textContent = f ? 'Редагування запису' : 'Новий політ';
  F('add').textContent = f ? 'Зберегти зміни' : 'Додати';
  F('cancel').hidden = F('del').hidden = !f;
  clearTimeout(delTimer); F('del').textContent = 'Видалити запис';
  if (f) {
    if (f.ac && !Array.from(F('ac').options).some(o => o.value === f.ac)) F('ac').insertAdjacentHTML('beforeend', '<option>' + esc(f.ac) + '</option>');
    F('date').value = f.date; F('tod').value = f.tod; F('ac').value = f.ac; F('kind').value = f.kind; F('ex').value = f.ex; F('n').value = String(f.n);
    F('dep').value = f.dep != null ? fT(f.dep) : ''; F('arr').value = f.arr != null ? fT(f.arr) : ''; F('man').value = f.dep == null || f.m !== dur(f.dep, f.arr) ? fT(f.m) : ''; F('place').value = f.place; F('np').value = f.np; F('npu').value = f.npu || 'м'; F('note').value = f.note;
  }
  render(); check();
}
function submit() {
  const r = check();
  if (r.issues.some(i => i.block)) {
    ['date', 'dep', 'arr', 'man'].forEach(k => { F(k).dataset.touched = '1'; });
    chkState.log.open = true; chkState.log.cls = 'ok';
    check();
    $('chk-log').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return;
  }
  const f = r.f, rec = { id: editId || uid(), date: f.date, tod: f.tod, ac: f.ac, kind: f.kind, ex: f.ex, n: f.n, dep: Number.isFinite(f.dep) ? f.dep : null, arr: Number.isFinite(f.arr) ? f.arr : null, m: r.d, place: f.place, np: f.np, npu: f.npu, note: f.note };
  const i = S.flights.findIndex(o => o.id === rec.id);
  if (i >= 0) S.flights[i] = rec; else S.flights.push(rec);
  if (rec.ex && !S.ex.includes(rec.ex)) S.ex.push(rec.ex);
  const ok = save();
  view.y = +rec.date.slice(0, 4); view.m = +rec.date.slice(5, 7) - 1;
  const wasEdit = !!editId;
  fillTypes(); F('exlist').value = S.ex.join('; ');
  F('dep').value = F('arr').value = F('man').value = F('note').value = '';
  ['date', 'dep', 'arr', 'man'].forEach(k => { delete F(k).dataset.touched; });
  setEdit(null);
  F('st').textContent = (wasEdit ? 'Збережено: ' : 'Додано: ') + fD(rec.date) + ' · ' + fT(rec.m) + (ok ? '' : ' (не вдалося зберегти в браузері — зробіть копію у файл)');
}

/* rendering */
function tableSummary(a) {
  const rows = sumRows(a);
  return '<tr><th>Час</th><th>Вид польоту</th><th>Кіл. пол.</th><th>Наліт</th></tr>' + rows.map(r =>
    r[0] ? '<tr class="' + r[3] + '"><td class="l">' + r[0] + '</td><td class="l">' + esc(r[1]) + '</td><td>' + r[2].n + '</td><td>' + fT(r[2].m) + '</td></tr>'
      : '<tr class="' + r[3] + '"><td class="l" colspan="2">' + esc(r[1]) + '</td><td>' + r[2].n + '</td><td>' + fT(r[2].m) + '</td></tr>').join('');
}
const YG = ['День: екіпаж', 'День: контрольні', 'День: разом', 'Ніч: екіпаж', 'Ніч: ОНБ', 'Ніч: контрольні', 'Ніч: разом', 'Усього'];
function yearData(y, ac) {
  const L = S.flights.filter(f => +f.date.slice(0, 4) === y && (!ac || f.ac === ac));
  return { list: L, months: MONTHS.map((_, i) => agg(L.filter(f => +f.date.slice(5, 7) - 1 === i))), year: agg(L) };
}
function allTime() {
  const rows = types().map(t => {
    const m = S.flights.filter(f => f.ac === t).reduce((s, f) => s + f.m, 0), n = S.flights.filter(f => f.ac === t).reduce((s, f) => s + f.n, 0), p = S.prev.filter(r => r.ac === t).reduce((q, r) => q + r.m, 0);
    return { t, p, m, n, tot: p + m };
  });
  return rows;
}
function render() {
  F('mon').value = String(view.m); F('year').value = String(view.y);
  const L = S.flights.filter(inView).sort(sorter);
  F('mtitle').textContent = MONTHS[view.m] + ' ' + view.y + (sumAc ? ' · ' + sumAc : '');
  F('list').innerHTML = L.length ? L.map((f, i) => {
    const bits = [KINDS[f.kind], f.ex ? 'вправа ' + f.ex : '', f.dep != null ? fT(f.dep) + '–' + fT(f.arr) : 'наліт вручну', f.n > 1 ? '×' + f.n : '', f.place ? 'місце ' + f.place : '', f.np ? 'Нп ' + f.np + ' ' + (f.npu || 'м') : '', f.note].filter(Boolean);
    return '<button type="button" class="lgrow ' + (f.tod === 'Н' ? 'n' : '') + (f.id === editId ? ' ed' : '') + '" data-id="' + esc(f.id) + '"><span class="t"><b>' + (i + 1) + '. ' + fD(f.date).slice(0, 5) + ' · ' + f.tod + ' · ' + esc(f.ac) + '</b><i>' + fT(f.m) + '</i></span><small>' + esc(bits.join(' · ')) + '</small></button>';
  }).join('') : '<p class="note">У цьому місяці записів немає.</p>';
  F('msum').innerHTML = tableSummary(agg(L));
  const bt = byType(sumAc ? [] : L);
  F('mac').innerHTML = bt.length > 1 ? '<tr><th>Тип ПС</th><th>Кіл. пол.</th><th>Наліт</th></tr>' + bt.map(r => '<tr><td class="l">' + esc(r[0]) + '</td><td>' + r[1].n + '</td><td>' + fT(r[1].m) + '</td></tr>').join('') : '';
  F('mseat').innerHTML = seatHtml(L);
  const Y = yearData(view.y, sumAc);
  F('yseat').innerHTML = seatHtml(Y.list);
  F('ytitle').textContent = 'Підсумок за ' + view.y + ' рік' + (sumAc ? ' · ' + sumAc : '');
  const cls = ['d', 'd', 'd', 'nt', 'nt', 'nt', 'nt', 'tot'];
  F('ysum').innerHTML = '<tr><th rowspan="2">Місяць</th>' + YG.map(g => '<th colspan="2">' + g + '</th>').join('') + '</tr><tr>' + YG.map(() => '<th>пол.</th><th>наліт</th>').join('') + '</tr>' +
    Y.months.map((a, i) => '<tr><td class="l">' + MONTHS[i] + '</td>' + colsOf(a).map(x => '<td>' + x.n + '</td><td>' + fT(x.m) + '</td>').join('') + '</tr>').join('') +
    '<tr class="all"><td class="l">Усього за рік</td>' + colsOf(Y.year).map(x => '<td>' + x.n + '</td><td>' + fT(x.m) + '</td>').join('') + '</tr>';
  const T = allTime();
  F('tot').innerHTML = '<tr><th>Тип ПС</th><th>Попередній наліт</th><th>За обліком</th><th>Загальний</th></tr>' +
    T.map(r => '<tr><td class="l">' + esc(r.t) + '</td><td>' + fT(r.p) + '</td><td>' + fT(r.m) + '</td><td>' + fT(r.tot) + '</td></tr>').join('') +
    '<tr class="all"><td class="l">Разом</td><td>' + fT(T.reduce((s, r) => s + r.p, 0)) + '</td><td>' + fT(T.reduce((s, r) => s + r.m, 0)) + '</td><td>' + fT(T.reduce((s, r) => s + r.tot, 0)) + '</td></tr>';
  F('prevlist').innerHTML = S.prev.length ? '<tr><th>Період</th><th>Тип ПС</th><th>Наліт</th><th></th></tr>' + S.prev.map(r => '<tr><td class="l">' + esc(r.label || '—') + '</td><td class="l">' + esc(r.ac) + '</td><td>' + fT(r.m) + '</td><td><button type="button" data-pdel="' + esc(r.id) + '" aria-label="Видалити рядок">×</button></td></tr>').join('') : '';
  renderSearch();
  updBk();
}

/* search */
let sLim = 40;
const sTok = x => String(x).toLowerCase().split(/[;,\s\/+]+/).filter(Boolean);
function renderSearch() {
  const t = types(), cur = F('sac').value;
  F('sac').innerHTML = '<option value="">Усі типи</option>' + t.map(x => '<option>' + esc(x) + '</option>').join('');
  F('sac').value = t.includes(cur) ? cur : '';
  const q = F('sx').value.trim().toLowerCase(), ac = F('sac').value, k = F('sk').value, td = F('sd').value;
  const L = S.flights.filter(f => (!q || sTok(f.ex).includes(q)) && (!ac || f.ac === ac) && (!k || f.kind === k) && (!td || f.tod === td)).sort((a, b) => sorter(b, a));
  const n = L.reduce((s0, f) => s0 + f.n, 0), m = L.reduce((s0, f) => s0 + f.m, 0);
  F('ssum').textContent = L.length ? 'Знайдено записів: ' + L.length + ' · польотів: ' + n + ' · наліт: ' + fT(m) + ' · з ' + fD(L[L.length - 1].date) + ' по ' + fD(L[0].date) : 'Нічого не знайдено.';
  F('sres').innerHTML = L.slice(0, sLim).map(f => {
    const bits = [KINDS[f.kind], f.ex ? 'вправа ' + f.ex : '', f.dep != null ? fT(f.dep) + '–' + fT(f.arr) : 'наліт вручну', f.n > 1 ? '×' + f.n : '', f.place ? 'місце ' + f.place : '', f.np ? 'Нп ' + f.np + ' ' + (f.npu || 'м') : '', f.note].filter(Boolean);
    return '<button type="button" class="lgrow ' + (f.tod === 'Н' ? 'n' : '') + '" data-id="' + esc(f.id) + '"><span class="t"><b>' + fD(f.date) + ' · ' + f.tod + ' · ' + esc(f.ac) + '</b><i>' + fT(f.m) + '</i></span><small>' + esc(bits.join(' · ')) + '</small></button>';
  }).join('');
  F('smore').hidden = L.length <= sLim;
}
['sx', 'sac', 'sk', 'sd'].forEach(id => { F(id).addEventListener('input', () => { sLim = 40; renderSearch(); }); F(id).addEventListener('change', () => { sLim = 40; renderSearch(); }); });
F('smore').addEventListener('click', () => { sLim += 40; renderSearch(); });
F('sclr').addEventListener('click', () => { F('sx').value = ''; F('sac').value = ''; F('sk').value = ''; F('sd').value = ''; sLim = 40; renderSearch(); });
F('sres').addEventListener('click', e => {
  const b = e.target.closest('.lgrow'); if (!b) return;
  const f = S.flights.find(x => x.id === b.dataset.id); if (!f) return;
  view.y = +f.date.slice(0, 4); view.m = +f.date.slice(5, 7) - 1;
  setEdit(f); F('legend').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* PDF */
const PDFCOL = { d: rgb('#e2efd9'), n: rgb('#d9d9d9'), a: rgb('#c9daf8'), t: rgb('#f4cccc'), h: rgb('#efefef') };
function seatPdf(pg, bx, y0, list) {
  const bw = [22, 16, 24];
  ['Місце', 'Пол.', 'Наліт'].forEach((h, k) => cell(pg, bx + bw.slice(0, k).reduce((s, v) => s + v, 0), y0, bw[k], 6, h, { bold: true, size: 7, fill: PDFCOL.h }));
  byPlace(list).forEach((r, i) => [r[0], String(r[1].n), fT(r[1].m)].forEach((s, k) => cell(pg, bx + bw.slice(0, k).reduce((q, v) => q + v, 0), y0 + 6 + i * 6, bw[k], 6, s, { size: 7.5, align: k ? 'c' : 'l' })));
}
function buildYearPdf(fb, y, ac) {
  const pdf = createPdf(fb, 'Облік нальоту за ' + y + ' рік'), pg = pdf.addPage(297, 210), Y = yearData(y, ac);
  pg.text('Облік нальоту — підсумок за ' + y + ' рік', 8, 14, 14, { bold: true });
  pg.text('Тип ПС: ' + (ac || 'усі типи') + '  ·  сформовано ' + new Date().toLocaleDateString('uk-UA'), 289, 14, 8.5, { align: 'r' });
  const X0 = 8, mw = 27, cw = (281 - mw) / 16, y0 = 22, rh = 7, fills = [PDFCOL.d, PDFCOL.d, PDFCOL.d, PDFCOL.n, PDFCOL.n, PDFCOL.n, PDFCOL.n, PDFCOL.a];
  cell(pg, X0, y0, mw, 12, 'Місяць', { bold: true, fill: PDFCOL.h });
  YG.forEach((g, i) => {
    const x = X0 + mw + i * 2 * cw;
    cell(pg, x, y0, 2 * cw, 6, g, { bold: true, size: 6.5, fill: fills[i] });
    cell(pg, x, y0 + 6, cw, 6, 'пол.', { size: 6, fill: fills[i] }); cell(pg, x + cw, y0 + 6, cw, 6, 'наліт', { size: 6, fill: fills[i] });
  });
  const row = (i, label, a, tot) => {
    const yy = y0 + 12 + i * rh;
    cell(pg, X0, yy, mw, rh, label, { align: 'l', bold: tot, size: 7.5, fill: tot ? PDFCOL.t : null });
    colsOf(a).forEach((x, k) => {
      const bx = X0 + mw + k * 2 * cw, o = { size: 7.5, bold: tot || k === 2 || k === 6 || k === 7, fill: tot ? PDFCOL.t : null };
      cell(pg, bx, yy, cw, rh, String(x.n), o); cell(pg, bx + cw, yy, cw, rh, fT(x.m), o);
    });
  };
  Y.months.forEach((a, i) => row(i, MONTHS[i], a, false));
  row(12, 'Усього за рік', Y.year, true);
  let yy = y0 + 12 + 13 * rh + 10;
  pg.text('Загальний наліт за типами ПС', X0, yy, 10, { bold: true }); yy += 3;
  const ws = [38, 24, 28, 28, 28, 28], hd = ['Тип ПС', 'За ' + y + ': пол.', 'За ' + y + ': наліт', 'Попередній', 'За обліком', 'Загальний'];
  let x = X0; hd.forEach((h, i) => { cell(pg, x, yy, ws[i], 6, h, { bold: true, size: 6.5, fill: PDFCOL.h }); x += ws[i]; });
  const yb = {}; byType(Y.list).forEach(r => { yb[r[0]] = r[1]; });
  let sp = 0, sm = 0, st = 0, sn = 0, sy = 0;
  allTime().filter(r => r.p || r.m || yb[r.t]).slice(0, 8).forEach((r, i) => {
    const vals = [r.t, String(yb[r.t] ? yb[r.t].n : 0), fT(yb[r.t] ? yb[r.t].m : 0), fT(r.p), fT(r.m), fT(r.tot)];
    x = X0; vals.forEach((v, k) => { cell(pg, x, yy + 6 + i * 6, ws[k], 6, v, { size: 7.5, align: k ? 'c' : 'l' }); x += ws[k]; });
    sn += yb[r.t] ? yb[r.t].n : 0; sy += yb[r.t] ? yb[r.t].m : 0; sp += r.p; sm += r.m; st += r.tot;
  });
  const cnt = Math.min(8, allTime().filter(r => r.p || r.m || yb[r.t]).length), ty = yy + 6 + cnt * 6;
  const tv = ['Разом', String(sn), fT(sy), fT(sp), fT(sm), fT(st)];
  x = X0; tv.forEach((v, k) => { cell(pg, x, ty, ws[k], 6, v, { size: 7.5, bold: true, fill: PDFCOL.t, align: k ? 'c' : 'l' }); x += ws[k]; });
  seatPdf(pg, 227, yy, Y.list);
  return { bytes: pdf.build(), missing: pdf.missing() };
}
function buildMonthPdf(fb, y, m, ac) {
  const pdf = createPdf(fb, 'Облік нальоту: ' + MONTHS[m] + ' ' + y);
  const L = S.flights.filter(f => +f.date.slice(0, 4) === y && +f.date.slice(5, 7) - 1 === m && (!ac || f.ac === ac)).sort(sorter);
  const cols = [['№', 8], ['Дата', 20], ['Час', 11], ['Тип ПС', 18], ['Вид польоту', 44], ['Пол.', 9], ['Вправа', 20], ['Зліт', 14], ['Посадка', 15], ['Наліт', 14], ['Місце', 11], ['Нп', 16], ['Примітки', 81]];
  let pg = pdf.addPage(297, 210), yy;
  const head = first => {
    if (first) {
      pg.text('Облік нальоту — ' + MONTHS[m] + ' ' + y, 8, 14, 14, { bold: true });
      pg.text('Тип ПС: ' + (ac || 'усі типи') + '  ·  сформовано ' + new Date().toLocaleDateString('uk-UA'), 289, 14, 8.5, { align: 'r' });
      yy = 20;
    } else yy = 12;
    let x = 8; cols.forEach(c => { cell(pg, x, yy, c[1], 6, c[0], { bold: true, size: 7, fill: PDFCOL.h }); x += c[1]; }); yy += 6;
  };
  head(true);
  L.forEach((f, i) => {
    if (yy + 6 > 203) { pg = pdf.addPage(297, 210); head(false); }
    const v = [String(i + 1), fD(f.date), f.tod, f.ac, KINDS[f.kind], String(f.n), f.ex, f.dep != null ? fT(f.dep) : '', f.arr != null ? fT(f.arr) : '', fT(f.m), f.place, f.np ? f.np + ' ' + (f.npu || 'м') : '', f.note];
    let x = 8; v.forEach((s, k) => { cell(pg, x, yy, cols[k][1], 6, s, { size: 7.5, align: k === 12 || k === 4 ? 'l' : 'c', fill: f.tod === 'Н' ? PDFCOL.n : null }); x += cols[k][1]; }); yy += 6;
  });
  if (!L.length) { cell(pg, 8, yy, 281, 6, 'Записів немає', { size: 7.5 }); yy += 6; }
  const a = agg(L), rows = sumRows(a), bt = ac ? [] : byType(L);
  if (yy + 12 + rows.length * 6 > 205) { pg = pdf.addPage(297, 210); yy = 12; } else yy += 8;
  pg.text('Підсумок: ' + MONTHS[m] + ' ' + y, 8, yy, 10, { bold: true }); yy += 3;
  const w4 = [14, 62, 22, 26];
  [['Час', 0], ['Вид польоту', 1], ['Кіл. пол.', 2], ['Наліт', 3]].forEach((h, k) => cell(pg, 8 + w4.slice(0, k).reduce((s, v) => s + v, 0), yy, w4[k], 6, h[0], { bold: true, size: 7, fill: PDFCOL.h }));
  rows.forEach((r, i) => {
    const fill = r[3] === 'd' ? PDFCOL.d : r[3] === 'nt' ? PDFCOL.n : r[3] === 'tot' ? PDFCOL.t : PDFCOL.a, b = r[3] === 'tot' || r[3] === 'all', y1 = yy + 6 + i * 6;
    if (r[0]) cell(pg, 8, y1, w4[0], 6, r[0], { size: 7.5, fill });
    if (r[0]) cell(pg, 8 + w4[0], y1, w4[1], 6, r[1], { size: 7.5, align: 'l', fill });
    else cell(pg, 8, y1, w4[0] + w4[1], 6, r[1], { size: 7.5, align: 'l', bold: b, fill });
    cell(pg, 8 + w4[0] + w4[1], y1, w4[2], 6, String(r[2].n), { size: 7.5, bold: b, fill });
    cell(pg, 8 + w4[0] + w4[1] + w4[2], y1, w4[3], 6, fT(r[2].m), { size: 7.5, bold: b, fill });
  });
  if (bt.length > 1) {
    const bx = 125, bw = [40, 24, 28];
    ['Тип ПС', 'Кіл. пол.', 'Наліт'].forEach((h, k) => cell(pg, bx + bw.slice(0, k).reduce((s, v) => s + v, 0), yy, bw[k], 6, h, { bold: true, size: 7, fill: PDFCOL.h }));
    bt.forEach((r, i) => [r[0], String(r[1].n), fT(r[1].m)].forEach((s, k) => cell(pg, bx + bw.slice(0, k).reduce((q, v) => q + v, 0), yy + 6 + i * 6, bw[k], 6, s, { size: 7.5, align: k ? 'c' : 'l' })));
  }
  seatPdf(pg, 225, yy, L);
  return { bytes: pdf.build(), missing: pdf.missing() };
}
async function doPdf(kind) {
  const st = F(kind === 'y' ? 'st-y' : 'st-m'), btn = F(kind === 'y' ? 'pdf-y' : 'pdf-m');
  btn.disabled = true; st.textContent = 'Готую PDF…';
  try {
    const fb = await loadFonts();
    const out = kind === 'y' ? buildYearPdf(fb, view.y, sumAc) : buildMonthPdf(fb, view.y, view.m, sumAc);
    const name = kind === 'y' ? 'oblik-nalotu-' + view.y + '.pdf' : 'oblik-nalotu-' + view.y + '-' + p2(view.m + 1) + '.pdf';
    const res = await deliver(name, out.bytes, 'application/pdf', 'Облік нальоту: ' + (kind === 'y' ? view.y + ' рік' : MONTHS[view.m] + ' ' + view.y) + (sumAc ? ' · ' + sumAc : ''));
    st.textContent = res === 'cancelled' ? '' : 'Збережено.';
  } catch (e) {
    st.textContent = e && e.code === 'unavailable' ? 'Збереження файлів недоступне в цьому вікні. Відкрийте сторінку в браузері.' : 'Не вдалося створити PDF: ' + (e && e.message ? e.message : e);
  } finally { btn.disabled = false; }
}
window.__logTest = { agg, S: () => S, buildYearPdf, buildMonthPdf, view };

/* backup reminder */
const BK = 'ishr-log-bk';
function updBk() {
  let t = null; try { t = localStorage.getItem(BK); } catch (e) {}
  const days = t ? Math.floor((Date.now() - +t) / 86400000) : null;
  F('bk').textContent = t ? 'Остання копія: ' + new Date(+t).toLocaleDateString('uk-UA') + '.' : 'Копію ще не зберігали.';
  const w = $('lg-bkwarn'), n = S.flights.length;
  w.hidden = !(n && (days === null || days > 30));
  w.textContent = days === null ? 'Є ' + n + ' записів, але копію ще не зберігали. Збережіть файл копії внизу сторінки («Списки й резервна копія»).' : 'Остання копія була ' + days + ' дн. тому. Збережіть нову внизу сторінки.';
}
/* events */
const form = $('lgf');
['dep', 'arr', 'man'].forEach(k => F(k).addEventListener('change', () => { const m = pT(F(k).value); if (Number.isFinite(m)) F(k).value = fT(m); }));
form.addEventListener('input', check); form.addEventListener('change', check);
form.addEventListener('submit', e => { e.preventDefault(); submit(); });
F('add').addEventListener('click', submit);
F('cancel').addEventListener('click', () => { setEdit(null); F('st').textContent = ''; });
F('del').addEventListener('click', () => {
  if (!editId) return;
  if (F('del').textContent === 'Видалити запис') {
    F('del').textContent = 'Підтвердити видалення';
    delTimer = setTimeout(() => { F('del').textContent = 'Видалити запис'; }, 4000);
    return;
  }
  S.flights = S.flights.filter(f => f.id !== editId); save(); setEdit(null); F('st').textContent = 'Запис видалено.';
});
F('list').addEventListener('click', e => {
  const b = e.target.closest('.lgrow'); if (!b) return;
  const f = S.flights.find(x => x.id === b.dataset.id); if (!f) return;
  setEdit(f); F('legend').scrollIntoView({ block: 'start', behavior: 'smooth' });
});
const goto = (dm) => { let m = view.m + dm, y = view.y; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } view.m = m; view.y = y; render(); };
F('prev').addEventListener('click', () => goto(-1)); F('next').addEventListener('click', () => goto(1));
F('mon').innerHTML = MONTHS.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('');
F('mon').addEventListener('change', () => { view.m = +F('mon').value; render(); });
F('year').addEventListener('change', () => { const v = parseInt(F('year').value); if (v >= 2000 && v <= 2100) view.y = v; render(); });
F('sumac').addEventListener('change', () => { sumAc = F('sumac').value; render(); });
F('pdf-m').addEventListener('click', () => doPdf('m')); F('pdf-y').addEventListener('click', () => doPdf('y'));
F('padd').addEventListener('click', () => {
  const st = F('st-p'), m = pHM(F('ptime').value), label = F('plabel').value.trim(), ac = F('pac').value;
  if (!(m > 0)) { st.textContent = 'Наліт: введіть години й хвилини, наприклад 46:37 або 46.'; return; }
  if (!ac) { st.textContent = 'Оберіть тип ПС.'; return; }
  S.prev.push({ id: uid(), label, ac, m }); save();
  F('plabel').value = F('ptime').value = ''; st.textContent = 'Додано: ' + (label || '—') + ' · ' + ac + ' · ' + fT(m); render();
});
F('prevlist').addEventListener('click', e => {
  const b = e.target.closest('[data-pdel]'); if (!b) return;
  if (b.textContent === '×') { b.textContent = 'Видалити?'; setTimeout(() => { if (b.isConnected) b.textContent = '×'; }, 3000); return; }
  S.prev = S.prev.filter(r => r.id !== b.dataset.pdel); save(); F('st-p').textContent = 'Рядок видалено.'; render();
});
const splitList = s => Array.from(new Set(String(s).split(/[;\n]/).map(x => x.trim()).filter(Boolean)));
F('aclist').addEventListener('change', () => { const l = splitList(F('aclist').value); if (l.length) { S.ac = l; save(); } F('aclist').value = S.ac.join('; '); fillTypes(); render(); check(); });
F('exlist').addEventListener('change', () => { S.ex = splitList(F('exlist').value); save(); F('exlist').value = S.ex.join('; '); fillTypes(); });
F('exp').addEventListener('click', async () => {
  const st = F('st-s');
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(Object.assign({ app: 'ishr-log' }, S), null, 1));
    const res = await deliver('oblik-nalotu-kopiya.json', bytes, 'application/json');
    if (res !== 'cancelled') { try { localStorage.setItem(BK, String(Date.now())); } catch (e2) {} updBk(); }
    st.textContent = res === 'cancelled' ? '' : 'Копію збережено.';
  } catch (e) { st.textContent = e && e.code === 'unavailable' ? 'Збереження файлів недоступне в цьому вікні. Відкрийте сторінку в браузері.' : 'Не вдалося зберегти: ' + (e && e.message ? e.message : e); }
});
function mergeLog(j) {
  const o = norm(j), have = new Set(S.flights.map(f => f.id));
  const add = o.flights.filter(f => !have.has(f.id));
  S.flights = S.flights.concat(add);
  o.ac.forEach(x => { if (!S.ac.includes(x)) S.ac.push(x); }); o.ex.forEach(x => { if (!S.ex.includes(x)) S.ex.push(x); });
  const hp = new Set(S.prev.map(r => r.id)); o.prev.forEach(r => { if (!hp.has(r.id)) S.prev.push(r); });
  save(); fillTypes(); F('aclist').value = S.ac.join('; '); F('exlist').value = S.ex.join('; ');
  if (add.length) { const last = add.slice().sort(sorter).pop(); view.y = +last.date.slice(0, 4); view.m = +last.date.slice(5, 7) - 1; }
  render();
  return add.length;
}
window.__logMerge = mergeLog;
F('file').addEventListener('change', async e => {
  const st = F('st-s'), file = e.target.files && e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    if (!j || !Array.isArray(j.flights)) throw new Error('Це не файл копії обліку нальоту.');
    const added = mergeLog(j);
    st.textContent = 'Завантажено. Нових записів: ' + added + '.';
  } catch (err) { st.textContent = 'Не вдалося завантажити: ' + (err && err.message ? err.message : err); }
});

F('date').value = now.getFullYear() + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate());
fillTypes(); F('aclist').value = S.ac.join('; '); F('exlist').value = S.ex.join('; ');
render(); check(); updBk();
})();

