const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "umoyo.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`

CREATE TABLE IF NOT EXISTS provinces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS districts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  province_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  code TEXT,
  FOREIGN KEY (province_id) REFERENCES provinces(id)
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN (
    'community_member','school_coordinator','clinic_admin',
    'market_vendor','traditional_healer','district_officer','system_admin'
  )),
  province_id INTEGER,
  district_id INTEGER,
  area TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  last_login TEXT,
  FOREIGN KEY (province_id) REFERENCES provinces(id),
  FOREIGN KEY (district_id) REFERENCES districts(id)
);

CREATE TABLE IF NOT EXISTS institutions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('clinic','school','market','healer_practice')),
  registration_number TEXT,
  district_approval_code TEXT,
  district_id INTEGER,
  address TEXT,
  latitude REAL,
  longitude REAL,
  verified INTEGER DEFAULT 0,
  verification_date TEXT,
  operating_hours TEXT,
  contact_phone TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (district_id) REFERENCES districts(id)
);

CREATE TABLE IF NOT EXISTS verification_status (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institution_id INTEGER NOT NULL,
  submitted_by INTEGER NOT NULL,
  approved_by INTEGER,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  approved_at TEXT,
  rejection_reason TEXT,
  FOREIGN KEY (institution_id) REFERENCES institutions(id),
  FOREIGN KEY (submitted_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS medicines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institution_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  quantity INTEGER DEFAULT 0,
  status TEXT DEFAULT 'available' CHECK(status IN ('available','low','out')),
  expiry_date TEXT,
  unit TEXT DEFAULT 'tablets',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (institution_id) REFERENCES institutions(id)
);

CREATE TABLE IF NOT EXISTS medicine_stock_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  medicine_id INTEGER NOT NULL,
  previous_qty INTEGER,
  new_qty INTEGER,
  changed_by INTEGER NOT NULL,
  changed_at TEXT DEFAULT CURRENT_TIMESTAMP,
  reason TEXT,
  FOREIGN KEY (medicine_id) REFERENCES medicines(id),
  FOREIGN KEY (changed_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS waiting_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institution_id INTEGER NOT NULL,
  patient_count INTEGER DEFAULT 0,
  estimated_wait_minutes INTEGER DEFAULT 0,
  recorded_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (institution_id) REFERENCES institutions(id)
);

CREATE TABLE IF NOT EXISTS sickness_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_institution_id INTEGER NOT NULL,
  sick_count INTEGER NOT NULL,
  grade TEXT,
  class_name TEXT,
  reported_by INTEGER NOT NULL,
  report_date TEXT DEFAULT CURRENT_DATE,
  notes TEXT,
  FOREIGN KEY (school_institution_id) REFERENCES institutions(id),
  FOREIGN KEY (reported_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS symptom_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  symptoms TEXT NOT NULL,
  severity TEXT DEFAULT 'mild' CHECK(severity IN ('mild','moderate','severe')),
  action_taken TEXT,
  recorded_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS outbreak_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  district_id INTEGER NOT NULL,
  alert_level TEXT DEFAULT 'watch' CHECK(alert_level IN ('watch','warning','critical')),
  description TEXT,
  triggered_at TEXT DEFAULT CURRENT_TIMESTAMP,
  confirmed_by INTEGER,
  status TEXT DEFAULT 'active' CHECK(status IN ('active','dismissed','resolved')),
  affected_area TEXT,
  FOREIGN KEY (district_id) REFERENCES districts(id)
);

CREATE TABLE IF NOT EXISTS food_availability (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_institution_id INTEGER NOT NULL,
  food_name TEXT NOT NULL,
  category TEXT CHECK(category IN ('vegetables','protein','grains','fruits','dairy','other')),
  price REAL,
  unit TEXT,
  status TEXT DEFAULT 'in_stock' CHECK(status IN ('in_stock','low','out')),
  is_seasonal INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_institution_id) REFERENCES institutions(id)
);

CREATE TABLE IF NOT EXISTS nutrition_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  food_name TEXT NOT NULL UNIQUE,
  calories REAL,
  protein REAL,
  carbs REAL,
  fats REAL,
  vitamins TEXT,
  minerals TEXT
);

CREATE TABLE IF NOT EXISTS meal_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  plan_date TEXT DEFAULT CURRENT_DATE,
  breakfast TEXT,
  lunch TEXT,
  supper TEXT,
  snacks TEXT,
  nutritional_summary TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS district_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  district_id INTEGER NOT NULL,
  report_type TEXT,
  period TEXT,
  content TEXT,
  generated_by INTEGER NOT NULL,
  generated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (district_id) REFERENCES districts(id),
  FOREIGN KEY (generated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT NOT NULL,
  table_name TEXT,
  record_id INTEGER,
  old_value TEXT,
  new_value TEXT,
  timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
  ip_address TEXT
);

CREATE TABLE IF NOT EXISTS family_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  relationship TEXT,
  age INTEGER,
  notes TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  district_id INTEGER,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS institution_staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institution_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL UNIQUE,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (institution_id) REFERENCES institutions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

`);

// Performance indexes
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_users_phone         ON users(phone);
  CREATE INDEX IF NOT EXISTS idx_sickness_date       ON sickness_reports(report_date);
  CREATE INDEX IF NOT EXISTS idx_medicines_institution ON medicines(institution_id);
  CREATE INDEX IF NOT EXISTS idx_food_seller         ON food_availability(seller_institution_id);
`);

// Add healer-specific columns that may not exist in older databases
for (const col of [
  "ALTER TABLE symptom_logs ADD COLUMN remedy TEXT",
  "ALTER TABLE symptom_logs ADD COLUMN outcome TEXT",
  "ALTER TABLE symptom_logs ADD COLUMN referred INTEGER DEFAULT 0",
  "ALTER TABLE institutions ADD COLUMN specialisation TEXT",
]) {
  try { db.prepare(col).run(); } catch { /* column already exists */ }
}

console.log("Database schema created successfully");
module.exports = db;
