const express = require('express');
const router = express.Router();
const { auth, isAdmin } = require('../middleware/authMiddleware');
const User = require('../models/User');
const Batch = require('../models/batchModel');
const Notification = require('../models/notificationModel');
const Feedback = require('../models/Feedback');
const Payment = require('../models/paymentModel');

// List all users with filters and search
router.get('/users', auth, isAdmin, async (req, res) => {
  try {
    const { role, search } = req.query;
    const query = {};
    if (role) query.role = role;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    const users = await User.find(query).select('-password');
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// List completed batches
router.get('/batches/completed', auth, isAdmin, async (req, res) => {
  try {
    const batches = await Batch.find({ status: { $in: [ 'Accepted'] } }).populate('farmerId transporterId retailerId');
    res.json(batches);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// View all batches with filters
router.get('/batches', auth, isAdmin, async (req, res) => {
  try {
    const { status, startDate, endDate } = req.query;
    const query = {};
    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }
    const batches = await Batch.find(query).populate('farmerId transporterId retailerId');
    res.json(batches);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Total batches per month
router.get('/batches/stats', auth, isAdmin, async (req, res) => {
  try {
    const stats = await Batch.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Unread notifications by role
router.get('/notifications/unread', auth, isAdmin, async (req, res) => {
  try {
    const { role } = req.query;
    const query = { read: false };
    if (role) {
      const users = await User.find({ role }).select('_id');
      query.userId = { $in: users.map(u => u._id) };
    }
    const notifications = await Notification.find(query).populate('userId');
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Submit feedback (for users)
router.post('/feedback', auth, async (req, res) => {
  try {
    const { type, message } = req.body;
    const feedback = new Feedback({
      userId: req.user._id,
      type,
      message
    });
    await feedback.save();
    res.status(201).json(feedback);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// List feedback for admin
router.get('/feedback', auth, isAdmin, async (req, res) => {
  try {
    const feedback = await Feedback.find().populate('userId');
    res.json(feedback);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update user
router.put('/users/:id', auth, isAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { name, email, phone, city, role } = req.body;

    if (name) user.name = name;
    if (email) user.email = email;
    if (phone) user.phone = phone;
    if (city) user.city = city;
    if (role) user.role = role;

    await user.save();
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all payments with filters
router.get('/payments', auth, isAdmin, async (req, res) => {
  try {
    const { status, gateway } = req.query;
    const query = {};
    if (status) query.status = status;
    if (gateway) query.gateway = gateway;

    const payments = await Payment.find(query)
      .populate({ path: 'batchId', select: 'cropType farmerId retailerId' })
      .populate({ path: 'retailerId', select: 'name' });

    // Transform the data to match the expected format in the frontend
    const transformedPayments = payments.map(payment => ({
      ...payment.toObject(),
      farmerId: payment.batchId?.farmerId,
      cropType: payment.batchId?.cropType
    }));

    res.json(transformedPayments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;