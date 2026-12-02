# Pruebas

Este archivo lo armé para ir dejando anotadas las pruebas que hice mientras terminaba el proyecto. No usé ningún framework de testing, asique la mayoría las hice a mano con `curl` y otras revisando la página en el navegador. La idea es que otra persona pueda repetir los mismos pasos y ver si todo sigue funcionando.

La dirección que usé es `https://100-51-163-177.sslip.io`. Si el dominio cambia, hay que reemplazarlo en los comandos.

## Primero, revisar que el servidor esté arriba

Partí por el endpoint de salud, que es el más rápido para saber si la API y la base de datos están conectadas:

```
curl -s https://100-51-163-177.sslip.io/api/health
```

Tiene que devolver `{"ok":true,"db":true}`. Si aparece `"db":false`, significa que la API está corriendo pero no logró conectarse a MongoDB.

Después revisé que el HTTP mande a HTTPS:

```
curl -I http://100-51-163-177.sslip.io
```

Me dio un `301` con la ubicación en `https://`. También probé abrir archivos que no deberían ser públicos, como `/.env`, `/atlas-credentials.env` y `/server/index.js`. En los tres casos la respuesta fue `404`, que es lo que se esperaba.

## Login y permisos

Para el login usé el usuario administrador que crea el seed:

```
curl -i -c cookies.txt -H "Content-Type: application/json" -d '{"email":"admin@cibercafe.cl","password":"Admin1234"}' https://100-51-163-177.sslip.io/api/auth/login
```

La respuesta fue `200` y en las cabeceras apareció la cookie `token` con `HttpOnly`, `Secure` y `SameSite=Lax`. Esa cookie después la usé para pedir el usuario actual:

```
curl -b cookies.txt https://100-51-163-177.sslip.io/api/auth/me
```

Y me devolvió los datos del administrador.

También probé el caso contrario, con una contraseña mala, y ahí la API respondió `401`. Si el correo viene mal escrito, responde `400`.

Para ver que no cualquiera puede entrar a los datos, hice la misma consulta sin la cookie:

```
curl -i https://100-51-163-177.sslip.io/api/computadores
```

Ahí tiene que salir `401`. Y para probar los permisos entré con el usuario cliente y traté de crear un computador. Esa petición devolvió `403`, porque el cliente solo puede mirar el panel.

## Datos inválidos

Una parte que quería comprobar bien era que el backend no aceptara cualquier cosa. Mandé datos malos a propósito y anoté lo que pasó:

- Un código que no sigue el formato (`X1` con sala `General`) devuelve `400`.
- Una sala que no existe (`Otra`) devuelve `400`.
- Un estado que no corresponde (`roto`) devuelve `400`.
- Una sesión con el cliente vacío devuelve `400`.
- Una hora con formato raro (`25:99`) devuelve `400`.
- Una incidencia con una descripción muy corta devuelve `400`.

En todos los casos la respuesta fue `400` con un mensaje de error, así que no llegó nada raro a MongoDB.

## Pruebas en la página

El resto lo fui probando en el navegador, entrando con los usuarios del seed.

1. Inicié sesión con el administrador y llegué al panel operativo. Se ven las tarjetas de disponibles, en uso y fallas, y las salas con sus puestos.
2. Abrí un puesto y le cambié el estado poniendo un motivo. El mensaje de éxito apareció y el estado se actualizó.
3. Creé un puesto nuevo desde la gestión de equipos y apareció en el panel.
4. Asigné una sesión a un equipo disponible y la sesión apareció en la lista de sesiones activas.
5. Finalicé esa sesión y el equipo volvió a quedar disponible.
6. Registré una incidencia con una descripción de más de cinco caracteres y el equipo quedó en falla.
7. Eliminé la incidencia y el equipo volvió a disponible.
8. Recargué la página varias veces y los cambios se mantuvieron.
9. Cerré sesión y entré como cliente. Ahí no aparece la gestión de equipos, solo el panel.

## Pantallas y teclado

Revisé la página en 390 px y en 1366 px. En el celular las tarjetas se ponen una debajo de otra y las tablas se pueden desplazar horizontalmente sin romper el resto.

También recorrí la página solo con `Tab`. Los enlaces, botones, selects e inputs se pueden usar con teclado y el foco se nota bien.

## Reinicio de la instancia

Por último reinicié la instancia para ver si el servicio partía solo:

```
sudo reboot
```

Cuando volvió a responder, entré de nuevo y corrí otra vez el endpoint de salud. Respondió `{"ok":true,"db":true}` sin tener que iniciar nada a mano, así que el servicio con systemd quedó funcionando.

## Resultado

Todas las pruebas de arriba dieron el resultado esperado. Si alguna falla más adelante, lo primero que revisaría es el estado del servicio con `sudo systemctl status cibercafe-api` y los últimos logs con `sudo journalctl -u cibercafe-api -n 50 --no-pager`.
