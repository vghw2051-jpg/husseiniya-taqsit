// server.js
// نظام إدارة التقسيط - جمعية الحسين للتقسيط

const express = require('express');
const cors = require('cors');
const path = require('path');

require('./db/database'); // تهيئة قاعدة البيانات عند بدء التشغيل

const { requireAuth } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');
const productRoutes = require('./routes/products');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// مسارات المصادقة (بدون حماية)
app.use('/api/auth', authRoutes);

// مسارات محمية بالتوكن
app.use('/api/customers', requireAuth, customerRoutes);
app.use('/api/products', requireAuth, productRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);

// أي مسار غير معروف تحت /api يرجع خطأ JSON واضح
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'المسار غير موجود' });
});

// أي رابط آخر يعيد صفحة تسجيل الدخول (تطبيق صفحة واحدة)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log('==========================================');
  console.log('   جمعية الحسين للتقسيط - النظام يعمل الآن');
  console.log('   http://localhost:' + PORT);
  console.log('==========================================');
});
