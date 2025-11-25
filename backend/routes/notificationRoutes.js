const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/authMiddleware');
const Notification = require('../models/notificationModel');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const eventBus = require('../utils/eventBus');

// Get notifications for the current user
router.get('/', auth, async (req, res) => {
  try {
    
    const notifications = await Notification.find({ userId: req.user._id })
      .populate({
        path: 'batchId',
        populate: { path: 'farmerId', select: 'name' },
        select: 'cropType farmerId status'
      })
      .select('+color')
      .sort({ createdAt: -1 });
    res.json(notifications);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
});


// Get unread notifications count for the current user
router.get('/unread/count', auth, async (req, res) => {
  try {
    const count = await Notification.countDocuments({ userId: req.user._id, read: false });
    res.json({ count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch unread notifications count' });
  }
});

// Accept a notification
router.put('/:id/accept', auth, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    if (notification.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this notification' });
    }
    
    notification.status = 'accepted';
    notification.read = true;
    notification.color = 'green'; // Set color to green when accepted
    await notification.save();
    
    res.json({ message: 'Notification accepted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update notification' });
  }
});

// Server-Sent Events stream for real-time notification updates
// Auth via query param token because EventSource cannot send Authorization header
router.get('/stream', async (req, res) => {
  try {
    const token = req.query.token;
    if (!token) {
      return res.status(401).end();
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).end();
    }

    // SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    // Initial ping to open the stream
    res.write(`event: ping\n`);
    res.write(`data: {"ok":true}\n\n`);

    const handler = (payload) => {
      // Retailers should receive batch_accepted events excluding the accepter
      if (payload && payload.type === 'batch_accepted') {
        // If event excludes a user, skip that user
        if (payload.excludeUserId && String(payload.excludeUserId) === String(user._id)) return;
        // Only send to retailers
        if (user.role === 'retailer') {
          const data = JSON.stringify({ batchId: payload.batchId });
          res.write(`event: batch_accepted\n`);
          res.write(`data: ${data}\n\n`);
        }
      }
    };

    eventBus.on('notify', handler);

    req.on('close', () => {
      eventBus.off('notify', handler);
      try { res.end(); } catch (_) {}
    });
  } catch (err) {
    console.error('SSE stream error:', err);
    try { res.status(401).end(); } catch (_) {}
  }
});

module.exports = router;