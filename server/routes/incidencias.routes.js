const router = require('express').Router();
const Incidencia = require('../models/Incidencia');
const Computador = require('../models/Computador');
const Sesion = require('../models/Sesion');
const { autenticar, autorizar } = require('../middleware/auth');

router.use(autenticar);

const CODIGO_RE = /^[GPE]\d{2,}$/;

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

router.get('/', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const lista = await Incidencia.find().sort({ createdAt: 1 });
    return res.json(lista);
  } catch (error) {
    return manejarError(res, error, 'Error al listar incidencias');
  }
});

router.post('/', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const body = req.body || {};
    const puesto = texto(body.puesto).toUpperCase();
    const descripcion = texto(body.descripcion);
    const fecha = body.fecha === undefined ? '' : texto(body.fecha);

    if (!CODIGO_RE.test(puesto)) {
      return errorValidacion(res, 'Puesto inválido. Usa G01, P01 o E01.');
    }
    if (descripcion.length < 5 || descripcion.length > 300) {
      return errorValidacion(res, 'La descripción debe tener entre 5 y 300 caracteres.');
    }
    if (body.fecha !== undefined && typeof body.fecha !== 'string') {
      return errorValidacion(res, 'La fecha debe ser texto.');
    }
    if (fecha && fecha.length > 60) {
      return errorValidacion(res, 'La fecha no puede superar los 60 caracteres.');
    }

    const equipo = await Computador.findOne({ codigo: puesto });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });

    const incidencia = await Incidencia.create({
      puesto: equipo.codigo,
      descripcion,
      fecha: fecha || new Date().toLocaleString()
    });

    await Computador.updateOne(
      { codigo: equipo.codigo },
      { $set: { estado: 'falla', motivo: descripcion } }
    );

    return res.status(201).json(incidencia);
  } catch (error) {
    return manejarError(res, error, 'Error al crear incidencia');
  }
});

router.delete('/:id', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const incidencia = await Incidencia.findByIdAndDelete(req.params.id);
    if (!incidencia) return res.status(404).json({ error: 'Incidencia no encontrada' });

    const [restantesIncidencias, sesiones] = await Promise.all([
      Incidencia.countDocuments({ puesto: incidencia.puesto }),
      Sesion.countDocuments({ puesto: incidencia.puesto })
    ]);

    if (restantesIncidencias === 0 && sesiones === 0) {
      await Computador.updateOne(
        { codigo: incidencia.puesto },
        { $set: { estado: 'disponible', motivo: '' } }
      );
    }

    return res.json({ ok: true });
  } catch (error) {
    return manejarError(res, error, 'Error al eliminar incidencia');
  }
});

module.exports = router;