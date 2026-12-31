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
     Para verla antes: modo revisión (ver llaveHash, abajo). */
  inicio: '2027-01-01T12:00:00-06:00',   // 1 de enero, 12:00 del día: hora de revelación oficial
  lugar: 'Iglesia Adventista de Portales',

  /* Modo revisión (solo la directiva): se abre entrando una vez con ?k=LA_LLAVE. La llave se borra de la
     dirección al instante y queda guardada en ese dispositivo. Aquí solo va su huella (SHA-256), no la llave.
     Sin la llave nadie puede saltarse el conteo, y el servidor tampoco acepta registros antes de la fecha. */
  llaveHash: '671a48c23f3b789285219d1acfb3b5a41d2f6841600e57c957d7e8c4dd5183ba',

  /* Estilo visual: se usa siempre el 1 (Imperial). Los otros cuatro ya no se pueden elegir. */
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

  /* VÍA SIN SCRIPT — Formulario de Google. No necesita Apps Script: la página manda el registro al
     formulario, las respuestas caen en su hoja de cálculo (privada, en tu Drive; se baja como Excel)
     y Google te avisa por correo de cada respuesta. Pega aquí el «enlace prellenado» del formulario,
     llenando cada pregunta con el nombre de su dato (tipo, nombre, apellidos…). Pasos en el README.
     Por esta vía la página no puede saber quién ganó sorpresa: lo confirma la directiva con el
     orden de llegada de la hoja. */
  formulario: '',

  /* VÍA 1 — Backend que guarda el registro, manda el correo con el Excel adjunto y devuelve
     cuántas sorpresas quedan. Hoy es el servidor propio (carpeta servidor/, ver servidor/LEEME.md).
     También sirve la URL /exec de Google Apps Script (backend/Code.gs).
     OJO: la dirección lleva la IP del servidor; si la IP cambia hay que actualizarla aquí.
     Mientras esté vacío la página funciona en MODO DEMOSTRACIÓN (no guarda nada). */
  endpoint: 'https://18-226-82-148.sslip.io/emperadores/api',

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
