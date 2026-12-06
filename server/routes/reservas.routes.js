const router = require('express').Router();
const Reserva = require('../models/Reserva');
const Computador = require('../models/Computador');
const Sesion = require('../models/Sesion');
const { autenticar, autorizar } = require('../middleware/auth');

router.use(autenticar);

const CODIGO_RE = /^[GPE]\d{2,}$/;
const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const LIMITE_MINUTOS = 30;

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

async function expirarVencidas() {
  const limite = new Date(Date.now() - LIMITE_MINUTOS * 60 * 1000);
  await Reserva.updateMany(
    { estado: 'pendiente', programadaPara: { $lt: limite } },
    { $set: { estado: 'expirada' } }
  );
}

router.get('/', async (req, res) => {
  try {
    await expirarVencidas();
    const filtro = { estado: 'pendiente' };
    const esStaff = req.usuario.rol === 'operador' || req.usuario.rol === 'administrador';
    if (!esStaff) filtro.usuario = req.usuario._id;

    const lista = await Reserva.find(filtro).sort({ programadaPara: 1 });
    return res.json(lista);
  } catch (error) {
    return manejarError(res, error, 'Error al listar reservas');
  }
});

router.post('/', autorizar('cliente', 'operador', 'administrador'), async (req, res) => {
  try {
    const body = req.body || {};
    const puesto = texto(body.puesto).toUpperCase();
    const hora = texto(body.hora);
    const programadaPara = new Date(body.programadaPara);

    if (!CODIGO_RE.test(puesto)) {
      return errorValidacion(res, 'Puesto inválido. Usa G01, P01 o E01.');
    }
    if (!HORA_RE.test(hora)) {
      return errorValidacion(res, 'La hora debe tener formato HH:MM.');
    }
    if (Number.isNaN(programadaPara.getTime())) {
      return errorValidacion(res, 'La fecha y hora de la reserva no es válida.');
    }
    if (programadaPara.getTime() < Date.now() - 60 * 1000) {
      return errorValidacion(res, 'La reserva debe ser para una hora futura.');
    }

    const equipo = await Computador.findOne({ codigo: puesto });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });
    if (equipo.estado !== 'disponible') {
      return res.status(409).json({ error: 'El equipo no está disponible' });
    }

    const duplicada = await Reserva.findOne({
      puesto: equipo.codigo,
      programadaPara,
      estado: 'pendiente'
    });
    if (duplicada) {
      return res.status(409).json({ error: 'Ya hay una reserva pendiente para ese puesto en esa fecha y hora.' });
    }

    const reserva = await Reserva.create({
      usuario: req.usuario._id,
      cliente: req.usuario.nombre,
      puesto: equipo.codigo,
      programadaPara,
      hora
    });

    return res.status(201).json(reserva);
  } catch (error) {
    return manejarError(res, error, 'Error al crear reserva');
  }
});

router.patch('/:id/confirmar', autorizar('operador', 'administrador'), async (req, res) => {
  try {
    await expirarVencidas();

    const reserva = await Reserva.findById(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva no encontrada' });
    if (reserva.estado !== 'pendiente') {
      return res.status(409).json({ error: 'La reserva ya no está pendiente' });
    }

    const equipo = await Computador.findOne({ codigo: reserva.puesto });
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });
    if (equipo.estado !== 'disponible') {
      return res.status(409).json({ error: 'El equipo no está disponible' });
    }

    const sesion = await Sesion.create({
      puesto: equipo.codigo,
      cliente: reserva.cliente,
      inicio: reserva.hora
    });

    await Computador.updateOne(
      { codigo: equipo.codigo },
      { $set: { estado: 'en_uso', motivo: 'Inicio de sesión' } }
    );

    reserva.estado = 'confirmada';
    await reserva.save();

    return res.json(sesion);
  } catch (error) {
    return manejarError(res, error, 'Error al confirmar reserva');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const reserva = await Reserva.findById(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva no encontrada' });

    const esStaff = req.usuario.rol === 'operador' || req.usuario.rol === 'administrador';
    const esDueno = String(reserva.usuario) === String(req.usuario._id);
    if (!esStaff && !esDueno) {
      return res.status(403).json({ error: 'Sin permisos' });
    }

    reserva.estado = 'cancelada';
    await reserva.save();
    return res.json({ ok: true });
  } catch (error) {
    return manejarError(res, error, 'Error al cancelar reserva');
  }
});

module.exports = router;
module.exports.expirarVencidas = expirarVencidas;
