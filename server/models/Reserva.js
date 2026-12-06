const mongoose = require('mongoose');

const reservaSchema = new mongoose.Schema({
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  cliente: { type: String, required: true, trim: true },
  puesto: { type: String, required: true, trim: true, uppercase: true },
  programadaPara: { type: Date, required: true },
  hora: { type: String, required: true },
  estado: {
    type: String,
    enum: ['pendiente', 'confirmada', 'cancelada', 'expirada'],
    default: 'pendiente'
  }
}, { timestamps: true, collection: 'reservas' });

reservaSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    if (ret.usuario) ret.usuario = ret.usuario.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Reserva', reservaSchema);
