const express = require('express');
const router = express.Router();
const Expense = require('../models/Expense');
const User = require('../models/User');
const auth = require('../middleware/auth');

// Get all expenses
router.get('/', auth, async (req, res) => {
  try {
    const expenses = await Expense.find({ userId: req.user.userId }).sort({ date: -1 });
    res.json(expenses);
  } catch (err) {
    console.error('GET expenses error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add expense (deduct from balance + penalty points)
// Add expense (deduct from balance AND deduct points)
router.post('/', auth, async (req, res) => {
  try {
    const { title, amount, category } = req.body;
    
    // Get user
    const user = await User.findById(req.user.userId);
    
    // Check balance
    if (user.balance < amount) {
      return res.status(400).json({ message: 'Insufficient balance!' });
    }
    
    // Deduct expense from balance
    user.balance = user.balance - amount;
    
    // ALWAYS deduct 10 points when spending money
    const pointsDeducted = 10;
    user.points = Math.max(0, user.points - pointsDeducted);
    user.monthlyPoints = Math.max(0, user.monthlyPoints - pointsDeducted);
    
    // Check for level down
    const newLevel = Math.floor(user.points / 50) + 1;
    if (newLevel < user.level) {
      user.level = Math.max(1, newLevel);
    }
    
    await user.save();
    
    // Create expense
    const expense = new Expense({
      userId: req.user.userId,
      title,
      amount,
      category
    });
    await expense.save();
    
    res.status(201).json({ 
      expense, 
      newBalance: user.balance,
      pointsDeducted,
      newPoints: user.points
    });
  } catch (err) {
    console.error('POST expense error:', err);
    res.status(500).json({ message: err.message });
  }
});

// Delete expense
router.delete('/:id', auth, async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }
    
    // Get user and add back the amount
    const user = await User.findById(req.user.userId);
    user.balance = user.balance + expense.amount;
    await user.save();
    
    await Expense.findByIdAndDelete(req.params.id);
    res.json({ message: 'Expense deleted', newBalance: user.balance });
  } catch (err) {
    console.error('DELETE expense error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;