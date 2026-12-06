const BASE = process.env.TEST_BASE || 'http://localhost:3000/api';

let pasaron = 0;
let fallaron = 0;

function resultado(nombre, ok, detalle) {
  if (ok) {
    pasaron++;
    console.log(`[OK] ${nombre}`);
  } else {
    fallaron++;
    console.log(`[FALLA] ${nombre}: ${detalle}`);
  }
}

async function pedir(path, opciones = {}, cookie) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(opciones.headers || {})
    },
    ...opciones
  });
  const texto = await res.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  return { status: res.status, datos, setCookie: res.headers.get('set-cookie') };
}

async function login(email, password) {
  const r = await pedir('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  if (r.status !== 200) return { ok: false, cookie: '' };
  return { ok: true, cookie: r.setCookie ? r.setCookie.split(';')[0] : '' };
}

(async () => {
  try {
    const salud = await pedir('/health');
    resultado('health responde', salud.status === 200 && salud.datos && salud.datos.ok === true, JSON.stringify(salud.datos));

    const admin = await login('admin@cibercafe.cl', 'Admin1234');
    resultado('login administrador', admin.ok, 'no pudo iniciar sesión con el administrador');

    const malo = await pedir('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@cibercafe.cl', password: 'incorrecta123' })
    });
    resultado('login con contraseña mala devuelve 401', malo.status === 401, `status ${malo.status}`);

    const sinSesion = await pedir('/computadores');
    resultado('sin sesión la API responde 401', sinSesion.status === 401, `status ${sinSesion.status}`);

    const yo = await pedir('/auth/me', {}, admin.cookie);
    resultado('me devuelve el usuario', yo.status === 200 && yo.datos && yo.datos.usuario, `status ${yo.status}`);

    const cliente = await login('cliente@cibercafe.cl', 'Cliente1234');
    const crearCliente = await pedir('/computadores', {
      method: 'POST',
      body: JSON.stringify({ codigo: 'G88', sala: 'General', estado: 'disponible', motivo: '' })
    }, cliente.cookie);
    resultado('cliente no puede crear equipos (403)', crearCliente.status === 403, `status ${crearCliente.status}`);

    const sesionesCliente = await pedir('/sesiones', {}, cliente.cookie);
    resultado('cliente no ve sesiones (403)', sesionesCliente.status === 403, `status ${sesionesCliente.status}`);

    const invalido = await pedir('/computadores', {
      method: 'POST',
      body: JSON.stringify({ codigo: 'X1', sala: 'General', estado: 'disponible', motivo: '' })
    }, admin.cookie);
    resultado('código inválido devuelve 400', invalido.status === 400, `status ${invalido.status}`);

    const lista = await pedir('/computadores', {}, admin.cookie);
    const usados = new Set((lista.datos || []).map((c) => c.id));
    let codigo = 'G90';
    while (usados.has(codigo)) {
      codigo = 'G' + String(parseInt(codigo.slice(1), 10) + 1).padStart(2, '0');
    }

    const creado = await pedir('/computadores', {
      method: 'POST',
      body: JSON.stringify({ codigo, sala: 'General', estado: 'disponible', motivo: '' })
    }, admin.cookie);
    resultado('crear computador devuelve 201', creado.status === 201 && creado.datos && creado.datos.id === codigo, `status ${creado.status}`);

    const obtenido = await pedir(`/computadores/${codigo}`, {}, admin.cookie);
    resultado('leer el computador creado', obtenido.status === 200 && obtenido.datos && obtenido.datos.id === codigo, `status ${obtenido.status}`);

    const sinMotivo = await pedir(`/computadores/${codigo}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: 'falla' })
    }, admin.cookie);
    resultado('cambiar estado sin motivo devuelve 400', sinMotivo.status === 400, `status ${sinMotivo.status}`);

    const actualizado = await pedir(`/computadores/${codigo}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: 'falla', motivo: 'Prueba de mantenimiento' })
    }, admin.cookie);
    resultado('cambiar estado con motivo devuelve 200', actualizado.status === 200 && actualizado.datos && actualizado.datos.estado === 'falla', `status ${actualizado.status}`);

    const borrado = await pedir(`/computadores/${codigo}`, { method: 'DELETE' }, admin.cookie);
    resultado('eliminar el computador', borrado.status === 200, `status ${borrado.status}`);

    const logout = await pedir('/auth/logout', { method: 'POST' }, admin.cookie);
    resultado('logout responde y limpia la cookie', logout.status === 200 && logout.setCookie && logout.setCookie.includes('token='), `status ${logout.status}`);
  } catch (error) {
    fallaron++;
    console.log(`[FALLA] error general: ${error.message}`);
  }

  console.log(`\n${pasaron} pasaron, ${fallaron} fallaron`);
  process.exit(fallaron > 0 ? 1 : 0);
})();
