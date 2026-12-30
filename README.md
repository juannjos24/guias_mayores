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

Atajos en la dirección, para la directiva:

| Agregar | Para qué |
|---|---|
| `?previa=1` | Ver la página como si el conteo ya hubiera terminado |
| `?e=1` | Modo revisión: selector Op 1 a Op 5, botón "Ver conteo" y botón provisional para pasar del conteo sin esperar |
| `?nuevo=1` | Liberar el dispositivo para registrar a otra persona |

Se combinan con `&`: `index.html?n=Juan&previa=1&e=1`.

## Los 5 estilos

| # | Estilo | Aspecto | Animación de entrada | Cambio de pantalla |
|---|---|---|---|---|
| 1 | Imperial | Mármol púrpura, carmesí romano, oro y pergamino (Roman SD) | Sube suave; el pergamino se desenrolla | Fogonazo dorado |
| 2 | Brutal | Neobrutalismo: crema, negro, bordes gruesos y sombras duras (Bebas Neue) | Cae de golpe, en saltos | Franjas amarillas y negras |
| 3 | Editorial | Póster tipográfico blanco y negro (Yeseva One) | El texto sube detrás de una máscara | Cortina negra |
| 4 | Pop | Azul rey y amarillo del Global Youth Day, menta de apoyo (Montserrat itálica) | Rebote tipo sticker | Círculo menta que crece |
| 5 | Cine | Negro, rojo telón y oro de marquesina, con grano y barras de película (Bebas Neue) | Enfoque lento desde desenfocado | Quemado blanco |

Se elige con `estilo` en `assets/js/config.js`. Cada estilo son solo variables al inicio de `style.css`.
Las tipografías Roman SD, Bebas Neue y Yeseva One vienen de DaFont (libres); archivos y licencias en `assets/fonts/`.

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

### El libro

| Hoja | Contenido |
|---|---|
| Registros | Todo lo que llega: folio, fecha, tipo, datos, responsable, playera, si ganó sorpresa |
| Playeras | Concentrado: quién **ya la pidió con Sociedad de Jóvenes** y quién la pide con el club, con Monto, Pagado, Saldo, Entregada y Notas (celdas amarillas = captura) |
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

- Confirmar la **fecha del conteo** (`inicio`) y el lugar en `config.js` (hoy: 1 de enero de 2027, 12:00 a. m.).
  Ojo: el registro abre cuando termina el conteo y la playera se pide antes del 12 de enero.
- Elegir el estilo (1 a 5).
- Opcional: poner la misma fecha en `ABRE` de `Code.gs` para que el backend tampoco acepte registros antes.
- Conectar el backend y pegar el `endpoint`.
- Confirmar `BASE_URL` en `tools/build.js` y la URL de `og:image` en `index.html`.
