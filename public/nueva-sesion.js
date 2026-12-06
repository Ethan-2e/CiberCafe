import { apiFetch } from './api-client.js';

async function cargarPuestosDisponibles() {
  try {
    const puestosLibres = await apiFetch('/computadores?estado=disponible');
    if (!puestosLibres) return;

    let opciones = '<option value="">Seleccione un equipo disponible...</option>';

    if (puestosLibres.length === 0) {
      opciones = '<option value="">No hay equipos disponibles en este momento</option>';
    } else {
      puestosLibres.forEach(p => {
        opciones += `<option value="${p.id}">${p.id} (Sala ${p.sala})</option>`;
      });
    }

    document.getElementById('select-puesto').innerHTML = opciones;
  } catch (error) {
    console.error('Error al cargar equipos:', error);
    document.getElementById('select-puesto').innerHTML = '<option value="">Error al cargar equipos</option>';
  }
}

function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mostrarEstadoReservas(texto, tipo) {
  const estado = document.getElementById('estado-reservas');
  if (!estado) return;
  estado.textContent = texto;
  estado.className = 'estado-msg ' + (tipo || '');
}

async function cargarReservasPendientes() {
  const contenedor = document.getElementById('reservas-pendientes');
  if (!contenedor) return;

  try {
    const reservas = await apiFetch('/reservas');
    if (!reservas) return;

    if (reservas.length === 0) {
      contenedor.innerHTML = '<p>No hay reservas pendientes.</p>';
      return;
    }

    let html = `
      <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Cliente</th>
            <th>Computador</th>
            <th>Hora</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
    `;

    reservas.forEach((r) => {
      html += `
        <tr>
          <td>${esc(r.cliente)}</td>
          <td><strong>${esc(r.puesto)}</strong></td>
          <td>${esc(r.hora)}</td>
          <td>
            <button type="button" class="btn btn-primary btn-confirmar" data-id="${esc(r.id)}">Confirmar</button>
            <button type="button" class="btn btn-danger btn-cancelar-reserva" data-id="${esc(r.id)}">Cancelar</button>
          </td>
        </tr>
      `;
    });

    html += '</tbody></table></div>';
    contenedor.innerHTML = html;
  } catch (error) {
    console.error('Error al cargar reservas:', error);
    contenedor.innerHTML = '<p class="estado-msg error">No se pudieron cargar las reservas.</p>';
  }
}

async function confirmarReserva(id) {
  try {
    await apiFetch(`/reservas/${id}/confirmar`, { method: 'PATCH' });
    mostrarEstadoReservas('Reserva confirmada. Sesión iniciada.', 'ok');
    cargarReservasPendientes();
    cargarPuestosDisponibles();
  } catch (error) {
    console.error(error);
    mostrarEstadoReservas(error.message || 'No se pudo confirmar la reserva.', 'error');
  }
}

async function cancelarReserva(id) {
  if (!confirm('¿Cancelar esta reserva?')) return;

  try {
    await apiFetch(`/reservas/${id}`, { method: 'DELETE' });
    mostrarEstadoReservas('Reserva cancelada.', 'ok');
    cargarReservasPendientes();
  } catch (error) {
    console.error(error);
    mostrarEstadoReservas(error.message || 'No se pudo cancelar la reserva.', 'error');
  }
}

document.getElementById('reservas-pendientes').addEventListener('click', (e) => {
  const confirmar = e.target.closest('.btn-confirmar');
  if (confirmar) {
    confirmarReserva(confirmar.dataset.id);
    return;
  }

  const cancelar = e.target.closest('.btn-cancelar-reserva');
  if (cancelar) cancelarReserva(cancelar.dataset.id);
});

document.getElementById('form-sesion').addEventListener('submit', async (e) => {
  e.preventDefault();

  const cliente = document.getElementById('input-cliente').value.trim();
  const puesto = document.getElementById('select-puesto').value;

  if (!puesto) {
    alert('Selecciona un equipo disponible.');
    return;
  }

  const ahora = new Date();
  const horaInicio = ahora.getHours().toString().padStart(2, '0') + ':' + ahora.getMinutes().toString().padStart(2, '0');

  try {
    await apiFetch('/sesiones', {
      method: 'POST',
      body: JSON.stringify({ puesto, cliente, inicio: horaInicio })
    });

    alert(`Sesión iniciada correctamente para ${cliente} en el puesto ${puesto}`);
    window.location.href = 'sesiones.html';
  } catch (error) {
    console.error(error);
    alert(error.message || 'Hubo un error al iniciar la sesión.');
  }
});

document.addEventListener('DOMContentLoaded', cargarPuestosDisponibles);
document.addEventListener('DOMContentLoaded', cargarReservasPendientes);
