// db/database.js
// تهيئة قاعدة بيانات SQLite وإنشاء الجداول إن لم تكن موجودة

const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, 'data.sqlite');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ------------------------- إنشاء الجداول -------------------------

db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  price       REAL NOT NULL DEFAULT 0,
  quantity    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS customers (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_no       TEXT UNIQUE NOT NULL,
  name              TEXT NOT NULL,
  phone             TEXT NOT NULL DEFAULT '',
  address           TEXT NOT NULL DEFAULT '',
  product_id        INTEGER,
  product_name      TEXT NOT NULL DEFAULT '',
  original_price    REAL NOT NULL DEFAULT 0,
  total_amount      REAL NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id   INTEGER NOT NULL,
  amount        REAL NOT NULL DEFAULT 0,
  payment_date  TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);
`);

// ------------------------- ترقيم الزبائن التلقائي -------------------------

function nextCustomerNo() {
  const row = db.prepare(
    `SELECT customer_no FROM customers ORDER BY id DESC LIMIT 1`
  ).get();

  let nextNum = 1;
  if (row && row.customer_no) {
    const match = String(row.customer_no).match(/(\d+)$/);
    if (match) nextNum = parseInt(match[1], 10) + 1;
  }
  return 'C-' + String(nextNum).padStart(4, '0');
}

module.exports = { db, nextCustomerNo };
