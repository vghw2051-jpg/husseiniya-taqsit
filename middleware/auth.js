// middleware/auth.js
// حماية بسيطة قائمة على التوكن لجميع مسارات الـ API (باستثناء تسجيل الدخول)

const crypto = require('crypto');

const ADMIN_USERNAME = '1admin7';
const ADMIN_PASSWORD = '1122334455';

// تخزين التوكنات الصالحة في الذاكرة
const validTokens = new Set();

function createToken() {
  const token = crypto.randomBytes(32).toString('hex');
  validTokens.add(token);
  return token;
}

function checkCredentials(username, password) {
  return username === ADMIN_USERNAME && password === ADMIN_PASSWORD;
}

function requireAuth(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (token && validTokens.has(token)) {
    return next();
  }
  return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
}

function revokeToken(token) {
  validTokens.delete(token);
}

module.exports = { requireAuth, createToken, checkCredentials, revokeToken };
