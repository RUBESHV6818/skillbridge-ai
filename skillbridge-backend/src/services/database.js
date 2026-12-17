require('dotenv').config();
const mongoose = require('mongoose');
const { ensureInitialAdmin } = require('./adminBootstrap');

let connectionPromise = null;

async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectionPromise) return connectionPromise;

  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/skillbridge_ai';
  connectionPromise = mongoose.connect(mongoUri).then(async () => {
    console.info('MongoDB connected');
    await mongoose.connection.collection('users').updateMany(
      { approvalStatus: { $exists: false } },
      { $set: { approvalStatus: 'approved' } }
    );
    await ensureInitialAdmin();
    return mongoose.connection;
  }).catch((error) => {
    connectionPromise = null;
    throw error;
  });

  return connectionPromise;
}

module.exports = { connectToDatabase };
