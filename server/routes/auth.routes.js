const router = require('express').Router();
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const { hashPassword, verifyPassword } = require('../utils/password');
const { autenticar } = require('../middleware/auth');

const opcionesCookie = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.COOKIE_SECURE === 'true'
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

router.post('/login', async (req, res) => {
  try {
    const body = req.body || {};
    const email = texto(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return errorValidacion(res, 'Faltan email o contraseña');
    }
    if (!EMAIL_RE.test(email)) {
      return errorValidacion(res, 'Correo electrónico inválido');
    }
    if (password.length < 8 || password.length > 72) {
      return errorValidacion(res, 'La contraseña debe tener entre 8 y 72 caracteres');
    }

    const usuario = await Usuario.findOne({ email });
    if (!usuario || !usuario.activo) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const ok = await verifyPassword(password, usuario.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Credenciales inválidas' });

    const token = jwt.sign(
      { sub: usuario._id, rol: usuario.rol },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.cookie('token', token, { ...opcionesCookie, maxAge: 8 * 60 * 60 * 1000 });

    return res.json({ usuario });
  } catch (error) {
    return manejarError(res, error, 'Error del servidor');
  }
});

router.post('/register', async (req, res) => {
  try {
    const body = req.body || {};
    const nombre = texto(body.nombre);
    const email = texto(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (nombre.length < 2 || nombre.length > 60) {
      return errorValidacion(res, 'El nombre debe tener entre 2 y 60 caracteres');
    }
    if (!EMAIL_RE.test(email)) {
      return errorValidacion(res, 'Correo electrónico inválido');
    }
    if (password.length < 8 || password.length > 72) {
      return errorValidacion(res, 'La contraseña debe tener entre 8 y 72 caracteres');
    }

    const existe = await Usuario.findOne({ email });
    if (existe) {
      return res.status(409).json({ error: 'Ese correo ya está registrado' });
    }

    const passwordHash = await hashPassword(password);
    const usuario = await Usuario.create({
      nombre,
      email,
      passwordHash,
      rol: 'cliente'
    });

    return res.status(201).json({ usuario });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Ese correo ya está registrado' });
    }
    return manejarError(res, error, 'Error del servidor');
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token', opcionesCookie);
  res.json({ ok: true });
});

router.get('/me', autenticar, (req, res) => res.json({ usuario: req.usuario }));

module.exports = router;