// routes/auth.js
const express = require('express');
const router = express.Router();
const { createToken, checkCredentials, revokeToken } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'الرجاء إدخال اسم المستخدم وكلمة المرور' });
  }

  if (!checkCredentials(username, password)) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  }

  const token = createToken();
  res.json({ token, username });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) revokeToken(token);
  res.json({ ok: true });
});

module.exports = router;
