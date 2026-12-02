import { apiFetch } from './api-client.js';

function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mostrarEstado(texto, tipo) {
  const estado = document.getElementById('estado-incidencias');
  if (!estado) return;
  estado.textContent = texto;
  estado.className = 'estado-msg ' + (tipo || '');
}

async function cargarDatosIniciales() {
  const lista = document.getElementById('lista-incidencias');
  try {
    const puestos = await apiFetch('/computadores');
    const incidencias = await apiFetch('/incidencias');
    if (!puestos || !incidencias) return;

    let opciones = '<option value="">Seleccione un equipo...</option>';
    puestos.forEach(p => {
      opciones += `<option value="${esc(p.id)}">${esc(p.id)} (Sala ${esc(p.sala)}) - Actual: ${esc(p.estado)}</option>`;
    });
    document.getElementById('select-puesto').innerHTML = opciones;

    if (incidencias.length === 0) {
      lista.innerHTML = '<p>No hay incidencias registradas.</p>';
      return;
    }

    let html = `
      <h3>Historial de fallas</h3>
      <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Puesto</th>
            <th>Descripción</th>
            <th>Fecha/Hora</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
    `;

    incidencias.forEach(inc => {
      html += `
        <tr>
          <td><strong>${esc(inc.puesto)}</strong></td>
          <td>${esc(inc.descripcion)}</td>
          <td>${esc(inc.fecha)}</td>
          <td><button type="button" class="btn btn-danger btn-borrar" data-id="${esc(inc.id)}" data-puesto="${esc(inc.puesto)}">Eliminar</button></td>
        </tr>
      `;
    });

    html += '</tbody></table></div>';
    lista.innerHTML = html;
  } catch (error) {
    lista.innerHTML = '<p class="estado-msg error">No se pudieron cargar los datos.</p>';
  }
}

async function borrarIncidencia(idIncidencia, idPuesto) {
  const confirmar = confirm(`¿Estás seguro de borrar este registro y volver a habilitar el puesto ${idPuesto}?`);
  if (!confirmar) return;

  try {
    await apiFetch(`/incidencias/${idIncidencia}`, { method: 'DELETE' });
    mostrarEstado('Incidencia eliminada.', 'ok');
    cargarDatosIniciales();
  } catch (error) {
    mostrarEstado(error.message || 'No se pudo eliminar el registro.', 'error');
  }
}

document.getElementById('lista-incidencias').addEventListener('click', (e) => {
  const boton = e.target.closest('.btn-borrar');
  if (!boton) return;
  borrarIncidencia(boton.dataset.id, boton.dataset.puesto);
});

document.getElementById('form-incidencia').addEventListener('submit', async (e) => {
  e.preventDefault();

  const puesto = document.getElementById('select-puesto').value;
  const descripcion = document.getElementById('input-descripcion').value.trim();

  if (!puesto) {
    mostrarEstado('Selecciona un equipo.', 'error');
    return;
  }
  if (descripcion.length < 5) {
    mostrarEstado('La descripción debe tener al menos 5 caracteres.', 'error');
    document.getElementById('input-descripcion').focus();
    return;
  }

  try {
    await apiFetch('/incidencias', {
      method: 'POST',
      body: JSON.stringify({ puesto, descripcion, fecha: new Date().toLocaleString() })
    });

    document.getElementById('form-incidencia').reset();
    mostrarEstado('Incidencia registrada. El equipo quedó en falla.', 'ok');
    cargarDatosIniciales();
  } catch (error) {
    mostrarEstado(error.message || 'No se pudo registrar la incidencia.', 'error');
  }
});

document.addEventListener('DOMContentLoaded', cargarDatosIniciales);
