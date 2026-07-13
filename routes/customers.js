// routes/customers.js
const express = require('express');
const router = express.Router();
const { db, nextCustomerNo } = require('../db/database');

// ---------- أدوات مساعدة ----------

function withTotals(customer) {
  const sum = db.prepare(
    `SELECT COALESCE(SUM(amount), 0) AS paid, COUNT(*) AS cnt, MAX(payment_date) AS last_date
     FROM payments WHERE customer_id = ?`
  ).get(customer.id);

  const paid = sum.paid || 0;
  const remaining = Math.max(customer.total_amount - paid, 0);

  return {
    ...customer,
    paid_amount: paid,
    remaining_amount: remaining,
    payments_count: sum.cnt || 0,
    last_payment_date: sum.last_date || null,
  };
}

// ---------- قائمة الزبائن ----------
// GET /api/customers
router.get('/', (req, res) => {
  const customers = db.prepare(`SELECT * FROM customers ORDER BY id DESC`).all();
  res.json(customers.map(withTotals));
});

// ---------- البحث ----------
// GET /api/customers/search?q=...
router.get('/search', (req, res) => {
  const q = `%${(req.query.q || '').trim()}%`;
  const rows = db.prepare(
    `SELECT * FROM customers
     WHERE name LIKE ? OR phone LIKE ? OR customer_no LIKE ?
     ORDER BY id DESC`
  ).all(q, q, q);
  res.json(rows.map(withTotals));
});

// ---------- تفاصيل زبون واحد ----------
// GET /api/customers/:id
router.get('/:id', (req, res) => {
  const customer = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(req.params.id);
  if (!customer) return res.status(404).json({ error: 'الزبون غير موجود' });

  const payments = db.prepare(
    `SELECT * FROM payments WHERE customer_id = ? ORDER BY payment_date ASC, id ASC`
  ).all(customer.id);

  res.json({ ...withTotals(customer), payments });
});

// ---------- تعديل بيانات زبون ----------
// PUT /api/customers/:id
router.put('/:id', (req, res) => {
  const existing = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'الزبون غير موجود' });

  const b = req.body || {};
  const name = b.name !== undefined ? String(b.name).trim() : existing.name;
  const phone = b.phone !== undefined ? String(b.phone).trim() : existing.phone;
  const address = b.address !== undefined ? String(b.address).trim() : existing.address;
  const product_name = b.product_name !== undefined ? String(b.product_name).trim() : existing.product_name;
  const total_amount = b.total_amount !== undefined ? Number(b.total_amount) || 0 : existing.total_amount;

  if (!name) return res.status(400).json({ error: 'اسم الزبون مطلوب' });

  db.prepare(
    `UPDATE customers SET name = ?, phone = ?, address = ?, product_name = ?, total_amount = ? WHERE id = ?`
  ).run(name, phone, address, product_name, total_amount, req.params.id);

  const updated = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(req.params.id);
  res.json(withTotals(updated));
});

// ---------- حذف زبون ----------
// DELETE /api/customers/:id
router.delete('/:id', (req, res) => {
  const existing = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'الزبون غير موجود' });

  db.prepare(`DELETE FROM customers WHERE id = ?`).run(req.params.id);
  res.json({ ok: true });
});

// ---------- دفعات الزبون ----------
// GET /api/customers/:id/payments
router.get('/:id/payments', (req, res) => {
  const customer = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(req.params.id);
  if (!customer) return res.status(404).json({ error: 'الزبون غير موجود' });

  const payments = db.prepare(
    `SELECT * FROM payments WHERE customer_id = ? ORDER BY payment_date ASC, id ASC`
  ).all(customer.id);
  res.json(payments);
});

// POST /api/customers/:id/payments  -> إضافة دفعة جديدة
router.post('/:id/payments', (req, res) => {
  const customer = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(req.params.id);
  if (!customer) return res.status(404).json({ error: 'الزبون غير موجود' });

  const { amount, payment_date } = req.body || {};
  const amountNum = Number(amount);

  if (!amountNum || amountNum <= 0) {
    return res.status(400).json({ error: 'مبلغ الدفعة غير صالح' });
  }
  if (!payment_date) {
    return res.status(400).json({ error: 'تاريخ الدفعة مطلوب' });
  }

  db.prepare(
    `INSERT INTO payments (customer_id, amount, payment_date) VALUES (?, ?, ?)`
  ).run(customer.id, amountNum, payment_date);

  const updated = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(customer.id);
  const payments = db.prepare(
    `SELECT * FROM payments WHERE customer_id = ? ORDER BY payment_date ASC, id ASC`
  ).all(customer.id);

  res.status(201).json({ ...withTotals(updated), payments });
});

// DELETE /api/customers/:id/payments/:paymentId -> حذف دفعة (تصحيح خطأ)
router.delete('/:id/payments/:paymentId', (req, res) => {
  const payment = db.prepare(
    `SELECT * FROM payments WHERE id = ? AND customer_id = ?`
  ).get(req.params.paymentId, req.params.id);
  if (!payment) return res.status(404).json({ error: 'الدفعة غير موجودة' });

  db.prepare(`DELETE FROM payments WHERE id = ?`).run(req.params.paymentId);

  const updated = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(req.params.id);
  res.json(withTotals(updated));
});

// ---------- بيع منتج (إنشاء زبون جديد) ----------
// POST /api/customers/sell
router.post('/sell/new', (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  const phone = String(b.phone || '').trim();
  const address = String(b.address || '').trim();
  const product_id = b.product_id ? parseInt(b.product_id, 10) : null;
  const product_name = String(b.product_name || '').trim();
  const original_price = Number(b.original_price) || 0;
  const total_amount = Number(b.total_amount) || 0;
  const paid_now = Number(b.paid_now) || 0;
  const first_payment_date = b.first_payment_date || new Date().toISOString().slice(0, 10);

  if (!name) return res.status(400).json({ error: 'اسم العميل مطلوب' });
  if (!product_name) return res.status(400).json({ error: 'اسم المنتج مطلوب' });
  if (!total_amount || total_amount <= 0) {
    return res.status(400).json({ error: 'أصل المبلغ غير صالح' });
  }

  let product = null;
  if (product_id) {
    product = db.prepare(`SELECT * FROM products WHERE id = ?`).get(product_id);
    if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });
    if (product.quantity <= 0) {
      return res.status(400).json({ error: 'الكمية المتوفرة من هذا المنتج غير كافية' });
    }
  }

  const insertAll = db.transaction(() => {
    const customer_no = nextCustomerNo();

    const info = db.prepare(
      `INSERT INTO customers (customer_no, name, phone, address, product_id, product_name, original_price, total_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(customer_no, name, phone, address, product_id, product_name, original_price, total_amount);

    const customerId = info.lastInsertRowid;

    if (paid_now > 0) {
      db.prepare(
        `INSERT INTO payments (customer_id, amount, payment_date) VALUES (?, ?, ?)`
      ).run(customerId, paid_now, first_payment_date);
    }

    if (product_id) {
      db.prepare(`UPDATE products SET quantity = quantity - 1 WHERE id = ?`).run(product_id);
    }

    return customerId;
  });

  const customerId = insertAll();

  const customer = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(customerId);
  const payments = db.prepare(
    `SELECT * FROM payments WHERE customer_id = ? ORDER BY payment_date ASC, id ASC`
  ).all(customerId);

  res.status(201).json({ ...withTotals(customer), payments });
});

module.exports = router;
