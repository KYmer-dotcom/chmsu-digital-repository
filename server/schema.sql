-- Carlos Hilado Memorial State University (CHMSU) - Talisay Main Campus
-- Digital Repository & Archival Management System Database Schema (SQLite)

-- 1. Departments & Colleges Table
CREATE TABLE IF NOT EXISTS departments (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('Academic', 'Administrative'))
);

-- 2. Institutional Office Accounts Table
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('Records Office', 'Registrar')),
  office_name TEXT NOT NULL,
  department TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Inactive'))
);

-- 3. Document Categories Table
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  default_retention TEXT DEFAULT '5-Year Administrative',
  count INTEGER DEFAULT 0
);

-- 4. Central Repository Documents Table
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference_no TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'PDF',
  date_uploaded TEXT NOT NULL,
  document_date TEXT,
  size TEXT NOT NULL,
  size_bytes INTEGER DEFAULT 0,
  uploaded_by TEXT NOT NULL,
  document_owner TEXT DEFAULT '',
  description TEXT,
  year TEXT NOT NULL,
  retention_status TEXT DEFAULT '5-Year Administrative',
  confidentiality TEXT DEFAULT 'Internal',
  file_path TEXT,
  checksum_sha256 TEXT,
  is_locked INTEGER DEFAULT 0,
  on_hold INTEGER DEFAULT 0,
  hold_reason TEXT,
  current_version INTEGER DEFAULT 1,
  extracted_text TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 5. Student Credential Requests Table
CREATE TABLE IF NOT EXISTS student_requests (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  program TEXT NOT NULL,
  year_level TEXT NOT NULL,
  document_type TEXT NOT NULL,
  purpose TEXT NOT NULL,
  date_filed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Processing', 'Ready for Release', 'Released')),
  priority TEXT NOT NULL DEFAULT 'Standard' CHECK(priority IN ('Standard', 'Urgent')),
  contact TEXT DEFAULT 'N/A',
  verified INTEGER DEFAULT 0,
  verified_at TEXT,
  verified_by TEXT,
  verified_document_id INTEGER,
  verified_document_ref TEXT,
  requested_from_records INTEGER DEFAULT 0,
  records_note TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 6. Cross-Office Verification & Institutional Audit Trail Table
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  office TEXT NOT NULL,
  details TEXT NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 7. Repository Settings Table
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- 8. Document Version History Table
CREATE TABLE IF NOT EXISTS document_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER NOT NULL,
  version_number INTEGER NOT NULL,
  file_path TEXT,
  size TEXT NOT NULL,
  size_bytes INTEGER DEFAULT 0,
  checksum_sha256 TEXT,
  notes TEXT,
  uploaded_by TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 9. Degree Courses Table
CREATE TABLE IF NOT EXISTS courses (
  code TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  college TEXT NOT NULL
);

-- Indexes for Fast Search & Multi-Parameter Retrieval
CREATE INDEX IF NOT EXISTS idx_docs_department ON documents(department);
CREATE INDEX IF NOT EXISTS idx_docs_category ON documents(category);
CREATE INDEX IF NOT EXISTS idx_docs_year ON documents(year);
CREATE INDEX IF NOT EXISTS idx_requests_status ON student_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_student_id ON student_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_accounts_role ON accounts(role);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
