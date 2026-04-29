const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  balance: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  points: { type: Number, default: 500 },
  monthlyPoints: { type: Number, default: 500 },
  income: { type: Number, default: 0 },
  savingsTarget: { type: Number, default: 10000 },
  badges: [{ type: String }],
  lastPointsAwardedAt: { type: Date, default: null },
  lastPointsReset: { type: Date, default: Date.now }
});

// NO pre-save hook here - we'll hash in the route instead
module.exports = mongoose.model('User', UserSchema);