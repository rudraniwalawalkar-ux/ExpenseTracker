const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const auth = require('../middleware/auth');

// SIGNUP
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    console.log('Signup attempt:', { name, email });
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    const user = new User({ 
      name, 
      email, 
      password: hashedPassword 
    });
    await user.save();
    
    console.log('User saved successfully:', user._id);
    
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET);
    
    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        level: user.level,
        points: user.points,
        balance: user.balance
      }
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ message: err.message });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET);
    
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        level: user.level,
        points: user.points,
        balance: user.balance
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: err.message });
  }
});

// GET CURRENT USER
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// UPDATE BALANCE
router.put('/balance', auth, async (req, res) => {
  try {
    const { balance } = req.body;
    const user = await User.findById(req.user.userId);
    user.balance = balance;
    await user.save();
    
    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        level: user.level,
        points: user.points,
        balance: user.balance
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// CHECK LEVEL - POST version
router.post('/check-level', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    const currentBalance = user.balance;
    const savingsTarget = user.savingsTarget || 10000;
    
    let pointsEarned = 0;
    let levelUp = false;
    let oldLevel = user.level;
    
    // Award points if balance >= target
    if (currentBalance >= savingsTarget) {
      pointsEarned = 10;
      user.points += pointsEarned;
      
      const newLevel = Math.floor(user.points / 50) + 1;
      if (newLevel > user.level) {
        levelUp = true;
        user.level = newLevel;
      }
      
      await user.save();
    }
    
    res.json({
      levelUp,
      oldLevel,
      newLevel: user.level,
      pointsEarned,
      totalPoints: user.points,
      currentBalance,
      savingsTarget,
      message: levelUp ? `Level Up! ${oldLevel} → ${user.level}!` : (pointsEarned > 0 ? `+${pointsEarned} points!` : 'Keep saving to level up!')
    });
  } catch (err) {
    console.error('Level check error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// CHECK LEVEL - GET version (for testing in browser)
router.get('/check-level', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    const currentBalance = user.balance;
    const savingsTarget = user.savingsTarget || 10000;
    
    let pointsEarned = 0;
    let levelUp = false;
    let oldLevel = user.level;
    
    // Award points if balance >= target
    if (currentBalance >= savingsTarget) {
      pointsEarned = 10;
      user.points += pointsEarned;
      
      const newLevel = Math.floor(user.points / 50) + 1;
      if (newLevel > user.level) {
        levelUp = true;
        user.level = newLevel;
      }
      
      await user.save();
    }
    
    res.json({
      levelUp,
      oldLevel,
      newLevel: user.level,
      pointsEarned,
      totalPoints: user.points,
      currentBalance,
      savingsTarget,
      message: levelUp ? `Level Up! ${oldLevel} → ${user.level}!` : (pointsEarned > 0 ? `+${pointsEarned} points!` : 'Keep saving to level up!')
    });
  } catch (err) {
    console.error('Level check error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// MONTHLY RESET AND LEVEL CHECK
router.post('/monthly-check', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    const now = new Date();
    const lastReset = user.lastPointsReset || now;
    const daysSinceReset = (now - lastReset) / (1000 * 60 * 60 * 24);
    
    let levelChanged = false;
    let oldLevel = user.level;
    let newBadges = [];
    
    if (daysSinceReset >= 30) {
      if (user.monthlyPoints > 350) {
        user.level += 1;
        levelChanged = true;
        newBadges.push('Monthly Champion');
      } else if (user.monthlyPoints < 350) {
        user.level = Math.max(1, user.level - 1);
        levelChanged = true;
      }
      
      user.monthlyPoints = user.points;
      user.lastPointsReset = now;
      
      if (!user.badges.includes('Monthly Champion') && newBadges.includes('Monthly Champion')) {
        user.badges.push('Monthly Champion');
      }
      
      await user.save();
    }
    
    res.json({
      levelChanged,
      oldLevel,
      newLevel: user.level,
      currentPoints: user.points,
      monthlyPoints: user.monthlyPoints,
      daysUntilReset: Math.max(0, 30 - Math.floor(daysSinceReset)),
      newBadges,
      message: levelChanged ? `Level ${user.level > oldLevel ? 'Up' : 'Down'}! ${oldLevel} → ${user.level}` : 'Keep playing!'
    });
  } catch (err) {
    console.error('Monthly check error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ADD INCOME (add to balance AND add points)
router.post('/income', auth, async (req, res) => {
  try {
    const { amount, description } = req.body;
    const user = await User.findById(req.user.userId);
    
    // Add income to balance
    user.balance = user.balance + amount;
    user.income = (user.income || 0) + amount;
    
    // ALWAYS add 10 points when adding income
    const pointsEarned = 10;
    user.points = user.points + pointsEarned;
    user.monthlyPoints = user.monthlyPoints + pointsEarned;
    
    // Check for level up
    const newLevel = Math.floor(user.points / 50) + 1;
    if (newLevel > user.level) {
      user.level = newLevel;
    }
    
    await user.save();
    
    res.json({
      success: true,
      message: `₹${amount} added as income`,
      newBalance: user.balance,
      totalIncome: user.income,
      pointsEarned,
      newPoints: user.points
    });
  } catch (err) {
    console.error('Income error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET TOTAL INCOME
router.get('/income', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    res.json({ totalIncome: user.income || 0 });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;