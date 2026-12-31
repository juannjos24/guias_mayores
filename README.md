# Invitación · Club de Guías Mayores Emperadores

Invitación interactiva y personalizada (HTML, CSS y JavaScript sin dependencias) publicada en GitHub Pages:
<https://juannjos24.github.io/guias_mayores/>

## Cómo funciona

Va por **pantallas**: cada una reemplaza a la anterior.

1. **Conteo** hasta la hora de revelación (`inicio` en `assets/js/config.js`). Mientras corre no hay nada más.
2. **La carta** aparece sola al terminar el conteo. Debajo van las 20 monedas con cuántas sorpresas quedan
   y el botón **Registrarme**.
3. **Registro en 4 pasos**: tipo y nombre · datos (y responsable si es menor) · playera en 3D con el total
   de la inscripción · revisar y sellar.
4. **Resultado**: una moneda se lanza al aire, cae y estalla; sale el lema y después dice si **ganó sorpresa o no**.
   Lo decide el servidor por orden de llegada.

Un solo registro por dispositivo (cookie + localStorage): al volver solo se ve el resultado.

## Modo revisión (solo la directiva)

Se entra una vez con `…/?k=LA_LLAVE`. La llave desaparece de la dirección al instante y queda guardada en ese
dispositivo; arriba aparece la barra **Modo revisión** con *Ver conteo*, *Saltar el conteo*, *Registrar a otra
persona* (libera el dispositivo) y *Salir*. En el repositorio solo está la huella de la llave (`llaveHash`);
sin ella no se puede saltar el conteo y el servidor rechaza registros antes de la fecha.

## Personalizar el nombre

- Rápido: `…/?n=Juan`.
- Con vista previa propia en WhatsApp: agrega el nombre en `tools/invitados.txt` y corre
  `node tools/build.js`. Genera `/juan/`, su imagen en `assets/og/` y la lista en `enlaces.md`.

## Qué se edita y dónde

| Archivo | Qué tiene |
|---|---|
| `assets/js/config.js` | Fecha del conteo, lugar, sorpresas, cuotas, fecha límite de pago, tallaje y la dirección del servidor |
| `index.html` | Texto de la carta y de cada pantalla. Tras editarlo corre `node tools/build.js` |
| `app.js` | Conteo, pantallas, visor 3D, pasos del registro, envío y resultado |
| `style.css` | Identidad (mármol púrpura, oro y pergamino) y la sección de la playera (colores GYD) |
| `tools/build.js` | Páginas por invitado |
| `src/img/` | Imágenes de referencia. La página no las usa |

Al cambiar `app.js`, `style.css` o `config.js` sube el número de `?v=` en `index.html` para que los
navegadores no usen la copia vieja.

## Cuota de inscripción

Plataforma ($30, o $15 si ya tiene cuenta en Club Virtual) + seguro ($60) + playera ($120 si la pide con el club).
Se muestra en el paso de la playera, en la revisión, en el resultado y en los correos. Los montos están en
`config.js` y también en la configuración del servidor: si cambias uno, cambia los dos.

## Registros y correos

GitHub Pages no ejecuta código de servidor. El formulario se envía al servidor de la directiva (`endpoint` en
`config.js`), que guarda cada registro, reparte las sorpresas, manda un correo a la directiva con el Excel
adjunto y una confirmación a quien se inscribió. Ese programa, sus datos y sus contraseñas viven solo en el
servidor: no están en este repositorio.

Respaldos opcionales en `config.js`: `respaldoUrl` (un servicio de formularios que manda otro correo) y
`whatsapp` (si todo falla, el invitado ve un botón que manda sus datos por WhatsApp).
