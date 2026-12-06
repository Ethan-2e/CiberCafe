const mongoose = require('mongoose');

const incidenciaSchema = new mongoose.Schema({
  puesto: { type: String, required: true, trim: true, uppercase: true, match: /^[GPE]\d{2,}$/ },
  descripcion: { type: String, required: true, trim: true, minlength: 5, maxlength: 300 },
  fecha: { type: String, required: true }
}, { timestamps: true, collection: 'incidencias' });

incidenciaSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Incidencia', incidenciaSchema);
