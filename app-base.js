/* tabs */
const TABS = ['circle', 'moc', 'fuel', 'cg', 'app', 'log', 'cards', 'more'];
function showTab(name) {
  if (name !== 'menu' && !TABS.includes(name)) name = 'menu';
  const menu = name === 'menu';
  TABS.forEach(k => {
    $('p-' + k).hidden = k !== name;
    const t = $('tab-' + k);
    t.setAttribute('aria-selected', 'false');
    t.tabIndex = 0;
  });
  $('p-menu').hidden = !menu;
  document.querySelector('.tabs').hidden = !menu;
  $('back-menu').hidden = menu;
  document.querySelectorAll('.hero').forEach(h => { h.hidden = h.dataset.for !== name; });
}
const HASH = { menu: 'menu', circle: 'circle', moc: 'altitude', fuel: 'fuel', cg: 'balance', app: 'approach', log: 'log', cards: 'emergency', more: 'more' };
function startTab() {
  const h = location.hash.slice(1), k = Object.keys(HASH).find(x => HASH[x] === h || x === h);
  return k || 'menu';
}
TABS.forEach(k => $('tab-' + k).addEventListener('click', () => { showTab(k); try { location.hash = HASH[k]; } catch (e) {} window.scrollTo(0, 0); }));
$('back-menu').addEventListener('click', () => { showTab('menu'); try { location.hash = 'menu'; } catch (e) {} window.scrollTo(0, 0); });
window.addEventListener('hashchange', () => { showTab(startTab()); window.scrollTo(0, 0); });
showTab(startTab());
['mf', 'af', 'nf', 'ff', 'cgf', 'apf', 'lgf'].forEach(id => $(id).addEventListener('submit', e => e.preventDefault()));
$('mo-date').value = $('fu-date').value = new Date().toLocaleDateString('uk-UA');

/* checks: errors (block = no calculation) and warnings, shown as a badge + per-field marks */
const plural = (n, a, b, c) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
const chkState = { circle: { open: false, cls: 'ok' }, moc: { open: false, cls: 'ok' }, fuel: { open: false, cls: 'ok' }, cg: { open: false, cls: 'ok' }, app: { open: false, cls: 'ok' }, log: { open: false, cls: 'ok' }, cards: { open: false, cls: 'ok' }, more: { open: false, cls: 'ok' } };
function mkChecker() {
  const I = [];
  const err = (id, msg, block = true) => I.push({ lvl: 'err', block, id, msg });
  const warn = (id, msg) => I.push({ lvl: 'warn', id, msg });
  const val = (id, label, o = {}) => {
    const raw = String($(id).value).trim(), v = num(id);
    if (raw === '') { if (!o.optional) I.push({ lvl: 'err', block: true, silent: !$(id).dataset.touched, id, msg: label + ': поле порожнє — введіть число.' }); return NaN; }
    if (bad(v)) { err(id, label + ': «' + raw + '» не схоже на число. Потрібні цифри, десяткова кома або крапка.'); return NaN; }
    if (o.min != null && v < o.min) { err(id, label + ': не може бути меншим за ' + o.min + ' (введено ' + raw + ').', o.block !== false); return v; }
    if (o.gt0 && v <= 0) { err(id, label + ': має бути більше 0 (введено ' + raw + ').'); return v; }
    return v;
  };
  return { I, err, warn, val };
}
const blockedAll = issues => issues.filter(i => i.block).every(i => i.silent);
const blockMsg = issues => blockedAll(issues) ? '<p class="note">Введіть дані — розрахунок з’явиться автоматично.</p>' : '<div class="errbox"><strong>Розрахунок неможливий</strong><ul><li>Виправте поля, позначені червоним. Деталі — у списку зверху.</li></ul></div>';
function paint(scope, issues) {
  const hadSilent = issues.some(i => i.silent);
  issues = issues.filter(i => !i.silent);
  const root = $('p-' + scope);
  root.querySelectorAll('.fmsg').forEach(e => e.remove());
  root.querySelectorAll('input').forEach(e => { e.setAttribute('aria-invalid', 'false'); e.removeAttribute('data-warn'); e.removeAttribute('title'); });
  const byId = {};
  issues.forEach(i => { (i.ids || (i.id ? [i.id] : [])).forEach(id => (byId[id] = byId[id] || []).push(i)); });
  Object.keys(byId).forEach(id => {
    const el = $(id); if (!el) return;
    const list = byId[id], worst = list.some(i => i.lvl === 'err') ? 'err' : 'warn';
    if (worst === 'err') el.setAttribute('aria-invalid', 'true'); else el.setAttribute('data-warn', 'true');
    el.title = list.map(i => i.msg).join('\n');
    const lab = el.closest('.fld');
    if (lab && !el.closest('.pt')) {
      const m = document.createElement('small'); m.className = 'fmsg ' + worst;
      m.textContent = (list.find(i => i.lvl === worst) || list[0]).msg; lab.appendChild(m);
    }
  });
  const nE = issues.filter(i => i.lvl === 'err').length, nW = issues.length - nE, cls = nE ? 'err' : nW ? 'warn' : 'ok', st = chkState[scope];
  if (cls === 'err' && st.cls !== 'err') st.open = true;
  st.cls = cls;
  const head = cls === 'ok' ? (hadSilent ? 'Введіть дані' : 'Дані в нормі') : [nE ? nE + ' ' + plural(nE, 'помилка', 'помилки', 'помилок') : '', nW ? nW + ' ' + plural(nW, 'зауваження', 'зауваження', 'зауважень') : ''].filter(Boolean).join(' · ');
  const ico = { ok: hadSilent && cls === 'ok' ? '…' : '✓', warn: '!', err: '×' };
  const box = $('chk-' + scope); box.className = 'chk ' + cls;
  const sorted = issues.slice().sort((a, b) => (a.lvl === 'err' ? 0 : 1) - (b.lvl === 'err' ? 0 : 1));
  box.innerHTML = '<details' + (st.open && issues.length ? ' open' : '') + '><summary><span class="ic" aria-hidden="true">' + ico[cls] + '</span><span>' + head + '</span></summary>' +
    (issues.length ? '<ul class="list">' + sorted.map(i => '<li><span class="mi ' + i.lvl + '" aria-hidden="true">' + ico[i.lvl] + '</span><span><span class="sr" style="position:absolute;left:-9999px">' + (i.lvl === 'err' ? 'Помилка: ' : 'Зауваження: ') + '</span>' + esc(i.msg) + '</span>' +
      (i.id && $(i.id) ? '<button type="button" class="go" data-goto="' + i.id + '">До поля</button>' : '<span></span>') + '</li>').join('') + '</ul>' : '') + '</details>';
  box.querySelector('details').addEventListener('toggle', e => { st.open = e.target.open; });
  $('tab-' + scope).dataset.chk = cls;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-goto]'); if (!b) return;
  const el = $(b.dataset.goto); if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => el.focus({ preventScroll: true }), 250);
});
function checksMoc() {
  const { I, err, warn, val } = mkChecker();
  const moc = val('moc', 'МОС', { min: 0 }), t0 = val('t0', 't0 (температура)');
  if (Number.isFinite(t0) && (t0 < -60 || t0 > 50)) warn('t0', 't0 = ' + t0 + ' °C виглядає нереалістично (звично від −60 до +50 °C). Перевірте знак і цифри.');
  if (moc === 0) warn('moc', 'МОС = 0 м: запас над перешкодами відсутній.');
  const o = $('cond').selectedOptions[0], rules = document.querySelector('input[name="rules"]:checked').value, tv = rules === 'ppp' ? o.dataset.ppp : o.dataset.pvp;
  if (Number.isFinite(moc) && tv !== '' && tv != null && moc !== +tv) warn('moc', 'МОС ' + moc + ' м відрізняється від таблиці (' + tv + ' м) для обраних умов польоту.');
  const ar = val('a-rel', 'МОСА · Нрел'), ap = val('a-per', 'МОСА · Нпер');
  if (Number.isFinite(ar) && Number.isFinite(ap) && ap < ar) warn('a-per', 'МОСА: ΔНпер = Нпер − Нрел = ' + fm(ap - ar) + ' м (від’ємна). Це допустимо, якщо перешкода нижча за рельєф; лише перевірте, що Нпер (' + ap + ' м) введено правильно.');
  const nr = val('n-rel', 'МОСН · Нрел'), np = val('n-per', 'МОСН · Нпер'), el = val('n-elev', 'ELEV аеродрому');
  const qfe = val('n-qfe', 'QFE', { gt0: true }), qnh = val('n-qnh', 'QNH району', { gt0: true }), st = val('n-step', 'ΔH (баричний ступінь)', { gt0: true });
  if (Number.isFinite(nr) && Number.isFinite(np) && np < nr) warn('n-per', 'МОСН: ΔНпер = Нпер − Нрел = ' + fm(np - nr) + ' м (від’ємна). Це допустимо, якщо перешкода нижча за рельєф; лише перевірте, що Нпер (' + np + ' м) введено правильно.');
  if (Number.isFinite(el) && el < 0) warn('n-elev', 'ELEV = ' + el + ' м: від’ємна висота аеродрому — перевірте знак.');
  if (Number.isFinite(el) && Number.isFinite(nr) && nr < el) warn('n-rel', 'Нрел (' + nr + ' м) менша за ELEV (' + el + ' м): рельєф нижче за аеродром. Перевірте, чи це висоти в одній системі.');
  [['n-qfe', 'QFE', qfe], ['n-qnh', 'QNH району', qnh]].forEach(([id, n, v]) => { if (Number.isFinite(v) && v > 0 && (v < 600 || v > 800)) warn(id, n + ' = ' + v + ' мм рт. ст. поза звичним діапазоном 600–800. Можливо, введено в гПа (тоді переведіть: гПа × 0,75) або пропущено крапку.'); });
  if (Number.isFinite(st) && st > 0 && (st < 8 || st > 13)) warn('n-step', 'ΔH = ' + st + ' м/мм: біля землі баричний ступінь звично 8–12 м/мм.');
  if ([el, qfe, qnh, st].every(Number.isFinite) && st > 0) {
    const d = qfe + el / st - qnh;
    if (Math.abs(d) > 10) warn('n-qnh', 'QNH аеродрому (QFE + ELEV/ΔH = ' + fm(qfe + el / st) + ') відрізняється від QNH району (' + qnh + ') на ' + fm(Math.abs(d)) + ' мм: поправка ΔНбар буде ' + fm(-d * st) + ' м. Перевірте QFE і QNH.');
  }
  return I;
}
