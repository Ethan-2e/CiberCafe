require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { hashPassword } = require('../utils/password');
const Sala = require('../models/Sala');
const Computador = require('../models/Computador');
const Sesion = require('../models/Sesion');
const Incidencia = require('../models/Incidencia');
const Usuario = require('../models/Usuario');

const conDemo = !process.argv.includes('--clean');

const salas = [
  { nombre: 'General', prefijo: 'G' },
  { nombre: 'Gamer', prefijo: 'P' },
  { nombre: 'Grupal', prefijo: 'E' }
];

const sesionesDemo = [
  { puesto: 'G03', cliente: 'Sofía M.', inicio: '14:30' },
  { puesto: 'P01', cliente: 'Matías R.', inicio: '14:10' }
];

const incidenciasDemo = [
  { puesto: 'G09', descripcion: 'No enciende', fecha: '21/10/2026, 10:00:00' },
  { puesto: 'P08', descripcion: 'Teclado dañado', fecha: '21/10/2026, 11:30:00' }
];

async function seed() {
  await connectDB();

  for (const sala of salas) {
    await Sala.updateOne({ nombre: sala.nombre }, { $set: { nombre: sala.nombre } }, { upsert: true });
    for (let i = 1; i <= 10; i++) {
      const codigo = sala.prefijo + String(i).padStart(2, '0');
      await Computador.updateOne(
        { codigo },
        { $set: { codigo, sala: sala.nombre, estado: 'disponible', motivo: '' } },
        { upsert: true }
      );
    }
  }
  console.log('Salas y computadores listos');

  if (conDemo) {
    for (const sesion of sesionesDemo) {
      await Sesion.updateOne(
        { puesto: sesion.puesto, cliente: sesion.cliente, inicio: sesion.inicio },
        { $set: sesion },
        { upsert: true }
      );
      await Computador.updateOne(
        { codigo: sesion.puesto },
        { $set: { estado: 'en_uso', motivo: 'Inicio de sesión' } }
      );
    }
    console.log(`Sesiones demo listas: ${sesionesDemo.length}`);

    for (const incidencia of incidenciasDemo) {
      await Incidencia.updateOne(
        { puesto: incidencia.puesto, descripcion: incidencia.descripcion },
        { $set: incidencia },
        { upsert: true }
      );
      await Computador.updateOne(
        { codigo: incidencia.puesto },
        { $set: { estado: 'falla', motivo: incidencia.descripcion } }
      );
    }
    console.log(`Incidencias demo listas: ${incidenciasDemo.length}`);
  }

  const usuariosDemo = [
    { nombre: 'Administrador', email: 'admin@cibercafe.cl', password: 'Admin1234', rol: 'administrador' },
    { nombre: 'Operador', email: 'operador@cibercafe.cl', password: 'Operador1234', rol: 'operador' },
    { nombre: 'Cliente Demo', email: 'cliente@cibercafe.cl', password: 'Cliente1234', rol: 'cliente' }
  ];

  for (const usuario of usuariosDemo) {
    const passwordHash = await hashPassword(usuario.password);
    await Usuario.updateOne(
      { email: usuario.email },
      { $set: { nombre: usuario.nombre, email: usuario.email, passwordHash, rol: usuario.rol, activo: true } },
      { upsert: true }
    );
  }
  console.log(`Usuarios demo listos: ${usuariosDemo.map((u) => u.email).join(', ')}`);

  console.log('Seed completado.');
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Error en el seed:', error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
