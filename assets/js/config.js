'use strict';
/* ============================================================
   config.js — Todo lo que se edita sin tocar la lógica.
   ============================================================ */
window.CONFIG = {
  club: 'Emperadores',
  iglesia: 'Portales',

  /* Conteo para el inicio de actividades. Mientras no llegue a cero la página solo muestra el conteo;
     al terminar se habilita "Revelar mi invitación" y el registro.
     Formato ISO con zona horaria de CDMX (-06:00).
     Para ver la página como si ya hubiera terminado el conteo: agrega ?previa=1 a la dirección. */
  inicio: '2027-01-01T00:00:00-06:00',
  lugar: 'Iglesia Adventista de Portales',

  /* Estilo visual: 1 Imperial · 2 Brutal · 3 Editorial · 4 Pop (colores GYD) · 5 Cine.
     Para compararlos en vivo: agrega ?e=1 a la dirección y aparece un selector. */
  estilo: 1,

  /* Sorpresa para los primeros registros */
  sorpresas: 20,

  /* Cuota de inscripción: plataforma (Club Virtual) + seguro + playera (si la pide con el club).
     Con todo son $210; con cuenta en Club Virtual y playera pedida en otro lado, $75. */
  cuotaPlataforma: 30,            // registro nuevo en la plataforma
  cuotaPlataformaConCuenta: 15,   // si ya tiene cuenta en Club Virtual
  cuotaSeguro: 60,
  pagoFechaLimite: '31 de enero',

  /* Playera oficial Global Youth Day */
  playeraPrecio: 120,
  playeraFechaLimite: '12 de enero',

  /* VÍA 1 — URL de la app web de Google Apps Script (termina en /exec).
     Guarda el registro en la hoja de cálculo, manda el correo con el Excel adjunto
     y devuelve cuántas sorpresas quedan. Ver backend/Code.gs y el README.
     Mientras esté vacío la página funciona en MODO DEMOSTRACIÓN (no guarda nada). */
  endpoint: '',

  /* VÍA 2 (respaldo, opcional) — servicio de formularios que dispara un correo por su cuenta,
     por si la vía 1 falla. Ej. FormSubmit: 'https://formsubmit.co/ajax/TU_TOKEN'
     (usa el token que te dan al activar, no tu correo, para no publicarlo en el repositorio). */
  respaldoUrl: '',

  /* VÍA 3 (último recurso) — WhatsApp de la directiva, 10 dígitos. Si todo falla, el botón
     "Enviar por WhatsApp" manda los datos ya escritos. Vacío = no se muestra. */
  whatsapp: '',
};

/* Tallaje oficial (flyer Unión Mexicana Central). Medidas en cm: ancho × alto. */
window.TALLAS = {
  nino: { nombre: 'Niño', tallas: [['2', 34, 46], ['4', 36, 49], ['6', 39, 52], ['8', 42, 55], ['10', 44, 58], ['12', 46, 64], ['14', 48, 66], ['16', 51, 71]] },
  juvenil: { nombre: 'Dama juvenil', tallas: [['XCH', 44, 65], ['CH', 46, 66], ['M', 48, 68], ['G', 50, 69], ['XG', 53, 70]] },
  caballero: { nombre: 'Caballero', tallas: [['XCH', 48, 66], ['CH', 51, 71], ['M', 53, 74], ['G', 55, 77], ['XG', 60, 80], ['2XG', 64, 84], ['3XG', 67, 85.5], ['4XG', 70, 87]] },
  dama: { nombre: 'Dama adulta', tallas: [['CH', 48, 68], ['M', 51, 71], ['G', 54, 74], ['XG', 57, 77], ['2XG', 60, 80], ['3XG', 64, 84]] },
};
