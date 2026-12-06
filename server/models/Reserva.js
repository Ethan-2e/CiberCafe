const mongoose = require('mongoose');

const reservaSchema = new mongoose.Schema({
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  cliente: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  puesto: { type: String, required: true, trim: true, uppercase: true, match: /^[GPE]\d{2,}$/ },
  programadaPara: { type: Date, required: true },
  hora: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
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
