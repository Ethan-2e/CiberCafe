import { apiFetch } from './api-client.js';

function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mostrarEstado(texto, tipo) {
  const estado = document.getElementById('estado-sesiones');
  if (!estado) return;
  estado.textContent = texto;
  estado.className = 'estado-msg ' + (tipo || '');
}

async function cargarSesiones() {
  const contenedor = document.getElementById('sesiones-content');
  try {
    const sesiones = await apiFetch('/sesiones');
    if (!sesiones) return;

    if (sesiones.length === 0) {
      contenedor.innerHTML = '<div class="panel"><p>No hay sesiones activas en este momento.</p></div>';
      return;
    }

    let html = `
      <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Puesto</th>
            <th>Cliente</th>
            <th>Inicio</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
    `;

    sesiones.forEach(s => {
      html += `
        <tr>
          <td><strong>${esc(s.puesto)}</strong></td>
          <td>${esc(s.cliente)}</td>
          <td>${esc(s.inicio)}</td>
          <td><button type="button" class="btn btn-danger btn-finalizar" data-id="${esc(s.id)}" data-puesto="${esc(s.puesto)}">Finalizar</button></td>
        </tr>
      `;
    });

    html += '</tbody></table></div>';
    contenedor.innerHTML = html;
  } catch (error) {
    contenedor.innerHTML = '<div class="panel"><p class="estado-msg error">No se pudieron cargar las sesiones.</p></div>';
  }
}

async function finalizarSesion(idSesion, idPuesto) {
  const confirmar = confirm(`¿Estás seguro de finalizar la sesión del puesto ${idPuesto}?`);
  if (!confirmar) return;

  try {
    await apiFetch(`/sesiones/${idSesion}`, { method: 'DELETE' });
    mostrarEstado(`Sesión del puesto ${idPuesto} finalizada.`, 'ok');
    cargarSesiones();
  } catch (error) {
    mostrarEstado(error.message || 'No se pudo finalizar la sesión.', 'error');
  }
}

document.getElementById('sesiones-content').addEventListener('click', (e) => {
  const boton = e.target.closest('.btn-finalizar');
  if (!boton) return;
  finalizarSesion(boton.dataset.id, boton.dataset.puesto);
});

document.addEventListener('DOMContentLoaded', cargarSesiones);
