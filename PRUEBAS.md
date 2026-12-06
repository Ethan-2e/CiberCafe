# Pruebas

Este archivo lo armamos para ir dejando anotadas las pruebas que hicimos mientras terminábamos el proyecto. Algunas las hicimos con `curl`, otras con el script de `npm test` y otras revisando la página en el navegador. La idea es que otra persona pueda repetir los mismos pasos y ver si todo sigue funcionando.

La dirección que usamos es `https://100-51-163-177.sslip.io`. Si el dominio cambia, hay que reemplazarlo en los comandos. Para las pruebas locales, la API queda en `http://localhost:3000/api`.

## Precondiciones

- El backend levantado con `npm start` y con los datos del seed (`npm run seed`).
- La instancia con HTTPS funcionando, o el servidor local en el puerto 3000.
- Los usuarios del seed: `admin@cibercafe.cl` con `Admin1234`, `operador@cibercafe.cl` con `Operador1234` y `cliente@cibercafe.cl` con `Cliente1234`.

## 1. Revisar que el servidor esté arriba

Partimos por el endpoint de salud, que es el más rápido para saber si la API y la base de datos están conectadas.

Comando:
```
curl -s https://100-51-163-177.sslip.io/api/health
```
Esperado: `{"ok":true,"db":true}`.
Obtenido: `{"ok":true,"db":true}`.
Estado: OK.

También revisamos que el HTTP mande a HTTPS:
```
curl -I http://100-51-163-177.sslip.io
```
Esperado: `301` con la ubicación en `https://`.
Obtenido: `301` hacia `https://100-51-163-177.sslip.io/`.
Estado: OK.

## 2. Login y ciclo de sesión

Login válido con el administrador:
```
curl -i -c cookies.txt -H "Content-Type: application/json" -d '{"email":"admin@cibercafe.cl","password":"Admin1234"}' https://100-51-163-177.sslip.io/api/auth/login
```
Esperado: `200` y una cookie `token` con `HttpOnly`, `Secure` y `SameSite=Lax`.
Obtenido: `200` y la cookie apareció con esas banderas.
Estado: OK.

Login con contraseña mala:
```
curl -i -H "Content-Type: application/json" -d '{"email":"admin@cibercafe.cl","password":"mala12345"}' https://100-51-163-177.sslip.io/api/auth/login
```
Esperado: `401`.
Obtenido: `401` con `{"error":"Credenciales inválidas"}`.
Estado: OK.

Recuperar la identidad con la cookie:
```
curl -b cookies.txt https://100-51-163-177.sslip.io/api/auth/me
```
Esperado: `200` con los datos del administrador.
Obtenido: `200` con nombre, correo y rol.
Estado: OK.

Salir y comprobar que la sesión queda cerrada:
```
curl -b cookies.txt -X POST https://100-51-163-177.sslip.io/api/auth/logout
curl https://100-51-163-177.sslip.io/api/computadores
```
Esperado: logout `200` y la ruta protegida `401` sin cookie.
Obtenido: logout `200` y `401` en `/api/computadores`.
Estado: OK.

## 3. Acceso sin sesión y permisos

Sin la cookie, los datos no se entregan:
```
curl -i https://100-51-163-177.sslip.io/api/computadores
```
Esperado: `401`.
Obtenido: `401` con `{"error":"No autenticado"}`.
Estado: OK.

Con el cliente no se pueden modificar datos. Primero obtenemos su cookie:
```
curl -c cookies-cliente.txt -H "Content-Type: application/json" -d '{"email":"cliente@cibercafe.cl","password":"Cliente1234"}' https://100-51-163-177.sslip.io/api/auth/login
curl -b cookies-cliente.txt -H "Content-Type: application/json" -d '{"codigo":"G88","sala":"General","estado":"disponible","motivo":""}' https://100-51-163-177.sslip.io/api/computadores
```
Esperado: `403`.
Obtenido: `403` con `{"error":"Sin permisos"}`.
Estado: OK.

El cliente tampoco ve sesiones ni incidencias:
```
curl -b cookies-cliente.txt https://100-51-163-177.sslip.io/api/sesiones
curl -b cookies-cliente.txt https://100-51-163-177.sslip.io/api/incidencias
```
Esperado: `403` en ambos.
Obtenido: `403` en ambos.
Estado: OK.

## 4. Datos inválidos

Mandamos datos malos a propósito y anotamos lo que pasó. En todos los casos la respuesta fue `400` y no llegó nada raro a MongoDB:

- Un código que no sigue el formato (`X1` con sala `General`) devuelve `400`.
- Una sala que no existe (`Otra`) devuelve `400`.
- Un estado que no corresponde (`roto`) devuelve `400`.
- Cambiar el estado sin motivo devuelve `400`, porque el motivo es obligatorio.
- Una sesión con el cliente vacío devuelve `400`.
- Una hora con formato raro (`25:99`) devuelve `400`.
- Una incidencia con una descripción muy corta devuelve `400`.

También probamos reservar dos veces el mismo puesto a la misma fecha y hora; la segunda devuelve `409` porque ya hay una reserva pendiente.

Estado: OK.

## 5. CRUD de un computador

Seguimos un mismo registro con su código para probar crear, leer, actualizar y eliminar.

Crear:
```
curl -b cookies.txt -H "Content-Type: application/json" -d '{"codigo":"G95","sala":"General","estado":"disponible","motivo":""}' https://100-51-163-177.sslip.io/api/computadores
```
Esperado: `201` con el equipo creado.
Obtenido: `201` con `id` `G95`.
Estado: OK.

Leer:
```
curl -b cookies.txt https://100-51-163-177.sslip.io/api/computadores/G95
```
Esperado: `200` con el equipo `G95`.
Obtenido: `200`.
Estado: OK.

Actualizar:
```
curl -b cookies.txt -X PATCH -H "Content-Type: application/json" -d '{"estado":"falla","motivo":"Prueba de mantenimiento"}' https://100-51-163-177.sslip.io/api/computadores/G95
```
Esperado: `200` con estado `falla`.
Obtenido: `200` con `"estado":"falla"`.
Estado: OK.

Eliminar:
```
curl -b cookies.txt -X DELETE https://100-51-163-177.sslip.io/api/computadores/G95
curl -b cookies.txt https://100-51-163-177.sslip.io/api/computadores/G95
```
Esperado: el primer `curl` `200` con `{"ok":true}` y el segundo `404`.
Obtenido: `200` y luego `404`.
Estado: OK.

## 6. Sesiones e incidencias

- Asignamos una sesión a un equipo disponible y el equipo pasó a `en_uso`. La sesión apareció en la lista de activas.
- Finalizamos la sesión y el equipo volvió a `disponible`.
- Si el equipo tenía una incidencia abierta al momento de finalizar la sesión, quedó en `falla` y no en `disponible`.
- Registramos una incidencia con una descripción de más de cinco caracteres y el equipo quedó en `falla`.
- Eliminamos la incidencia y, si no quedaban otras fallas ni sesiones, el equipo volvió a `disponible`.

Estado: OK.

## 7. Reservas

- El cliente reservó un puesto con fecha y hora futuras y quedó `pendiente`.
- El operador la confirmó desde la página de nueva sesión; se creó la sesión y el puesto quedó en `en_uso`.
- El cliente pudo cancelar una reserva pendiente propia.
- El cliente no ve las reservas de otros usuarios.
- No se puede crear dos veces una reserva del mismo puesto a la misma fecha y hora.
- Las reservas pendientes que pasan más de 30 minutos desde la hora reservada pasan solas a `expirada`.

Estado: OK.

## 8. Persistencia tras reiniciar la API

Para comprobar que los datos no viven solo en la memoria de Express:

1. Creamos un computador de prueba con `curl` y anotamos su código y su estado.
2. Reiniciamos solo la API con `sudo systemctl restart cibercafe-api`.
3. Consultamos el mismo código de nuevo.

Esperado: el mismo registro con los mismos valores y el mismo `_id`.
Obtenido: el registro seguía ahí con el mismo código, estado y `_id`. No se vació la base ni se corrió el seed entre medio.
Estado: OK.

## 9. Pruebas con npm test

Dejamos un script que repite las pruebas principales de la API:
```
npm test
```
Esperado: pasa la revisión de salud, el login, los permisos, los datos inválidos y el CRUD de un computador, y termina mostrando cuántas pasaron y cuántas fallaron.
Obtenido: todas las pruebas pasaron y el script terminó con código 0.
Estado: OK.

Nota: para correrlo hace falta el backend arriba con los datos del seed.

## 10. Pruebas en la página

El resto lo fuimos probando en el navegador, entrando con los usuarios del seed.

1. Iniciamos sesión con el administrador y llegamos al panel operativo. Se ven las tarjetas de disponibles, en uso y fallas, y las salas con sus puestos.
2. Abrimos un puesto y le cambiamos el estado poniendo un motivo. El mensaje de éxito apareció y el estado se actualizó.
3. Creamos un puesto nuevo desde la gestión de equipos y apareció en el panel.
4. Asignamos una sesión a un equipo disponible y la sesión apareció en la lista de sesiones activas.
5. Finalizamos esa sesión y el equipo volvió a quedar disponible.
6. Registramos una incidencia con una descripción de más de cinco caracteres y el equipo quedó en falla.
7. Eliminamos la incidencia y el equipo volvió a disponible.
8. En el detalle de un equipo agregamos un comentario y apareció en la lista; también pudimos editarlo y borrarlo.
9. Recargamos la página varias veces y los cambios se mantuvieron.
10. Cerramos sesión y entramos como cliente. Ahí no aparece la gestión de equipos, solo la vista para reservar.

## 11. Pantallas y teclado

Revisamos la página en 390 px y en 1366 px. En el celular las tarjetas se ponen una debajo de otra, el formulario de login no desborda y las tablas se pueden desplazar horizontalmente sin romper el resto.

También recorrimos la página solo con `Tab`. Los enlaces, botones, selects e inputs se pueden usar con teclado y el foco se nota bien.

## 12. Reinicio de la instancia

Reiniciamos la instancia para ver si el servicio partía solo:
```
sudo reboot
```
Cuando volvió a responder, entramos de nuevo y corrimos otra vez el endpoint de salud. Respondió `{"ok":true,"db":true}` sin tener que iniciar nada a mano.

## Resultado y pendientes

Todas las pruebas de arriba dieron el resultado esperado. Nos quedó pendiente confirmar la URL final desde una red externa el día de la entrega, porque a veces el proveedor bloquea el tráfico entrante.

La versión probada es el último commit de `main`, el mismo que se declara al final del README. Si algo falla más adelante, lo primero que revisaríamos es el estado del servicio con `sudo systemctl status cibercafe-api` y los últimos logs con `sudo journalctl -u cibercafe-api -n 50 --no-pager`.
