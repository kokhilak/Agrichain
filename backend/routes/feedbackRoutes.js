const express = require('express');
const router = express.Router();
const UserFeedback = require('../models/feedbackModel');
const { auth } = require('../middleware/authMiddleware');

// Submit feedback
router.post('/', auth, async (req, res) => {
  try {
    const { message } = req.body;
    const feedback = new UserFeedback({
      userId: req.user._id,
      role: req.user.role,
      message
    });
    await feedback.save();
    res.status(201).json({ message: 'Feedback submitted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});
// Get all feedback (for admin)
router.get('/', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied' });
  }
  try {
    const feedbacks = await UserFeedback.find().populate('userId', 'name');
    res.json(feedbacks);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;