const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const connectDB = require('./config/db');
const userRoute = require('./routes/userRoute');
const batchRoutes = require('./routes/batchRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const transporterRoutes = require('./routes/transporterRoutes');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

const app = express();

// Connect to MongoDB
connectDB();

// Create default admin if not exists
const createDefaultAdmin = async () => {
  try {
    const adminExists = await User.findOne({ role: 'admin' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('1234', 10);
      const admin = new User({
        name: 'Default Admin',
        email: 'admin@gmail.com',
        password: hashedPassword,
        phone: '1234567890',
        address: 'N/A',
        city: 'N/A',
        state: 'N/A',
        role: 'admin'
      });
      await admin.save();
      console.log('Default admin created');
    } else {
      console.log('Admin already exists');
    }
  } catch (error) {
    console.error('Error creating default admin:', error);
  }
};
createDefaultAdmin();

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token']
}));
app.use(express.json());

// Routes
app.use('/api/users', require('./routes/userRoute'));
app.use('/api/batches', require('./routes/batchRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/batches', batchRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/transporter', transporterRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});