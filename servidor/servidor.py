#!/usr/bin/env python3
"""Backend de la invitación del Club Emperadores para un servidor propio (EC2).

La página sigue en GitHub Pages; solo el envío del formulario llega aquí. Por cada registro:
  1) lo guarda en una base SQLite (fuera del repositorio y fuera de la carpeta web),
  2) regenera el Excel con todos los registros, y
  3) manda un correo por Gmail con los datos (con el diseño de la invitación) y el Excel adjunto.
Responde lo mismo que backend/Code.gs, así que en la página solo cambia `endpoint`.

Uso:  servidor.py            arranca el servicio
      servidor.py excel      escribe el Excel y dice dónde quedó
      servidor.py reiniciar  borra TODOS los registros (las sorpresas vuelven a empezar)
      servidor.py correo     manda un correo de prueba
Configuración por variables de entorno: ver emperadores.env.ejemplo.  Instalación: ver LEEME.md.
"""
import html, hmac, json, os, re, smtplib, sqlite3, sys, threading
from datetime import datetime
from email.message import EmailMessage
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

E = os.environ.get
DATOS = E('EMP_DATOS', '/var/lib/emperadores')
PUERTO = int(E('EMP_PUERTO', '8003'))
ORIGENES = [o.strip() for o in E('EMP_ORIGENES', 'https://juannjos24.github.io').split(',') if o.strip()]
SORPRESAS = int(E('EMP_SORPRESAS', '20'))
PRECIO, PLATAFORMA, PLATAFORMA_CUENTA, SEGURO = (int(E(k, d)) for k, d in
    (('EMP_PRECIO', '120'), ('EMP_PLATAFORMA', '30'), ('EMP_PLATAFORMA_CON_CUENTA', '15'), ('EMP_SEGURO', '60')))
PAGO_LIMITE = E('EMP_PAGO_LIMITE', '31 de enero')
ABRE = E('EMP_ABRE', '')                      # opcional: '2027-01-01T12:00:00-06:00'
LLAVE = E('EMP_LLAVE', '')                    # llave del modo revisión: con ella sí se registra antes de ABRE
GMAIL_USUARIO, GMAIL_CLAVE = E('EMP_GMAIL_USUARIO', ''), E('EMP_GMAIL_CLAVE', '').replace(' ', '')
CORREO_PARA = E('EMP_CORREO_PARA', '') or GMAIL_USUARIO          # varios separados por coma
COPIA_AL_INSCRITO = E('EMP_COPIA_AL_INSCRITO', '0') == '1'
CLAVE_ADMIN = E('EMP_CLAVE_ADMIN', '')         # para bajar el Excel desde el navegador
ZONA = ZoneInfo('America/Mexico_City')
YA = 'Ya la pidió con otro club o con Sociedad de Jóvenes'      # idéntico al texto de app.js

COLUMNAS = [  # (columna en la base, encabezado en el Excel)
    ('folio', 'Folio'), ('fecha', 'Fecha'), ('tipo', 'Tipo'), ('nombre', 'Nombre'), ('apellidos', 'Apellidos'), ('sexo', 'Sexo'),
    ('edad', 'Edad'), ('nacimiento', 'Nacimiento'), ('menor', 'Menor de edad'), ('telefono', 'Teléfono'), ('correo', 'Correo'),
    ('clubVirtual', 'Cuenta en Club Virtual'), ('alergias', 'Alergias'), ('responsable', 'Responsable'),
    ('responsableTelefono', 'Tel. responsable'), ('playera', 'Playera GYD'), ('corte', 'Corte'), ('talla', 'Talla'), ('medidas', 'Medidas'),
    ('plataforma', 'Plataforma $'), ('seguro', 'Seguro $'), ('costoPlayera', 'Playera $'), ('total', 'Total a pagar'),
    ('sorpresa', 'Sorpresa'), ('invitacion', 'Invitación'),
]
CAMPOS = [c for c, _ in COLUMNAS]
candado = threading.Lock()


def base():
    os.makedirs(DATOS, exist_ok=True)
    db = sqlite3.connect(os.path.join(DATOS, 'registros.db'))
    db.row_factory = sqlite3.Row
    db.execute('CREATE TABLE IF NOT EXISTS registros (%s)' % ', '.join(
        'folio INTEGER PRIMARY KEY' if c == 'folio' else '"%s"' % c for c in CAMPOS))
    return db


def total(db):
    return db.execute('SELECT COUNT(*) FROM registros').fetchone()[0]


def limpiar(d):
    """Valida y recorta lo que mandó la página. Devuelve (registro, error)."""
    def t(k, n=120):
        v = re.sub(r'[\x00-\x1f<>]', ' ', str(d.get(k) or '')).strip()[:n]
        return "'" + v if v and v[0] in '=+-@' else v              # que Excel no lo tome como fórmula
    tel = lambda k: re.sub(r'\D', '', str(d.get(k) or ''))[-10:]
    try: edad = int(d.get('edad'))
    except (TypeError, ValueError): edad = 0
    r = {'tipo': t('tipo', 20), 'nombre': t('nombre', 60), 'apellidos': t('apellidos', 80), 'sexo': t('sexo', 10), 'edad': edad,
         'nacimiento': d.get('nacimiento') if re.fullmatch(r'\d{2}/\d{2}/\d{4}', str(d.get('nacimiento') or '')) else '',
         'menor': 'Sí' if edad < 18 else 'No', 'telefono': tel('telefono'), 'correo': t('correo').lower(),
         'clubVirtual': 'Sí' if d.get('clubVirtual') == 'Sí' else 'No', 'alergias': t('alergias', 200) or 'Ninguna',
         'responsable': t('responsable'), 'responsableTelefono': tel('responsableTelefono'),
         'playera': YA if d.get('playera') == YA else 'Pedir con el club',
         'corte': t('corte', 20), 'talla': t('talla', 6), 'medidas': t('medidas', 20), 'invitacion': t('invitacion', 40)}
    if not r['nombre'] or not r['apellidos'] or not 5 <= edad <= 99 or len(r['telefono']) < 10:
        return None, 'Faltan datos obligatorios.'
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]{2,}', r['correo']):
        return None, 'Escribe un correo válido.'
    if edad < 18 and (not r['responsable'] or len(r['responsableTelefono']) < 10):
        return None, 'Faltan los datos del responsable.'
    if r['playera'] == YA: r['corte'] = r['talla'] = r['medidas'] = ''
    # El costo se calcula aquí: no se confía en lo que mande la página
    r['plataforma'] = PLATAFORMA_CUENTA if r['clubVirtual'] == 'Sí' else PLATAFORMA
    r['seguro'], r['costoPlayera'] = SEGURO, (0 if r['playera'] == YA else PRECIO)
    r['total'] = r['plataforma'] + r['seguro'] + r['costoPlayera']
    return r, ''


def registrar(d):
    con_llave = bool(LLAVE) and hmac.compare_digest(str(d.get('llave') or '').encode(), LLAVE.encode())
    if ABRE and datetime.now(ZONA) < datetime.fromisoformat(ABRE) and not con_llave:
        return {'ok': False, 'mensaje': 'El registro todavía no abre. Espéralo muy pronto.'}
    if d.get('sitio'): return {'ok': True}                      # campo trampa: lo llenó un bot
    r, error = limpiar(d)
    if error: return {'ok': False, 'mensaje': error}
    clave = lambda x: (re.sub(r'\s+', ' ', (x['nombre'] + ' ' + x['apellidos']).lower()).strip(), x['telefono'])
    with candado:                                               # uno a la vez: el folio decide la sorpresa
        db = base()
        try:
            n = total(db)
            for f in db.execute('SELECT folio, nombre, apellidos, telefono FROM registros'):
                if clave(f) == clave(r):                        # mismo nombre y teléfono: no se duplica ni gasta otra sorpresa
                    return {'ok': True, 'duplicado': True, 'folio': f['folio'], 'sorpresa': f['folio'] <= SORPRESAS,
                            'sorpresasRestantes': max(0, SORPRESAS - n)}
            r['folio'] = (db.execute('SELECT MAX(folio) FROM registros').fetchone()[0] or 0) + 1
            r['sorpresa'] = 'Sí' if r['folio'] <= SORPRESAS else 'No'
            r['fecha'] = datetime.now(ZONA).strftime('%d/%m/%Y %H:%M')
            db.execute('INSERT INTO registros (%s) VALUES (%s)' % (', '.join('"%s"' % c for c in CAMPOS), ', '.join('?' * len(CAMPOS))),
                       [r[c] for c in CAMPOS])
            db.commit()
        finally: db.close()
    threading.Thread(target=avisar, args=(r,), daemon=True).start()   # el correo no retrasa la respuesta
    return {'ok': True, 'folio': r['folio'], 'sorpresa': r['sorpresa'] == 'Sí', 'sorpresasRestantes': max(0, SORPRESAS - r['folio'])}


def excel():
    """Escribe el Excel completo (hojas Registros y Resumen) y devuelve su ruta."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    db = base()
    filas = [dict(f) for f in db.execute('SELECT * FROM registros ORDER BY folio')]
    db.close()
    wb = Workbook(); h = wb.active; h.title = 'Registros'
    h.append([e for _, e in COLUMNAS])
    for f in filas: h.append([f[c] for c in CAMPOS])
    for c in h[1]: c.font = Font(bold=True, color='F6E2A4'); c.fill = PatternFill('solid', fgColor='1B1638')
    h.freeze_panes = 'A2'
    for i, (c, e) in enumerate(COLUMNAS, 1):
        h.column_dimensions[h.cell(1, i).column_letter].width = min(40, max(len(e), *(len(str(f[c])) for f in filas), 6) + 2)
    piden = [f for f in filas if f['playera'] != YA]
    tallas = {}
    for f in piden: tallas[f['corte'] + ' · ' + f['talla']] = tallas.get(f['corte'] + ' · ' + f['talla'], 0) + 1
    s = wb.create_sheet('Resumen')
    for fila in [('Club de Guías Mayores Emperadores · Registro', ''), ('Actualizado', datetime.now(ZONA).strftime('%d/%m/%Y %H:%M')), ('', ''),
                 ('Total de registros', len(filas)), ('Inscripciones', sum(f['tipo'] == 'Inscripción' for f in filas)),
                 ('Reinscripciones', sum(f['tipo'] == 'Reinscripción' for f in filas)), ('Menores de edad', sum(f['menor'] == 'Sí' for f in filas)),
                 ('Con cuenta en Club Virtual', sum(f['clubVirtual'] == 'Sí' for f in filas)),
                 ('Sorpresas entregadas', min(len(filas), SORPRESAS)), ('Sorpresas restantes', max(0, SORPRESAS - len(filas))), ('', ''),
                 ('Playeras que pide el club', len(piden)), ('Total a cobrar (todas las cuotas)', sum(f['total'] for f in filas)), ('', ''),
                 ('PEDIDO POR TALLA', 'Piezas')] + sorted(tallas.items()):
        s.append(fila)
    s['A1'].font = Font(bold=True, size=14); s.column_dimensions['A'].width = 44; s.column_dimensions['B'].width = 20
    ruta = os.path.join(DATOS, 'Registro Emperadores.xlsx')
    wb.save(ruta)
    return ruta


def cuerpo_correo(r, inscrito=False):
    """El correo con el aspecto de la invitación: púrpura, oro y pergamino.
    inscrito=True es la confirmación para quien se registró (sin datos de nadie más)."""
    x = lambda v: html.escape(str(v))
    filas = [('Registro', r['tipo']), ('Nombre', r['nombre'] + ' ' + r['apellidos']), ('Sexo y edad', '%s, %s años' % (r['sexo'], r['edad'])),
             ('Nacimiento', r['nacimiento'] or '—'), ('Teléfono', r['telefono']), ('Correo', r['correo']),
             ('Cuenta en Club Virtual', r['clubVirtual']), ('Alergias', r['alergias'])]
    if r['responsable']: filas.append(('Responsable', r['responsable'] + ' · ' + r['responsableTelefono']))
    filas.append(('Playera', '%s talla %s (%s)' % (r['corte'], r['talla'], r['medidas']) if r['talla'] else r['playera']))
    costos = [('Plataforma' + (' (ya tiene cuenta)' if r['clubVirtual'] == 'Sí' else ''), r['plataforma']), ('Seguro', r['seguro'])]
    if r['costoPlayera']: costos.append(('Playera Global Youth Day', r['costoPlayera']))
    td = 'padding:9px 0;border-bottom:1px solid #d9c79a;font-family:Georgia,serif;font-size:15px;'
    tabla = lambda pares, der='': ''.join(
        '<tr><td style="%scolor:#7a6238;font-size:12px;letter-spacing:1px;text-transform:uppercase;font-family:Arial,sans-serif">%s</td>'
        '<td style="%scolor:#2b1d0e;font-weight:bold;text-align:right">%s%s</td></tr>' % (td, x(k), td, der, x(v)) for k, v in pares)
    texto = '\n'.join('%s: %s' % p for p in filas + [(k, '$%s' % v) for k, v in costos] + [('TOTAL A PAGAR', '$%s MXN, antes del %s' % (r['total'], PAGO_LIMITE))])
    gano = r['sorpresa'] == 'Sí'
    if inscrito:
        sub = 'Tu registro quedó sellado · folio #%s' % r['folio']
        titulo = x('¡Bienvenid%s, %s!' % ('a' if r['sexo'] == 'Mujer' else 'o', r['nombre'].split(' ')[0]))
        mensaje = ('¡Ganaste una de las %s sorpresas! Recíbela el 23 de enero en la iniciación. ' % SORPRESAS if gano else '') + \
                  'Estos son los datos que registraste. Si algo está mal, responde a este correo.'
        nota = '<p style="margin:12px 0 4px;color:#2b1d0e;font-family:Georgia,serif;font-size:15px;line-height:1.5">%s</p>' % x(mensaje)
        saludo = '%s\n%s\n\n' % ('¡Bienvenid%s a Emperadores!' % ('a' if r['sexo'] == 'Mujer' else 'o'), mensaje)
    else:
        sub, titulo, nota, saludo = 'Registro #%s%s' % (r['folio'], ' · con sorpresa' if gano else ''), x(r['nombre'] + ' ' + r['apellidos']), '', ''
    cuerpo = '''<div style="margin:0;padding:24px 12px;background:#1b1638">
<table role="presentation" align="center" width="100%%" style="max-width:560px;border-collapse:collapse">
<tr><td style="padding:8px 0 18px;text-align:center;font-family:Georgia,serif">
  <div style="color:#d4af5a;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-family:Arial,sans-serif">Club de Guías Mayores · Portales</div>
  <div style="color:#f6e2a4;font-size:34px;letter-spacing:4px;text-transform:uppercase">Emperadores</div>
  <div style="color:#c2b5cb;font-size:14px">%s</div></td></tr>
<tr><td style="background:#efe2c0;border-top:6px solid #a47a2c;border-bottom:6px solid #a47a2c;padding:22px 24px">
  <div style="color:#8e1f2c;font-family:Georgia,serif;font-size:22px;letter-spacing:2px;text-transform:uppercase;border-bottom:2px solid #8e1f2c;padding-bottom:8px">%s</div>%s
  <table role="presentation" width="100%%" style="border-collapse:collapse">%s</table>
  <div style="margin-top:20px;color:#8e1f2c;font-family:Arial,sans-serif;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Cuota de inscripción</div>
  <table role="presentation" width="100%%" style="border-collapse:collapse">%s</table>
  <table role="presentation" width="100%%" style="border-collapse:collapse;margin-top:10px;background:#1b1638"><tr>
    <td style="padding:12px 14px;color:#f3ecdc;font-family:Arial,sans-serif;font-size:13px">Total a pagar<br><span style="color:#c2b5cb;font-size:12px">antes del %s</span></td>
    <td style="padding:12px 14px;color:#f6e2a4;font-family:Georgia,serif;font-size:26px;font-weight:bold;text-align:right">$%s MXN</td></tr></table>
</td></tr>
<tr><td style="padding:16px 0;text-align:center;color:#c2b5cb;font-family:Georgia,serif;font-style:italic;font-size:14px">El poder, el honor y la gloria se conquistan juntos.</td></tr>
</table></div>''' % (sub, titulo, nota, tabla(filas), tabla(costos, '$'), x(PAGO_LIMITE), r['total'])
    return (saludo + texto if inscrito else texto), cuerpo


def mensaje(r, para, inscrito=False):
    texto, cuerpo = cuerpo_correo(r, inscrito)
    m = EmailMessage()
    m['Subject'] = ('Tu registro en el Club Emperadores · folio #%s' % r['folio']) if inscrito \
        else 'Registro #%s · %s %s · Emperadores' % (r['folio'], r['nombre'], r['apellidos'])
    m['From'] = 'Club Emperadores <%s>' % GMAIL_USUARIO
    m['To'] = para
    if inscrito: m['Reply-To'] = CORREO_PARA
    m.set_content(texto); m.add_alternative(cuerpo, subtype='html')
    return m, cuerpo


def avisar(r):
    """Correo a la directiva (con el Excel completo) y, si está activado, confirmación a quien se inscribió (sin Excel)."""
    try:
        m, cuerpo = mensaje(r, CORREO_PARA)
        with candado: ruta = excel()
        with open(ruta, 'rb') as f:
            m.add_attachment(f.read(), maintype='application', subtype='vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                             filename='Registro Emperadores.xlsx')
        envios = [m] + ([mensaje(r, r['correo'], True)[0]] if COPIA_AL_INSCRITO else [])
        if not (GMAIL_USUARIO and GMAIL_CLAVE):                 # sin Gmail configurado: deja el correo en un archivo para revisarlo
            with open(os.path.join(DATOS, 'ultimo-correo.html'), 'w', encoding='utf8') as f: f.write(cuerpo)
            return print('Gmail sin configurar: el registro #%s se guardó, el correo no se envió.' % r['folio'], flush=True)
        with smtplib.SMTP_SSL('smtp.gmail.com', 465, timeout=30) as s:
            s.login(GMAIL_USUARIO, GMAIL_CLAVE)
            for e in envios: s.send_message(e)
        print('Correo enviado: registro #%s (%s mensaje%s)' % (r['folio'], len(envios), 's' if len(envios) > 1 else ''), flush=True)
    except Exception as err:                                    # el registro ya quedó guardado
        print('No se pudo enviar el correo del registro #%s: %r' % (r.get('folio'), err), flush=True)


class Peticion(BaseHTTPRequestHandler):
    server_version = 'Emperadores'
    def responder(self, obj, estado=200):
        datos = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(estado)
        origen = self.headers.get('Origin', '')
        if origen in ORIGENES: self.send_header('Access-Control-Allow-Origin', origen); self.send_header('Vary', 'Origin')
        self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Content-Length', str(len(datos)))
        self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(datos)

    def do_OPTIONS(self):
        self.send_response(204)
        if self.headers.get('Origin', '') in ORIGENES:
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin']); self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST')
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        if u.path.endswith('/excel'):                           # …/excel?clave=…  solo para la directiva
            clave = parse_qs(u.query).get('clave', [''])[0]
            if not CLAVE_ADMIN or not hmac.compare_digest(clave, CLAVE_ADMIN): return self.responder({'ok': False}, 403)
            with candado: ruta = excel()
            with open(ruta, 'rb') as f: datos = f.read()
            self.send_response(200)
            self.send_header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            self.send_header('Content-Disposition', 'attachment; filename="Registro Emperadores.xlsx"')
            self.send_header('Content-Length', str(len(datos))); self.send_header('Cache-Control', 'no-store'); self.end_headers()
            return self.wfile.write(datos)
        db = base(); n = total(db); db.close()
        self.responder({'ok': True, 'total': n, 'sorpresasRestantes': max(0, SORPRESAS - n)})

    def do_POST(self):
        try:
            largo = int(self.headers.get('Content-Length') or 0)
            if not 0 < largo <= 20000: raise ValueError
            d = json.loads(self.rfile.read(largo))
            if not isinstance(d, dict): raise ValueError
        except (ValueError, UnicodeDecodeError):
            return self.responder({'ok': False, 'mensaje': 'Datos inválidos.'}, 400)
        self.responder(registrar(d))

    def log_message(self, *a): pass                             # sin datos personales en la bitácora


if __name__ == '__main__':
    orden = sys.argv[1] if len(sys.argv) > 1 else ''
    if orden == 'excel': print(excel())
    elif orden == 'reiniciar':
        db = base(); n = total(db)
        if input('Se van a borrar %s registros y las sorpresas vuelven a %s. Escribe BORRAR para continuar: ' % (n, SORPRESAS)) == 'BORRAR':
            db.execute('DELETE FROM registros'); db.commit(); print('Listo: 0 registros.')
        else: print('No se borró nada.')
    elif orden == 'correo':
        r, _ = limpiar({'tipo': 'Inscripción', 'nombre': 'Prueba', 'apellidos': 'De Correo', 'sexo': 'Hombre', 'edad': 25, 'nacimiento': '15/05/2001',
                        'telefono': '5500000000', 'correo': GMAIL_USUARIO or 'prueba@ejemplo.com', 'playera': 'Pedir con el club',
                        'corte': 'Caballero', 'talla': 'M', 'medidas': '53 × 74 cm'})
        r.update(folio=0, sorpresa='No', fecha=''); avisar(r)
    else:
        print('Emperadores escuchando en 127.0.0.1:%s · datos en %s · Gmail %s' % (PUERTO, DATOS, 'configurado' if GMAIL_CLAVE else 'SIN configurar'), flush=True)
        ThreadingHTTPServer(('127.0.0.1', PUERTO), Peticion).serve_forever()
