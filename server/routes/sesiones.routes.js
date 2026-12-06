const router = require('express').Router();
const Sesion = require('../models/Sesion');
const Computador = require('../models/Computador');
const Incidencia = require('../models/Incidencia');
const { autenticar, autorizar } = require('../middleware/auth');

router.use(autenticar);

const CODIGO_RE = /^[GPE]\d{2,}$/;
const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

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
    const lista = await Sesion.find().sort({ createdAt: 1 });
    return res.json(lista);
  } catch (error) {
    return manejarError(res, error, 'Error al listar sesiones');
  }
});

router.post('/', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const body = req.body || {};
    const puesto = texto(body.puesto).toUpperCase();
    const cliente = texto(body.cliente);
    const inicio = body.inicio === undefined ? '' : texto(body.inicio);

    if (!CODIGO_RE.test(puesto)) {
      return errorValidacion(res, 'Puesto inválido. Usa G01, P01 o E01.');
    }
    if (cliente.length < 2 || cliente.length > 60) {
      return errorValidacion(res, 'El cliente debe tener entre 2 y 60 caracteres.');
    }
    if (body.inicio !== undefined && typeof body.inicio !== 'string') {
      return errorValidacion(res, 'La hora de inicio debe ser texto.');
    }
    if (inicio && !HORA_RE.test(inicio)) {
      return errorValidacion(res, 'La hora de inicio debe tener formato HH:MM.');
    }

    const equipo = await Computador.findOne({ codigo: puesto });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });
    if (equipo.estado !== 'disponible') {
      return res.status(409).json({ error: 'El equipo no está disponible' });
    }

    const ahora = new Date();
    const hora = inicio || `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;

    const sesion = await Sesion.create({ puesto: equipo.codigo, cliente, inicio: hora });

    await Computador.updateOne(
      { codigo: equipo.codigo },
      { $set: { estado: 'en_uso', motivo: 'Inicio de sesión' } }
    );

    return res.status(201).json(sesion);
  } catch (error) {
    return manejarError(res, error, 'Error al crear sesión');
  }
});

router.delete('/:id', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    const sesion = await Sesion.findByIdAndDelete(req.params.id);
    if (!sesion) return res.status(404).json({ error: 'Sesión no encontrada' });

    const [restantes, incidencias] = await Promise.all([
      Sesion.countDocuments({ puesto: sesion.puesto }),
      Incidencia.countDocuments({ puesto: sesion.puesto })
    ]);
    if (restantes === 0) {
      if (incidencias > 0) {
        await Computador.updateOne(
          { codigo: sesion.puesto },
          { $set: { estado: 'falla' } }
        );
      } else {
        await Computador.updateOne(
          { codigo: sesion.puesto },
          { $set: { estado: 'disponible', motivo: '' } }
        );
      }
    }

    return res.json({ ok: true });
  } catch (error) {
    return manejarError(res, error, 'Error al finalizar sesión');
  }
});

module.exports = router;