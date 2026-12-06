const mongoose = require('mongoose');

const TIPOS_NOTA = ['general', 'incidencia', 'reserva'];
const notaSchema = new mongoose.Schema({
  texto: { type: String, required: true, trim: true, maxlength: 200 },
  tipo:  { type: String, enum: TIPOS_NOTA, default: 'general' },
  autor: { type: String, required: true, trim: true },
  autorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
  fecha: { type: Date, default: Date.now }
});

notaSchema.set('toJSON', {
  transform: (_doc, ret) => {
    if (ret._id) {
      ret.id = ret._id.toString();
      delete ret._id;
    }
    if (ret.autorId) ret.autorId = ret.autorId.toString();
    return ret;
  }
});

const computadorSchema = new mongoose.Schema({
  codigo: { type: String, required: true, unique: true, trim: true, uppercase: true, match: /^[GPE]\d{2,}$/ },
  sala:   { type: String, required: true, trim: true, enum: ['General', 'Gamer', 'Grupal'] },
  estado: { type: String, enum: ['disponible', 'en_uso', 'falla'], default: 'disponible' },
  motivo: { type: String, default: '', trim: true, maxlength: 300 },
  notas: { type: [notaSchema], default: [] }
}, { timestamps: true, collection: 'computadores' });

computadorSchema.set('toJSON', {
  transform: (_doc, ret) => {
    if (ret.codigo === undefined) {
      if (ret._id) {
        ret.id = ret._id.toString();
        delete ret._id;
      }
      return ret;
    }
    ret.id = ret.codigo;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Computador', computadorSchema);
module.exports.TIPOS_NOTA = TIPOS_NOTA;
