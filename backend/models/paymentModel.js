const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  paymentId: { type: String },
  orderId: { type: String, required: true },
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
  retailerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  status: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created' },
  gateway: { type: String, default: 'mock' }
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);