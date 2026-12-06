import { apiFetch, obtenerUsuarioActual } from './api-client.js';

const params = new URLSearchParams(window.location.search);
const equipoId = params.get('id');

let usuarioActual = null;
let equipoActual = null;

function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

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

function mostrarMensajeNotas(texto, tipo) {
  const el = document.getElementById('mensaje-notas');
  if (!el) return;
  el.hidden = false;
  el.textContent = texto;
  el.className = 'estado-msg ' + (tipo === 'error' ? 'error' : 'ok');
}

function formatearFecha(fecha) {
  if (!fecha) return '';
  const d = new Date(fecha);
  return isNaN(d.getTime()) ? '' : d.toLocaleString('es-CL');
}

function puedeGestionarNota(nota) {
  if (!usuarioActual) return false;
  if (usuarioActual.rol === 'administrador') return true;
  return nota.autorId && String(nota.autorId) === String(usuarioActual.id);
}

function renderNotas() {
  const contenedor = document.getElementById('lista-notas');
  if (!contenedor) return;

  const notas = (equipoActual && equipoActual.notas) || [];
  if (notas.length === 0) {
    contenedor.innerHTML = '<p class="notas-vacio">Todavía no hay comentarios.</p>';
    return;
  }

  contenedor.innerHTML = notas.map((nota) => {
    const acciones = puedeGestionarNota(nota)
      ? `<div class="nota-acciones">
           <button class="btn btn-secondary" data-accion="editar" data-id="${esc(nota.id)}">Editar</button>
           <button class="btn btn-danger" data-accion="eliminar" data-id="${esc(nota.id)}">Eliminar</button>
         </div>`
      : '';
    return `
      <div class="nota-card" data-id="${esc(nota.id)}">
        <div class="nota-texto">${esc(nota.texto)}</div>
        <div class="nota-meta">${esc(nota.autor)} · ${esc(formatearFecha(nota.fecha))} · ${esc(nota.tipo)}</div>
        ${acciones}
      </div>
    `;
  }).join('');
}

async function cargarEquipo() {
  const equipo = await apiFetch(`/computadores/${encodeURIComponent(equipoId)}`);
  if (equipo) equipoActual = equipo;
  return equipo;
}

async function cargarDetalle() {
  if (!equipoId) {
    document.getElementById('titulo-equipo').textContent = 'Equipo no encontrado';
    mostrarMensaje('Falta el código del equipo en la URL.', 'error');
    return;
  }

  try {
    usuarioActual = await obtenerUsuarioActual();
    const equipo = await cargarEquipo();
    if (!equipo) return;

    document.getElementById('titulo-equipo').textContent = `Puesto ${equipo.id} - Sala ${equipo.sala}`;
    document.getElementById('estado-actual').textContent = equipo.estado.replace('_', ' ').toUpperCase();
    document.getElementById('select-estado').value = equipo.estado;
    document.getElementById('motivo-actual').textContent = equipo.motivo || 'Ninguno';

    renderNotas();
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
    const actualizado = await apiFetch(`/computadores/${encodeURIComponent(equipoId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: nuevoEstado, motivo })
    });

    document.getElementById('estado-actual').textContent = String(actualizado.estado).replace('_', ' ').toUpperCase();
    document.getElementById('motivo-actual').textContent = actualizado.motivo || 'Ninguno';
    inputMotivo.value = '';
    mostrarMensaje('El estado se actualizó correctamente.', 'ok');
  } catch (error) {
    mostrarMensaje(error.message || 'No se pudo actualizar el estado.', 'error');
  }
});

document.getElementById('form-nota').addEventListener('submit', async (e) => {
  e.preventDefault();

  const input = document.getElementById('input-nota');
  const tipo = document.getElementById('tipo-nota').value;
  const textoNota = input.value.trim();

  if (textoNota.length < 1 || textoNota.length > 200) {
    mostrarMensajeNotas('El comentario debe tener entre 1 y 200 caracteres.', 'error');
    return;
  }

  try {
    await apiFetch(`/computadores/${encodeURIComponent(equipoId)}/notas`, {
      method: 'POST',
      body: JSON.stringify({ texto: textoNota, tipo })
    });
    input.value = '';
    await cargarEquipo();
    renderNotas();
    mostrarMensajeNotas('Comentario agregado.', 'ok');
  } catch (error) {
    mostrarMensajeNotas(error.message || 'No se pudo agregar el comentario.', 'error');
  }
});

document.getElementById('lista-notas').addEventListener('click', async (e) => {
  const boton = e.target.closest('button[data-accion]');
  if (!boton) return;

  const accion = boton.getAttribute('data-accion');
  const notaId = boton.getAttribute('data-id');

  if (accion === 'cancelar') {
    renderNotas();
    return;
  }

  if (accion === 'editar') {
    iniciarEdicion(notaId);
    return;
  }

  if (accion === 'eliminar') {
    if (!confirm('¿Eliminar este comentario?')) return;
    try {
      await apiFetch(`/computadores/${encodeURIComponent(equipoId)}/notas/${encodeURIComponent(notaId)}`, { method: 'DELETE' });
      await cargarEquipo();
      renderNotas();
      mostrarMensajeNotas('Comentario eliminado.', 'ok');
    } catch (error) {
      mostrarMensajeNotas(error.message || 'No se pudo eliminar el comentario.', 'error');
    }
    return;
  }

  if (accion === 'guardar') {
    const tarjeta = boton.closest('.nota-card');
    const textarea = tarjeta.querySelector('[data-editor]');
    const selectTipo = tarjeta.querySelector('[data-editor-tipo]');
    const texto = textarea.value.trim();

    if (texto.length < 1 || texto.length > 200) {
      mostrarMensajeNotas('El comentario debe tener entre 1 y 200 caracteres.', 'error');
      return;
    }

    try {
      await apiFetch(`/computadores/${encodeURIComponent(equipoId)}/notas/${encodeURIComponent(notaId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ texto, tipo: selectTipo.value })
      });
      await cargarEquipo();
      renderNotas();
      mostrarMensajeNotas('Comentario actualizado.', 'ok');
    } catch (error) {
      mostrarMensajeNotas(error.message || 'No se pudo actualizar el comentario.', 'error');
    }
  }
});

function iniciarEdicion(notaId) {
  const tarjeta = document.querySelector(`.nota-card[data-id="${notaId}"]`);
  if (!tarjeta) return;
  const nota = (equipoActual.notas || []).find((n) => String(n.id) === String(notaId));
  if (!nota) return;

  tarjeta.innerHTML = `
    <div class="form-group">
      <textarea class="form-control" rows="3" maxlength="200" data-editor>${esc(nota.texto)}</textarea>
    </div>
    <div class="form-group">
      <select class="form-control" data-editor-tipo>
        <option value="general" ${nota.tipo === 'general' ? 'selected' : ''}>General</option>
        <option value="incidencia" ${nota.tipo === 'incidencia' ? 'selected' : ''}>Incidencia</option>
        <option value="reserva" ${nota.tipo === 'reserva' ? 'selected' : ''}>Reserva</option>
      </select>
    </div>
    <div class="nota-acciones">
      <button class="btn btn-primary" data-accion="guardar" data-id="${esc(nota.id)}">Guardar</button>
      <button class="btn btn-secondary" data-accion="cancelar">Cancelar</button>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', cargarDetalle);