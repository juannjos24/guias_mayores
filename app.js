'use strict';
/* ============================================================
   app.js — Invitación del Club de Guías Mayores Emperadores
   Va por pantallas ("etapas"); cada una reemplaza a la anterior:
   conteo → (al llegar a cero) carta con las sorpresas → registro en 4 pasos → final.
   En la pantalla final se dice si alcanzó sorpresa o no (lo decide el backend por orden de llegada).
   El registro se envía una sola vez por dispositivo. Hay 5 estilos visuales (config.js → estilo).
   Los datos editables están en assets/js/config.js.
   ============================================================ */
const CFG = window.CONFIG, TALLAS = window.TALLAS;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SUAVE = REDUCE ? 'auto' : 'smooth';
const limpio = (s, n = 40) => String(s || '').replace(/[<>]/g, '').trim().slice(0, n);
const digitos = (s) => String(s || '').replace(/\D/g, '');
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } };
const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
document.documentElement.classList.add(REDUCE ? 'quieto' : 'vivo');

/* ---------- Invitado y textos de config ---------- */
const params = new URLSearchParams(location.search);
const INVITADO = limpio(params.get('n') || ($('meta[name="invitado"]') || {}).content);
$$('[data-iglesia]').forEach((el) => { el.textContent = CFG.iglesia; });
$$('[data-sorpresas]').forEach((el) => { el.textContent = CFG.sorpresas; });
$$('[data-precio]').forEach((el) => { el.textContent = CFG.playeraPrecio; });
$$('[data-limite]').forEach((el) => { el.textContent = CFG.playeraFechaLimite; });
$$('[data-pago-limite]').forEach((el) => { el.textContent = CFG.pagoFechaLimite; });
if (INVITADO) {
  $$('[data-nombre-coma]').forEach((el) => { el.textContent = INVITADO + ', '; });
  $$('[data-coma-nombre]').forEach((el) => { el.textContent = ', ' + INVITADO; });
  document.title = `${INVITADO}, tienes una invitación · Emperadores`;
} else {
  $$('[data-min]').forEach((el) => { el.textContent = el.textContent.charAt(0).toUpperCase() + el.textContent.slice(1); });
}
$('#demo').hidden = !!(CFG.endpoint || CFG.respaldoUrl || CFG.formulario);

/* ---------- Estilo: solo queda el 1 (Imperial) ---------- */
document.documentElement.dataset.estilo = 1;

/* ---------- Modo revisión: solo con la llave de la directiva ----------
   Se entra una vez con ?k=LLAVE. La llave se quita de la dirección al instante, se compara con su huella
   (config.js) y se guarda en el dispositivo. Con ella se puede saltar el conteo y registrar antes de la fecha
   (el servidor también la pide). Sin ella esos atajos no existen. */
const LLAVE_REV = 'emperadores_llave';
let REVISION = false, llaveRev = '';
async function abrirRevision() {
  let k = params.get('k');
  if (k !== null) {                                              // fuera de la dirección y del historial
    params.delete('k');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
  }
  k = k || leer(LLAVE_REV);
  if (!k || !CFG.llaveHash || !(window.crypto && crypto.subtle)) return;
  const huella = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');
  if (huella !== CFG.llaveHash) { try { localStorage.removeItem(LLAVE_REV); } catch (e) { /* modo privado */ } return; }
  guardar(LLAVE_REV, k); REVISION = true; llaveRev = k;
  $('#estilos').hidden = false; $('#saltar').hidden = false;
  $('#saltar').addEventListener('click', () => transicion('carta', true));
  $('#ver-carta').addEventListener('click', () => transicion('carta', true));
  $('#ver-conteo').addEventListener('click', () => { irEtapa('conteo'); reloj(); });
  $('#otro-registro').addEventListener('click', () => { Candado.quitar(); location.reload(); });
  $('#salir-revision').addEventListener('click', () => { try { localStorage.removeItem(LLAVE_REV); } catch (e) { /* modo privado */ } location.reload(); });
}

/* ---------- Polvo de oro de fondo ---------- */
(() => {
  if (REDUCE) return;
  const c = $('#polvo'), ctx = c.getContext('2d');
  let W, H, motas = [];
  function medir() {
    W = c.width = innerWidth; H = c.height = innerHeight;
    motas = Array.from({ length: Math.round(Math.min(70, W / 12)) }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: 0.5 + Math.random() * 1.6,
      v: 0.08 + Math.random() * 0.25, f: Math.random() * 6.28, p: 0.25 + Math.random() * 0.9 }));
  }
  addEventListener('resize', medir); medir();
  (function tick(t) {
    ctx.clearRect(0, 0, W, H);
    const sy = scrollY;
    for (const m of motas) {
      m.y -= m.v; m.x += Math.sin(t / 2400 + m.f) * 0.15;
      if (m.y < -5) { m.y = H + 5; m.x = Math.random() * W; }
      const y = ((m.y - sy * m.p * 0.25) % H + H) % H;          // paralaje: las motas cercanas corren más
      ctx.globalAlpha = (0.25 + 0.45 * Math.abs(Math.sin(t / 1300 + m.f))) * m.p;
      ctx.fillStyle = '#f0d58c';
      ctx.beginPath(); ctx.arc(m.x, y, m.r, 0, 6.28); ctx.fill();
    }
    requestAnimationFrame(tick);
  })(0);
})();

/* ---------- Confeti ---------- */
const Confeti = (() => {
  const c = $('#confeti'), ctx = c.getContext('2d');
  let ps = [], on = false;
  const size = () => { c.width = innerWidth; c.height = innerHeight; };
  addEventListener('resize', size); size();
  const colores = ['#f6e2a4', '#d4af5a', '#a47a2c', '#ffffff', '#8e1f2c'];
  function tick() {
    ctx.clearRect(0, 0, c.width, c.height);
    ps = ps.filter((p) => p.y < c.height + 20 && p.vida > 0);
    for (const p of ps) {
      p.vy += 0.12; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vida--;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.min(1, p.vida / 40); ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    }
    if (ps.length) requestAnimationFrame(tick); else { on = false; ctx.clearRect(0, 0, c.width, c.height); }
  }
  return {
    lanzar(n = 120) {
      if (REDUCE) return;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, v = 5 + Math.random() * 9;
        ps.push({ x: innerWidth / 2, y: innerHeight * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, s: 6 + Math.random() * 7,
          c: colores[i % colores.length], vida: 130 + Math.random() * 60 });
      }
      if (!on) { on = true; requestAnimationFrame(tick); }
    },
  };
})();

/* ---------- Un solo registro por dispositivo (cookie + localStorage) ---------- */
const LLAVE = 'emperadores_registrado';
const Candado = {
  leer() {
    try { const ls = leer(LLAVE); if (ls) return JSON.parse(ls); } catch (e) { /* dato corrupto */ }
    const m = document.cookie.match(new RegExp('(?:^|; )' + LLAVE + '=([^;]*)'));
    try { return m ? JSON.parse(decodeURIComponent(m[1])) : null; } catch (e) { return null; }
  },
  poner(v) {
    const s = JSON.stringify(v);
    guardar(LLAVE, s);
    document.cookie = `${LLAVE}=${encodeURIComponent(s)}; max-age=${60 * 60 * 24 * 365}; path=/; SameSite=Lax`;
  },
  quitar() {
    try { localStorage.removeItem(LLAVE); localStorage.removeItem('emperadores_revelado'); } catch (e) { /* modo privado */ }
    document.cookie = `${LLAVE}=; max-age=0; path=/`;
  },
};

/* ---------- Etapas: solo se ve una pantalla a la vez ---------- */
const INICIO = new Date(CFG.inicio).getTime();
const yaEsHora = () => !(INICIO > Date.now());
let etapaActual = '';
function irEtapa(nombre) {
  etapaActual = nombre;
  $$('.etapa').forEach((s) => {
    const es = s.dataset.etapa === nombre;
    s.hidden = !es;
    s.classList.remove('entra');
    if (es) { void s.offsetWidth; s.classList.add('entra'); }      // reinicia la animación de entrada
  });
  scrollTo(0, 0);
}
/** Cambia de pantalla tapando el corte con el telón del estilo (fogonazo, cortina, círculo…). */
async function transicion(nombre, fuerte = false) {
  const telon = $('#telon');
  if (REDUCE) return irEtapa(nombre);
  telon.className = 'telon ' + (fuerte ? 'fuerte' : 'suave');
  await wait(fuerte ? 520 : 260);
  irEtapa(nombre);
  await wait(fuerte ? 700 : 300);
  telon.className = 'telon';
}

let tic = 0;
function reloj() {
  clearTimeout(tic);
  if (etapaActual !== 'conteo') return;
  let d = Math.max(0, Math.floor((INICIO - Date.now()) / 1000));
  if (!d && !REVISION) { Confeti.lanzar(160); return transicion('carta', true); }   // el conteo terminó con la página abierta
  const p = (n) => String(n).padStart(2, '0');
  $('#cd-d').textContent = p(Math.floor(d / 86400)); d %= 86400;
  $('#cd-h').textContent = p(Math.floor(d / 3600)); d %= 3600;
  $('#cd-m').textContent = p(Math.floor(d / 60));
  $('#cd-s').textContent = p(d % 60);
  tic = setTimeout(reloj, 1000);
}

function arrancar() {
  const previo = Candado.leer();
  if (previo && previo.nombre) { pintarResultado(previo, false); return irEtapa('final'); }   // ya se registró
  if (yaEsHora()) return irEtapa('carta');
  irEtapa('conteo'); reloj();
}

$$('[data-ir]').forEach((b) => b.addEventListener('click', () => transicion(b.dataset.ir)));

/* ---------- Monedas (sorpresas restantes) ---------- */
function pintarSorpresas(restantes) {
  const total = CFG.sorpresas, usadas = clamp(total - restantes, 0, total);
  $('#monedas').innerHTML = Array.from({ length: total }, (_, i) =>
    `<span class="${i < usadas ? 'usada' : ''}" style="--i:${i}"><b>E</b></span>`).join('');
  $('#quedan').innerHTML = !CFG.endpoint ? 'Se entregan por orden de registro.'      // sin la vía 1 no hay contador en vivo
    : restantes > 0 ? `Quedan <b>${restantes}</b> de ${total} sorpresas.`
    : 'Por ahora ya no quedan sorpresas, pero tu lugar en el club sigue esperándote.';
}
pintarSorpresas(CFG.sorpresas);
(async () => {
  if (!CFG.endpoint) return;
  try {
    const j = await (await fetch(CFG.endpoint)).json();
    if (j && typeof j.sorpresasRestantes === 'number') pintarSorpresas(j.sorpresasRestantes);
  } catch (e) { /* sin conexión: se queda el total */ }
})();

/* ---------- Visor 3D de la playera ---------- */
const giro = $('#giro'), visor = $('#visor');
// El "canto": capas con la silueta entre el frente y la espalda, para que tenga grosor al girar
$('.canto').innerHTML = Array.from({ length: 7 }, (_, i) => `<i style="--z:${(i - 3) * 2}px"></i>`).join('');
const vista = { ang: -24, vel: 0, arrastra: false, x: 0, soltado: 0, meta: null, visible: false, corriendo: false };
function pintarGiro(t) {
  if (!vista.arrastra) {
    if (vista.meta !== null) {
      vista.ang += (vista.meta - vista.ang) * 0.12;
      if (Math.abs(vista.meta - vista.ang) < 0.5) { vista.meta = null; vista.soltado = 0; }
    } else if (t - vista.soltado < 1400) {
      vista.ang += vista.vel; vista.vel *= 0.93;                      // inercia al soltar
    } else if (!REDUCE) {
      const base = Math.round(vista.ang / 180) * 180;                 // reposa en la cara más cercana y se mece
      vista.ang += (base + Math.sin(t / 1500) * 20 - vista.ang) * 0.045;
    }
  }
  const a = vista.ang, rad = (a * Math.PI) / 180;
  giro.style.setProperty('--ry', `${a.toFixed(1)}deg`);
  giro.style.setProperty('--luz', `${(50 + Math.sin(rad) * 75).toFixed(1)}%`);
  $('.piso').style.transform = `translateX(-50%) scaleX(${(0.35 + 0.65 * Math.abs(Math.cos(rad))).toFixed(3)})`;
  const cara = ((Math.round(a / 180) % 2) + 2) % 2;
  $$('.vistas button').forEach((b, i) => b.classList.toggle('on', i === cara));
  if (vista.visible) requestAnimationFrame(pintarGiro); else vista.corriendo = false;
}
new IntersectionObserver(([e]) => {
  vista.visible = e.isIntersecting;
  if (vista.visible && !vista.corriendo) { vista.corriendo = true; requestAnimationFrame(pintarGiro); }
}).observe(visor);
visor.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  vista.arrastra = true; vista.x = e.clientX; vista.vel = 0; vista.meta = null;
  visor.setPointerCapture(e.pointerId); visor.classList.add('tocado');
});
visor.addEventListener('pointermove', (e) => {
  if (!vista.arrastra) return;
  const dx = (e.clientX - vista.x) * 0.7;
  vista.ang += dx; vista.vel = dx; vista.x = e.clientX;
});
const soltar = () => { if (vista.arrastra) { vista.arrastra = false; vista.soltado = performance.now(); } };
visor.addEventListener('pointerup', soltar); visor.addEventListener('pointercancel', soltar);
$$('.vistas button').forEach((b) => b.addEventListener('click', () => {
  let n = Math.round(vista.ang / 180);
  if ((((n % 2) + 2) % 2) !== (b.dataset.vista === '180' ? 1 : 0)) n += 1;
  vista.meta = n * 180;
}));

const sel = { corte: 'caballero', talla: 'M', manual: false };
const ESCALA_MAX = Math.sqrt(70 * 87);
function pintarSelector() {
  $('#cortes').innerHTML = Object.entries(TALLAS).map(([id, c]) =>
    `<label><input type="radio" name="corte" value="${id}"${id === sel.corte ? ' checked' : ''}><span>${c.nombre}</span></label>`).join('');
  const lista = TALLAS[sel.corte].tallas;
  if (!lista.some((t) => t[0] === sel.talla)) sel.talla = lista[Math.min(2, lista.length - 1)][0];
  $('#tallas').innerHTML = lista.map(([t]) =>
    `<label><input type="radio" name="talla" value="${t}"${t === sel.talla ? ' checked' : ''}><span>${t}</span></label>`).join('');
  const [, w, h] = lista.find((t) => t[0] === sel.talla);
  $('#medidas').innerHTML = `${TALLAS[sel.corte].nombre} · talla <b>${sel.talla}</b> · <b>${w} × ${h} cm</b> (ancho × alto)`;
  // La playera conserva su forma real y crece o se encoge según la talla
  visor.style.setProperty('--k', (Math.sqrt(w * h) / ESCALA_MAX).toFixed(3));
  $('#c-ancho').textContent = `${w} cm`; $('#c-alto').textContent = `${h} cm`;
}
$('#cortes').addEventListener('change', (e) => { sel.corte = e.target.value; sel.manual = true; pintarSelector(); $(`#cortes input[value="${sel.corte}"]`).focus(); });
$('#tallas').addEventListener('change', (e) => { sel.talla = e.target.value; sel.manual = true; pintarSelector(); $(`#tallas input[value="${sel.talla}"]`).focus(); });
pintarSelector();

/* ---------- Registro por pasos ---------- */
const form = $('#form');
if (INVITADO) form.nombre.value = INVITADO;
let paso = 1;
const PASOS = 4;

/** Lo que paga cada quien: plataforma (menos si ya tiene cuenta) + seguro + playera (si la pide con el club). */
function costos(conCuenta, yaPlayera) {
  const plataforma = conCuenta ? CFG.cuotaPlataformaConCuenta : CFG.cuotaPlataforma;
  const seguro = CFG.cuotaSeguro, playera = yaPlayera ? 0 : CFG.playeraPrecio;
  return { plataforma, seguro, playera, total: plataforma + seguro + playera };
}
const lineasCosto = (c, conCuenta) => [
  [conCuenta ? 'Plataforma (ya tienes cuenta en Club Virtual)' : 'Plataforma (Club Virtual)', c.plataforma],
  ['Seguro', c.seguro],
  c.playera ? ['Playera Global Youth Day', c.playera] : null,
].filter(Boolean);
const desglose = (v) => [`plataforma $${v.plataforma}`, `seguro $${v.seguro}`, v.costoPlayera ? `playera $${v.costoPlayera}` : ''].filter(Boolean).join(' + ');

const esMenor = () => { const e = parseInt(form.edad.value, 10); return e > 0 && e < 18; };
function refrescar() {
  const ya = form.yaPlayera.checked;
  $('#menor').hidden = !esMenor();
  $('#probador').hidden = ya;
  $('#ya-ok').hidden = !ya;
  const cv = form.clubVirtual.checked, c = costos(cv, ya);
  $('#costo-lineas').innerHTML = lineasCosto(c, cv).map(([k, v]) => `<dt>${k}</dt><dd>$${v}</dd>`).join('');
  $('#costo-total').textContent = `$${c.total} MXN`;
  // Sugiere el corte según sexo y edad mientras la persona no haya elegido uno
  if (!sel.manual) {
    const sexo = form.sexo.value, edad = parseInt(form.edad.value, 10);
    const sug = sexo === 'Mujer' ? (edad && edad < 18 ? 'juvenil' : 'dama') : sexo === 'Hombre' ? 'caballero' : sel.corte;
    if (sug !== sel.corte) { sel.corte = sug; sel.talla = 'M'; pintarSelector(); }
  }
}
form.addEventListener('input', refrescar);
form.addEventListener('change', refrescar);
refrescar();

/** Fecha de nacimiento escrita como dd/mm/aa o dd/mm/aaaa → { texto: 'dd/mm/aaaa', edad } o null. */
function leerNacimiento(v) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(String(v).trim());
  if (!m) return null;
  const hoy = new Date(), dd = +m[1], mm = +m[2];
  let aa = +m[3];
  if (m[3].length === 2) aa += aa <= hoy.getFullYear() % 100 ? 2000 : 1900;     // 05 → 2005, 98 → 1998
  const f = new Date(aa, mm - 1, dd);
  if (f.getFullYear() !== aa || f.getMonth() !== mm - 1 || f.getDate() !== dd || f > hoy) return null;
  let edad = hoy.getFullYear() - aa;
  if (hoy.getMonth() < mm - 1 || (hoy.getMonth() === mm - 1 && hoy.getDate() < dd)) edad--;
  const p = (n) => String(n).padStart(2, '0');
  return { texto: `${p(dd)}/${p(mm)}/${aa}`, edad };
}
// Pone las diagonales solas y calcula la edad (campo oculto) que usa el resto del formulario
form.nacimiento.addEventListener('input', () => {
  const d = digitos(form.nacimiento.value).slice(0, 8);
  form.nacimiento.value = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
  const n = leerNacimiento(form.nacimiento.value);
  form.edad.value = n ? n.edad : '';
});
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function validarPaso(n) {
  const falta = (c, msg) => { const el = form[c].focus ? form[c] : form[c][0]; el.focus(); return msg; };
  if (n === 1) {
    if (!form.nombre.value.trim()) return falta('nombre', 'Escribe tu nombre.');
    if (!form.apellidos.value.trim()) return falta('apellidos', 'Escribe tus apellidos.');
  }
  if (n === 2) {
    if (!form.sexo.value) return falta('sexo', 'Selecciona tu sexo.');
    const edad = parseInt(form.edad.value, 10);
    if (!(edad >= 5 && edad <= 99)) return falta('nacimiento', 'Escribe tu fecha de nacimiento como dd/mm/aaaa.');
    if (digitos(form.telefono.value).length < 10) return falta('telefono', 'Tu teléfono debe tener 10 dígitos.');
    if (!CORREO.test(form.correo.value.trim())) return falta('correo', 'Escribe un correo válido (si eres menor, puede ser el de tu responsable).');
    if (edad < 18) {
      if (!form.responsable.value.trim()) return falta('responsable', 'Escribe el nombre de tu responsable.');
      if (digitos(form.responsableTelefono.value).length < 10) return falta('responsableTelefono', 'El teléfono de tu responsable debe tener 10 dígitos.');
    }
  }
  return '';
}

function recoger() {
  const ya = form.yaPlayera.checked, menor = esMenor();
  const c = costos(form.clubVirtual.checked, ya);
  const [, w, h] = TALLAS[sel.corte].tallas.find((t) => t[0] === sel.talla);
  return {
    tipo: form.tipo.value,
    nombre: limpio(form.nombre.value, 60), apellidos: limpio(form.apellidos.value, 80),
    sexo: form.sexo.value, edad: parseInt(form.edad.value, 10), nacimiento: (leerNacimiento(form.nacimiento.value) || {}).texto || '',
    telefono: digitos(form.telefono.value), correo: limpio(form.correo.value, 120).toLowerCase(), clubVirtual: form.clubVirtual.checked ? 'Sí' : 'No', alergias: limpio(form.alergias.value, 200) || 'Ninguna',
    responsable: menor ? limpio(form.responsable.value, 120) : '',
    responsableTelefono: menor ? digitos(form.responsableTelefono.value) : '',
    playera: ya ? 'Ya la pidió con otro club o con Sociedad de Jóvenes' : 'Pedir con el club',
    corte: ya ? '' : TALLAS[sel.corte].nombre, talla: ya ? '' : sel.talla, medidas: ya ? '' : `${w} × ${h} cm`,
    plataforma: c.plataforma, seguro: c.seguro, costoPlayera: c.playera, total: c.total,
    invitacion: INVITADO, sitio: form.sitio.value, llave: llaveRev,
  };
}

function filasResumen(d) {
  return [
    ['Registro', d.tipo], ['Nombre', `${d.nombre} ${d.apellidos}`], ['Sexo y edad', `${d.sexo}, ${d.edad} años`], ['Nacimiento', d.nacimiento],
    ['Teléfono', d.telefono], ['Correo', d.correo], ['Cuenta en Club Virtual', d.clubVirtual], ['Alergias', d.alergias],
    d.responsable ? ['Responsable', `${d.responsable} · ${d.responsableTelefono}`] : null,
    ['Playera', d.talla ? `${d.corte} talla ${d.talla}` : 'Ya la pedí con otro club o con la Sociedad de Jóvenes'],
    ['Total a pagar', `$${d.total} MXN (${desglose(d)}), antes del ${CFG.pagoFechaLimite}`],
  ].filter(Boolean);
}

function irA(n, mover = true) {
  paso = clamp(n, 1, PASOS);
  form.dataset.paso = paso;
  $$('.paso', form).forEach((f) => { f.hidden = Number(f.dataset.paso) !== paso; });
  $('#paso-num').textContent = paso;
  $('#paso-barra').style.transform = `scaleX(${paso / PASOS})`;
  $('#atras').hidden = paso === 1;
  $('#siguiente').hidden = paso === PASOS;
  $('#enviar').hidden = paso !== PASOS;
  $('#error').hidden = true;
  if (paso === PASOS) {
    const dl = $('#resumen'); dl.textContent = '';
    for (const [k, v] of filasResumen(recoger())) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v; dl.append(dt, dd);
    }
  }
  if (mover) scrollTo({ top: 0, behavior: SUAVE });
}
function avanzar() {
  const err = validarPaso(paso);
  $('#error').hidden = !err; $('#error').textContent = err;
  if (!err) irA(paso + 1);
}
$('#siguiente').addEventListener('click', avanzar);
$('#atras').addEventListener('click', () => irA(paso - 1));
irA(1, false);

function resumenTexto(d) {
  return [`*${d.tipo} · Club Emperadores*`, ...filasResumen(d).slice(1).map(([k, v]) => `${k}: ${v}`)].join('\n');
}

/** Pantalla final: aquí se dice si alcanzó sorpresa o no. */
function pintarResultado(v, recien) {
  $('#revisando').hidden = true; $('#resultado').hidden = false;
  const nombre = v.nombre.split(' ')[0], o = v.sexo === 'Mujer' ? 'a' : 'o';
  const premio = $('#premio');
  premio.className = 'premio';
  $('#exito-sobre').textContent = recien ? 'Registro sellado' : 'Ya estás registrado';
  if (v.demo) {
    $('#exito-titulo').textContent = `¡Bienvenid${o} a ${CFG.club}, ${nombre}!`;
    premio.innerHTML = '<b>Aquí sabrás si ganaste</b>Modo demostración: este registro no se guardó.';
  } else if (v.sorpresa) {
    $('#exito-titulo').textContent = `¡${nombre}, ganaste una sorpresa!`;
    premio.classList.add('gano');
    premio.innerHTML = `<b>La sorpresa es tuya</b>Fuiste el registro número ${v.folio} de los primeros ${CFG.sorpresas}. Recíbela el 23 de enero en la iniciación.`;
  } else if (v.folio) {
    $('#exito-titulo').textContent = `¡Bienvenid${o} a ${CFG.club}, ${nombre}!`;
    premio.classList.add('no-gano');
    premio.innerHTML = `<b>Esta vez no alcanzaste sorpresa</b>Las ${CFG.sorpresas} sorpresas se entregaron antes de tu registro (fuiste el número ${v.folio}). Tu lugar en el club sí está asegurado.`;
  } else {
    $('#exito-titulo').textContent = `¡Bienvenid${o} a ${CFG.club}, ${nombre}!`;
    premio.innerHTML = '<b>Registro recibido</b>La directiva te confirmará si alcanzaste sorpresa.';
  }
  $('#exito-texto').textContent = v.demo ? ''
    : (v.duplicado ? 'Ya teníamos tu registro. ' : `Tu ${v.tipo.toLowerCase()} quedó lista. `)
      + (v.talla ? `Apartamos tu playera ${v.corte.toLowerCase()} talla ${v.talla}.` : 'Tu playera ya la tienes pedida por otro lado.')
      + (v.total ? ` Tu inscripción es de $${v.total} MXN (${desglose(v)}), a pagar antes del ${CFG.pagoFechaLimite}.` : '');
  $('#exito-fecha').textContent = CFG.lugar ? `Nos vemos en ${CFG.lugar}.` : '';
}

/** Formulario de Google: del «enlace prellenado» salen la dirección de envío y qué pregunta es cada dato. */
function leerFormulario() {
  try {
    const u = new URL(CFG.formulario), mapa = {};
    u.searchParams.forEach((v, k) => { if (k.startsWith('entry.')) mapa[v.trim().toLowerCase()] = k; });
    return Object.keys(mapa).length ? { url: u.origin + u.pathname.replace(/\/[^/]*$/, '/formResponse'), mapa } : null;
  } catch (e) { return null; }
}
async function enviarFormulario(d) {
  const f = leerFormulario();
  if (!f) return false;
  if (d.sitio) return true;                                         // campo trampa: lo llenó un bot, no se manda
  const cuerpo = new URLSearchParams();
  for (const [k, v] of Object.entries(d)) { const id = f.mapa[k.toLowerCase()]; if (id) cuerpo.append(id, String(v)); }
  // Google no deja leer la respuesta desde otra página (no-cors): si la red no falla, se da por entregado
  try { await fetch(f.url, { method: 'POST', mode: 'no-cors', body: cuerpo }); return true; } catch (e) { return false; }
}

async function enviar(d) {
  if (!CFG.endpoint && !CFG.respaldoUrl && !CFG.formulario) { await wait(700); return { ok: true, demo: true }; }
  // Las dos vías salen a la vez y son independientes: si una falla, la otra conserva el registro.
  const via1 = CFG.endpoint
    ? fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(d) })
        .then((r) => r.json()).catch(() => null)
    : Promise.resolve(null);
  const { sitio, llave, ...plano } = d;
  const via2 = CFG.respaldoUrl
    ? fetch(CFG.respaldoUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ _subject: `Registro Emperadores: ${d.nombre} ${d.apellidos}`, _template: 'table', ...plano }) })
        .then((r) => r.ok).catch(() => false)
    : Promise.resolve(false);
  const [r1, r2, r3] = await Promise.all([via1, via2, CFG.formulario ? enviarFormulario(d) : false]);
  if (r1 && r1.ok) return r1;
  if (r2 || r3) return { ok: true, respaldo: true };
  return { ok: false, mensaje: r1 && r1.mensaje };
}

/** La moneda deja de volar: cae al piso, rebota y estalla. Después salen las letras del resultado. */
async function caerMoneda() {
  const l = $('#lanzada'), m = $('.moneda-gira', l);
  // espera a que esté en lo más alto (fin de una subida) para que la caída no dé un brinco
  await new Promise((ok) => {
    const fin = (e) => { if (e.animationName === 'vuelo' && Math.round(e.elapsedTime / 0.6) % 2 === 1) { m.removeEventListener('animationiteration', fin); ok(); } };
    m.addEventListener('animationiteration', fin);
    setTimeout(ok, 1400);
  });
  l.classList.add('cayo'); await wait(540);
  if (navigator.vibrate) navigator.vibrate([30, 40, 60]);
  l.classList.add('estalla'); Confeti.lanzar(200); await wait(360);
}

/** El lema ocupa la pantalla él solo unos segundos (o hasta que lo toquen) y se va antes del resultado. */
async function mostrarLema() {
  const l = $('#lema');
  $('#revisando').hidden = true;
  l.className = 'lema entra'; l.hidden = false;
  await Promise.race([wait(3200), new Promise((ok) => l.addEventListener('click', ok, { once: true }))]);
  l.classList.add('sale'); await wait(REDUCE ? 0 : 450);
  l.hidden = true;
}

let ultimo = null, enviando = false;
async function procesar() {
  if (enviando) return; enviando = true;
  $('#revisando').hidden = false; $('#resultado').hidden = true;
  $('#lanzada').className = 'lanzada'; $('#lema').hidden = true;
  await transicion('final');
  const [r] = await Promise.all([enviar(ultimo), wait(REDUCE ? 0 : 1800)]);   // un poco de suspenso con la moneda girando
  enviando = false;
  if (!r.ok) {
    if (r.mensaje) $('#fallo-texto').textContent = r.mensaje;
    const wa = $('#wa');
    if (digitos(CFG.whatsapp).length >= 10) {
      wa.hidden = false;
      wa.href = `https://wa.me/52${digitos(CFG.whatsapp).slice(-10)}?text=${encodeURIComponent(resumenTexto(ultimo))}`;
    }
    return irEtapa('fallo');
  }
  const v = { nombre: ultimo.nombre, sexo: ultimo.sexo, tipo: ultimo.tipo, corte: ultimo.corte, talla: ultimo.talla,
    plataforma: ultimo.plataforma, seguro: ultimo.seguro, costoPlayera: ultimo.costoPlayera, total: ultimo.total,
    folio: r.folio || '', sorpresa: !!r.sorpresa, duplicado: !!r.duplicado, demo: !!r.demo };
  if (!r.demo) Candado.poner(v);                 // en modo demostración no se bloquea, para poder probar
  if (!REDUCE) await caerMoneda();
  await mostrarLema();
  pintarResultado(v, true);
  $('#resultado').classList.add('entra');
  if (v.sorpresa || v.demo) Confeti.lanzar(220);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (paso < PASOS) return avanzar();            // Enter en un campo = "Siguiente"
  for (let n = 1; n < PASOS; n++) { const err = validarPaso(n); if (err) { irA(n); $('#error').hidden = false; $('#error').textContent = err; return; } }
  ultimo = recoger();
  procesar();
});
$('#reintentar').addEventListener('click', procesar);

abrirRevision().catch(() => {}).then(arrancar);
