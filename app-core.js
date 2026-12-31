document.addEventListener('input', e => { const t = e.target; if (t && t.tagName === 'INPUT') t.dataset.touched = '1'; }, true);
/*CALC*/
const fm = n => String(Math.round(n * 100) / 100).replace('.', ',').replace('-', '−');
const I = n => String(Math.round(n)).replace('-', '−');
const nf = n => String(Math.round(n * 10) / 10).replace('.', ',').replace('-', '−');
const pad2 = n => String(n).padStart(2, '0');
const hms = (sec, withH) => {
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return withH ? h + ':' + pad2(m) + ':' + pad2(s) : Math.floor(sec / 60) + ':' + pad2(s);
};
const ceil10 = x => Math.ceil(x / 10 - 1e-9) * 10;
const tempCorr = (h, t0) => (h > 0 && t0 < 15 ? h * (15 - t0) / 300 : 0);
const bad = v => !Number.isFinite(v);

function validateMoc(p, full) {
  const e = [];
  if (bad(p.hrel) || bad(p.hper)) e.push('Нрел і Нпер: числа в метрах.');
  else if (p.hper < p.hrel) e.push('Нпер не може бути меншою за Нрел.');
  if (full) {
    if (bad(p.elev)) e.push('ELEV: висота аеродрому числом, м.');
    if (bad(p.qfe) || p.qfe <= 0) e.push('QFE: тиск на аеродромі більше 0.');
    if (bad(p.qnhr) || p.qnhr <= 0) e.push('QNH району: тиск більше 0.');
    if (bad(p.step) || p.step <= 0) e.push('ΔH: баричний ступінь більше 0.');
  }
  return e;
}
function calcMoca(p) {
  const dper = p.hper - p.hrel, hv = p.hper + p.moc, dt = tempCorr(hv, p.t0), sum = hv + dt;
  return { moc: p.moc, hrel: p.hrel, hper: p.hper, t0: p.t0, dper, hv, dt, sum, res: ceil10(sum) };
}
function calcMocn(p) {
  const dper = p.hper - p.hrel, drel = p.hrel - p.elev, dP = p.elev / p.step, qnha = p.qfe + dP;
  const dbar = (qnha - p.qnhr) * p.step, hv = p.hper + p.moc - p.elev + dbar, dt = tempCorr(hv, p.t0), sum = hv + dt;
  return { moc: p.moc, hrel: p.hrel, hper: p.hper, t0: p.t0, elev: p.elev, qfe: p.qfe, qnhr: p.qnhr, step: p.step,
    dper, drel, dP, qnha, dbar, hv, dt, sum, res: ceil10(sum) };
}

function validateFuel(p) {
  const e = [];
  const nn = (v, name) => { if (bad(v) || v < 0) e.push(name + ': число від 0 і більше.'); };
  nn(p.empty, 'Вага оснащеного ПС'); nn(p.crew, 'Вага екіпажу'); nn(p.cargo, 'Вага вантажу');
  nn(p.fuelKg, 'Паливо, кг'); nn(p.fuelL, 'Паливо, л'); nn(p.qTo, 'Q зліт'); nn(p.tTo, 'Час зльоту'); nn(p.q, 'Q маршрут');
  if (bad(p.v) || p.v <= 0) e.push('V пр: число більше 0.');
  if (p.pts.length < 2) e.push('Потрібно щонайменше два рубежі.');
  p.pts.forEach((q, i) => { if (i > 0 && (bad(q.s) || q.s < 0)) e.push('Рубіж ' + (i + 1) + ': відстань від 0 і більше.'); });
  return e;
}
function calcFuel(p) {
  const kgPerL = p.fuelL > 0 ? p.fuelKg / p.fuelL : 0.8;
  const base = p.empty + p.crew + p.cargo;
  const toKg = p.qTo * p.tTo / 60;
  const p0 = p.pts[0] || {}, rows = [{ name: 'Запуск', start: true, h: Number.isFinite(p.toH) ? p.toH : p0.h, m: Number.isFinite(p.toM) ? p.toM : p0.m, remKg: p.fuelKg, remL: p.fuelKg / kgPerL, weight: base + p.fuelKg }];
  let cumS = 0, cumT = 0, cumKg = toKg, vCur = p.v;
  p.pts.forEach((q, i) => {
    let s = null, t, kg;
    if (i === 0) { t = p.tTo * 60; kg = toKg; }
    else { if (p.vary && q.v > 0) vCur = q.v; s = q.s; t = s / vCur * 3600; kg = p.q * t / 3600; cumS += s; cumT += t; cumKg += kg; }
    const rem = p.fuelKg - cumKg;
    rows.push({ name: q.name, h: (i === 0 && !Number.isFinite(q.h)) ? rows[0].h : q.h, m: (i === 0 && !Number.isFinite(q.m)) ? rows[0].m : q.m, vUsed: i ? vCur : null, s, t, kg, l: kg / kgPerL, cumS: i ? cumS : null, cumT: i ? cumT : null,
      cumKg, cumL: cumKg / kgPerL, remKg: rem, remL: rem / kgPerL, weight: base + rem });
  });
  const last = rows[rows.length - 1];
  const tot = { S: cumS, flightT: cumT, burnKg: cumKg, burnL: cumKg / kgPerL, remKg: last.remKg, remL: last.remL,
    endSec: p.q > 0 ? Math.max(0, last.remKg) / p.q * 3600 : Infinity };
  return { kgPerL, base, rows, tot };
}
/*END CALC*/

/*PDF*/
const MMPT = 72 / 25.4;
function parseTTF(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = o => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  const nt = dv.getUint16(4), T = {};
  for (let i = 0; i < nt; i++) { const o = 12 + i * 16; T[tag(o)] = dv.getUint32(o + 8); }
  const head = T.head, upm = dv.getUint16(head + 18);
  const bbox = [dv.getInt16(head + 36), dv.getInt16(head + 38), dv.getInt16(head + 40), dv.getInt16(head + 42)];
  const hhea = T.hhea, asc = dv.getInt16(hhea + 4), desc = dv.getInt16(hhea + 6), nh = dv.getUint16(hhea + 34);
  const hmtx = T.hmtx;
  const adv = g => dv.getUint16(hmtx + 4 * Math.min(g, nh - 1));
  const cm = T.cmap, nsub = dv.getUint16(cm + 2);
  let sub = -1;
  for (let i = 0; i < nsub; i++) {
    const pid = dv.getUint16(cm + 4 + i * 8), eid = dv.getUint16(cm + 6 + i * 8), off = cm + dv.getUint32(cm + 8 + i * 8);
    if (dv.getUint16(off) === 4 && ((pid === 3 && eid === 1) || pid === 0)) { sub = off; if (pid === 3) break; }
  }
  if (sub < 0) throw new Error('font cmap');
  const segs = dv.getUint16(sub + 6) / 2;
  const endB = sub + 14, startB = endB + 2 * segs + 2, deltaB = startB + 2 * segs, roB = deltaB + 2 * segs;
  const gid = cp => {
    if (cp > 0xFFFF) return 0;
    for (let i = 0; i < segs; i++) {
      if (cp <= dv.getUint16(endB + 2 * i)) {
        const st = dv.getUint16(startB + 2 * i);
        if (cp < st) return 0;
        const delta = dv.getUint16(deltaB + 2 * i), ro = dv.getUint16(roB + 2 * i);
        if (ro === 0) return (cp + delta) & 0xFFFF;
        const g = dv.getUint16(roB + 2 * i + ro + (cp - st) * 2);
        return g === 0 ? 0 : (g + delta) & 0xFFFF;
      }
    }
    return 0;
  };
  return { bytes, upm, bbox, asc, desc, adv, gid, used: new Map() };
}

function createPdf(fb, title) {
  const fonts = { reg: parseTTF(fb.reg), bold: parseTTF(fb.bold) };
  const pages = [], miss = new Set(), imgs = [];
  const n2 = n => String(Math.round(n * 1000) / 1000);
  const cps = s => Array.from(String(s)).map(c => c.codePointAt(0));
  const tw = (s, size, bold) => {
    const f = bold ? fonts.bold : fonts.reg; let w = 0;
    for (const cp of cps(s)) w += f.adv(f.gid(cp));
    return w / f.upm * size * 25.4 / 72;
  };
  function addPage(W, H) {
    const ops = [], xo = new Set();
    const pg = {
      w: W, h: H, tw,
      text(s, x, y, size, o = {}) {
        const f = o.bold ? fonts.bold : fonts.reg, key = o.bold ? 'F2' : 'F1';
        let hex = '', w = 0;
        for (const cp of cps(s)) {
          const g = f.gid(cp);
          if (!g && cp !== 32) miss.add(String.fromCodePoint(cp));
          if (g) f.used.set(g, cp);
          w += f.adv(g); hex += g.toString(16).padStart(4, '0');
        }
        const wmm = w / f.upm * size * 25.4 / 72;
        const x0 = o.align === 'c' ? x - wmm / 2 : o.align === 'r' ? x - wmm : x;
        const bt = 'BT /' + key + ' ' + n2(size) + ' Tf ' + n2(x0 * MMPT) + ' ' + n2((H - y) * MMPT) + ' Td <' + hex + '> Tj ET';
        if (o.halo) ops.push('q 1 1 1 rg 1 1 1 RG ' + n2(o.halo * MMPT) + ' w 1 j 1 J 2 Tr ' + bt + ' Q');
        ops.push((o.col ? 'q ' + o.col + ' ' : '') + bt + (o.col ? ' Q' : ''));
      },
      line(x1, y1, x2, y2, lw = 0.2, col = '0 G') {
        ops.push('q ' + col + ' ' + n2(lw * MMPT) + ' w ' + n2(x1 * MMPT) + ' ' + n2((H - y1) * MMPT) + ' m ' + n2(x2 * MMPT) + ' ' + n2((H - y2) * MMPT) + ' l S Q');
      },
      image(im, x, y, w, h) {
        let k = imgs.indexOf(im); if (k < 0) { imgs.push(im); k = imgs.length - 1; }
        xo.add(k);
        ops.push('q ' + n2(w * MMPT) + ' 0 0 ' + n2(h * MMPT) + ' ' + n2(x * MMPT) + ' ' + n2((H - y - h) * MMPT) + ' cm /Im' + k + ' Do Q');
      },
      circle(cx, cy, r, o = {}) {
        const k = 0.5523 * r, P = (a, b) => n2(a * MMPT) + ' ' + n2((H - b) * MMPT);
        const path = P(cx + r, cy) + ' m ' + P(cx + r, cy + k) + ' ' + P(cx + k, cy + r) + ' ' + P(cx, cy + r) + ' c ' + P(cx - k, cy + r) + ' ' + P(cx - r, cy + k) + ' ' + P(cx - r, cy) + ' c ' +
          P(cx - r, cy - k) + ' ' + P(cx - k, cy - r) + ' ' + P(cx, cy - r) + ' c ' + P(cx + k, cy - r) + ' ' + P(cx + r, cy - k) + ' ' + P(cx + r, cy) + ' c h';
        ops.push('q ' + (o.fill ? o.fill.map(n2).join(' ') + ' rg ' : '') + (o.stroke ? o.stroke + ' ' + n2((o.lw || 0.3) * MMPT) + ' w ' : '') + path + ' ' + (o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S') + ' Q');
      },
      rect(x, y, w, h, o = {}) {
        const parts = [];
        if (o.fill) parts.push(o.fill.map(n2).join(' ') + ' rg');
        if (o.stroke) parts.push('0 G ' + n2((o.lw || 0.2) * MMPT) + ' w');
        parts.push(n2(x * MMPT) + ' ' + n2((H - y - h) * MMPT) + ' ' + n2(w * MMPT) + ' ' + n2(h * MMPT) + ' re ' + (o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'));
        ops.push('q ' + parts.join(' ') + ' Q');
      }
    };
    pages.push({ W, H, ops, xo });
    return pg;
  }
  function build() {
    const enc = new TextEncoder(), objs = [];
    const add = (head, stream) => { objs.push({ head, stream }); return objs.length; };
    const reserve = () => { objs.push(null); return objs.length; };
    const catalogId = reserve(), pagesId = reserve(), fontIds = {};
    ['reg', 'bold'].forEach(k => {
      const f = fonts[k], base = k === 'reg' ? 'LiberationSerif' : 'LiberationSerif-Bold', sc = 1000 / f.upm;
      const file = add('<< /Length ' + f.bytes.length + ' /Length1 ' + f.bytes.length + ' >>', f.bytes);
      const desc = add('<< /Type /FontDescriptor /FontName /' + base + ' /Flags 34 /FontBBox [' + f.bbox.map(v => Math.round(v * sc)).join(' ') +
        '] /ItalicAngle 0 /Ascent ' + Math.round(f.asc * sc) + ' /Descent ' + Math.round(f.desc * sc) + ' /CapHeight 662 /StemV ' + (k === 'bold' ? 140 : 80) + ' /FontFile2 ' + file + ' 0 R >>');
      const gids = [...f.used.keys()].sort((a, b) => a - b);
      const W = gids.map(g => g + ' [' + Math.round(f.adv(g) * sc) + ']').join(' ');
      const cid = add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /' + base + ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + desc +
        ' 0 R /CIDToGIDMap /Identity /DW 1000 /W [' + W + '] >>');
      let cm = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n';
      for (let i = 0; i < gids.length; i += 100) {
        const ch = gids.slice(i, i + 100);
        cm += ch.length + ' beginbfchar\n' + ch.map(g => '<' + g.toString(16).padStart(4, '0') + '> <' + f.used.get(g).toString(16).padStart(4, '0') + '>').join('\n') + '\nendbfchar\n';
      }
      cm += 'endcmap CMapName currentdict /CMap defineresource pop end end';
      const cmb = enc.encode(cm), tu = add('<< /Length ' + cmb.length + ' >>', cmb);
      fontIds[k] = add('<< /Type /Font /Subtype /Type0 /BaseFont /' + base + ' /Encoding /Identity-H /DescendantFonts [' + cid + ' 0 R] /ToUnicode ' + tu + ' 0 R >>');
    });
    const imgIds = imgs.map(im => add('<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>', im.bytes));
    const pageIds = pages.map(p => {
      const cs = enc.encode(p.ops.join('\n')), cid = add('<< /Length ' + cs.length + ' >>', cs);
      return add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + n2(p.W * MMPT) + ' ' + n2(p.H * MMPT) + '] /Resources << /Font << /F1 ' + fontIds.reg + ' 0 R /F2 ' + fontIds.bold + ' 0 R >>' + (p.xo.size ? ' /XObject << ' + [...p.xo].map(k => '/Im' + k + ' ' + imgIds[k] + ' 0 R').join(' ') + ' >>' : '') + ' >> /Contents ' + cid + ' 0 R >>');
    });
    objs[pagesId - 1] = { head: '<< /Type /Pages /Kids [' + pageIds.map(i => i + ' 0 R').join(' ') + '] /Count ' + pageIds.length + ' >>' };
    objs[catalogId - 1] = { head: '<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>' };
    const tb = '<FEFF' + Array.from(title).map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>';
    const infoId = add('<< /Title ' + tb + ' /Producer (Navigation calculator) >>');
    const out = []; let pos = 0; const offs = [];
    const push = u => { out.push(u); pos += u.length; };
    push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    objs.forEach((o, i) => {
      offs.push(pos);
      push(enc.encode((i + 1) + ' 0 obj\n' + o.head + '\n'));
      if (o.stream) { push(enc.encode('stream\n')); push(o.stream); push(enc.encode('\nendstream\n')); }
      push(enc.encode('endobj\n'));
    });
    const xpos = pos;
    const x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
      'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalogId + ' 0 R /Info ' + infoId + ' 0 R >>\nstartxref\n' + xpos + '\n%%EOF\n';
    push(enc.encode(x));
    const res = new Uint8Array(pos); let q = 0;
    out.forEach(u => { res.set(u, q); q += u.length; });
    return res;
  }
  return { addPage, build, missing: () => [...miss] };
}

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function layoutCell(pg, s, w, size, bold) {
  const fits = (lines, sz) => lines.every(l => pg.tw(l, sz, bold) <= w - 1.2);
  for (let sz = size; sz >= size * 0.85; sz -= 0.2) if (fits([s], sz)) return { lines: [s], sz };
  if (s.includes(' ')) {
    const idx = []; for (let i = 0; i < s.length; i++) if (s[i] === ' ') idx.push(i);
    const mid = s.length / 2, best = idx.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
    const lines = [s.slice(0, best), s.slice(best + 1)];
    for (let sz = size; sz >= 3.8; sz -= 0.2) if (fits(lines, sz)) return { lines, sz };
  }
  for (let sz = size; sz >= 3.8; sz -= 0.2) if (fits([s], sz)) return { lines: [s], sz };
  return { lines: [s], sz: 3.8 };
}
function cell(pg, x, y, w, h, s, o = {}) {
  if (o.fill) pg.rect(x, y, w, h, { fill: o.fill });
  if (o.box !== false) pg.rect(x, y, w, h, { stroke: true, lw: o.lw || 0.15 });
  if (s === '' || s == null) return;
  const size = o.size || 6.5, bold = !!o.bold, align = o.align || 'c', pad = o.pad == null ? 0.8 : o.pad;
  const L = layoutCell(pg, String(s), w - 2 * pad + 1.2, size, bold);
  const em = L.sz * 0.3528, n = L.lines.length;
  const first = y + h / 2 - (n - 1) * 1.15 * em / 2 + 0.33 * em;
  const tx = align === 'l' ? x + pad : align === 'r' ? x + w - pad : x + w / 2;
  L.lines.forEach((ln, i) => pg.text(ln, tx, first + i * 1.15 * em, L.sz, { bold, align }));
}

/* штурманський план польоту */
const PLAN_MEMO = [
  { t: 'ВТРАТА ОРІЄНТУВАННЯ', col: 0, items: [
    'подати сигнал «ЛИХО», передати по радіо сигнал «ПОЛЮС», доповісти органу УПР про втрату орієнтування, залишок палива та умови польоту;',
    'за наявності прийомовідповідача ВОРЛ встановити код 7700;',
    'з дозволу УПР зайняти найвигіднішу висоту для виявлення ПС наземними радіотехнічними засобами та економної витрати палива;',
    'застосувати найбільш ефективний у цих умовах спосіб відновлення орієнтування, узгоджуючи дії з органом УПР;',
    'перевірити координати місця ПС за останніми достовірними показниками ПНК, записи фактичного режиму польоту (курс, швидкість, час польоту) від останнього визначення місця на карті та навігаційні розрахунки; установчі дані ПНК і працездатність курсових приладів;',
    'зниження нижче мінімальної висоти прольоту перешкод ЗАБОРОНЯЄТЬСЯ;',
    'поблизу державного кордону негайно взяти курс від кордону вглиб території України; у прикордонній смузі виконувати маневри для відновлення орієнтування ЗАБОРОНЯЄТЬСЯ;',
    'якщо орієнтування не відновлено, не допускаючи повного витрачання палива, виконати посадку на будь-якому аеродромі або вибраному з повітря майданчику до настання темряви; якщо посадка неможлива або екіпаж не впевнений у її безпеці — покинути ПС, завчасно доповівши органу УПР.'] },
  { t: 'НЕЗАКОННЕ ВТРУЧАННЯ', col: 0, items: [
    'подати сигнал «ЛИХО»; за наявності ВОРЛ встановити код 7500;',
    'будь-якими способами повідомити орган УПР про напад (позивний, місцезнаходження, висоту, курс польоту) та про відхилення від завдання;',
    'якщо повідомити неможливо — продовжувати політ на заданому курсі та висоті до появи нагоди повідомити орган УПР.'] },
  { t: 'ВТРАТА РАДІОЗВ’ЯЗКУ (5 хв без відповіді на всіх каналах)', col: 1, items: [
    'подати сигнал «ЛИХО»; періодично позначати ПС кнопкою «ЗНАК»; за наявності ВОРЛ встановити код 7600;',
    'вживати заходів до відновлення зв’язку безпосередньо або через інші ПС, за потреби — на аварійній частоті 121,5 МГц; для прийому команд використовувати АРК (апаратуру приладового наведення);',
    'продовжувати передачу доповідей про своє місцезнаходження, дії, умови польоту;',
    'не вдалося відновити — припинити виконання польоту та здійснити посадку на аеродромі вильоту (призначення) або найближчому;',
    'після зльоту — політ за схемою зі збірника АНІ, а за її відсутності — двома розворотами на 180° і посадка на аеродромі вильоту;',
    'на маршруті — повернення на аеродром вильоту згідно з планом польоту; нижче АВП — політ на висоті, встановленій раніше органом УПР;',
    'за ПВП — уникати складних метеоумов, виконувати політ на заданій висоті; під хмарами у хмари не входити; якщо продовжити неможливо — на запасний аеродром, повідомивши про прибуття доступними засобами, не чекаючи підтвердження;',
    'за ППП — оцінити можливість переходу на ПВП і прийняти рішення (аеродром призначення, запасний чи вильоту); ретельно дотримуватися висоти, режиму і профілю польоту;',
    'вночі — позначати ПС періодичним вмиканням посадкових фар або миганням аеронавігаційних вогнів; на четвертому розвороті чи після прольоту ДПРМ позначити ПС і запитати посадку миганням вогнів (фар) або пуском білої ракети.'] },
  { t: 'ВТРАТА СТІЙКОСТІ, КЕРОВАНОСТІ; ПОГІРШЕННЯ СТАНУ ЗДОРОВ’Я ЕКІПАЖУ', col: 1, items: [
    'діяти відповідно до вимог КЛЕ ПС, за можливості подати сигнал «ЛИХО» і встановити код 7700; у ситуації, не передбаченій КЛЕ, діяти за обставинами, використовуючи досвід і можливості кожного члена екіпажу;',
    'раптове погіршення стану здоров’я командира екіпажу або його поранення — політ припиняється, посадка на запасному або найближчому придатному аеродромі (ЗПМ); якщо неможливо — покинути ПС; обов’язки командира виконує другий льотчик (пілот).'] },
  { t: 'ЗАХОДИ БЕЗПЕКИ ПРИ ВИКОНАННІ ПЕРЕВЕЗЕНЬ ВІЙСЬК, БОЙОВОЇ ТЕХНІКИ ТА ВАНТАЖІВ', col: 2, items: [
    'знати і суворо виконувати вимоги керівних документів, що регламентують виконання повітряних перевезень;',
    'визначити максимально припустиму злітну і посадочну вагу літака в залежності від конкретних умов;',
    'постійно знати місцезнаходження ЛА, контролювати витрату пального по рубежах, через кожні 20–30 хв звіряти показники курсових приладів;',
    'при прольоті рубежу повернення дозволяється продовжувати політ до аеродрому призначення, якщо прогнозована погода на момент прильоту відповідає фактичному мінімуму екіпажу, а залишок пального не менше розрахованого для відходу на запасний аеродром;',
    'знати і суворо витримувати маршрут, профіль і режим польоту.'] },
  { t: 'КАТЕГОРИЧНО ЗАБОРОНЯЄТЬСЯ:', col: 2, items: [
    'перевищувати максимально допустиму злітну і посадочну вагу ЛА;',
    'перевозити пасажирів і вантажі, не передбачені завданням;',
    'зліт з незашвартованим вантажем;',
    'виліт без розрахунку центрування для зльоту і посадки, без документації відправника на пасажирів і вантаж;',
    'виліт у випадку зміни завдання без підтвердження зміни на КП та допідготовку екіпажу.'] }
];
function wrapTxt(pg, s, w, size, bold) {
  const out = []; let cur = '';
  s.split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && pg.tw(t, size, bold) > w) { out.push(cur); cur = wd; } else cur = t; });
  if (cur) out.push(cur); return out;
}
function buildMemoPage(pdf) {
  const pg = pdf.addPage(297, 210), RED = '0.72 0.1 0.2 rg';
  pg.rect(6, 6, 285, 198, { stroke: true, lw: 0.6 });
  const run = (sz, draw) => {
    const lh = sz * 0.3528 * 1.22, ind = 3.2, gapS = 2.6;
    const block = (sec, x, w, y) => {
      wrapTxt(pg, sec.t, w, sz + 0.6, true).forEach(l => { if (draw) pg.text(l, x + w / 2, y, sz + 0.6, { bold: true, align: 'c', col: RED }); y += lh + 0.4; });
      y += 0.8;
      sec.items.forEach(it => {
        wrapTxt(pg, it, w - ind, sz, false).forEach((l, k) => { if (draw) { if (!k) pg.text('–', x + 0.5, y, sz); pg.text(l, x + ind, y, sz); } y += lh; });
        y += 0.5;
      });
      return y;
    };
    const top = 14, cw = 135, xl = 10, xr = 152;
    let yl = top, yr = top;
    PLAN_MEMO.filter(m => m.col === 0).forEach(m => { yl = block(m, xl, cw, yl) + gapS; });
    PLAN_MEMO.filter(m => m.col === 1).forEach(m => { yr = block(m, xr, cw, yr) + gapS; });
    let y = Math.max(yl, yr);
    PLAN_MEMO.filter(m => m.col === 2).forEach(m => { y = block(m, 20, 257, y) + gapS; });
    return y;
  };
  let sz = 11.5; while (sz > 6.5 && run(sz, false) > 200) sz -= 0.2;
  run(sz, true);
}
/* геопривʼязка скріншота (карта північ-угору, Меркатор): з поставлених точок знаходимо lat/lon → нормовані x,y і розкладаємо проміжні точки ділянок */
const mercY = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360));
function viaNorm(P, pos, W, H) {
  const n = Math.min(P.length, pos.length), A = [];
  for (let i = 0; i < n; i++) if (Number.isFinite(P[i].lat) && Number.isFinite(P[i].lon)) A.push({ l: P[i].lon * Math.PI / 180, y: mercY(P[i].lat), x: pos[i].x * W, z: pos[i].y * H });
  if (A.length < 2) return null;
  const m = k => A.reduce((a, q) => a + q[k], 0) / A.length, ml = m('l'), my = m('y'), mx = m('x'), mz = m('z');
  let num = 0, den = 0; A.forEach(q => { num += (q.l - ml) * (q.x - mx) - (q.y - my) * (q.z - mz); den += (q.l - ml) ** 2 + (q.y - my) ** 2; });
  if (den < 1e-12) return null;
  const s = num / den, tx = mx - s * ml, ty = mz + s * my;
  let e = 0; A.forEach(q => { e += (s * q.l + tx - q.x) ** 2 + (-s * q.y + ty - q.z) ** 2; });
  if (!(s > 0) || Math.sqrt(e / A.length) > 0.05 * Math.min(W, H)) return null;
  return P.map((p, i) => (i && i < n && p.via && p.via.length) ? p.via.map(([la, lo]) => ({ x: (s * lo * Math.PI / 180 + tx) / W, y: (-s * mercY(la) + ty) / H })) : null);
}
const bearingDeg = (a, b) => {
  const r = Math.PI / 180, p1 = a.lat * r, p2 = b.lat * r, dl = (b.lon - a.lon) * r;
  return (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / r + 360) % 360;
};
function planRects(layout, k) {
  const X0 = 10, Y0 = 22.5, W0 = 277, H0 = 170, G = 3;
  const map = { x: X0, y: Y0, w: W0, h: H0 }, rects = []; let page2 = false;
  if (k > 0) {
    if (layout === 'A') {
      const cw = 84, h = (H0 - G * (k - 1)) / k; map.w = W0 - cw - G;
      for (let i = 0; i < k; i++) rects.push({ x: X0 + map.w + G, y: Y0 + i * (h + G), w: cw, h });
    } else if (layout === 'B') {
      const rh = 58, w = (W0 - G * (k - 1)) / k; map.h = H0 - rh - G;
      for (let i = 0; i < k; i++) rects.push({ x: X0 + i * (w + G), y: Y0 + map.h + G, w, h: rh });
    } else if (layout === 'D') {
      page2 = true;
      const hw = (W0 - G) / 2, hh = (H0 - G) / 2;
      if (k === 1) rects.push({ x: X0, y: Y0, w: W0, h: H0 });
      else if (k === 2) { rects.push({ x: X0, y: Y0, w: hw, h: H0 }, { x: X0 + hw + G, y: Y0, w: hw, h: H0 }); }
      else if (k === 3) { rects.push({ x: X0, y: Y0, w: hw, h: hh }, { x: X0 + hw + G, y: Y0, w: hw, h: hh }, { x: X0, y: Y0 + hh + G, w: W0, h: hh }); }
      else { for (let i = 0; i < 4; i++) rects.push({ x: X0 + (i % 2) * (hw + G), y: Y0 + Math.floor(i / 2) * (hh + G), w: hw, h: hh }); }
    }
  }
  return { map, rects, page2 };
}
const ANN_RED = '0.78 0.06 0.06 RG';
function annLabels(pg, box, labels) {
  const base = Math.max(7.5, Math.min(9.5, box.w * 0.045));
  return (labels || []).filter(l => l.t).map(l => {
    const size = base * (ASZ[l.s || 'm'] || 1), hh = size * 0.3528, w = pg.tw(l.t, size, true);
    const x0 = Math.max(box.x + 0.5, Math.min(box.x + l.x * box.w, box.x + box.w - w - 0.5)), cy = box.y + l.y * box.h;
    return { t: l.t, x: x0, y: cy + hh * 0.36, size, col: (ACOL[l.c || 'r'] || ACOL.r)[1] + ' rg', rc: [x0 - 0.5, cy - hh * 0.6, x0 + w + 0.5, cy + hh * 0.6] };
  });
}
function annDraw(pg, box, strokes, lbl) {
  const lw = Math.max(0.6, box.w * 0.0045);
  (strokes || []).forEach(m => {
    const col = '1 J 1 j ' + (ACOL[m.c || 'r'] || ACOL.r)[1] + ' RG', P = m.p.map(q => [box.x + q[0] * box.w, box.y + q[1] * box.h]);
    const seg = (a, b) => pg.line(a[0], a[1], b[0], b[1], lw, col);
    if (m.t === 'pen') {
      if (P.length === 1) pg.circle(P[0][0], P[0][1], lw / 2, { fill: (ACOL[m.c || 'r'] || ACOL.r)[1].split(' ').map(Number) });
      for (let i = 1; i < P.length; i++) seg(P[i - 1], P[i]);
    } else if (m.t === 'arrow') {
      const a = P[0], b = P[1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hl = Math.max(2.4, box.w * 0.022);
      seg(a, b); seg(b, [b[0] - hl * Math.cos(ang - 0.45), b[1] - hl * Math.sin(ang - 0.45)]); seg(b, [b[0] - hl * Math.cos(ang + 0.45), b[1] - hl * Math.sin(ang + 0.45)]);
    } else if (m.t === 'rect') {
      const x0 = Math.min(P[0][0], P[1][0]), x1 = Math.max(P[0][0], P[1][0]), y0 = Math.min(P[0][1], P[1][1]), y1 = Math.max(P[0][1], P[1][1]);
      seg([x0, y0], [x1, y0]); seg([x1, y0], [x1, y1]); seg([x1, y1], [x0, y1]); seg([x0, y1], [x0, y0]);
    } else if (m.t === 'oval') {
      const cx = (P[0][0] + P[1][0]) / 2, cy = (P[0][1] + P[1][1]) / 2, rx = Math.abs(P[1][0] - P[0][0]) / 2, ry = Math.abs(P[1][1] - P[0][1]) / 2;
      let prev = [cx + rx, cy]; for (let k = 1; k <= 48; k++) { const t = k / 48 * 2 * Math.PI, q = [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; seg(prev, q); prev = q; }
    }
  });
  lbl.forEach(l => pg.text(l.t, l.x, l.y, l.size, { bold: true, halo: 0.9, col: l.col }));
}
function fitText(pg, s, size, maxW, bold) {
  if (pg.tw(s, size, bold) <= maxW) return s;
  let t = s; while (t.length > 1 && pg.tw(t + '…', size, bold) > maxW) t = t.slice(0, -1);
  return t + '…';
}
function wrapLines(pg, text, size, maxW) {
  const out = [];
  String(text).split(/\n/).forEach(par => {
    const words = par.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); return; }
    let cur = '';
    words.forEach(w => {
      const t = cur ? cur + ' ' + w : w;
      if (pg.tw(t, size, false) <= maxW) cur = t;
      else { if (cur) out.push(cur); cur = w; while (pg.tw(cur, size, false) > maxW && cur.length > 1) { let k = cur.length - 1; while (k > 1 && pg.tw(cur.slice(0, k), size, false) > maxW) k--; out.push(cur.slice(0, k)); cur = cur.slice(k); } }
    });
    if (cur) out.push(cur);
  });
  return out;
}
function drawSlot(pg, rc, it) {
  const RED = '0.78 0.06 0.06 rg';
  pg.rect(rc.x, rc.y, rc.w, rc.h, { stroke: true, lw: 0.3 });
  pg.text(fitText(pg, it.title, 7.5, rc.w - 4, true), rc.x + 2, rc.y + 4.2, 7.5, { bold: true, col: RED });
  const top = rc.y + 6.2, ah = rc.h - 6.2 - 1;
  if (it.key === 'comm') {
    const n = it.rows.length, rh = Math.min(6.5, ah / Math.max(n, 1)), size = Math.max(5, Math.min(9, rh * 1.45));
    it.rows.forEach((r, i) => {
      const y = top + i * rh;
      pg.line(rc.x + 0.5, y, rc.x + rc.w - 0.5, y, 0.15, '0.6 G');
      const f = r.f.trim(), fw = f ? pg.tw(f, size, true) : 0;
      pg.text(fitText(pg, r.n.trim(), size, rc.w - 5 - fw - 1, false), rc.x + 2, y + rh * 0.72, size, {});
      if (f) pg.text(f, rc.x + rc.w - 2, y + rh * 0.72, size, { bold: true, align: 'r' });
    });
    pg.line(rc.x + 0.5, top + n * rh, rc.x + rc.w - 0.5, top + n * rh, 0.15, '0.6 G');
  } else if (it.key === 'notes') {
    let size = 9, lines;
    for (; size >= 5; size -= 0.25) { lines = wrapLines(pg, it.text, size, rc.w - 4); if (lines.length * size * 0.3528 * 1.25 <= ah) break; }
    const lh = size * 0.3528 * 1.25;
    lines.forEach((ln, i) => { if (top + (i + 1) * lh <= rc.y + rc.h - 0.5) pg.text(ln, rc.x + 2, top + (i + 0.85) * lh, size, {}); });
  } else if (it.img) {
    const sc = Math.min((rc.w - 2) / it.img.w, ah / it.img.h), w = it.img.w * sc, h = it.img.h * sc;
    const box = { x: rc.x + (rc.w - w) / 2, y: top + (ah - h) / 2, w, h };
    pg.image(it.img, box.x, box.y, w, h); pg.rect(box.x, box.y, w, h, { stroke: true, lw: 0.15 });
    annDraw(pg, box, it.strokes, annLabels(pg, box, it.labels));
  }
}
function buildPlanPage(pdf, r, p, meta, plan) {
  const pg = pdf.addPage(297, 210), RED = '0.78 0.06 0.06 rg', REDS = '0.78 0.06 0.06 RG';
  pg.rect(6, 6, 285, 198, { stroke: true, lw: 0.6 });
  pg.text('ШТУРМАНСЬКИЙ ПЛАН ПОЛЬОТУ', 148.5, 14, 15, { bold: true, align: 'c', col: RED });
  const hd = [meta.date, meta.type, meta.route].filter(Boolean).join('   ·   ');
  if (hd) pg.text(hd, 148.5, 19.6, 8.5, { align: 'c' });
  const items = plan.items || [], RC = planRects(plan.layout || 'C', items.length), mapR = RC.map;
  const BX = mapR.x, BY = mapR.y, BW = mapR.w, BH = mapR.h, P = plan.pts, n = P.length;
  const hasXY = plan.img && plan.pos && plan.pos.length === n;
  let xy = null, box = { x: BX, y: BY, w: BW, h: BH }, lbl = [], geoXY = null;
  if (plan.img) {
    const sc = Math.min(BW / plan.img.w, BH / plan.img.h), w = plan.img.w * sc, h = plan.img.h * sc;
    box = { x: BX + (BW - w) / 2, y: BY + (BH - h) / 2, w, h };
    pg.image(plan.img, box.x, box.y, w, h); pg.rect(box.x, box.y, w, h, { stroke: true, lw: 0.2 });
    if (hasXY) xy = plan.pos.map(q => [box.x + q.x * w, box.y + q.y * h]);
    lbl = annLabels(pg, box, plan.labels);
  } else if (plan.geo) {
    pg.rect(BX, BY, BW, BH, { fill: [0.965, 0.965, 0.965], stroke: true, lw: 0.2 });
    const la0 = P.reduce((a, q) => a + q.lat, 0) / n, kx = Math.cos(la0 * Math.PI / 180) * 111.32, ky = 110.57;
    const raw = P.map(q => [q.lon * kx, -q.lat * ky]);
    const xs = raw.map(a => a[0]), ys = raw.map(a => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const pad = 22, sc = Math.min((BW - 2 * pad) / Math.max(x1 - x0, 0.01), (BH - 2 * pad) / Math.max(y1 - y0, 0.01));
    const ox = BX + (BW - (x1 - x0) * sc) / 2, oy = BY + (BH - (y1 - y0) * sc) / 2;
    xy = raw.map(a => [ox + (a[0] - x0) * sc, oy + (a[1] - y0) * sc]);
    geoXY = (la, lo) => [ox + (lo * kx - x0) * sc, oy + (-la * ky - y0) * sc];
    const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(v => v * sc >= 25) || 500;
    pg.line(BX + 8, BY + BH - 8, BX + 8 + nice * sc, BY + BH - 8, 0.5);
    pg.line(BX + 8, BY + BH - 9.5, BX + 8, BY + BH - 6.5, 0.5); pg.line(BX + 8 + nice * sc, BY + BH - 9.5, BX + 8 + nice * sc, BY + BH - 6.5, 0.5);
    pg.text(nice + ' км', BX + 8 + nice * sc / 2, BY + BH - 10, 7, { align: 'c' });
    pg.line(BX + BW - 10, BY + 16, BX + BW - 10, BY + 6, 0.6); pg.line(BX + BW - 10, BY + 6, BX + BW - 11.6, BY + 9.5, 0.6); pg.line(BX + BW - 10, BY + 6, BX + BW - 8.4, BY + 9.5, 0.6);
    pg.text('Пн', BX + BW - 10, BY + 21, 8, { bold: true, align: 'c' });
  }
  if (xy) {
    const rows = r.rows, occ = [], segs = [], path = [null];
    for (let i = 1; i < n; i++) {
      let vv = [];
      if (plan.img && plan.via && plan.via[i]) vv = plan.via[i].map(q => [box.x + q.x * box.w, box.y + q.y * box.h]);
      else if (!plan.img && P[i].via && P[i].via.length && plan.geo) vv = P[i].via.map(([la, lo]) => geoXY(la, lo));
      path.push([xy[i - 1]].concat(vv, [xy[i]]));
      for (let k = 1; k < path[i].length; k++) segs.push([path[i][k - 1], path[i][k]]);
    }
    for (let i = 1; i < n; i++) for (let k = 1; k < path[i].length; k++) { const a = path[i][k - 1], b = path[i][k]; pg.line(a[0], a[1], b[0], b[1], 1.5, '1 J 1 j 1 G'); }
    for (let i = 1; i < n; i++) for (let k = 1; k < path[i].length; k++) { const a = path[i][k - 1], b = path[i][k]; pg.line(a[0], a[1], b[0], b[1], 0.55, '1 J 1 j 0 G'); }
    const ptAt = (pa, f) => {
      let tot = 0; for (let k = 1; k < pa.length; k++) tot += Math.hypot(pa[k][0] - pa[k - 1][0], pa[k][1] - pa[k - 1][1]);
      let d = tot * f; for (let k = 1; k < pa.length; k++) { const a = pa[k - 1], b = pa[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= L || k === pa.length - 1) { const t = L ? Math.min(1, d / L) : 0; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: b[0] - a[0], dy: b[1] - a[1], tot }; } d -= L; }
    };
    if (plan.arrows) for (let i = 1; i < n; i++) {
      const q0 = ptAt(path[i], 0.62), dx = q0.dx, dy = q0.dy, L = Math.hypot(dx, dy);
      if (q0.tot < 14 || !L) continue;
      const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, cx = q0.x, cy = q0.y, tip = [cx + ux * 1.5, cy + uy * 1.5], w1 = [cx - ux * 1.3 + nx * 1.5, cy - uy * 1.3 + ny * 1.5], w2 = [cx - ux * 1.3 - nx * 1.5, cy - uy * 1.3 - ny * 1.5];
      pg.line(w1[0], w1[1], tip[0], tip[1], 1.5, '1 J 1 j 1 G'); pg.line(w2[0], w2[1], tip[0], tip[1], 1.5, '1 J 1 j 1 G');
      pg.line(w1[0], w1[1], tip[0], tip[1], 0.55, '1 J 1 j 0 G'); pg.line(w2[0], w2[1], tip[0], tip[1], 0.55, '1 J 1 j 0 G');
      occ.push([cx - 2.6, cy - 2.6, cx + 2.6, cy + 2.6]);
    }
    xy.forEach(q => occ.push([q[0] - 2.6, q[1] - 2.6, q[0] + 2.6, q[1] + 2.6]));
    lbl.forEach(l => occ.push(l.rc));
    const inter = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const segHit = rc => { let c = 0; segs.forEach(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(2, Math.ceil(L / 0.8)); for (let k = 0; k <= m; k++) { const x = a[0] + (b[0] - a[0]) * k / m, y = a[1] + (b[1] - a[1]) * k / m; if (x > rc[0] && x < rc[2] && y > rc[1] && y < rc[3]) c++; } }); return c; };
    const outside = rc => Math.max(0, box.x - rc[0]) + Math.max(0, rc[2] - (box.x + box.w)) + Math.max(0, box.y - rc[1]) + Math.max(0, rc[3] - (box.y + box.h));
    const score = rc => { let sc = 0; occ.forEach(o => { sc += inter(rc, o) * 10; }); return sc + segHit(rc) * 3 + outside(rc) * 50; };
    const best = cands => { let bs = Infinity, bc = null; cands.forEach(c => { const v = score(c.rc) + (c.pen || 0); if (v < bs - 1e-9) { bs = v; bc = c; } }); return bc; };
    const names = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = xy[i], nm = P[i].name || String(i + 1), w = pg.tw(nm, 7.5, true) + 1, h = 3.8;
      const spots = [[2.6, -1.9], [2.2, -6.2], [2.2, 2.4], [-2.6 - w, -1.9], [-2.2 - w, -6.2], [-2.2 - w, 2.4], [-w / 2, -7.4], [-w / 2, 3.4]];
      const c = best(spots.map(([dx, dy], k) => ({ rc: [x + dx, y + dy, x + dx + w, y + dy + h], pen: k * 0.05 })));
      occ.push(c.rc); names.push([nm, c.rc]);
    }
    for (let i = 1; i < n; i++) {
      const rw = rows[i + 1], merged = !!(P[i].via && P[i].via.length);
      let mc = null;
      if (plan.geo && !merged) mc = Math.round(((bearingDeg(P[i - 1], P[i]) - plan.decl) % 360 + 360) % 360) % 360;
      const sT = rw && rw.s != null ? nf(rw.s) : '—', tT = rw && Number.isFinite(rw.t) ? hms(rw.t, false) : '—', kT = mc == null ? '' : String(mc).padStart(3, '0') + '°';
      const fw = Math.max(pg.tw(sT, 7.5, true), pg.tw(tT, 7.5, true)) + 1, kw = kT ? pg.tw(kT, 8.8, true) + 1.4 : 0, w = fw + kw, h = 7.4;
      const cands = [];
      [0.5, 0.38, 0.62, 0.28, 0.72].forEach(f => [1, -1].forEach(sd => [0, 5, 10, 16].forEach(d => {
        const q1 = ptAt(path[i], f), L = Math.hypot(q1.dx, q1.dy) || 1, nx = -q1.dy / L, ny = q1.dx / L;
        const off = (w / 2 * Math.abs(nx) + h / 2 * Math.abs(ny) + 0.8 + d) * sd, cx = q1.x + nx * off, cy = q1.y + ny * off;
        cands.push({ rc: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], cx, cy, pen: Math.abs(f - 0.5) * 2 + d * 0.05 + (ny * sd > 0 ? 0.4 : 0) });
      })));
      const c = best(cands); occ.push(c.rc);
      const x0 = c.cx - w / 2, fx = x0 + fw / 2;
      pg.text(sT, fx, c.cy - 1.2, 7.5, { bold: true, align: 'c', halo: 0.9 });
      pg.line(x0 + 0.2, c.cy, x0 + fw - 0.2, c.cy, 1.1, '1 G'); pg.line(x0 + 0.2, c.cy, x0 + fw - 0.2, c.cy, 0.3, '0 G');
      pg.text(tT, fx, c.cy + 3.2, 7.5, { bold: true, align: 'c', halo: 0.9 });
      if (kT) pg.text(kT, x0 + fw + 0.4 + (kw - 0.4) / 2, c.cy + 1.3, 8.8, { bold: true, align: 'c', col: RED, halo: 0.9 });
    }
    for (let i = 0; i < n; i++) pg.circle(xy[i][0], xy[i][1], 1.9, { fill: [1, 1, 1], stroke: '0 G', lw: 0.5 });
    names.forEach(([nm, rc]) => pg.text(nm, rc[0] + 0.5, rc[1] + 2.9, 7.5, { bold: true, halo: 0.9 }));
  }
  if (plan.img) annDraw(pg, box, plan.strokes, lbl);
  const dtxt = plan.geo ? 'МК = ІК − δ, δ = ' + (plan.decl >= 0 ? '+' : '−') + nf(Math.abs(plan.decl)) + '° (східне +). ' : '';
  pg.text('Біля ділянки: над рискою S, км; під рискою t, хв:с' + (plan.geo ? '; праворуч червоним — МК, град. ' : '. ') + dtxt + (plan.arrows ? 'Стрілка — напрям польоту. ' : '') + 'V пр ' + nf(p.v) + ' км/год.' + (plan.img && !hasXY ? ' Точки на скріншоті не розставлено.' : ''), 148.5, 199, 7.5, { align: 'c' });
  if (!RC.page2) items.forEach((it, i) => drawSlot(pg, RC.rects[i], it));
  else if (items.length) {
    const p2 = pdf.addPage(297, 210);
    p2.rect(6, 6, 285, 198, { stroke: true, lw: 0.6 });
    p2.text('ШТУРМАНСЬКИЙ ПЛАН ПОЛЬОТУ — ДОДАТКИ', 148.5, 14, 15, { bold: true, align: 'c', col: RED });
    if (hd) p2.text(hd, 148.5, 19.6, 8.5, { align: 'c' });
    items.forEach((it, i) => drawSlot(p2, RC.rects[i], it));
  }
}
function buildFuelPdf(fb, r, p, meta, plan) {
  const pdf = createPdf(fb, 'Інженерно-штурманський розрахунок польоту');
  const pg = pdf.addPage(297, 210);
  const X0 = 8, X1 = 289, GX = 66;
  ['Додаток 4', 'до Правил штурманського', 'забезпечення польотів державної', 'авіації України', '(пункт 8 глави 9 розділу IV)']
    .forEach((s, i) => pg.text(s, 233, 11 + i * 3.4, 7.5));
  pg.text('Інженерно-штурманський розрахунок польоту', 148.5, 34, 13, { bold: true, align: 'c' });
  pg.line(190, 42, 226, 42, 0.2); pg.line(232, 42, 276, 42, 0.2);
  if (meta.date) pg.text(meta.date, 208, 41, 8, { align: 'c' });
  if (meta.type) pg.text(meta.type, 254, 41, 8, { align: 'c' });
  pg.text('(дата)', 208, 45.3, 6.5, { align: 'c' });
  pg.text('(тип ПС)', 254, 45.3, 6.5, { align: 'c' });

  const y0 = 50;
  cell(pg, X0, y0, 48, 6, 'Розрахунок польотної ваги (кг)', { bold: true });
  cell(pg, 56, y0, 10, 6, 'Н, м', { bold: true });
  cell(pg, GX, y0, X1 - GX, 6, 'Маршрут польоту: ' + (meta.route || ''), { bold: true, align: 'l', size: 7.5 });
  const fuelL = p.fuelL > 0 ? p.fuelL : p.fuelKg / r.kgPerL;
  const wrows = [['Вага оснащеного ПС (масло та додаткове обладнання)', p.empty], ['Вага екіпажу', p.crew], ['Вага палива, кг', p.fuelKg],
    ['Вага палива, л', fuelL], ['Вага вантажу', p.cargo], ['РАЗОМ', r.rows[0].weight]];
  wrows.forEach((w, i) => {
    const b = i === wrows.length - 1;
    cell(pg, X0, 56 + i * 5, 34, 5, w[0], { align: 'l', bold: b });
    cell(pg, X0 + 34, 56 + i * 5, 14, 5, I(w[1]), { align: 'r', bold: b });
  });
  const levels = [1800, 1700, 1600, 1500, 1400, 1300, 1200, 1100, 1000, 500, 400, 300, 200, 100];
  const gy = 56, rh = 3.9, nR = levels.length, nc = r.rows.length + 1, cw = (X1 - GX) / nc;
  levels.forEach((lv, i) => cell(pg, 56, gy + i * rh, 10, rh, String(lv), { size: 5.5, align: 'r' }));
  for (let i = 1; i < nR; i++) pg.line(GX, gy + i * rh, X1, gy + i * rh, 0.1);
  for (let j = 1; j < nc; j++) pg.line(GX + j * cw, gy, GX + j * cw, gy + nR * rh, 0.1);
  pg.rect(GX, gy, X1 - GX, nR * rh, { stroke: true, lw: 0.3 });
  const hpos = h => { const c = Math.min(1800, Math.max(0, h));
    const pos = c >= 1000 ? (1800 - c) / 100 : c >= 500 ? 8 + (1000 - c) / 500 : c >= 100 ? 9 + (500 - c) / 100 : 13 + (100 - c) / 200;
    return gy + (pos + 0.5) * rh; };
  const RED = '0.78 0.06 0.06 rg', REDS = '0.78 0.06 0.06 RG';
  const trace = (key, stroke, fillc, up) => {
    const hp = [];
    r.rows.forEach((rw, j) => { const h = rw[key]; if (!rw.start && Number.isFinite(h)) hp.push([GX + (j + 0.5) * cw, hpos(h), h, false]); });
    for (let k = 1; k < hp.length; k++) pg.line(hp[k - 1][0], hp[k - 1][1], hp[k][0], hp[k][1], 0.6, stroke);
    hp.forEach(q => { pg.rect(q[0] - 0.7, q[1] - 0.7, 1.4, 1.4, { fill: fillc }); if (!q[3]) pg.text(I(q[2]), q[0], q[1] + (up ? -1.2 : 2.6), 5, { align: 'c', col: stroke === '0 G' ? '0 g' : RED }); });
  };
  trace('h', '0 G', rgb('#000000'), false);
  trace('m', REDS, rgb('#c71010'), true);
  pg.text('Hрел — висота рельєфу', X0, 91, 6.5);
  pg.text('HмБ — мінімально безпечна висота', X0, 95, 6.5, { col: RED });
  const ty = gy + nR * rh + 3, hh = 7.5, rhh = 5;
  cell(pg, X0, ty, GX - X0, hh, 'Контрольні рубежі', { bold: true, align: 'l' });
  r.rows.forEach((rw, j) => cell(pg, GX + j * cw, ty, cw, hh, rw.start ? 'Запуск' : rw.name, { bold: true, size: 6 }));
  cell(pg, GX + r.rows.length * cw, ty, cw, hh, 'сума', { bold: true, size: 6 });
  const defs = [
    ['S по етапах (км)', true, rw => rw.start ? '' : rw.s == null ? '—' : nf(rw.s), nf(r.tot.S)],
    ['T по етапах (хв:с)', true, rw => rw.start ? '' : hms(rw.t, false), hms(r.tot.flightT, true)],
    ['Швидкість за приладами V пр (км/год)', true, rw => rw.start || rw.s == null ? '' : nf(p.v), ''],
    ['Q, кг/год', true, rw => rw.start ? '' : nf(rw.s == null ? p.qTo : p.q), ''],
    ['Витрата палива по ділянках (кг)', true, rw => rw.start ? '' : I(rw.kg), I(r.tot.burnKg)],
    ['Витрата палива по ділянках (л)', true, rw => rw.start ? '' : I(rw.l), I(r.tot.burnL)],
    ['S, км (загальна)', false, rw => rw.start ? '' : rw.cumS == null ? '—' : nf(rw.cumS), ''],
    ['T, (год:хв:с) (загальний)', false, rw => rw.start ? '' : rw.cumT == null ? '—' : hms(rw.cumT, true), ''],
    ['Витрати палива (кг)', false, rw => rw.start ? '' : I(rw.cumKg), ''],
    ['Витрати палива (л)', false, rw => rw.start ? '' : I(rw.cumL), ''],
    ['Залишок палива (кг)', false, rw => I(rw.remKg), ''],
    ['Залишок палива (л)', false, rw => I(rw.remL), ''],
    ['Польотна вага вертольоту, кг', false, rw => I(rw.weight), '']
  ];
  defs.forEach((d, i) => {
    const y = ty + hh + i * rhh;
    cell(pg, X0, y, GX - X0, rhh, d[0], { align: 'l', size: 6.3 });
    r.rows.forEach((rw, j) => cell(pg, GX + j * cw, y, cw, rhh, d[2](rw), { bold: d[1], size: 6.5 }));
    cell(pg, GX + r.rows.length * cw, y, cw, rhh, d[3], { bold: true, size: 6.5 });
  });
  pg.line(X0, ty + hh + 6 * rhh, X1, ty + hh + 6 * rhh, 0.5);
  pg.rect(X0, ty, X1 - X0, hh + defs.length * rhh, { stroke: true, lw: 0.4 });
  const dens = r.kgPerL.toFixed(3).replace('.', ',');
  pg.text('Щільність палива ' + dens + ' кг/л. Q зліт ' + nf(p.qTo) + ' кг/год, час зльоту ' + nf(p.tTo) + ' хв. Витрата за маршрутом рахується за Q = ' + nf(p.q) + ' кг/год. Значення округлені до цілих.',
    X0, ty + hh + defs.length * rhh + 5, 6.5);
  if (plan && plan.page) buildPlanPage(pdf, r, p, meta, plan);
  if (plan && plan.memo) buildMemoPage(pdf);
  return { bytes: pdf.build(), missing: pdf.missing() };
}

function buildMocPdf(fb, a, n, p, meta) {
  const pdf = createPdf(fb, 'Розрахунок мінімальної безпечної висоти');
  const pg = pdf.addPage(297, 210);
  const X0 = 12, cw = 18.2;
  pg.text('Розрахунок мінімальної безпечної висоти', X0, 16, 14, { bold: true });
  const hdr = [meta.date, meta.type, meta.route].filter(Boolean).join('  ·  ');
  if (hdr) pg.text(hdr, 285, 16, 8.5, { align: 'r' });
  let cs = 8.5;
  const cond = 'Умови: ' + p.condLabel + '; ' + (p.rules === 'ppp' ? 'ППП' : 'ПВП') + '; МОС = ' + fm(p.moc) + ' м; t0 = ' + fm(p.t0) + ' °C';
  while (pg.tw(cond, cs, false) > 273 && cs > 5) cs -= 0.25;
  pg.text(cond, X0, 23, cs);
  const block = (y, title, res, cols) => {
    const W = cols.length * cw;
    cell(pg, X0, y, W, 6.5, title, { bold: true, size: 9 });
    cell(pg, X0, y + 6.5, W, 6.5, fm(res), { bold: true, size: 9, fill: rgb('#c9daf8') });
    cell(pg, X0, y + 13, W, 7.5, 'Кушпета та Земський', { size: 8.5 });
    cols.forEach((c, i) => {
      cell(pg, X0 + i * cw, y + 20.5, cw, 6.5, c[0], { bold: true, size: 7.5 });
      cell(pg, X0 + i * cw, y + 27, cw, 6.5, fm(c[1]), { size: 7.5, fill: rgb(c[2] === 'in' ? '#e2efd9' : '#d9d9d9') });
    });
    pg.rect(X0, y, W, 33.5, { stroke: true, lw: 0.4 });
  };
  block(32, 'МОСА', a.res, [['МОС', a.moc, 'in'], ['Нрел', a.hrel, 'in'], ['Нпер', a.hper, 'in'], ['ΔНпер', a.dper, 'c'],
    ['ΔНтемп', a.dt, 'c'], ['t0', a.t0, 'in'], ['Нвипр', a.hv, 'c']]);
  block(78, 'МОСН', n.res, [['МОС', n.moc, 'in'], ['Нрел', n.hrel, 'in'], ['Нпер', n.hper, 'in'], ['ΔНпер', n.dper, 'c'],
    ['ΔНтемп', n.dt, 'c'], ['t0', n.t0, 'in'], ['Нвипр', n.hv, 'c'], ['ΔНрел', n.drel, 'c'], ['ELEV', n.elev, 'in'],
    ['ΔНбар', n.dbar, 'c'], ['QNHаер', n.qnha, 'c'], ['QFE', n.qfe, 'in'], ['ΔP', n.dP, 'c'], ['ΔH', n.step, 'in'], ['QNHрай', n.qnhr, 'in']]);
  pg.text('Хід розрахунку', X0, 124, 9, { bold: true });
  [
    'ΔНпер = Нпер − Нрел.   МОСА: Нвипр = Нпер + МОС.',
    'МОСН: Нвипр = Нпер + МОС − ELEV + ΔНбар;  ΔP = ELEV / ΔH;  QNHаер = QFE + ΔP;  ΔНбар = (QNHаер − QNHрай) · ΔH;  ΔНрел = Нрел − ELEV.',
    'ΔНтемп = Нвипр · (15 − t0) / 300 при t0 нижче +15 °C.',
    'МОСА і МОСН = Нвипр + ΔНтемп, округлено вгору до 10 м.'
  ].forEach((s, i) => pg.text(s, X0, 130 + i * 5, 8));
  pg.rect(X0, 154, 4, 3, { fill: rgb('#e2efd9'), stroke: true, lw: 0.15 });
  pg.text('вхідні дані', X0 + 6, 156.4, 7.5);
  pg.rect(X0 + 30, 154, 4, 3, { fill: rgb('#d9d9d9'), stroke: true, lw: 0.15 });
  pg.text('розраховані значення', X0 + 36, 156.4, 7.5);
  return { bytes: pdf.build(), missing: pdf.missing() };
}
/*END PDF*/

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = id => parseFloat(String($(id).value).replace(',', '.').trim());
const parseNum = v => parseFloat(String(v).replace(',', '.').trim());
let lastMoc = null, lastFuel = null;

