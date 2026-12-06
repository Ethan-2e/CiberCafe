# CiberCafé Nova

CiberCafé Nova es una página para administrar un cibercafé. La idea es que un operador pueda ver qué computadores están libres, en uso o con falla, asignar sesiones a los clientes y dejar registradas las incidencias. También existe un usuario cliente, que entra a una página simple para reservar una sesión y no ve las opciones de gestión.

El proyecto lo hicimos para la Entrega 3. La página está funcionando en https://100-51-163-177.sslip.io y el código está en https://github.com/Ethan-2e/CiberCafe.

## Quiénes somos

- Ethan Pérez
- Valeria Meza
- Vicente Méndez

## Cómo está armado

El backend está hecho con Node.js, Express y MongoDB Atlas, usando Mongoose para los modelos. El frontend es HTML, CSS y JavaScript normal, sin framework, y está todo dentro de `public/`. Lo dejamos así porque fue el enfoque que nos autorizó el profesor para esta entrega. En la instancia, Nginx sirve esos archivos y manda las rutas `/api` al backend, que queda corriendo con systemd.

La estructura es esta:

public/   la interfaz
server/   la API, los modelos y el seed
deploy/   los archivos de nginx y systemd

La sesión funciona con un token JWT que se guarda en una cookie `HttpOnly`, así que desde JavaScript no se puede leer. En producción esa cookie también va con `Secure` y `SameSite=Lax`.

## Qué se necesita

- Node.js 18 o superior
- Una base de datos en MongoDB Atlas

## Cómo levantarlo en local

1. Instalar las dependencias con `npm install`.
2. Copiar `.env.example` a `.env` y completar los valores.
3. Cargar los datos iniciales con `npm run seed`.
4. Levantar el backend con `npm start`.
5. Abrir `public/login.html` con un servidor estático o entrar a la instancia.

La API queda en `http://localhost:3000/api`.

## Variables de entorno

El proyecto usa estas variables:

- `PORT`: puerto del backend. Por defecto es `3000`.
- `NODE_ENV`: el entorno en que corre.
- `MONGODB_URI`: la cadena de conexión de MongoDB Atlas.
- `JWT_SECRET`: el secreto con el que se firman los tokens.
- `CLIENT_ORIGIN`: el origen que se permite en CORS.
- `COOKIE_SECURE`: se pone en `true` cuando hay HTTPS.

## Scripts

- `npm start`: inicia el backend.
- `npm run dev`: lo inicia con nodemon.
- `npm run seed`: carga las salas, los computadores, los datos de ejemplo y los usuarios.
- `npm run seed:clean`: carga solo las salas, los computadores y los usuarios, sin sesiones ni incidencias de ejemplo.

El seed deja 30 computadores repartidos en las salas General, Gamer y Grupal, además de un par de sesiones y de incidencias para que se vea algo en el panel desde el principio. También crea estos usuarios:

- `admin@cibercafe.cl` con contraseña `Admin1234`, rol administrador.
- `operador@cibercafe.cl` con contraseña `Operador1234`, rol operador.
- `cliente@cibercafe.cl` con contraseña `Cliente1234`, rol cliente.

## Qué se puede hacer

Al entrar con un operador o administrador se ve el panel operativo, con el resumen de equipos disponibles, en uso y con falla. Desde ahí se puede cambiar el estado de un computador y dejar el motivo. También se pueden agregar o eliminar equipos, crear una sesión para un cliente, finalizarla y registrar o borrar incidencias. Cuando se registra una incidencia, el equipo queda marcado en falla; cuando se elimina, vuelve a quedar disponible si no tiene otras fallas o sesiones activas. En el detalle de cada equipo hay un espacio de comentarios para ir dejando notas internas (mantenimiento, incidencias, reservas).

El usuario cliente entra directo a una página para reservar: elige un computador disponible, una fecha y una hora, y la reserva queda pendiente. En la página de nueva sesión, el operador o el administrador la puede confirmar o cancelar. Si pasan más de 30 minutos desde la hora reservada y nadie la confirma, se cancela sola.

También hicimos una página de registro (`public/registro.html`) para que la gente se cree una cuenta sola. Esos usuarios quedan siempre con el rol `cliente`; los operadores y administradores los creamos a mano en la base de datos.

## Endpoints

Los principales son estos:

- `GET /api/health`: revisa si la API y la base de datos están bien.
- `POST /api/auth/login`: inicia sesión.
- `POST /api/auth/register`: registra un usuario como cliente.
- `POST /api/auth/logout`: cierra la sesión.
- `GET /api/auth/me`: devuelve el usuario de la sesión actual.
- `GET /api/computadores` y `GET /api/computadores/:codigo`: listan y muestran equipos.
- `POST`, `PATCH` y `DELETE` en `/api/computadores`: crean, actualizan y eliminan equipos, solo para operador o administrador.
- `POST`, `PATCH` y `DELETE` en `/api/computadores/:codigo/notas`: crean, editan y eliminan comentarios en un equipo. Cada quien puede editar los suyos y el administrador cualquiera.
- `GET /api/sesiones`, `POST /api/sesiones` y `DELETE /api/sesiones/:id`: listan, crean y finalizan sesiones.
- `GET /api/incidencias`, `POST /api/incidencias` y `DELETE /api/incidencias/:id`: listan, crean y eliminan incidencias.
- `GET /api/reservas`, `POST /api/reservas`, `PATCH /api/reservas/:id/confirmar` y `DELETE /api/reservas/:id`: listan, crean, confirman y cancelan reservas.

Todo lo que no es de autenticación pide sesión. La gestión (crear, editar y eliminar equipos, sesiones e incidencias) pide rol de operador o administrador, igual que leer sesiones, incidencias y el detalle de un equipo. El cliente puede listar los equipos, reservar y cancelar sus reservas; no puede ver la gestión. En las reservas, la edición y la eliminación están limitadas a quien creó la reserva o al staff.

## Seguridad

Las contraseñas se guardan con bcrypt, nunca en texto plano. La sesión va en una cookie `HttpOnly`, y en producción también `Secure` y `SameSite=Lax`. Las rutas validan los datos antes de llegar a MongoDB y responden `400` cuando algo viene mal, `401` cuando no hay sesión y `403` cuando el usuario no tiene permisos.

Además usamos Helmet, CORS restringido al origen del cliente y un límite de intentos en el login. En la instancia el sitio funciona con HTTPS usando un certificado de Let's Encrypt. Los archivos `.env` y las credenciales no se sirven desde `public/`.

## Despliegue

En la instancia el repositorio está en `/var/www/html/project`. Nginx sirve la carpeta `public/` y redirige `/api` al backend en el puerto `3000`. El backend corre con la unidad `cibercafe-api.service`, que se reinicia sola si se cae. Los archivos de referencia quedaron en `deploy/nginx.conf` y `deploy/cibercafe-api.service`.

El certificado se instaló con Certbot y el servidor redirige el HTTP a HTTPS.

Para actualizar la instancia con una versión nueva se hace `git pull` en `/var/www/html/project` y después `sudo systemctl restart cibercafe-api`. La versión que quedó desplegada es la del commit que se indica al final.

## Accesibilidad

Los formularios tienen sus etiquetas asociadas con `for` e `id`, los mensajes de error y de estado se anuncian con `role="alert"` o `aria-live`, y se puede navegar con el teclado porque el foco se ve. En pantallas chicas las tablas se pueden desplazar horizontalmente para que no se rompa el resto de la página.

## Pruebas

Las pruebas que fuimos haciendo están en `PRUEBAS.md`, con los comandos y lo que debería salir en cada caso. Además dejamos un script que corre las pruebas principales de la API con `npm test` (tiene que estar el backend levantado y con los datos del seed).

## Commit evaluado

Se completa al final con el hash del último commit funcional.
