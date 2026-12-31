# Invitación · Club de Guías Mayores Emperadores

Invitación interactiva y personalizada (HTML, CSS y JavaScript sin dependencias, lista para GitHub Pages).
## Cómo funciona

Va por **pantallas**: cada una reemplaza a la anterior (no hay que bajar una página larga).

1. **Conteo** para el inicio de actividades. Mientras corre no hay nada más: "Espéralo muy pronto".
2. **La carta** personalizada ("¡Hola, Juan!") aparece sola al terminar el conteo. Debajo van las
   20 monedas con cuántas sorpresas quedan y el botón **Registrarme**.
3. **Registro en 4 pasos**: tipo y nombre · datos (y responsable si es menor) · playera en 3D · revisar y sellar.
4. **Resultado**: una moneda gira mientras se envía y después dice si **ganó sorpresa o no**. Lo decide el
   backend por orden de llegada, así que es confiable aunque alguien más se registre al mismo tiempo.

Un solo registro por dispositivo (cookie + localStorage): al volver solo se ve el resultado.

### Modo revisión (solo la directiva)

Se entra una vez con `…/?k=LA_LLAVE`. La llave desaparece de la dirección al instante y queda guardada en ese
dispositivo; arriba aparece la barra **Modo revisión** con: *Ver conteo*, *Saltar el conteo*, *Registrar a otra
persona* (libera el dispositivo) y *Salir*. En el repositorio solo está la huella de la llave (`llaveHash` en
`config.js`); la llave real está en el servidor (`EMP_LLAVE`). Sin ella no se puede saltar el conteo desde la
página, y el servidor rechaza registros antes de `EMP_ABRE`.

## Estilo

Se usa siempre el estilo 1, Imperial: mármol púrpura, carmesí romano, oro y pergamino (Roman SD).
Las reglas de los otros cuatro siguen en `style.css` pero ya no se pueden elegir.

## Personalizar el nombre

- Rápido: `…/?n=Juan`.
- Con vista previa propia en WhatsApp: agrega el nombre en `tools/invitados.txt` y corre
  `node tools/build.js`. Genera `/juan/`, su imagen en `assets/og/` y la lista en `enlaces.md`.

## Qué se edita y dónde

| Archivo | Qué tiene |
|---|---|
| `assets/js/config.js` | Fecha del conteo (`inicio`), estilo, lugar, número de sorpresas, precio y fecha límite de la playera, tallaje, y las URLs de envío |
| `index.html` | Texto de la carta y de cada sección |
| `app.js` | Conteo, pantallas, visor 3D, pasos del registro, candado, envío y resultado |
| `style.css` | Identidad (mármol púrpura, oro y pergamino) y la sección de la playera (colores GYD) |
| `assets/img/` | Logo del club recortado, playera del flyer (frente y espalda) y texturas |
| `backend/Code.gs` | Backend en Google Apps Script |
| `tools/build.js` | Páginas por invitado. Cambia `BASE_URL` si el repositorio se llama distinto |
| `src/img/` | Imágenes de referencia renombradas (flyer, logos, Excel de ejemplo). La página no las usa |

## Cuota de inscripción

Se calcula sola en el paso de la playera, en la revisión, en el resultado y en el correo a la directiva:
plataforma ($30, o $15 si ya tiene cuenta en Club Virtual) + seguro ($60) + playera ($120 si la pide con el club).
Los montos y la fecha límite de pago están en `assets/js/config.js` (`cuotaPlataforma`, `cuotaPlataformaConCuenta`,
`cuotaSeguro`, `playeraPrecio`, `pagoFechaLimite`) y repetidos en `CFG` de `backend/Code.gs`: si cambias uno, cambia los dos.

## Guardar los registros sin Apps Script (Formulario de Google)

Si no puedes usar Apps Script, esta vía no necesita ningún script. La página manda cada registro a un
Formulario de Google; las respuestas quedan en su hoja de cálculo, en tu Drive, nunca en GitHub.

1. En [forms.google.com](https://forms.google.com) crea un formulario con una pregunta de **respuesta corta** por
   cada dato, ninguna obligatoria. Usa estos nombres como título de cada pregunta:
   `tipo`, `nombre`, `apellidos`, `sexo`, `edad`, `nacimiento`, `telefono`, `correo`, `clubVirtual`, `alergias`,
   `responsable`, `responsableTelefono`, `playera`, `corte`, `talla`, `medidas`, `plataforma`, `seguro`,
   `costoPlayera`, `total`, `invitacion`.
2. En **Configuración → Respuestas**: sin "Recopilar direcciones de correo" y sin "Limitar a 1 respuesta"
   (el formulario no debe pedir iniciar sesión).
3. En **Respuestas**: **Vincular con Hojas de cálculo** (ahí queda el Excel: Archivo → Descargar → .xlsx) y en el
   menú ⋮ activa **Recibir notificaciones por correo electrónico de respuestas nuevas**.
4. Menú ⋮ del formulario → **Obtener enlace prellenado**. En cada pregunta escribe su propio nombre
   (en `tipo` escribe `tipo`, en `nombre` escribe `nombre`…), pulsa **Obtener enlace** y cópialo.
5. Pega ese enlace completo en `formulario` de `assets/js/config.js`.

Prueba con un registro desde la página y revisa que la fila llegue completa a la hoja: si una pregunta quedó
sin su nombre en el enlace, esa columna llega vacía y la página no puede avisarlo.

Límites de esta vía: el correo de Google solo avisa que hay una respuesta nueva (los datos están en la hoja);
para recibir los datos en el correo agrega además `respaldoUrl`. La página no cuenta registros, así que al final
dice "la directiva te confirmará si alcanzaste sorpresa": los ganadores son las primeras 20 filas de la hoja.
Para reiniciar una prueba borra las filas de la hoja (o las respuestas en el formulario).

## Conectar el backend (una sola vez, 5 minutos)

GitHub Pages no ejecuta PHP ni nada de servidor. El registro se manda a un script gratuito en tu
cuenta de Google que hace las dos cosas: **guarda en una hoja de cálculo** y **manda un correo con
el Excel adjunto**.

1. Crea una hoja de cálculo nueva en Google Sheets (ej. "Registro Emperadores").
2. Menú **Extensiones → Apps Script**. Borra lo que haya y pega todo `backend/Code.gs`.
3. Arriba elige la función **`setup`** y pulsa **Ejecutar**. Acepta los permisos. Crea las hojas.
4. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: **Yo**. Acceso: **Cualquier usuario**.
5. Copia la URL que termina en `/exec` y pégala en `endpoint` de `assets/js/config.js`.

Si cambias `Code.gs` después: **Implementar → Gestionar implementaciones → editar → Versión nueva**.

El correo llega a la cuenta dueña de la hoja; para otro correo, llena `EMAIL` en `Code.gs`
(así tu correo no queda publicado en el repositorio).

### Probar y reiniciar

En la hoja de cálculo aparece el menú **Emperadores** (recarga la hoja si no lo ves):

- **Enviar un registro de prueba**: guarda una fila y manda el correo con el Excel, sin abrir la página.
- **Borrar todos los registros (reinicia las sorpresas)**: deja «Registros» y «Playeras» vacías. Las sorpresas
  se cuentan por número de filas, así que vuelven a 20. Úsalo solo antes de abrir el registro.

Para registrarte otra vez desde el mismo dispositivo usa «Registrar a otra persona» en la barra del modo revisión.

### El libro

| Hoja | Contenido |
|---|---|
| Registros | Todo lo que llega: folio, fecha, tipo, datos, responsable, playera, si ganó sorpresa |
| Playeras | Concentrado: quién **ya la pidió con otro club o con Sociedad de Jóvenes** y quién la pide con el club, con Monto, Pagado, Saldo, Entregada y Notas (celdas amarillas = captura) |
| Resumen | Totales, sorpresas restantes, cobranza y pedido por talla |
| Cómo usar | Instrucciones |

El mismo nombre con el mismo teléfono no se registra dos veces ni gasta otra sorpresa.

### Vías de respaldo

- **Vía 1** `endpoint`: hoja de cálculo + correo con Excel.
- **Vía 2** `respaldoUrl` (opcional): un servicio de formularios como FormSubmit que dispara un correo
  por su cuenta, en paralelo. Si Google falla, el registro llega por aquí.
- **Vía 3** `whatsapp` (opcional): si todo falla, el invitado ve un botón que manda sus datos por WhatsApp.

Mientras `endpoint` esté vacío, la página corre en **modo demostración** (lo avisa arriba) y no guarda nada.

## Pendientes

- Confirmar la **fecha del conteo** (`inicio`) y el lugar en `config.js` (hoy: 1 de enero de 2027, 12:00 del día).
  Ojo: el registro abre cuando termina el conteo y la playera se pide antes del 12 de enero.
- Opcional: poner la misma fecha en `ABRE` de `Code.gs` para que el backend tampoco acepte registros antes.
- Conectar el backend y pegar el `endpoint`.
- Confirmar `BASE_URL` en `tools/build.js` y la URL de `og:image` en `index.html`.
