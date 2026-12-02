import { apiFetch } from './api-client.js';

const params = new URLSearchParams(window.location.search);
const equipoId = params.get('id');

function mostrarMensaje(texto, tipo) {
  const ok = document.getElementById('mensaje');
  const error = document.getElementById('mensaje-error');
  if (!ok || !error) return;
  ok.hidden = true;
  error.hidden = true;
  if (tipo === 'error') {
    error.textContent = texto;
    error.hidden = false;
  } else {
    ok.textContent = texto;
    ok.hidden = false;
  }
}

async function cargarDetalle() {
  if (!equipoId) {
    document.getElementById('titulo-equipo').textContent = 'Equipo no encontrado';
    mostrarMensaje('Falta el código del equipo en la URL.', 'error');
    return;
  }

  try {
    const equipo = await apiFetch(`/computadores/${encodeURIComponent(equipoId)}`);
    if (!equipo) return;

    document.getElementById('titulo-equipo').textContent = `Puesto ${equipo.id} - Sala ${equipo.sala}`;
    document.getElementById('estado-actual').textContent = equipo.estado.replace('_', ' ').toUpperCase();
    document.getElementById('select-estado').value = equipo.estado;
    document.getElementById('motivo-actual').textContent = equipo.motivo || 'Ninguno';
  } catch (error) {
    document.getElementById('titulo-equipo').textContent = 'Equipo no encontrado';
    mostrarMensaje('No se pudo cargar el equipo.', 'error');
  }
}

document.getElementById('form-detalle').addEventListener('submit', async (e) => {
  e.preventDefault();

  const nuevoEstado = document.getElementById('select-estado').value;
  const inputMotivo = document.getElementById('input-motivo');
  const errorMotivo = document.getElementById('error-motivo');
  const motivo = inputMotivo.value.trim();

  inputMotivo.classList.remove('input-error');
  errorMotivo.style.display = 'none';
  document.getElementById('mensaje').hidden = true;
  document.getElementById('mensaje-error').hidden = true;

  if (motivo === '') {
    inputMotivo.classList.add('input-error');
    errorMotivo.style.display = 'block';
    inputMotivo.focus();
    return;
  }

  try {
    await apiFetch(`/computadores/${encodeURIComponent(equipoId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: nuevoEstado, motivo })
    });

    document.getElementById('estado-actual').textContent = nuevoEstado.replace('_', ' ').toUpperCase();
    document.getElementById('motivo-actual').textContent = motivo;
    inputMotivo.value = '';
    mostrarMensaje('El estado se actualizó correctamente.', 'ok');
  } catch (error) {
    mostrarMensaje(error.message || 'No se pudo actualizar el estado.', 'error');
  }
});

document.addEventListener('DOMContentLoaded', cargarDetalle);
