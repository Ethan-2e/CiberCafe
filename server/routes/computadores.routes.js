const router = require('express').Router();
const Computador = require('../models/Computador');
const Sesion = require('../models/Sesion');
const Incidencia = require('../models/Incidencia');
const Reserva = require('../models/Reserva');
const { autenticar, autorizar } = require('../middleware/auth');
const mongoose = require('mongoose');

router.use(autenticar);

const CODIGO_RE = /^[GPE]\d{2,}$/;
const SALAS = ['General', 'Gamer', 'Grupal'];
const ESTADOS = ['disponible', 'en_uso', 'falla'];
const { TIPOS_NOTA } = Computador;
const MAX_NOTAS = 30;

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function errorValidacion(res, mensaje) {
  return res.status(400).json({ error: mensaje });
}

function manejarError(res, error, mensaje) {
  if (error && (error.name === 'ValidationError' || error.name === 'CastError')) {
    return res.status(400).json({ error: error.message });
  }
  console.error(mensaje, error);
  return res.status(500).json({ error: mensaje });
}

router.get('/', async (req, res) => {
  try {
    const filtro = {};
    if (req.query.estado !== undefined) {
      const estado = texto(req.query.estado);
      if (!ESTADOS.includes(estado)) {
        return errorValidacion(res, 'Estado inválido. Usa disponible, en_uso o falla.');
      }
      filtro.estado = estado;
    }
    const lista = await Computador.find(filtro).sort({ codigo: 1 });
    return res.json(lista);
  } catch (error) {
    return manejarError(res, error, 'Error al listar computadores');
  }
});

router.get('/:codigo', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const codigo = texto(req.params.codigo).toUpperCase();
    if (!CODIGO_RE.test(codigo)) {
      return errorValidacion(res, 'Código inválido. Usa G01, P01 o E01.');
    }
    const equipo = await Computador.findOne({ codigo });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });
    return res.json(equipo);
  } catch (error) {
    return manejarError(res, error, 'Error al obtener computador');
  }
});

  router.post('/', autorizar('operador', 'administrador'), async (req, res) => {
    try {
    const body = req.body || {};
    const codigo = texto(body.codigo || body.id).toUpperCase();
    const sala = texto(body.sala);
    const estado = body.estado === undefined ? 'disponible' : texto(body.estado);
    const motivo = texto(body.motivo);

    if (!CODIGO_RE.test(codigo)) {
      return errorValidacion(res, 'Código inválido. Usa G01, P01 o E01.');
    }
    if (!SALAS.includes(sala)) {
      return errorValidacion(res, 'Sala inválida. Usa General, Gamer o Grupal.');
    }
    if (!ESTADOS.includes(estado)) {
      return errorValidacion(res, 'Estado inválido. Usa disponible, en_uso o falla.');
    }
    if (motivo.length > 300) {
      return errorValidacion(res, 'El motivo no puede superar los 300 caracteres.');
    }
    if (estado !== 'disponible' && motivo.length === 0) {
      return errorValidacion(res, 'El motivo es obligatorio cuando el equipo no queda disponible.');
    }

    const existe = await Computador.findOne({ codigo });
    if (existe) return res.status(409).json({ error: 'El código ya existe' });

    const creado = await Computador.create({ codigo, sala, estado, motivo });
    return res.status(201).json(creado);
  } catch (error) {
    return manejarError(res, error, 'Error al crear computador');
  }
});

router.patch('/:codigo', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const codigo = texto(req.params.codigo).toUpperCase();
    if (!CODIGO_RE.test(codigo)) {
      return errorValidacion(res, 'Código inválido. Usa G01, P01 o E01.');
    }

    const body = req.body || {};
    const campos = {};

    if (body.estado !== undefined) {
      const estado = texto(body.estado);
      if (!ESTADOS.includes(estado)) {
        return errorValidacion(res, 'Estado inválido. Usa disponible, en_uso o falla.');
      }
      const motivo = texto(body.motivo);
      if (motivo.length === 0) {
        return errorValidacion(res, 'El motivo es obligatorio al cambiar el estado.');
      }
      campos.estado = estado;
    }
    if (body.sala !== undefined) {
      const sala = texto(body.sala);
      if (!SALAS.includes(sala)) {
        return errorValidacion(res, 'Sala inválida. Usa General, Gamer o Grupal.');
      }
      campos.sala = sala;
    }
    if (body.motivo !== undefined) {
      const motivo = texto(body.motivo);
      if (motivo.length > 300) {
        return errorValidacion(res, 'El motivo no puede superar los 300 caracteres.');
      }
      campos.motivo = motivo;
    }

    if (Object.keys(campos).length === 0) {
      return errorValidacion(res, 'No hay campos para actualizar');
    }

    const actualizado = await Computador.findOneAndUpdate(
      { codigo },
      { $set: campos },
      { new: true, runValidators: true }
    );

    if (!actualizado) return res.status(404).json({ error: 'Equipo no encontrado' });
    return res.json(actualizado);
  } catch (error) {
    return manejarError(res, error, 'Error al actualizar computador');
  }
});

router.delete('/:codigo', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const codigo = texto(req.params.codigo).toUpperCase();
    if (!CODIGO_RE.test(codigo)) {
      return errorValidacion(res, 'Código inválido. Usa G01, P01 o E01.');
    }

    const equipo = await Computador.findOne({ codigo });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });

    await Promise.all([
      Sesion.deleteMany({ puesto: equipo.codigo }),
      Incidencia.deleteMany({ puesto: equipo.codigo })
    ]);
    await Reserva.updateMany(
      { puesto: equipo.codigo, estado: 'pendiente' },
      { $set: { estado: 'cancelada' } }
    );
    await Computador.deleteOne({ _id: equipo._id });

    return res.json({ ok: true });
  } catch (error) {
    return manejarError(res, error, 'Error al eliminar computador');
  }
});

  router.post('/:codigo/notas', autorizar('operador', 'administrador'), async (req, res) => {
    try {
    const codigo = texto(req.params.codigo).toUpperCase();
    if (!CODIGO_RE.test(codigo)) {
      return errorValidacion(res, 'Código inválido. Usa G01, P01 o E01.');
    }

    const body = req.body || {};
    const contenido = texto(body.texto);
    const tipo = body.tipo === undefined ? 'general' : texto(body.tipo);

    if (contenido.length < 1 || contenido.length > 200) {
      return errorValidacion(res, 'La nota debe tener entre 1 y 200 caracteres.');
    }
    if (!TIPOS_NOTA.includes(tipo)) {
      return errorValidacion(res, 'Tipo de nota inválido. Usa general, incidencia o reserva.');
    }

    const actualizado = await Computador.findOneAndUpdate(
      { codigo, [`notas.${MAX_NOTAS - 1}`]: { $exists: false } },
      { $push: { notas: { texto: contenido, tipo, autor: req.usuario.nombre, autorId: req.usuario._id } } },
      { new: true, runValidators: true }
    );

    if (!actualizado) {
      const existe = await Computador.exists({ codigo });
      if (!existe) return res.status(404).json({ error: 'Equipo no encontrado' });
      return res.status(409).json({ error: `Este equipo ya tiene ${MAX_NOTAS} notas. Elimina alguna antes de agregar otra.` });
    }

    const creada = actualizado.notas[actualizado.notas.length - 1];
    return res.status(201).json(creada);
  } catch (error) {
    return manejarError(res, error, 'Error al crear la nota');
  }
});

router.patch('/:codigo/notas/:notaId', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const codigo = texto(req.params.codigo).toUpperCase();
    if (!CODIGO_RE.test(codigo)) {
      return errorValidacion(res, 'Código inválido. Usa G01, P01 o E01.');
    }
    if (!mongoose.isValidObjectId(req.params.notaId)) {
      return errorValidacion(res, 'Id de nota inválido.');
    }

    const body = req.body || {};
    const contenido = texto(body.texto);
    const tipo = body.tipo === undefined ? undefined : texto(body.tipo);

    if (contenido.length < 1 || contenido.length > 200) {
      return errorValidacion(res, 'La nota debe tener entre 1 y 200 caracteres.');
    }
    if (tipo !== undefined && !TIPOS_NOTA.includes(tipo)) {
      return errorValidacion(res, 'Tipo de nota inválido. Usa general, incidencia o reserva.');
    }

    const equipo = await Computador.findOne({ codigo });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });

    const nota = equipo.notas.id(req.params.notaId);
    if (!nota) return res.status(404).json({ error: 'Nota no encontrada' });

    const esAdmin = req.usuario.rol === 'administrador';
    const esAutor = nota.autorId && String(nota.autorId) === String(req.usuario._id);
    if (!esAdmin && !esAutor) {
      return res.status(403).json({ error: 'Solo puedes editar tus propios comentarios' });
    }

    nota.texto = contenido;
    if (tipo !== undefined) nota.tipo = tipo;
    await equipo.save();

    return res.json(nota);
  } catch (error) {
    return manejarError(res, error, 'Error al editar la nota');
  }
});

router.delete('/:codigo/notas/:notaId', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const codigo = texto(req.params.codigo).toUpperCase();
    if (!CODIGO_RE.test(codigo)) {
      return errorValidacion(res, 'Código inválido. Usa G01, P01 o E01.');
    }
    if (!mongoose.isValidObjectId(req.params.notaId)) {
      return errorValidacion(res, 'Id de nota inválido.');
    }

    const equipo = await Computador.findOne({ codigo });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });

    const nota = equipo.notas.id(req.params.notaId);
    if (!nota) return res.status(404).json({ error: 'Nota no encontrada' });

    const esAdmin = req.usuario.rol === 'administrador';
    const esAutor = nota.autorId && String(nota.autorId) === String(req.usuario._id);
    if (!esAdmin && !esAutor) {
      return res.status(403).json({ error: 'Solo puedes eliminar tus propios comentarios' });
    }

    equipo.notas.pull(req.params.notaId);
    await equipo.save();

    return res.json({ ok: true });
  } catch (error) {
    return manejarError(res, error, 'Error al eliminar la nota');
  }
});

module.exports = router;
