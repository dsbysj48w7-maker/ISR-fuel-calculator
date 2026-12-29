/* safe altitude */
const stepRows = rows => '<table class="calc"><tbody>' + rows.map(r => '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td></tr>').join('') + '</tbody></table>';
const errBox = (t, list) => '<div class="errbox"><strong>' + t + '</strong><ul>' + list.map(e => '<li>' + e + '</li>').join('') + '</ul></div>';
const dtRow = a => ['ΔНтемп = Нвипр · (15 − t0) / 300', a.dt > 0 ? '+' + fm(a.dt) + ' м' : '0 м'];

function applyTable() {
  const o = $('cond').selectedOptions[0];
  const rules = document.querySelector('input[name="rules"]:checked').value;
  const ppp = o.dataset.ppp, pvp = o.dataset.pvp, v = rules === 'ppp' ? ppp : pvp;
  $('mocnote').textContent = 'За таблицею: ППП ' + (ppp || '—') + ' м, ПВП ' + (pvp || '—') + ' м.' + (v === '' ? ' Для ПВП значення в цій позиції не задано, введіть МОС вручну.' : '');
  if (v !== '') $('moc').value = v;
}
function renderMoc() {
  const issues = checksMoc(), blk = ids => issues.some(i => i.block && ids.includes(i.id));
  const moc = num('moc'), t0 = num('t0');
  const pa = { moc, t0, hrel: num('a-rel'), hper: num('a-per') };
  const pn = { moc, t0, hrel: num('n-rel'), hper: num('n-per'), elev: num('n-elev'), qfe: num('n-qfe'), qnhr: num('n-qnh'), step: num('n-step') };
  const common = ['moc', 't0'];
  const ea = blk(common.concat(['a-rel', 'a-per'])), en = blk(common.concat(['n-rel', 'n-per', 'n-elev', 'n-qfe', 'n-qnh', 'n-step']));
  paint('moc', issues);
  let a = null, n = null;
  if (ea) $('ra').innerHTML = blockMsg(issues);
  else {
    a = calcMoca(pa);
    $('ra').innerHTML = stepRows([['ΔНпер = Нпер − Нрел', fm(a.dper) + ' м'], ['Нвипр = Нпер + МОС', fm(a.hv) + ' м'], dtRow(a), ['Нвипр + ΔНтемп', fm(a.sum) + ' м']]) +
      '<div class="final"><span>МОСА</span><b>' + fm(a.res) + ' м</b></div><p class="note">Округлено вгору до 10 м.</p>';
  }
  if (en) $('rn').innerHTML = blockMsg(issues);
  else {
    n = calcMocn(pn);
    $('rn').innerHTML = stepRows([['ΔНрел = Нрел − ELEV', fm(n.drel) + ' м'], ['ΔНпер = Нпер − Нрел', fm(n.dper) + ' м'],
      ['ΔP = ELEV / ΔH', fm(n.dP) + ' мм'], ['QNHаер = QFE + ΔP', fm(n.qnha) + ' мм'], ['ΔНбар = (QNHаер − QNHрай) · ΔH', fm(n.dbar) + ' м'],
      ['Нвипр = Нпер + МОС − ELEV + ΔНбар', fm(n.hv) + ' м'], dtRow(n), ['Нвипр + ΔНтемп', fm(n.sum) + ' м']]) +
      '<div class="final"><span>МОСН</span><b>' + fm(n.res) + ' м</b></div><p class="note">Округлено вгору до 10 м.</p>';
  }
  if (a && n) {
    const o = $('cond').selectedOptions[0];
    lastMoc = { a, n, p: { moc, t0, rules: document.querySelector('input[name="rules"]:checked').value, condLabel: o.parentElement.label + ' · ' + o.textContent } };
    $('pdf-moc').disabled = false; $('st-moc').textContent = '';
  } else {
    lastMoc = null; $('pdf-moc').disabled = true; $('st-moc').textContent = 'Введіть коректні дані, щоб зберегти PDF.';
  }
}
$('cond').addEventListener('change', () => { applyTable(); renderMoc(); });
document.querySelectorAll('input[name="rules"]').forEach(r => r.addEventListener('change', () => { applyTable(); renderMoc(); }));
['moc', 't0', 'a-rel', 'a-per', 'n-rel', 'n-per', 'n-elev', 'n-qfe', 'n-qnh', 'n-step'].forEach(id => $(id).addEventListener('input', renderMoc));

