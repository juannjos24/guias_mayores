# Backend en servidor propio (EC2)

La invitación sigue en GitHub Pages. Solo el formulario se manda a este servicio, que guarda el registro
(SQLite + Excel, fuera del repositorio) y envía el correo por Gmail con el Excel adjunto. Responde igual
que `backend/Code.gs`, así que en la página solo se llena `endpoint` en `assets/js/config.js`.

## Requisitos

1. **IP fija (Elastic IP)** en la instancia. Sin ella la IP cambia cada vez que se apaga y la dirección deja de servir.
2. **HTTPS**: GitHub Pages es https y el navegador bloquea envíos a http. Sin dominio propio se usa
   `IP-CON-GUIONES.sslip.io` (ej. `18-226-82-148.sslip.io`) con certificado de Let's Encrypt (`certbot --nginx -d …`).
3. **Gmail**: una cuenta con verificación en dos pasos y una **contraseña de aplicación**
   (<https://myaccount.google.com/apppasswords>). Gmail permite unos 500 correos al día.

## Instalación

```bash
sudo apt install -y python3-openpyxl
sudo mkdir -p /opt/emperadores && sudo cp servidor.py /opt/emperadores/
sudo cp emperadores.env.ejemplo /etc/emperadores.env && sudo chmod 600 /etc/emperadores.env
sudo nano /etc/emperadores.env                      # cuenta, contraseña de aplicación, destinatarios, clave del Excel
sudo cp emperadores.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now emperadores
# nginx: ver nginx-emperadores.conf, después:
sudo nginx -t && sudo systemctl reload nginx
```

En la página: `endpoint: 'https://IP-CON-GUIONES.sslip.io/emperadores/api'`.

## Uso

| Qué | Cómo |
|---|---|
| Ver si responde | `curl https://…/emperadores/api` → `{"ok": true, "total": 0, "sorpresasRestantes": 20}` |
| Bajar el Excel | `https://…/emperadores/api/excel?clave=LA_CLAVE` |
| Correo de prueba | `sudo systemd-run --quiet --wait --pty -p EnvironmentFile=/etc/emperadores.env -p DynamicUser=yes -p StateDirectory=emperadores -E EMP_DATOS=/var/lib/emperadores python3 /opt/emperadores/servidor.py correo` |
| Reiniciar sorpresas (borra todo) | igual que arriba, con `reiniciar` en vez de `correo` |
| Bitácora | `journalctl -u emperadores -f` |

Los datos están en `/var/lib/emperadores/` (`registros.db` y `Registro Emperadores.xlsx`).
Para probar otra vez desde el mismo dispositivo: «Registrar a otra persona» en la barra del modo revisión.

## Instalación actual

Instalado el 30 de diciembre de 2026 en `https://18-226-82-148.sslip.io/emperadores/api`, con un sitio propio de nginx
(`/etc/nginx/sites-available/emperadores`) independiente del de pastoral. Tras cambiar `/etc/emperadores.env`:
`sudo systemctl restart emperadores`. Si la IP de la instancia cambia hay que repetir el certificado con el
nombre nuevo y actualizar `endpoint` en `assets/js/config.js`.
