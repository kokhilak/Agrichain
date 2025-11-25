const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/authMiddleware');
const Batch = require('../models/batchModel');
const Payment = require('../models/paymentModel');
const Notification = require('../models/notificationModel');
const User = require('../models/User');
const crypto = require('crypto');

let Razorpay;
try { Razorpay = require('razorpay'); } catch (e) { Razorpay = null; }

// Gateway preference via environment toggles
const gatewayPref = (process.env.PAYMENT_GATEWAY || '').toLowerCase();
const useRazorpay = !!(Razorpay && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  && gatewayPref !== 'mock' && (process.env.USE_RAZORPAY || 'true').toLowerCase() !== 'false');

const getPricingPerKg = (cropType) => {
  const map = {
    rice: 40,
    wheat: 30,
    maize: 25,
    papaya: 20,
    chilly: 80
  };
  const key = (cropType || '').toLowerCase();
  return map[key] || 50; // default rate per kg
};

// Single-order endpoint (50 % or balance based on batch state)

router.post('/create-order', auth, async (req, res) => {
  try {
    if (req.user.role !== 'retailer') return res.status(403).json({ message: 'Access denied' });

    const { batchId, currency = 'INR' } = req.body;
    const batch = await Batch.findById(batchId);
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    if (!batch.retailerId || batch.retailerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized for this batch' });
    }

    const unitPrice = typeof batch.pricePerKg === 'number' ? batch.pricePerKg : getPricingPerKg(batch.cropType);
    const totalPaise = Math.round(unitPrice * batch.quantityKg * 100);

    // Decide amount: 50 % if no payment1 yet; otherwise remaining 50 %
    const amountPaise = !batch.payment1 ? Math.round(totalPaise / 2) : Math.round(totalPaise / 2);

    let orderId;
    let gateway = 'mock';

    if (useRazorpay) {
      const rzp = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
      const receipt = !batch.payment1 ? `batch_${batch._id}_50` : `batch_${batch._id}_balance`;
      const order = await rzp.orders.create({ amount: amountPaise, currency, receipt });
      orderId = order.id;
      gateway = 'razorpay';
    } else {
      orderId = `MOCK_${Date.now()}`;
    }

    const payment = await Payment.create({
      batchId: batch._id,
      retailerId: req.user._id,
      orderId,
      amount: amountPaise,
      currency,
      status: 'created',
      gateway
    });

    res.json({ orderId, amount: amountPaise, currency, paymentId: payment._id, keyId: useRazorpay ? process.env.RAZORPAY_KEY_ID : 'mock_key', gateway });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Verify payment and mark as paid (retailer-only)
router.post('/verify', auth, async (req, res) => {
  try {
    if (req.user.role !== 'retailer') return res.status(403).json({ message: 'Access denied' });

    const { orderId, paymentId, signature } = req.body; // For Razorpay: razorpay_order_id, razorpay_payment_id, razorpay_signature
    const payment = await Payment.findOne({ orderId, retailerId: req.user._id });
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });

    let verified = false;
    if (payment.gateway === 'razorpay' && process.env.RAZORPAY_KEY_SECRET) {
      const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET);
      hmac.update(orderId + '|' + paymentId);
      const digest = hmac.digest('hex');
      verified = digest === signature;
    } else {
      // In mock mode, accept as paid
      verified = true;
    }

    if (!verified) {
      payment.status = 'failed';
      payment.paymentId = paymentId;
      await payment.save();
      return res.status(400).json({ message: 'Signature verification failed' });
    }

    payment.status = 'paid';
    payment.paymentId = paymentId;
    await payment.save();

    const batch = await Batch.findById(payment.batchId);

    if (!batch.payment1) {
      // First payment: 50 %
      batch.payment1 = payment.amount / 100; // convert paise → rupees
      batch.status = 'Accepted';
      // notify transporter to start delivery (fallback to admin if no transporter assigned)
      try {
        let notifyUserId = batch.transporterId;
        if (!notifyUserId) {
          const admin = await User.findOne({ role: 'admin' }).lean();
          notifyUserId = admin ? admin._id : null;
        }
        if (notifyUserId) {
          await new Notification({ userId: notifyUserId, batchId: batch._id, message: `Batch ${batch.cropType} accepted – please deliver`, color: 'blue' }).save();
        }
      } catch (_) {
        // swallow notification errors to avoid blocking payment flow
      }
    } else {
      // Second payment: balance
      batch.payment2 = payment.amount / 100;
      batch.status = 'completed';
      batch.paidAt = new Date();
      // notify farmer of completion (guard against missing userId)
      try {
        if (batch.farmerId) {
          await new Notification({ userId: batch.farmerId, batchId: batch._id, message: `Batch ${batch.cropType} delivered & fully paid`, color: 'green' }).save();
        }
      } catch (_) {
        // non-blocking
      }
    }
    await batch.save();

    res.json({ message: 'Payment verified and recorded' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get payment details for a batch (retailer-only)
router.get('/batch/:batchId', auth, async (req, res) => {
  try {
    if (req.user.role !== 'retailer') return res.status(403).json({ message: 'Access denied' });

    const { batchId } = req.params;
    const batch = await Batch.findById(batchId).populate('farmerId', 'name');
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    if (!batch.retailerId || batch.retailerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized for this batch' });
    }

    const payment = await Payment.findOne({ batchId, retailerId: req.user._id });
    if (!payment) return res.status(404).json({ message: 'Payment not found' });

    res.json({
      paymentId: payment.paymentId,
      orderId: payment.orderId,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      gateway: payment.gateway,
      paidAt: payment.updatedAt,
      batch: {
        id: batch._id,
        cropType: batch.cropType,
        quantity: batch.quantityKg,
        farmerName: batch.farmerId?.name || 'Unknown',
        pricePerKg: batch.pricePerKg
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get payment details for a batch (farmer view)
router.get('/farmer/batch/:batchId', auth, async (req, res) => {
  try {
    if (req.user.role !== 'farmer') return res.status(403).json({ message: 'Access denied' });

    const { batchId } = req.params;
    const batch = await Batch.findById(batchId).populate('retailerId', 'name');
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    if (!batch.farmerId || batch.farmerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized for this batch' });
    }

    const payment = await Payment.findOne({ batchId });
    if (!payment) return res.status(404).json({ message: 'Payment not found' });

    res.json({
      paymentId: payment.paymentId,
      orderId: payment.orderId,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      gateway: payment.gateway,
      paidAt: payment.updatedAt,
      batch: {
        id: batch._id,
        cropType: batch.cropType,
        quantity: batch.quantityKg,
        retailerName: batch.retailerId?.name || 'Unknown',
        pricePerKg: batch.pricePerKg
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;