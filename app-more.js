/* ---------- Ще: нагадування, збережені PDF, копія, вигляд, оновлення ---------- */
(function () {
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
};
const p2 = n => String(n).padStart(2, '0');
const fD = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
const dayNo = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dayWord = n => plural(n, 'день', 'дні', 'днів');
const fmtDT = ts => new Date(ts).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtSize = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
const isStandalone = () => { try { return !!navigator.standalone || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } };
const errText = e => e && e.code === 'unavailable' ? 'Збереження файлів недоступне в цьому вікні. Відкрийте сторінку в браузері.' : (e && e.message ? e.message : String(e));

/* ---------- тема ---------- */
const THEMES = ['auto', 'light', 'dark'], TNAME = { auto: 'Авто', light: 'Світла', dark: 'Темна' }, TICON = { auto: '◐', light: '☀', dark: '☾' };
let theme = LS.get('ishr-theme'); if (!THEMES.includes(theme)) theme = 'auto';
function applyTheme(t, persist) {
  theme = t;
  const root = document.documentElement;
  if (t === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
  if (persist) LS.set('ishr-theme', t);
  let dark = t === 'dark';
  if (t === 'auto') { try { dark = matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {} }
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0e1a22' : '#1d5f7d');
  $('theme-quick').textContent = TICON[t] + ' ' + TNAME[t];
  $('th-sel').value = t;
}
$('theme-quick').addEventListener('click', () => applyTheme(THEMES[(THEMES.indexOf(theme) + 1) % 3], true));
$('th-sel').addEventListener('change', () => applyTheme($('th-sel').value, true));
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (theme === 'auto') applyTheme('auto', false); }); } catch (e) {}
applyTheme(theme, false);

/* ---------- нагадування ---------- */
const RKINDS = ['Перевірка техніки пілотування', 'Перевірка з навігації', 'Перевірка спеціального застосування', 'ВЛК', 'УМО', 'Інше'];
const LEADS = [60, 30, 21, 14, 7, 3, 1];
function loadRem() {
  try {
    const a = JSON.parse(LS.get('ishr-rem-v1') || '[]');
    return (Array.isArray(a) ? a : []).filter(r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.date)).map(r => ({
      id: String(r.id || uid()), kind: RKINDS.includes(r.kind) ? r.kind : 'Інше', own: String(r.own || ''), date: r.date,
      lead: LEADS.includes(+r.lead) ? +r.lead : 14, note: String(r.note || '') }));
  } catch (e) { return []; }
}
let REM = loadRem(), remEdit = null, remDel = null, bannerOff = false;
const saveRem = () => LS.set('ishr-rem-v1', JSON.stringify(REM));
const rtitle = r => r.kind === 'Інше' ? (r.own || 'Інше') : r.kind;
const left = r => dayNo(r.date) - dayNo(todayIso());
const leftText = n => n < 0 ? 'прострочено на ' + (-n) + ' ' + dayWord(-n) : n === 0 ? 'сьогодні' : 'через ' + n + ' ' + dayWord(n);

$('rm-kind').innerHTML = RKINDS.map(k => '<option>' + esc(k) + '</option>').join('');
$('rm-lead').innerHTML = LEADS.map(n => '<option value="' + n + '"' + (n === 14 ? ' selected' : '') + '>' + n + ' ' + dayWord(n) + '</option>').join('');
const syncOwn = () => { $('rm-ownw').hidden = $('rm-kind').value !== 'Інше'; };
$('rm-kind').addEventListener('change', syncOwn); syncOwn();

function renderRem() {
  const list = REM.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  $('rm-list').innerHTML = list.length ? list.map(r => {
    const n = left(r), cls = n < 0 ? 'over' : n <= r.lead ? 'warn' : '';
    const del = remDel === r.id;
    return '<div class="rmrow ' + cls + '" data-id="' + esc(r.id) + '"><span class="t"><b>' + esc(rtitle(r)) + '</b><i>' + fD(r.date) + '</i></span>' +
      '<small>' + cap(leftText(n)) + ' · нагадувати за ' + r.lead + ' ' + dayWord(r.lead) + (r.note ? ' · ' + esc(r.note) : '') + '</small>' +
      '<span class="sbtn"><button type="button" data-a="ics">У календар</button><button type="button" data-a="edit">Виправити</button><button type="button" data-a="del"' + (del ? ' class="confirm"' : '') + '>' + (del ? 'Підтвердити видалення' : 'Видалити') + '</button></span></div>';
  }).join('') : '<p class="note">Нагадувань ще немає. Додайте першу перевірку вище.</p>';
  $('rm-all').disabled = !list.length;
  renderBanner();
}
function setRemEdit(r) {
  remEdit = r ? r.id : null;
  $('rm-legend').textContent = r ? 'Редагування' : 'Нове нагадування';
  $('rm-add').textContent = r ? 'Зберегти зміни' : 'Додати';
  $('rm-cancel').hidden = !r;
  $('rm-kind').value = r ? r.kind : RKINDS[0]; $('rm-own').value = r ? r.own : ''; $('rm-date').value = r ? r.date : '';
  $('rm-lead').value = String(r ? r.lead : 14); $('rm-note').value = r ? r.note : '';
  syncOwn();
}
$('rm-add').addEventListener('click', () => {
  const st = $('rm-st'), kind = $('rm-kind').value, own = $('rm-own').value.trim(), date = $('rm-date').value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { st.textContent = 'Оберіть дату в календарі.'; return; }
  if (kind === 'Інше' && !own) { st.textContent = 'Для виду «Інше» впишіть свою назву.'; return; }
  const rec = { id: remEdit || uid(), kind, own: kind === 'Інше' ? own : '', date, lead: +$('rm-lead').value, note: $('rm-note').value.trim() };
  const i = REM.findIndex(r => r.id === rec.id);
  if (i >= 0) REM[i] = rec; else REM.push(rec);
  const ok = saveRem(), was = !!remEdit;
  setRemEdit(null); renderRem();
  st.textContent = (was ? 'Збережено: ' : 'Додано: ') + rtitle(rec) + ' · ' + fD(rec.date) + (ok ? '' : ' (не вдалося зберегти в браузері — зробіть копію у файл)');
});
$('rm-cancel').addEventListener('click', () => { setRemEdit(null); $('rm-st').textContent = ''; });
$('rm-list').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const row = b.closest('.rmrow'), r = REM.find(x => x.id === row.dataset.id); if (!r) return;
  const a = b.dataset.a;
  if (a === 'edit') { setRemEdit(r); $('rm-legend').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (a === 'del') {
    if (remDel !== r.id) { remDel = r.id; renderRem(); setTimeout(() => { if (remDel === r.id) { remDel = null; renderRem(); } }, 4000); return; }
    REM = REM.filter(x => x.id !== r.id); remDel = null; saveRem(); if (remEdit === r.id) setRemEdit(null); renderRem(); $('rm-st').textContent = 'Нагадування видалено.'; return;
  }
  if (a === 'ics') await sendIcs([r], 'nagaduvannya-' + r.date + '.ics');
});
$('rm-all').addEventListener('click', () => sendIcs(REM.slice().sort((a, b) => a.date < b.date ? -1 : 1), 'nagaduvannya-ishr.ics'));

/* .ics: подія на весь день у дату строку, сигнали о 09:00 за N, 7 і 1 день, у день строку */
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const out = []; let s = Array.from(line);
  out.push(s.splice(0, 30).join(''));
  while (s.length) out.push(' ' + s.splice(0, 29).join(''));
  return out;
}
const trig = n => n <= 0 ? 'PT9H' : n === 1 ? '-PT15H' : '-P' + (n - 1) + 'DT15H';
function nextDay(iso) { const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + 1)); return d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()); }
function buildIcs(list) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kalkulyator ISHR//UK', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  list.forEach(r => {
    const t = rtitle(r), alarms = Array.from(new Set([r.lead, 7, 1, 0].filter(x => x <= r.lead))).sort((a, b) => b - a);
    const desc = 'Нагадування з додатка «Калькулятор ІШР».' + (r.note ? ' ' + r.note : '');
    [].push.apply(L, ['BEGIN:VEVENT', 'UID:rem-' + r.id + '@ishr', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + r.date.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + nextDay(r.date)]);
    [].push.apply(L, fold('SUMMARY:' + icsEsc(t + ' — строк')));
    [].push.apply(L, fold('DESCRIPTION:' + icsEsc(desc)));
    L.push('TRANSP:TRANSPARENT');
    alarms.forEach(n => {
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY');
      [].push.apply(L, fold('DESCRIPTION:' + icsEsc(n > 0 ? t + ': ' + (n === 1 ? 'завтра' : 'через ' + n + ' ' + dayWord(n)) : t + ': сьогодні строк')));
      L.push('TRIGGER:' + trig(n), 'END:VALARM');
    });
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
async function sendIcs(list, name) {
  const st = $('rm-st');
  if (!list.length) return;
  try {
    const res = await deliver(name, new TextEncoder().encode(buildIcs(list)), 'text/calendar');
    st.textContent = res === 'cancelled' ? '' : 'Файл календаря готовий. Відкрийте його й підтвердьте «Додати в Календар».';
  } catch (e) { st.textContent = 'Не вдалося створити файл: ' + errText(e); }
}

/* ---------- збережені PDF (IndexedDB) ---------- */
let dbP = null;
function pdfDb() {
  if (dbP) return dbP;
  dbP = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('IndexedDB недоступна')); return; }
    const q = indexedDB.open('ishr-files', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('pdf', { keyPath: 'id' }); };
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error || new Error('IndexedDB'));
  });
  dbP.catch(() => { dbP = null; });
  return dbP;
}
const idbDo = (mode, fn) => pdfDb().then(db => new Promise((res, rej) => {
  const tx = db.transaction('pdf', mode), st = tx.objectStore('pdf'), rq = fn(st);
  tx.oncomplete = () => res(rq && 'result' in rq ? rq.result : undefined);
  tx.onerror = tx.onabort = () => rej(tx.error || new Error('IndexedDB'));
}));
const pdfAll = () => idbDo('readonly', s => s.getAll());
const pdfPut = r => idbDo('readwrite', s => s.put(r));
const pdfDelete = id => idbDo('readwrite', s => s.delete(id));
const pdfClear = () => idbDo('readwrite', s => s.clear());
const MAXPDF = 60;
window.pdfSave = function (name, bytes, label) {
  const copy = new Uint8Array(bytes).buffer.slice(0);   // копія одразу, до будь-якого await
  const rec = { id: uid(), name: String(name), label: String(label || name), t: Date.now(), bytes: copy };
  return pdfPut(rec).then(() => pdfAll()).then(all => {
    const extra = all.sort((a, b) => b.t - a.t).slice(MAXPDF);
    return Promise.all(extra.map(r => pdfDelete(r.id)));
  }).then(() => { try { renderPdfs(); } catch (e) {} }).catch(() => {});
};
let pdfDel = null;
async function renderPdfs() {
  const box = $('pf-list');
  let list;
  try { list = (await pdfAll()).sort((a, b) => b.t - a.t); }
  catch (e) { box.innerHTML = '<p class="note">Збереження PDF у цьому вікні недоступне. PDF усе одно можна створювати й надсилати.</p>'; $('pf-clear').disabled = true; return; }
  $('pf-clear').disabled = !list.length;
  const total = list.reduce((s, r) => s + r.bytes.byteLength, 0);
  $('pf-sum').textContent = list.length ? 'Збережено: ' + list.length + ' · ' + fmtSize(total) + '. Зберігається останні ' + MAXPDF + '.' : '';
  box.innerHTML = list.length ? list.map(r => {
    const del = pdfDel === r.id;
    return '<div class="pfrow" data-id="' + esc(r.id) + '"><span class="t"><b>' + esc(r.label) + '</b></span><small>' + fmtDT(r.t) + ' · ' + fmtSize(r.bytes.byteLength) + ' · ' + esc(r.name) + '</small>' +
      '<span class="sbtn"><button type="button" class="primary" data-a="share">Поділитися / зберегти</button>' + (isStandalone() ? '' : '<button type="button" data-a="view">Переглянути</button>') +
      '<button type="button" data-a="del"' + (del ? ' class="confirm"' : '') + '>' + (del ? 'Підтвердити видалення' : 'Видалити') + '</button></span></div>';
  }).join('') : '<p class="note">Збережених PDF ще немає. Кожен PDF, який ви створюєте в розділах «Безпечна висота», «Паливо» і «Наліт», потрапляє сюди автоматично.</p>';
}
$('pf-list').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const id = b.closest('.pfrow').dataset.id, a = b.dataset.a, st = $('pf-st');
  try {
    if (a === 'del') {
      if (pdfDel !== id) { pdfDel = id; renderPdfs(); setTimeout(() => { if (pdfDel === id) { pdfDel = null; renderPdfs(); } }, 4000); return; }
      pdfDel = null; await pdfDelete(id); st.textContent = 'PDF видалено.'; renderPdfs(); return;
    }
    const r = (await pdfAll()).find(x => x.id === id); if (!r) return;
    if (a === 'view') { window.open(URL.createObjectURL(new Blob([r.bytes], { type: 'application/pdf' })), '_blank'); return; }
    const res = await deliver(r.name, new Uint8Array(r.bytes), 'application/pdf', false);
    st.textContent = res === 'cancelled' ? '' : 'Готово.';
  } catch (err) { st.textContent = 'Не вдалося: ' + errText(err); }
});
let clrTimer = null;
$('pf-clear').addEventListener('click', async () => {
  const b = $('pf-clear');
  if (b.textContent === 'Видалити всі') { b.textContent = 'Підтвердити: видалити всі'; clrTimer = setTimeout(() => { b.textContent = 'Видалити всі'; }, 4000); return; }
  clearTimeout(clrTimer); b.textContent = 'Видалити всі';
  try { await pdfClear(); $('pf-st').textContent = 'Усі збережені PDF видалено.'; } catch (e) { $('pf-st').textContent = 'Не вдалося: ' + errText(e); }
  renderPdfs();
});

/* ---------- повна резервна копія ---------- */
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
const ALLBK = 'ishr-all-bk';
async function buildBackup(withPdf) {
  const data = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('ishr-') === 0 && !/-bk$/.test(k) && k !== 'ishr-tab') data[k] = localStorage.getItem(k); } } catch (e) {}
  const out = { app: 'ishr-all', v: 1, created: new Date().toISOString(), version: APP_VERSION, data };
  if (withPdf) { try { out.pdfs = (await pdfAll()).map(r => ({ id: r.id, name: r.name, label: r.label, t: r.t, b64: b64(r.bytes) })); } catch (e) { out.pdfs = []; } }
  return out;
}
function backupStale() {
  const has = ['ishr-log-v1', 'ishr-routes-v1', 'ishr-rem-v1'].some(k => { const v = LS.get(k); return v && v.length > 40; });
  if (!has) return false;
  const t = +LS.get(ALLBK);
  return !t || (Date.now() - t) / 86400000 > 7;
}
function updBkLine() {
  const t = +LS.get(ALLBK);
  $('bk-last').textContent = t ? 'Остання повна копія: ' + fmtDT(t) + '.' : 'Повну копію ще не зберігали.';
}
let bkMsg = '';
async function saveBackup() {
  const st = $('bk-st'), btn = $('bk-save'); btn.disabled = true; st.textContent = 'Готую копію…'; bkMsg = '';
  try {
    const o = await buildBackup($('bk-pdf').checked);
    const res = await deliver('ishr-povna-kopiya-' + todayIso() + '.json', new TextEncoder().encode(JSON.stringify(o)), 'application/json');
    if (res !== 'cancelled') { LS.set(ALLBK, String(Date.now())); LS.set('ishr-log-bk', String(Date.now())); updBkLine(); }
    st.textContent = res === 'cancelled' ? '' : 'Копію збережено' + (o.pdfs ? ' (разом із PDF: ' + o.pdfs.length + ')' : '') + '. У вікні збереження оберіть «Файли» → «На iPhone» (це пам’ять телефону, не iCloud).';
  } catch (e) { st.textContent = 'Не вдалося зберегти: ' + errText(e); bkMsg = st.textContent; }
  btn.disabled = false; renderBanner();
}
$('bk-save').addEventListener('click', saveBackup);
const mergeById = (have, add) => { const ids = new Set(have.map(x => x && x.id)); let n = 0; add.forEach(x => { if (x && !ids.has(x.id)) { have.push(x); n++; } }); return n; };
$('bk-file').addEventListener('change', async e => {
  const st = $('bk-st'), file = e.target.files && e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const j = JSON.parse(await file.text()), rep = [];
    if (j && j.app === 'ishr-log' && Array.isArray(j.flights)) rep.push('наліт: +' + window.__logMerge(j));
    else if (j && j.app === 'ishr-all' && j.data && typeof j.data === 'object') {
      const d = j.data, pj = k => { try { return JSON.parse(d[k]); } catch (e) { return null; } };
      const lg = pj('ishr-log-v1'); if (lg && Array.isArray(lg.flights)) rep.push('наліт: +' + window.__logMerge(lg));
      const rt = pj('ishr-routes-v1');
      if (rt && typeof rt === 'object') {
        let cur = {}; try { cur = JSON.parse(LS.get('ishr-routes-v1') || '{}') || {}; } catch (e2) {}
        let n = 0; Object.keys(rt).forEach(sc => { if (Array.isArray(rt[sc])) { cur[sc] = Array.isArray(cur[sc]) ? cur[sc] : []; n += mergeById(cur[sc], rt[sc]); } });
        LS.set('ishr-routes-v1', JSON.stringify(cur)); rep.push('збережені розрахунки: +' + n);
      }
      const rm = pj('ishr-rem-v1'); if (Array.isArray(rm)) { const n = mergeById(REM, rm); REM = loadRemFrom(REM); saveRem(); rep.push('нагадування: +' + n); }
      if (!LS.get('ishr-theme') && d['ishr-theme']) LS.set('ishr-theme', d['ishr-theme']);
      if (!LS.get('ishr-plan-v1') && d['ishr-plan-v1']) { LS.set('ishr-plan-v1', d['ishr-plan-v1']); rep.push('план зв’язку й примітки'); }
      if (Array.isArray(j.pdfs) && j.pdfs.length) {
        const have = new Set((await pdfAll()).map(r => r.id)); let n = 0;
        for (const p of j.pdfs) if (p && p.id && p.b64 && !have.has(p.id)) { await pdfPut({ id: String(p.id), name: String(p.name || 'file.pdf'), label: String(p.label || p.name || ''), t: +p.t || Date.now(), bytes: unb64(p.b64) }); n++; }
        rep.push('PDF: +' + n);
      }
    } else throw new Error('Це не файл копії цього додатка.');
    st.textContent = 'Відновлено (додано нове, наявне не стерто) — ' + rep.join(', ') + '. Оновлюю сторінку…';
    setTimeout(() => location.reload(), 1600);
  } catch (err) { st.textContent = 'Не вдалося завантажити: ' + (err && err.message ? err.message : err); }
});
function loadRemFrom(a) { return a.filter(r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.date)); }

/* ---------- оновлення й сховище ---------- */
$('app-ver').textContent = 'Встановлена версія: ' + APP_VERSION;
if (typeof APP_NEWS !== 'undefined' && APP_NEWS.length) { const u = $('news'); APP_NEWS.forEach(t => { const li = document.createElement('li'); li.textContent = t; u.appendChild(li); }); $('news-box').hidden = false; }
let swUpdated = false;
function showUpBanner(text) { const b = $('upban'); b.hidden = false; b.querySelector('span').textContent = text; }
$('upban').querySelector('button').addEventListener('click', () => location.reload());
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !swUpdated) { swUpdated = true; showUpBanner('Встановлено нову версію додатка.'); } });
  navigator.serviceWorker.getRegistration().then(r => { if (r) r.update().catch(() => {}); }).catch(() => {});
}
async function hardUpdate() {
  try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); } catch (e) {}
  try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) {}
  location.replace(location.pathname + '?u=' + Date.now());
}
$('up-check').addEventListener('click', async () => {
  const st = $('up-st'), go = $('up-go'); go.hidden = true;
  if (navigator.onLine === false) { st.textContent = 'Немає інтернету: перевірити оновлення неможливо.'; return; }
  st.textContent = 'Перевіряю…';
  try {
    const r = await fetch('version.js?_=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const m = /const APP_VERSION = '([^']+)'/.exec(await r.text());
    if (!m) throw new Error('не вдалося визначити версію');
    if (m[1] === APP_VERSION) st.textContent = 'У вас остання версія: ' + APP_VERSION + '.';
    else { st.textContent = 'Є нова версія: ' + m[1] + '. Ваші дані й записи залишаться.'; go.hidden = false; }
  } catch (e) { st.textContent = 'Не вдалося перевірити: ' + (e && e.message ? e.message : e); }
});
$('up-go').addEventListener('click', () => { $('up-st').textContent = 'Оновлюю…'; hardUpdate(); });
async function storageInfo() {
  const el = $('st-info'); let t = [];
  try {
    if (navigator.storage && navigator.storage.persist) { let p = await navigator.storage.persisted(); if (!p) p = await navigator.storage.persist(); t.push(p ? 'Сховище захищене від автоочищення.' : 'Сховище не захищене від автоочищення системою — робіть копії.'); }
    if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (e && e.usage != null) t.push('Використано ' + fmtSize(e.usage) + '.'); }
  } catch (e) {}
  el.textContent = t.join(' ');
}

/* ---------- банер угорі ---------- */
function renderBanner() {
  const el = $('remban'), items = [];
  REM.map(r => ({ r, n: left(r) })).filter(x => x.n <= x.r.lead).sort((a, b) => a.n - b.n).forEach(x =>
    items.push({ cls: x.n < 0 ? 'over' : x.n <= 7 ? 'soon' : '', txt: cap(leftText(x.n)) + ': ' + rtitle(x.r) + ' (' + fD(x.r.date) + ')' }));
  if (bkMsg) items.push({ cls: 'over', txt: bkMsg });
  else if (backupStale()) { const t = +LS.get(ALLBK), d = t ? Math.floor((Date.now() - t) / 86400000) : 0; items.push({ cls: '', act: 'bk', txt: (t ? 'Копію даних не зберігали ' + d + ' дн.' : 'Копію даних ще не зберігали.') + ' Торкніться, щоб зберегти зараз.' }); }
  el.hidden = !items.length || bannerOff;
  el.innerHTML = items.length ? items.map(i => '<div class="rbn ' + i.cls + '"' + (i.act ? ' data-act="' + i.act + '"' : '') + ' role="button" tabindex="0">' + esc(i.txt) + '</div>').join('') + '<button type="button" class="rbx" aria-label="Сховати до наступного відкриття">Сховати</button>' : '';
}
$('remban').addEventListener('click', e => {
  if (e.target.closest('.rbx')) { bannerOff = true; renderBanner(); return; }
  const r = e.target.closest('.rbn'); if (r) { if (r.dataset.act === 'bk') saveBackup(); else $('tab-more').click(); }
});
$('remban').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('rbn')) { e.preventDefault(); if (e.target.dataset.act === 'bk') saveBackup(); else $('tab-more').click(); } });

/* вихід у «Ще» з інших вкладок: пункт «Копія» */
window.__more = { buildIcs, REM: () => REM, buildBackup, pdfAll, pdfPut, renderPdfs, applyTheme, left, leftText };

renderRem(); renderPdfs(); updBkLine(); storageInfo();
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
