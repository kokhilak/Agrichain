const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/authMiddleware');
const Batch = require('../models/batchModel');
const Notification = require('../models/notificationModel');

// Get all notifications for the transporter
router.get('/notifications', auth, async (req, res) => {
  try {
    if (req.user.role !== 'transporter') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const notifications = await Notification.find({ userId: req.user._id })
      .populate({
        path: 'batchId',
        populate: { path: 'farmerId retailerId', select: 'name' },
        select: 'cropType farmerId retailerId status quantityKg'
      })
      .sort({ createdAt: -1 });
    
    res.json(notifications);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
});

// Get unread notifications count
router.get('/notifications/unread/count', auth, async (req, res) => {
  try {
    if (req.user.role !== 'transporter') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const count = await Notification.countDocuments({ 
      userId: req.user._id, 
      read: false 
    });
    
    res.json({ count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch unread notifications count' });
  }
});

// Get all assignments for the transporter
router.get('/assignments', auth, async (req, res) => {
  try {
    if (req.user.role !== 'transporter') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const batches = await Batch.find({ 
      $or: [
        { transporterId: req.user._id }, // Batches assigned to this transporter
        { status: 'retailer_assigned' }, // Batches that need a transporter
        { status: { $in: ['quality_accepted', 'quality_rejected'] } } // Include batches after quality check
      ]
    })
    .populate('farmerId', 'name')
    .populate('retailerId', 'name')
    .sort({ createdAt: -1 });
    
    res.json(batches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch assignments' });
  }
});

// Mark batch as delivered (transporter only)
router.post('/mark-delivered', auth, async (req, res) => {
  try {
    if (req.user.role !== 'transporter') return res.status(403).json({ message: 'Access denied' });
    const { batchId } = req.body;
    const batch = await Batch.findById(batchId);
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    if (batch.transporterId?.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Not your batch' });
    if (batch.status !== 'accepted') return res.status(400).json({ message: 'Batch not accepted yet' });

    batch.status = 'delivered';
    batch.deliveredAt = new Date();
    await batch.save();

    // notify retailer to pay balance
    await new Notification({ userId: batch.retailerId, batchId: batch._id, message: `Batch ${batch.cropType} delivered – pay remaining 50 %`, color: 'orange' }).save();

    res.json({ message: 'Batch marked delivered', batch });
  } catch (err) { console.error(err); res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;