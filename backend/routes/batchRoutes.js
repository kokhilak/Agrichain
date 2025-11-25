const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/authMiddleware');
const Batch = require('../models/batchModel');
const User = require('../models/User');
const Notification = require('../models/notificationModel');
const eventBus = require('../utils/eventBus');

// Create new batch
router.post('/create', auth, async (req, res) => {
  try {
    const { cropType, quantityKg, harvestDate, location, pricePerKg } = req.body; // Farmer provides price per kg

    // Validate price range compliance
    const min = Number(process.env.PRICE_MIN_PER_KG || 1);
    const max = Number(process.env.PRICE_MAX_PER_KG || 1000);
    const price = Number(pricePerKg);
    if (!price || price < min || price > max) {
      return res.status(400).json({ message: `Price per kg must be between ${min} and ${max}` });
    }

    const newBatch = new Batch({
      cropType,
      quantityKg: Number(quantityKg),
      pricePerKg: price,
      harvestDate: new Date(harvestDate),
      location,
      farmerId: req.user._id,
      status: 'pending' // Ensure initial status is pending for retailer acceptance
    });

    const savedBatch = await newBatch.save();

    // Notify all retailers about the new batch
    const retailers = await User.find({ role: 'retailer' });
    for (const retailer of retailers) {
      const notification = new Notification({
        userId: retailer._id,
        batchId: savedBatch._id,
        message: `A new batch of ${cropType} has been added by farmer ${req.user.name}. Batch ID: ${savedBatch._id}. Please review and accept.`,
        type: 'retailer_batch_offer',
        status: 'pending',
        color: 'red' // New notification type
      });
      await notification.save();
    }

    res.status(201).json(savedBatch);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Route for transporter to accept a batch
router.post('/:id/transporter-accept', auth, async (req, res) => {
  try {
    if (req.user.role !== 'transporter') {
      return res.status(403).json({ message: 'Access denied. Only transporters can accept batches.' });
    }

    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    if (batch.transporterId) return res.status(400).json({ message: 'Batch already assigned to a transporter' });
    if (batch.status !== 'retailer_assigned') return res.status(400).json({ message: 'Batch not available for transporter assignment' });

    batch.transporterId = req.user._id;
    batch.status = 'in_transit';
    // Mark assignment start time for delivery time calculation later
    batch.assignedAt = new Date();
    await batch.save();

    // Update the notification status for this transporter
    await Notification.updateOne(
      { batchId: batch._id, userId: req.user._id },
      { status: 'accepted', color: 'green' }
    );

    // Delete notifications for other transporters
    await Notification.deleteMany({
      batchId: batch._id,
      userId: { $ne: req.user._id },
      type: 'transporter_batch_request'
    });

    res.json({ message: 'Batch accepted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});



router.get('/available/retailer', auth, async (req, res) => {
  try {
    if (req.user.role !== 'retailer') return res.status(403).json({ message: 'Access denied' });
    const batches = await Batch.find({ status: { $in: ['assigned','in_transit','delivered'] }, retailerId: null })
      .populate('farmerId', 'name')
      .sort({ createdAt: -1 });
    res.json(batches);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// 8) RETAILER ACCEPTS BATCH
router.post('/:id/retailer-accept', auth, async (req, res) => {
  try {
    if (req.user.role !== 'retailer') return res.status(403).json({ message: 'Access denied' });

    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    
    if (batch.retailerId) {
      if (batch.retailerId.toString() === req.user._id.toString()) {
        return res.status(400).json({ message: 'You have already accepted this batch' });
      } else {
        return res.status(400).json({ message: 'Batch already assigned to another retailer' });
      }
    }
    
    // Set retailer ID if not already set
    if (!batch.retailerId) {
      batch.retailerId = req.user._id;
    }
    
    // Update status to retailer_assigned
    batch.status = 'retailer_assigned';
    await batch.save();

    // Update notification status and color for this retailer
    await Notification.updateOne(
      { batchId: batch._id, userId: req.user._id },
      { status: 'accepted', color: 'green' }
    );

    // Remove notifications for other retailers about this batch
    await Notification.deleteMany({
      batchId: batch._id,
      userId: { $ne: req.user._id },
      type: 'retailer_batch_offer' // Specify type to avoid deleting transporter notifications
    });

    // Broadcast SSE event so other retailers drop the notification instantly
    eventBus.emit('notify', {
      type: 'batch_accepted',
      batchId: batch._id,
      excludeUserId: req.user._id
    });

    // Notify the farmer that a retailer has accepted
    await new Notification({
      userId: batch.farmerId,
      batchId: batch._id,
      message: `Retailer ${req.user.name} accepted batch ${batch._id}.`,
      color: 'green'
    }).save();
    
    // Notify all transporters about this batch
    const transporters = await User.find({ role: 'transporter' });
    for (const transporter of transporters) {
      const notification = new Notification({
        userId: transporter._id,
        batchId: batch._id,
        message: `A batch of ${batch.cropType} has been accepted by retailer ${req.user.name}. Batch ID: ${batch._id}. Please review and accept for transport.`,
        type: 'transporter_batch_request'
      });
      await notification.save();
    }


    res.json({ message: 'Retailer accepted batch successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// 9) RETAILER QUALITY CHECK (ACCEPT / REJECT)
router.post('/:id/quality-check', auth, async (req, res) => {
  try {
    if (req.user.role !== 'retailer') return res.status(403).json({ message: 'Access denied' });

    const { decision } = req.body; // Expected 'Accepted' or 'Rejected'
    if (!['Accepted', 'Rejected'].includes(decision)) {
      return res.status(400).json({ message: 'Invalid decision' });
    }

    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    if (batch.retailerId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Quality check only after transporter has marked batch as delivered
    if (batch.status !== 'delivered') {
      return res.status(400).json({ message: 'Batch not yet delivered' });
    }

    // Prevent further modifications once quality is finalized
    if (["accepted","rejected"].includes(batch.status.toLowerCase())) {
      return res.status(400).json({ message: "Quality already finalized" });
    }

    batch.status = decision;
    batch.history.push({ status: decision, note: '', changedBy: req.user._id });
    await batch.save();

    // Notify farmer about quality result
    await Notification.create({
      userId: batch.farmerId,
      batchId: batch._id,
      message: `Retailer ${req.user.name} marked batch ${batch._id} as ${decision}.`
    });

    res.json({ message: `Batch ${decision}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});





// 1) CREATE new batch
router.post('/create', auth, async (req, res) => {
  try {
    const { cropType, quantityKg, harvestDate, location, retailerId, pricePerKg } = req.body;
    // Now retailer is assigned at creation

    // Validate price range compliance
    const min = Number(process.env.PRICE_MIN_PER_KG || 1);
    const max = Number(process.env.PRICE_MAX_PER_KG || 1000);
    const price = Number(pricePerKg);
    if (!price || price < min || price > max) {
      return res.status(400).json({ message: `Price per kg must be between ${min} and ${max}` });
    }

    const newBatch = new Batch({
      cropType,
      quantityKg: Number(quantityKg),
      pricePerKg: price,
      harvestDate: new Date(harvestDate),
      location,
      retailerId: retailerId, // Set retailerId from request
      farmerId: req.user._id
    });

    const savedBatch = await newBatch.save();

    // Notify the selected retailer
    if (retailerId) {
      await new Notification({
        userId: retailerId,
        batchId: savedBatch._id,
        message: `New batch of ${cropType} by farmer ${req.user.name}. ID: ${savedBatch._id}`,
        color: 'default'
      }).save();
    }

    res.status(201).json(savedBatch);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 2) ACCEPT batch (transporter picks it up)
router.post('/:id/accept', auth, async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    // Check if already assigned to this transporter
    if (batch.transporterId && batch.transporterId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You have already accepted this batch' });
    }
    // Check if assigned to another transporter
    if (batch.transporterId) return res.status(400).json({ message: 'Batch already assigned to another transporter' });
    if (batch.status !== 'retailer_assigned') return res.status(400).json({ message: 'Batch not yet accepted by retailer' });
    if (!batch.retailerId) return res.status(400).json({ message: 'No retailer assigned to this batch' });

    batch.transporterId = req.user._id;
    batch.status = 'assigned';
    batch.assignedAt = new Date();
    await batch.save();

    // Update the notification status for this user
    await Notification.updateOne(
      { batchId: batch._id, userId: req.user._id },
      { status: 'accepted', color: 'green' }
    );

    // Remove other transporters' notifications for this batch
    await Notification.deleteMany({
      batchId: batch._id,
      userId: { $ne: req.user._id }
    });

    // Notify the retailer that a transporter accepted the batch
    await new Notification({
      userId: batch.retailerId,
      batchId: batch._id,
      message: `Transporter ${req.user.name} accepted batch ${batch._id} and will deliver to your location.`,
      color: 'green'
    }).save();

    // Notify the farmer that a transporter accepted the batch
    await new Notification({
      userId: batch.farmerId,
      batchId: batch._id,
      message: `Transporter ${req.user.name} accepted batch ${batch._id} for delivery to retailer.`
    }).save();

    res.json({ message: 'Batch accepted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 3) FARMER: get your own batches
router.get('/my', auth, async (req, res) => {
  try {
    const batches = await Batch.find({ farmerId: req.user._id }).sort({ createdAt: -1 });
    res.json(batches);
  } catch {
    res.status(500).json({ message: 'Failed to fetch batches' });
  }
});

// 4) RETAILER: get retailer’s batches
router.get('/retailer', auth, async (req, res) => {
  try {
    if (req.user.role !== 'retailer') return res.status(403).json({ message: 'Access denied' });
    const batches = await Batch.find({ retailerId: req.user._id })
      .populate('farmerId', 'name')
      .sort({ createdAt: -1 });
    res.json(batches);
  } catch {
    res.status(500).json({ message: 'Failed to fetch batches' });
  }
});

// 5) TRANSPORTER: get your assigned batches
router.get('/transporter', auth, async (req, res) => {
  try {
    if (req.user.role !== 'transporter') return res.status(403).json({ message: 'Access denied' });
    const batches = await Batch.find({ transporterId: req.user._id })
      .populate('farmerId', 'name')
      .sort({ createdAt: -1 });
    res.json(batches);
  } catch {
    res.status(500).json({ message: 'Failed to fetch batches' });
  }
});

// 6) NEW! UPDATE BATCH STATUS
router.post('/:id/status', auth, async (req, res) => {
  try {
    const { status, driverNote } = req.body;
    
    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ message: 'Batch not found' });

    // Only the assigned transporter can update
    if (!batch.transporterId || batch.transporterId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Block status change if retailer has finalized quality
    if (['Accepted','Rejected'].includes(batch.status)) {
      return res.status(400).json({ message: 'Batch quality finalized; status cannot be changed' });
    }

    // Update and log
    batch.status = status;
    if (driverNote) batch.driverNote = driverNote;
    batch.history.push({
      status,
      note: driverNote || '',
      changedBy: req.user._id
    });

  if (status === 'delivered') {
    batch.deliveredAt = new Date();
    await batch.save();
      // Safely compute delivery time; guard against missing assignedAt
      const assignedStart = batch.assignedAt || batch.createdAt || new Date();
      const deliveryTime = (batch.deliveredAt - assignedStart) / (1000 * 60 * 60); // hours

      const retailer = await User.findById(batch.retailerId);
      if (retailer) {
        const newCount = retailer.deliveryCount + 1;
        const currentAvg = Number(retailer.averageDeliveryTime) || 0;
        const currentCount = Number(retailer.deliveryCount) || 0;
        const newAverage = (currentAvg * currentCount + deliveryTime) / newCount;

        await User.findByIdAndUpdate(batch.retailerId, {
          averageDeliveryTime: newAverage,
          deliveryCount: newCount,
          $inc: { activeAssignments: -1 }
        });
      }
    } else {
      await batch.save();
    }

    // Notify the farmer
    await new Notification({
      userId: batch.farmerId,
      batchId: batch._id,
      message: `Your batch ${batch._id} status changed to "${status}".`
    }).save();

    res.json({ success: true, batch });
  }  catch (err) {
    console.error('Status Update Error:', err);
    res.status(500).json({ message: err.message });
  }

});

// Farmer: get single batch details including retailer name
router.get('/:id/details', auth, async (req, res) => {
  try {
    // Only the owning farmer can see this batch details
    const batch = await Batch.findById(req.params.id)
      .populate('retailerId', 'name')
      .populate('farmerId', 'name');
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    if (!batch.farmerId || String(batch.farmerId._id || batch.farmerId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized for this batch' });
    }

    res.json({
      id: batch._id,
      cropType: batch.cropType,
      quantityKg: batch.quantityKg,
      pricePerKg: batch.pricePerKg,
      retailerName: batch.retailerId?.name || 'Unknown',
      paidAt: batch.paidAt || null,
      status: batch.status
    });
  } catch (err) {
    console.error('Batch details error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
