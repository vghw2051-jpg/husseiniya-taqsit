// routes/dashboard.js
const express = require('express');
const router = express.Router();
const { db } = require('../db/database');

// GET /api/dashboard -> إحصائيات عامة
router.get('/', (req, res) => {
  const customersCount = db.prepare(`SELECT COUNT(*) AS c FROM customers`).get().c;
  const productsCount = db.prepare(`SELECT COUNT(*) AS c FROM products`).get().c;
  const totalAmount = db.prepare(`SELECT COALESCE(SUM(total_amount), 0) AS s FROM customers`).get().s;
  const totalPaid = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS s FROM payments`).get().s;
  const totalRemaining = Math.max(totalAmount - totalPaid, 0);
  const totalStock = db.prepare(`SELECT COALESCE(SUM(quantity), 0) AS s FROM products`).get().s;

  res.json({
    customers_count: customersCount,
    products_count: productsCount,
    total_amount: totalAmount,
    total_paid: totalPaid,
    total_remaining: totalRemaining,
    total_stock: totalStock,
  });
});

module.exports = router;
