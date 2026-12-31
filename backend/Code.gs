/* ============================================================
   Code.gs — Backend de la invitación del Club Emperadores (Google Apps Script).
   GitHub Pages no ejecuta código de servidor; este script vive en tu cuenta de Google.

   Por cada registro:
     1) lo guarda en la hoja de cálculo (hojas Registros, Playeras y Resumen), y
     2) manda un correo con los datos y el Excel (.xlsx) completo adjunto.
   Así quedan dos copias: la hoja en Drive y el Excel en tu correo.

   Instalación (una sola vez): ver README.md → "Conectar el backend".
   ============================================================ */
const CFG = {
  EMAIL: '',              // a quién avisar. Vacío = el dueño de la hoja. Varios: 'a@x.com,b@x.com'
  SORPRESAS: 20,          // primeros N registros con sorpresa
  PRECIO: 120,            // precio de la playera (MXN)
  PLATAFORMA: 30,         // registro en la plataforma (Club Virtual)
  PLATAFORMA_CON_CUENTA: 15,   // si ya tiene cuenta en Club Virtual
  SEGURO: 60,             // seguro
  PAGO_LIMITE: '31 de enero',
  ADJUNTAR_EXCEL: true,   // adjuntar el .xlsx completo en cada correo
  ABRE: '',               // opcional: no aceptar registros antes de esta fecha, ej. '2027-01-09T16:00:00-06:00'
};

const H_REG = ['Folio', 'Fecha', 'Tipo', 'Nombre', 'Apellidos', 'Sexo', 'Edad', 'Menor de edad', 'Teléfono', 'Alergias',
  'Responsable', 'Tel. responsable', 'Playera GYD', 'Corte', 'Talla', 'Medidas', 'Sorpresa', 'Invitación', 'Correo', 'Nacimiento', 'Club Virtual', 'Plataforma', 'Seguro', 'Playera $', 'Total a pagar'];
const H_PLA = ['Folio', 'Nombre completo', 'Teléfono', 'Estatus', 'Corte', 'Talla', 'Monto a pagar', 'Pagado', 'Saldo', 'Entregada', 'Notas'];
const YA = 'Ya la pidió con otro club o con Sociedad de Jóvenes';   // debe ser idéntico al texto que manda app.js

/* ---------- Ejecutar UNA vez desde el editor: crea las hojas y pide los permisos ---------- */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  DriveApp.getFileById(ss.getId());   // pide el permiso de Drive que necesita la exportación a Excel
  hoja_(ss, 'Registros', H_REG);
  const p = hoja_(ss, 'Playeras', H_PLA);
  p.getRange('H2:H500').setBackground('#fff9db'); p.getRange('J2:K500').setBackground('#fff9db');
  p.getRange('J2:J500').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Sí', 'No'], true).build());
  hoja_(ss, 'Resumen', null);
  const c = hoja_(ss, 'Cómo usar', null);
  c.getRange(1, 1, 7, 1).setValues([
    ['Cómo usar este libro'],
    ['1. «Registros» se llena sola con cada registro de la invitación. No borres ni reordenes filas.'],
    ['2. «Playeras» es el concentrado: quién ya la pidió con otro club o con la Sociedad de Jóvenes y quién la pide con el club.'],
    ['3. En «Playeras» llena solo las celdas amarillas: Pagado, Entregada y Notas.'],
    ['4. «Resumen» se recalcula solo con cada registro y cada vez que editas «Playeras».'],
    ['5. Cada registro manda un correo con este libro adjunto en Excel: es tu respaldo.'],
    ['6. Menú «Emperadores» → «Actualizar resumen» para recalcular a mano.'],
  ]);
  c.getRange('A1').setFontWeight('bold').setFontSize(14); c.setColumnWidth(1, 760);
  const def = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0) ss.deleteSheet(def);
  actualizarResumen();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Emperadores')
    .addItem('Actualizar resumen', 'actualizarResumen')
    .addSeparator()
    .addItem('Enviar un registro de prueba', 'registroDePrueba')
    .addItem('Borrar todos los registros (reinicia las sorpresas)', 'reiniciar')
    .addToUi();
}
function onEdit(e) {
  if (e && e.range.getSheet().getName() === 'Playeras') actualizarResumen();
}

/* ---------- Pruebas (menú «Emperadores» de la hoja, o desde el editor) ---------- */
/** Simula un registro completo: lo guarda en la hoja y manda el correo con el Excel, igual que la página. */
function registroDePrueba() {
  const n = total_() + 1;
  const r = JSON.parse(doPost({ postData: { contents: JSON.stringify({
    tipo: 'Inscripción', nombre: 'Prueba ' + n, apellidos: 'Borrar', sexo: 'Hombre', edad: 25, nacimiento: '15/05/2001',
    telefono: '55000000' + ('0' + (n % 100)).slice(-2), correo: 'prueba' + n + '@ejemplo.com', clubVirtual: 'No', alergias: 'Ninguna',
    playera: 'Pedir con el club', corte: 'Caballero', talla: 'M', medidas: '53 × 74 cm', invitacion: 'PRUEBA' }) } }).getContent());
  const msg = r.ok ? 'Registro de prueba #' + r.folio + (r.sorpresa ? ' (con sorpresa)' : ' (sin sorpresa)') + '. Revisa la hoja «Registros» y tu correo.' : 'No se pudo: ' + r.mensaje;
  try { SpreadsheetApp.getUi().alert(msg); } catch (err) { console.log(msg); }
}
/** Borra TODOS los registros (hojas Registros y Playeras). El contador de sorpresas vuelve a empezar. */
function reiniciar() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Borrar todos los registros', 'Se borran todas las filas de «Registros» y «Playeras» y las sorpresas vuelven a ' + CFG.SORPRESAS
    + '. No se puede deshacer. Úsalo solo para limpiar las pruebas antes de abrir el registro.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ['Registros', 'Playeras'].forEach((n) => { const h = ss.getSheetByName(n); if (h && h.getLastRow() > 1) h.deleteRows(2, h.getLastRow() - 1); });
  actualizarResumen();
  ui.alert('Listo. Para volver a registrarte desde el mismo celular, abre la invitación con ?nuevo=1 al final de la dirección.');
}

/* ---------- GET: cuántas sorpresas quedan ---------- */
function doGet() {
  const n = total_();
  return json_({ ok: true, total: n, sorpresasRestantes: Math.max(0, CFG.SORPRESAS - n) });
}

/* ---------- POST: un registro ---------- */
function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, mensaje: 'Datos inválidos.' }); }
  if (CFG.ABRE && new Date() < new Date(CFG.ABRE)) return json_({ ok: false, mensaje: 'El registro todavía no abre. Espéralo muy pronto.' });
  if (d.sitio) return json_({ ok: true });                       // campo trampa: lo llenó un bot
  const t = (v, n) => String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").trim().slice(0, n || 120);
  const tel = (v) => String(v || '').replace(/\D/g, '').slice(-10);
  const edad = parseInt(d.edad, 10);
  const r = { tipo: t(d.tipo, 20), nombre: t(d.nombre, 60), apellidos: t(d.apellidos, 80), sexo: t(d.sexo, 10), edad: edad,
    telefono: tel(d.telefono), correo: t(d.correo, 120).toLowerCase(), nacimiento: /^\d{2}\/\d{2}\/\d{4}$/.test(d.nacimiento) ? d.nacimiento : '', clubVirtual: d.clubVirtual === 'Sí' ? 'Sí' : 'No', alergias: t(d.alergias, 200), responsable: t(d.responsable), responsableTelefono: tel(d.responsableTelefono),
    playera: d.playera === YA ? YA : 'Pedir con el club', corte: t(d.corte, 20), talla: t(d.talla, 6), medidas: t(d.medidas, 20), invitacion: t(d.invitacion, 40) };
  if (!r.nombre || !r.apellidos || !(edad >= 5 && edad <= 99) || r.telefono.length < 10) return json_({ ok: false, mensaje: 'Faltan datos obligatorios.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.correo)) return json_({ ok: false, mensaje: 'Escribe un correo válido.' });
  if (edad < 18 && (!r.responsable || r.responsableTelefono.length < 10)) return json_({ ok: false, mensaje: 'Faltan los datos del responsable.' });
  if (r.playera === YA) { r.corte = r.talla = r.medidas = ''; }
  // El costo se calcula aquí (no se confía en lo que mande la página)
  r.plataforma = r.clubVirtual === 'Sí' ? CFG.PLATAFORMA_CON_CUENTA : CFG.PLATAFORMA;
  r.seguro = CFG.SEGURO; r.costoPlayera = r.playera === YA ? 0 : CFG.PRECIO;
  r.total = r.plataforma + r.seguro + r.costoPlayera;

  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (err) { return json_({ ok: false, mensaje: 'Hay muchos registros a la vez. Intenta de nuevo en un momento.' }); }
  let folio, sorpresa;
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const reg = hoja_(ss, 'Registros', H_REG), pla = hoja_(ss, 'Playeras', H_PLA);
    const n = reg.getLastRow() - 1;
    // Mismo nombre y teléfono = ya estaba: no se duplica ni gasta otra sorpresa
    if (n > 0) {
      const clave = (a, b, c) => (a + ' ' + b).toLowerCase().replace(/\s+/g, ' ').trim() + '|' + String(c).replace(/\D/g, '').slice(-10);
      const filas = reg.getRange(2, 1, n, 9).getValues();
      const ya = filas.find((f) => clave(f[3], f[4], f[8]) === clave(r.nombre, r.apellidos, r.telefono));
      if (ya) return json_({ ok: true, duplicado: true, folio: ya[0], sorpresa: ya[0] <= CFG.SORPRESAS, sorpresasRestantes: Math.max(0, CFG.SORPRESAS - n) });
    }
    folio = n + 1; sorpresa = folio <= CFG.SORPRESAS;
    const pide = r.playera !== YA;
    reg.appendRow([folio, new Date(), r.tipo, r.nombre, r.apellidos, r.sexo, r.edad, edad < 18 ? 'Sí' : 'No', "'" + r.telefono, r.alergias,
      r.responsable, r.responsableTelefono ? "'" + r.responsableTelefono : '', r.playera, r.corte, r.talla, r.medidas, sorpresa ? 'Sí' : 'No', r.invitacion, r.correo, r.nacimiento ? "'" + r.nacimiento : '', r.clubVirtual, r.plataforma, r.seguro, r.costoPlayera, r.total]);
    const fila = pla.getLastRow() + 1;
    pla.appendRow([folio, r.nombre + ' ' + r.apellidos, "'" + r.telefono, r.playera, r.corte, r.talla, pide ? CFG.PRECIO : 0, pide ? 0 : '', '', '', '']);
    if (pide) pla.getRange(fila, 9).setFormula('=G' + fila + '-H' + fila);
    actualizarResumen();
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }

  try { correo_(r, folio, sorpresa); } catch (err) { console.error('No se pudo enviar el correo: ' + err); }   // la hoja ya lo guardó
  return json_({ ok: true, folio: folio, sorpresa: sorpresa, sorpresasRestantes: Math.max(0, CFG.SORPRESAS - folio) });
}

/* ---------- Resumen (se escribe con valores, sin fórmulas, para que no dependa del idioma) ---------- */
function actualizarResumen() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const reg = ss.getSheetByName('Registros'), pla = ss.getSheetByName('Playeras'), res = hoja_(ss, 'Resumen', null);
  const R = reg && reg.getLastRow() > 1 ? reg.getRange(2, 1, reg.getLastRow() - 1, H_REG.length).getValues() : [];
  const P = pla && pla.getLastRow() > 1 ? pla.getRange(2, 1, pla.getLastRow() - 1, H_PLA.length).getValues() : [];
  const cuenta = (arr, f) => arr.filter(f).length, num = (v) => Number(v) || 0;
  const pedir = P.filter((p) => p[3] !== YA);
  const cobrar = pedir.reduce((s, p) => s + num(p[6]), 0), pagado = pedir.reduce((s, p) => s + num(p[7]), 0);
  const filas = [
    ['Club de Guías Mayores Emperadores · Registro', ''],
    ['Actualizado', new Date()],
    ['', ''],
    ['REGISTROS', ''],
    ['Total de registros', R.length],
    ['Inscripciones', cuenta(R, (r) => r[2] === 'Inscripción')],
    ['Reinscripciones', cuenta(R, (r) => r[2] === 'Reinscripción')],
    ['Hombres', cuenta(R, (r) => r[5] === 'Hombre')],
    ['Mujeres', cuenta(R, (r) => r[5] === 'Mujer')],
    ['Menores de edad', cuenta(R, (r) => r[7] === 'Sí')],
    ['Con alergias o condición médica', cuenta(R, (r) => r[9] && r[9] !== 'Ninguna')],
    ['Sorpresas entregadas', Math.min(R.length, CFG.SORPRESAS)],
    ['Sorpresas restantes', Math.max(0, CFG.SORPRESAS - R.length)],
    ['', ''],
    ['PLAYERAS GLOBAL YOUTH DAY', ''],
    ['Ya la pidieron con otro club o Sociedad de Jóvenes', P.length - pedir.length],
    ['La piden con el club', pedir.length],
    ['Precio por playera (MXN)', CFG.PRECIO],
    ['Total a cobrar', cobrar],
    ['Pagado', pagado],
    ['Por cobrar', cobrar - pagado],
    ['Playeras entregadas', cuenta(pedir, (p) => p[9] === 'Sí')],
    ['', ''],
    ['PEDIDO POR TALLA (solo las que pide el club)', 'Piezas'],
  ];
  const porTalla = {};
  pedir.forEach((p) => { const k = p[4] + ' · ' + p[5]; porTalla[k] = (porTalla[k] || 0) + 1; });
  Object.keys(porTalla).sort().forEach((k) => filas.push([k, porTalla[k]]));
  res.clearContents();
  res.getRange(1, 1, filas.length, 2).setValues(filas);
  res.getRange('A1').setFontWeight('bold').setFontSize(14);
  [4, 15, 24].forEach((f) => res.getRange(f, 1, 1, 2).setFontWeight('bold').setBackground('#f3e2a9'));
  res.setColumnWidth(1, 330); res.setColumnWidth(2, 170);
}

/* ---------- Correo con el Excel adjunto ---------- */
function correo_(r, folio, sorpresa) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const para = CFG.EMAIL || Session.getEffectiveUser().getEmail();
  const lineas = [
    ['Folio', folio + (sorpresa ? '  (con sorpresa)' : '')], ['Tipo', r.tipo], ['Nombre', r.nombre + ' ' + r.apellidos], ['Sexo', r.sexo], ['Edad', r.edad], ['Nacimiento', r.nacimiento || '—'], ['Cuenta en Club Virtual', r.clubVirtual],
    ['Teléfono', r.telefono], ['Correo', r.correo], ['Alergias', r.alergias],
    ['Responsable', r.responsable ? r.responsable + ' · ' + r.responsableTelefono : '—'],
    ['Playera GYD', r.talla ? r.corte + ' talla ' + r.talla + ' (' + r.medidas + ')' : r.playera],
    ['Plataforma', '$' + r.plataforma + (r.clubVirtual === 'Sí' ? ' (ya tiene cuenta)' : '')], ['Seguro', '$' + r.seguro], ['Playera', '$' + r.costoPlayera],
    ['TOTAL A PAGAR', '$' + r.total + ' MXN, antes del ' + CFG.PAGO_LIMITE],
  ];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const opciones = {
    htmlBody: '<h2 style="font-family:Georgia,serif;color:#8a6a1f">Nuevo registro · Emperadores</h2><table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif">'
      + lineas.map((l) => '<tr><td style="border-bottom:1px solid #eee;color:#666">' + l[0] + '</td><td style="border-bottom:1px solid #eee"><b>' + esc(l[1]) + '</b></td></tr>').join('')
      + '</table><p style="font-family:Arial,sans-serif;font-size:13px"><a href="' + ss.getUrl() + '">Abrir la hoja de cálculo</a></p>',
  };
  if (CFG.ADJUNTAR_EXCEL) {
    try {
      const x = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx',
        { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (x.getResponseCode() === 200) opciones.attachments = [x.getBlob().setName('Registro Emperadores.xlsx')];
    } catch (err) { console.error('No se pudo adjuntar el Excel: ' + err); }
  }
  MailApp.sendEmail(para, 'Registro #' + folio + ' · ' + r.nombre + ' ' + r.apellidos + ' · Emperadores',
    lineas.map((l) => l[0] + ': ' + l[1]).join('\n'), opciones);
}

/* ---------- Utilidades ---------- */
function total_() {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Registros');
  return h ? Math.max(0, h.getLastRow() - 1) : 0;
}
function hoja_(ss, nombre, encabezados) {
  let h = ss.getSheetByName(nombre);
  if (!h) h = ss.insertSheet(nombre);
  if (encabezados && h.getLastRow() === 0) {
    h.getRange(1, 1, 1, encabezados.length).setValues([encabezados]).setFontWeight('bold').setBackground('#1b1638').setFontColor('#f6e2a4');
    h.setFrozenRows(1);
  } else if (encabezados && h.getLastColumn() < encabezados.length) {   // hoja creada con una versión anterior: agrega las columnas nuevas
    h.getRange(1, 1, 1, encabezados.length).setValues([encabezados]).setFontWeight('bold').setBackground('#1b1638').setFontColor('#f6e2a4');
  }
  return h;
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
