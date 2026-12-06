const mongoose = require('mongoose');

const sesionSchema = new mongoose.Schema({
  puesto: { type: String, required: true, trim: true, uppercase: true, match: /^[GPE]\d{2,}$/ },
  cliente: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  inicio: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ }
}, { timestamps: true, collection: 'sesiones' });

sesionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Sesion', sesionSchema);
