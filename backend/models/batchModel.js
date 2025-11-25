
const mongoose = require('mongoose');
const statusHistorySchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ['pending', 'assigned', 'retailer_assigned', 'in_transit', 'delivered', 'failed', 'Accepted', 'Rejected'],
    required: true
  },
  note: String,
  changedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  changedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const batchSchema = new mongoose.Schema({
  cropType: {
    type: String,
    required: true
  },
  quantityKg: {
    type: Number,
    required: true,
    min: 1
  },
  pricePerKg: {
    type: Number,
    required: true,
    min: 1
  },
  harvestDate: {
    type: Date,
    required: true
  },
  location: {
    type: String,
    required: true
  },
  // single status field
  status: {
    type: String,
    enum: ['pending', 'assigned', 'retailer_assigned', 'in_transit', 'delivered', 'failed', 'Accepted', 'Rejected', 'completed'],
    default: 'pending'
  },
  payment1: {   // 50 % advance
    type: Number,
    default: 0
  },
  payment2: {   // remaining 50 %
    type: Number,
    default: 0
  },
  farmerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  transporterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  retailerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  driverNote: String,
  assignedAt: {
    type: Date
  },
  deliveredAt: {
    type: Date
  },
  paidAt: {
    type: Date
  },

  // ← this is the missing history array
  history: [statusHistorySchema]
}, { timestamps: true });

module.exports = mongoose.model('Batch', batchSchema);