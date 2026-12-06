import { apiFetch } from './api-client.js';

function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mostrarEstado(texto, tipo) {
  const estado = document.getElementById('estado-reserva');
  if (!estado) return;
  estado.textContent = texto;
  estado.className = 'estado-msg ' + (tipo || '');
}

async function cargarPuestosDisponibles() {
  const select = document.getElementById('select-puesto');
  try {
    const libres = await apiFetch('/computadores?estado=disponible');
    if (!libres) return;

    let opciones = '<option value="">Selecciona un equipo...</option>';
    if (libres.length === 0) {
      opciones = '<option value="">No hay equipos disponibles</option>';
    } else {
      libres.forEach((p) => {
        opciones += `<option value="${esc(p.id)}">${esc(p.id)} (Sala ${esc(p.sala)})</option>`;
      });
    }

    select.innerHTML = opciones;
  } catch (error) {
    select.innerHTML = '<option value="">Error al cargar equipos</option>';
  }
}

async function cargarReservas() {
  const contenedor = document.getElementById('reservas-cliente');
  try {
    const reservas = await apiFetch('/reservas');
    if (!reservas) return;

    if (reservas.length === 0) {
      contenedor.innerHTML = '<div class="panel"><p>No tienes reservas pendientes.</p></div>';
      return;
    }

    let html = `
      <div class="panel">
        <h3 style="margin-top: 0;">Mis reservas pendientes</h3>
        <div class="table-wrap">
        <table>
          <thead>
            <tr>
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
          <td><strong>${esc(r.puesto)}</strong></td>
          <td>${esc(r.hora)}</td>
          <td><button type="button" class="btn btn-danger btn-cancelar" data-id="${esc(r.id)}">Cancelar</button></td>
        </tr>
      `;
    });

    html += '</tbody></table></div></div>';
    contenedor.innerHTML = html;
  } catch (error) {
    contenedor.innerHTML = '<div class="panel"><p class="estado-msg error">No se pudieron cargar tus reservas.</p></div>';
  }
}

async function cancelarReserva(id) {
  if (!confirm('¿Cancelar esta reserva?')) return;

  try {
    await apiFetch(`/reservas/${id}`, { method: 'DELETE' });
    mostrarEstado('Reserva cancelada.', 'ok');
    cargarReservas();
  } catch (error) {
    mostrarEstado(error.message || 'No se pudo cancelar la reserva.', 'error');
  }
}

document.getElementById('reservas-cliente').addEventListener('click', (e) => {
  const boton = e.target.closest('.btn-cancelar');
  if (!boton) return;
  cancelarReserva(boton.dataset.id);
});

document.getElementById('form-reserva').addEventListener('submit', async (e) => {
  e.preventDefault();

  const inputFecha = document.getElementById('input-fecha');
  const inputHora = document.getElementById('input-hora');
  const select = document.getElementById('select-puesto');
  const boton = e.target.querySelector('button[type="submit"]');

  const fecha = inputFecha.value;
  const hora = inputHora.value;
  const puesto = select.value;

  if (!fecha || !hora || !puesto) {
    mostrarEstado('Completa la fecha, la hora y el computador.', 'error');
    return;
  }

  const programadaPara = new Date(`${fecha}T${hora}`);
  if (Number.isNaN(programadaPara.getTime())) {
    mostrarEstado('La fecha y hora no son válidas.', 'error');
    return;
  }

  try {
    boton.disabled = true;
    boton.textContent = 'Reservando...';

    await apiFetch('/reservas', {
      method: 'POST',
      body: JSON.stringify({ puesto, hora, programadaPara: programadaPara.toISOString() })
    });

    mostrarEstado('Reserva enviada. Queda pendiente de confirmación.', 'ok');
    cargarReservas();
    cargarPuestosDisponibles();
  } catch (error) {
    mostrarEstado(error.message || 'No se pudo crear la reserva.', 'error');
  } finally {
    boton.disabled = false;
    boton.textContent = 'Reservar';
  }
});

document.addEventListener('DOMContentLoaded', () => {
  const inputFecha = document.getElementById('input-fecha');
  const hoy = new Date();
  const fechaLocal = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  inputFecha.value = fechaLocal;
  inputFecha.min = fechaLocal;

  cargarPuestosDisponibles();
  cargarReservas();
});
