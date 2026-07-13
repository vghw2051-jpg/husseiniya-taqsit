// routes/products.js
const express = require('express');
const router = express.Router();
const { db } = require('../db/database');

// GET /api/products  -> جميع المنتجات
router.get('/', (req, res) => {
  const products = db.prepare(`SELECT * FROM products ORDER BY id DESC`).all();
  res.json(products);
});

// GET /api/products/:id
router.get('/:id', (req, res) => {
  const product = db.prepare(`SELECT * FROM products WHERE id = ?`).get(req.params.id);
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });
  res.json(product);
});

// POST /api/products  -> إضافة منتج جديد
router.post('/', (req, res) => {
  const { name, price, quantity } = req.body || {};

  if (!name || String(name).trim() === '') {
    return res.status(400).json({ error: 'اسم المنتج مطلوب' });
  }
  const priceNum = Number(price) || 0;
  const qtyNum = Number.isFinite(Number(quantity)) ? parseInt(quantity, 10) : 0;

  const info = db.prepare(
    `INSERT INTO products (name, price, quantity) VALUES (?, ?, ?)`
  ).run(String(name).trim(), priceNum, qtyNum);

  const product = db.prepare(`SELECT * FROM products WHERE id = ?`).get(info.lastInsertRowid);
  res.status(201).json(product);
});

// PUT /api/products/:id  -> تعديل منتج
router.put('/:id', (req, res) => {
  const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'المنتج غير موجود' });

  const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
  const price = req.body.price !== undefined ? Number(req.body.price) || 0 : existing.price;
  const quantity = req.body.quantity !== undefined ? parseInt(req.body.quantity, 10) || 0 : existing.quantity;

  db.prepare(
    `UPDATE products SET name = ?, price = ?, quantity = ? WHERE id = ?`
  ).run(name, price, quantity, req.params.id);

  const updated = db.prepare(`SELECT * FROM products WHERE id = ?`).get(req.params.id);
  res.json(updated);
});

// DELETE /api/products/:id
router.delete('/:id', (req, res) => {
  const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'المنتج غير موجود' });

  db.prepare(`DELETE FROM products WHERE id = ?`).run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
