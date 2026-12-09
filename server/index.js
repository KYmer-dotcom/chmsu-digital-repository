import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { db, initDatabase } from './db.js';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  encryptFileInPlace,
  readDecryptedFile
} from './security.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

async function extractPdfText(filePath) {
  try {
    if (!filePath || !filePath.toLowerCase().endsWith('.pdf') || !fs.existsSync(filePath)) return '';
    const buffer = fs.readFileSync(filePath);
    const parsed = await pdfParse(buffer);
    return (parsed.text || '').replace(/\s+/g, ' ').trim().slice(0, 50000);
  } catch {
    return '';
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const BACKUP_DIR = path.join(__dirname, 'backups');
const DB_PATH = path.join(__dirname, '..', 'chmsu_repository.sqlite');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

// Initialize SQLite tables, migrations & seed if empty
initDatabase();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173'],
  credentials: true
}));
app.use(express.json());

// Server-side Session Token Middleware (protects all /api/* routes except /api/status and /api/auth/login)
app.use('/api', (req, res, next) => {
  if (req.path === '/status' || req.path === '/auth/login') {
    return next();
  }
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : null;
  const session = verifySessionToken(bearerToken || queryToken);
  if (!session) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
  }
  req.user = session;
  next();
});

// Configure Multer for real file uploads (Max 25 MB per NFR)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.pdf', '.docx', '.doc', '.xlsx', '.xls'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, and XLSX files are permitted.'));
    }
  }
});

function formatDocRow(d) {
  return {
    id: d.id,
    referenceNo: d.reference_no || `RMO-${d.year || '2026'}-${String(d.id).padStart(4, '0')}`,
    title: d.title,
    category: d.category,
    department: d.department,
    type: d.type,
    dateUploaded: d.date_uploaded,
    documentDate: d.document_date || d.date_uploaded,
    size: d.size,
    sizeBytes: d.size_bytes || 0,
    uploadedBy: d.uploaded_by,
    documentOwner: d.document_owner || '',
    description: d.description,
    year: d.year,
    retentionStatus: d.retention_status,
    confidentiality: d.confidentiality || 'Internal',
    hasFile: Boolean(d.file_path && fs.existsSync(d.file_path)),
    fileUrl: d.file_path ? `/api/documents/${d.id}/file` : null,
    checksumSha256: d.checksum_sha256 || null,
    isLocked: Boolean(d.is_locked),
    onHold: Boolean(d.on_hold),
    holdReason: d.hold_reason || '',
    currentVersion: d.current_version || 1,
    extractedText: d.extracted_text ? d.extracted_text.slice(0, 5000) : ''
  };
}

// 1. Health & Status Check
app.get('/api/status', (req, res) => {
  const docsCount = db.prepare('SELECT COUNT(*) as count FROM documents').get().count;
  const requestsCount = db.prepare('SELECT COUNT(*) as count FROM student_requests').get().count;
  res.json({
    status: 'online',
    engine: 'SQLite3 (Native Node Engine)',
    database: 'chmsu_repository.sqlite',
    institution: 'Carlos Hilado Memorial State University',
    campus: 'Talisay Main Campus',
    stats: {
      archivedDocuments: docsCount,
      studentRequests: requestsCount,
      timestamp: new Date().toISOString()
    }
  });
});

// 2. Authentication
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password are required.' });
  }

  const normalizedUsername = username.trim().toLowerCase() === 'admin' ? 'records' : username.trim();
  const account = db.prepare('SELECT * FROM accounts WHERE LOWER(username) = LOWER(?)').get(normalizedUsername);
  if (!account || !verifyPassword(password, account.password)) {
    return res.status(401).json({ success: false, message: 'Invalid institutional credentials.' });
  }
  if (account.status === 'Inactive') {
    return res.status(403).json({ success: false, message: 'This office account is currently inactive.' });
  }

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'OFFICE_LOGIN',
    account.role === 'Registrar' ? 'Office of the Registrar' : 'Records Management Office',
    `Office account "${account.name}" logged into session.`
  );

  const token = signSessionToken({
    id: account.id,
    username: account.username,
    role: account.role
  });

  res.json({
    success: true,
    token,
    user: {
      id: account.id,
      username: account.username,
      name: account.name,
      role: account.role,
      officeName: account.office_name,
      department: account.department,
      email: account.email
    }
  });
});

app.post('/api/auth/change-password', (req, res) => {
  const { username, currentPassword, newPassword } = req.body;
  if (!username || !currentPassword || !newPassword) {
    return res.status(400).json({ success: false, message: 'All password fields are required.' });
  }
  const normalizedUsername = username.trim().toLowerCase() === 'admin' ? 'records' : username.trim();
  const account = db.prepare('SELECT * FROM accounts WHERE LOWER(username) = LOWER(?)').get(normalizedUsername);
  if (!account || !verifyPassword(currentPassword, account.password)) {
    return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
  }
  db.prepare('UPDATE accounts SET password = ? WHERE id = ?').run(hashPassword(newPassword), account.id);
  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'PASSWORD_CHANGED',
    account.role,
    `Account "${account.username}" updated its password.`
  );
  res.json({ success: true, message: 'Password updated successfully.' });
});

// 3. Departments CRUD (with live document counts)
app.get('/api/departments', (req, res) => {
  const depts = db.prepare(`
    SELECT dept.code, dept.name, dept.type, COUNT(doc.id) as count
    FROM departments dept
    LEFT JOIN documents doc ON doc.department = dept.name
    GROUP BY dept.code
    ORDER BY dept.type, dept.name
  `).all();
  res.json(depts);
});

app.post('/api/departments', (req, res) => {
  const { code, name, type } = req.body;
  if (!code || !name || !type) {
    return res.status(400).json({ success: false, message: 'Code, name, and type are required.' });
  }
  const cleanCode = code.trim().toUpperCase();
  const cleanName = name.trim();
  try {
    db.prepare('INSERT INTO departments (code, name, type) VALUES (?, ?, ?)').run(cleanCode, cleanName, type);
    db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
      'DEPARTMENT_CREATED',
      'Records Management Office',
      `Added ${type} unit: ${cleanCode} — "${cleanName}".`
    );
    res.status(201).json({ success: true, department: { code: cleanCode, name: cleanName, type, count: 0 } });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.put('/api/departments/:code', (req, res) => {
  const origCode = req.params.code;
  const existing = db.prepare('SELECT * FROM departments WHERE code = ?').get(origCode);
  if (!existing) return res.status(404).json({ success: false, message: 'Department not found.' });

  const nextCode = (req.body.code ?? existing.code).trim().toUpperCase();
  const nextName = (req.body.name ?? existing.name).trim();
  const nextType = req.body.type ?? existing.type;

  try {
    db.prepare('UPDATE departments SET code = ?, name = ?, type = ? WHERE code = ?').run(nextCode, nextName, nextType, origCode);
    if (nextName !== existing.name) {
      db.prepare('UPDATE documents SET department = ? WHERE department = ?').run(nextName, existing.name);
    }
    const count = db.prepare('SELECT COUNT(*) as count FROM documents WHERE department = ?').get(nextName).count;

    db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
      'DEPARTMENT_UPDATED',
      'Records Management Office',
      `Updated department ${nextCode}: "${nextName}" (${nextType}).`
    );
    res.json({ success: true, department: { code: nextCode, name: nextName, type: nextType, count } });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.delete('/api/departments/:code', (req, res) => {
  const code = req.params.code;
  const existing = db.prepare('SELECT * FROM departments WHERE code = ?').get(code);
  if (!existing) return res.status(404).json({ success: false, message: 'Department not found.' });

  const docCount = db.prepare('SELECT COUNT(*) as count FROM documents WHERE department = ?').get(existing.name).count;
  if (docCount > 0) {
    return res.status(409).json({
      success: false,
      message: `Cannot delete "${existing.name}" because ${docCount} document(s) are assigned to it.`
    });
  }

  db.prepare('DELETE FROM departments WHERE code = ?').run(code);
  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'DEPARTMENT_DELETED',
    'Records Management Office',
    `Removed department ${existing.code}: "${existing.name}".`
  );
  res.json({ success: true, message: `Department ${code} removed.` });
});

// 2c. Courses Management (with Live Request Counts)
app.get('/api/courses', (req, res) => {
  const courses = db.prepare(`
    SELECT c.code, c.name, c.college, COUNT(r.id) as count
    FROM courses c
    LEFT JOIN student_requests r ON r.program = c.name
    GROUP BY c.code
    ORDER BY c.name
  `).all();
  res.json(courses);
});

app.post('/api/courses', (req, res) => {
  const { code, name, college } = req.body;
  if (!code || !name || !college) {
    return res.status(400).json({ success: false, message: 'Code, course name, and college are required.' });
  }
  const cleanCode = code.trim().toUpperCase();
  const cleanName = name.trim();
  const cleanCollege = college.trim();
  try {
    db.prepare('INSERT INTO courses (code, name, college) VALUES (?, ?, ?)').run(cleanCode, cleanName, cleanCollege);
    db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
      'COURSE_CREATED',
      'Records Management Office',
      `Added course ${cleanCode}: "${cleanName}" (${cleanCollege}).`
    );
    res.status(201).json({ success: true, course: { code: cleanCode, name: cleanName, college: cleanCollege, count: 0 } });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.put('/api/courses/:code', (req, res) => {
  const origCode = req.params.code;
  const existing = db.prepare('SELECT * FROM courses WHERE code = ?').get(origCode);
  if (!existing) return res.status(404).json({ success: false, message: 'Course not found.' });

  const nextCode = (req.body.code ?? existing.code).trim().toUpperCase();
  const nextName = (req.body.name ?? existing.name).trim();
  const nextCollege = (req.body.college ?? existing.college).trim();

  try {
    db.prepare('UPDATE courses SET code = ?, name = ?, college = ? WHERE code = ?').run(nextCode, nextName, nextCollege, origCode);
    if (nextName !== existing.name) {
      db.prepare('UPDATE student_requests SET program = ? WHERE program = ?').run(nextName, existing.name);
    }
    db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
      'COURSE_UPDATED',
      'Records Management Office',
      `Updated course ${origCode} to ${nextCode}: "${nextName}".`
    );
    res.json({ success: true, course: { code: nextCode, name: nextName, college: nextCollege } });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.delete('/api/courses/:code', (req, res) => {
  const code = req.params.code;
  const existing = db.prepare('SELECT * FROM courses WHERE code = ?').get(code);
  if (!existing) return res.status(404).json({ success: false, message: 'Course not found.' });

  const reqCount = db.prepare('SELECT COUNT(*) as count FROM student_requests WHERE program = ?').get(existing.name).count;
  if (reqCount > 0) {
    return res.status(409).json({
      success: false,
      message: `Cannot delete "${existing.name}" because ${reqCount} student request(s) reference it.`
    });
  }

  db.prepare('DELETE FROM courses WHERE code = ?').run(code);
  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'COURSE_DELETED',
    'Records Management Office',
    `Removed course ${existing.code}: "${existing.name}".`
  );
  res.json({ success: true, message: `Course ${code} removed.` });
});

// 4. Documents (CRUD + Real File Storage)
app.get('/api/documents', (req, res) => {
  const { category, department, type, year, search } = req.query;
  let query = 'SELECT * FROM documents WHERE 1=1';
  const params = [];

  if (category && category !== 'All') {
    query += ' AND category = ?';
    params.push(category);
  }
  if (department && department !== 'All') {
    query += ' AND department = ?';
    params.push(department);
  }
  if (type && type !== 'All') {
    query += ' AND type = ?';
    params.push(type);
  }
  if (year && year !== 'All') {
    query += ' AND year = ?';
    params.push(year);
  }
  if (search) {
    query += ' AND (LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(department) LIKE ? OR LOWER(reference_no) LIKE ? OR LOWER(extracted_text) LIKE ?)';
    const term = `%${search.toLowerCase()}%`;
    params.push(term, term, term, term, term);
  }

  query += ' ORDER BY id DESC';
  const docs = db.prepare(query).all(...params);
  res.json(docs.map(formatDocRow));
});

// Serve real uploaded file if available (decrypted on the fly from AES-256-GCM storage)
app.get('/api/documents/:id/file', (req, res) => {
  const id = Number(req.params.id);
  const doc = db.prepare('SELECT title, file_path, type FROM documents WHERE id = ?').get(id);
  if (!doc || !doc.file_path || !fs.existsSync(doc.file_path)) {
    return res.status(404).json({ success: false, message: 'No physical file attached to this archival record.' });
  }
  const plainBuffer = readDecryptedFile(path.resolve(doc.file_path));
  const ext = path.extname(doc.file_path) || `.${(doc.type || 'pdf').toLowerCase()}`;
  const safeFileName = `${doc.title.replace(/[^a-zA-Z0-9._ -]/g, '_')}${ext}`;
  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
  } else {
    res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
  }
  if (ext.toLowerCase() === '.pdf') {
    res.setHeader('Content-Type', 'application/pdf');
  } else {
    res.setHeader('Content-Type', 'application/octet-stream');
  }
  res.send(plainBuffer);
});

// Ingest new document (supports multipart FormData with file OR JSON)
app.post('/api/documents', upload.single('file'), async (req, res) => {
  const { title, category, department, type, size, uploadedBy, documentOwner, description, year, retentionStatus, documentDate, confidentiality, referenceNo } = req.body;
  const trimmedRef = (referenceNo || '').trim().toUpperCase();
  if (!trimmedRef) {
    return res.status(400).json({ success: false, message: 'A unique Control Number is required.' });
  }
  if (!title || !category || !department) {
    return res.status(400).json({ success: false, message: 'Title, category, and intended office are required.' });
  }
  const duplicateRef = db.prepare('SELECT id FROM documents WHERE LOWER(reference_no) = LOWER(?)').get(trimmedRef);
  if (duplicateRef) {
    return res.status(400).json({ success: false, message: `Control Number "${trimmedRef}" already exists. Each document must have a unique control number.` });
  }

  const dateUploaded = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const docYear = year || String(new Date().getFullYear());
  const fileBytes = req.file ? req.file.size : 0;
  const formattedSize = req.file
    ? (fileBytes >= 1024 * 1024 ? `${(fileBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(fileBytes / 1024))} KB`)
    : (size || '1.5 MB');
  const filePath = req.file ? req.file.path : null;
  const extractedText = filePath ? await extractPdfText(filePath) : '';
  const checksumSha256 = filePath ? encryptFileInPlace(filePath) : null;

  // Determine default retention from category if not specified
  let resolvedRetention = retentionStatus;
  if (!resolvedRetention) {
    const catRow = db.prepare('SELECT default_retention FROM categories WHERE name = ?').get(category);
    resolvedRetention = catRow?.default_retention || (category === 'Policies' ? 'Permanent Archival' : category === 'Plans' ? '10-Year Fiscal' : '5-Year Administrative');
  }

  const result = db.prepare(`
    INSERT INTO documents (title, category, department, type, date_uploaded, document_date, size, size_bytes, uploaded_by, document_owner, description, year, retention_status, confidentiality, file_path, checksum_sha256, current_version, extracted_text)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    title.trim(),
    category,
    department,
    type || 'PDF',
    dateUploaded,
    documentDate || dateUploaded,
    formattedSize,
    fileBytes,
    uploadedBy || 'Records Officer',
    (documentOwner || '').trim(),
    description || 'Official institutional record archived in CHMSU repository.',
    docYear,
    resolvedRetention,
    confidentiality || 'Internal',
    filePath,
    checksumSha256,
    extractedText
  );

  const newDocId = Number(result.lastInsertRowid);
  const generatedRef = trimmedRef;
  db.prepare('UPDATE documents SET reference_no = ? WHERE id = ?').run(generatedRef, newDocId);

  // Record v1 in document_versions if file attached
  if (filePath) {
    db.prepare(`
      INSERT INTO document_versions (document_id, version_number, file_path, size, size_bytes, checksum_sha256, notes, uploaded_by)
      VALUES (?, 1, ?, ?, ?, ?, ?, ?)
    `).run(newDocId, filePath, formattedSize, fileBytes, checksumSha256, 'Initial archival upload (v1)', uploadedBy || 'Records Officer');
  }

  const savedRow = db.prepare('SELECT * FROM documents WHERE id = ?').get(newDocId);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'DOCUMENT_INGESTED',
    'Records Management Office',
    `Archived ${generatedRef}: "${title.trim()}" for ${department}.`
  );

  res.status(201).json({ success: true, document: formatDocRow(savedRow) });
});

// Document Versioning Endpoints
app.get('/api/documents/:id/versions', (req, res) => {
  const id = Number(req.params.id);
  const versions = db.prepare('SELECT * FROM document_versions WHERE document_id = ? ORDER BY version_number DESC').all(id);
  res.json(versions.map(v => ({
    id: v.id,
    documentId: v.document_id,
    versionNumber: v.version_number,
    size: v.size,
    checksumSha256: v.checksum_sha256,
    notes: v.notes,
    uploadedBy: v.uploaded_by,
    createdAt: v.created_at,
    hasFile: Boolean(v.file_path && fs.existsSync(v.file_path))
  })));
});

app.post('/api/documents/:id/versions', upload.single('file'), async (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Document not found.' });
  if (existing.is_locked === 1) {
    return res.status(403).json({ success: false, message: 'Record is locked. Unlock it before uploading a new version.' });
  }
  if (!req.file) return res.status(400).json({ success: false, message: 'A file is required to create a new version.' });

  // Ensure v1 exists in document_versions if original had a file
  const existingVersionsCount = db.prepare('SELECT COUNT(*) as count FROM document_versions WHERE document_id = ?').get(id).count;
  if (existingVersionsCount === 0 && existing.file_path) {
    db.prepare(`
      INSERT INTO document_versions (document_id, version_number, file_path, size, size_bytes, checksum_sha256, notes, uploaded_by)
      VALUES (?, 1, ?, ?, ?, ?, ?, ?)
    `).run(id, existing.file_path, existing.size, existing.size_bytes || 0, existing.checksum_sha256, 'Original archived file (v1)', existing.uploaded_by);
  }

  const nextVersion = (existing.current_version || 1) + 1;
  const fileBytes = req.file.size;
  const formattedSize = fileBytes >= 1024 * 1024 ? `${(fileBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(fileBytes / 1024))} KB`;
  const checksumSha256 = crypto.createHash('sha256').update(fs.readFileSync(req.file.path)).digest('hex');
  const extractedText = await extractPdfText(req.file.path);
  const notes = req.body.notes || `Revised edition (v${nextVersion})`;
  const uploadedBy = req.body.uploadedBy || 'Records Officer';

  db.prepare(`
    INSERT INTO document_versions (document_id, version_number, file_path, size, size_bytes, checksum_sha256, notes, uploaded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, nextVersion, req.file.path, formattedSize, fileBytes, checksumSha256, notes, uploadedBy);

  db.prepare(`
    UPDATE documents
    SET file_path = ?, size = ?, size_bytes = ?, checksum_sha256 = ?, current_version = ?, extracted_text = ?
    WHERE id = ?
  `).run(req.file.path, formattedSize, fileBytes, checksumSha256, nextVersion, extractedText, id);

  const updatedDoc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'DOCUMENT_VERSION_UPLOADED',
    'Records Management Office',
    `Uploaded v${nextVersion} for ${updatedDoc.reference_no || '#' + id} ("${updatedDoc.title}").`
  );

  res.status(201).json({ success: true, document: formatDocRow(updatedDoc) });
});

app.get('/api/documents/:id/versions/:versionId/file', (req, res) => {
  const version = db.prepare('SELECT v.*, d.title FROM document_versions v JOIN documents d ON d.id = v.document_id WHERE v.id = ? AND v.document_id = ?').get(Number(req.params.versionId), Number(req.params.id));
  if (!version || !version.file_path || !fs.existsSync(version.file_path)) {
    return res.status(404).json({ success: false, message: 'Version file not found.' });
  }
  const ext = path.extname(version.file_path) || '.pdf';
  res.download(path.resolve(version.file_path), `${version.title}_v${version.version_number}${ext}`);
});

// Verify SHA-256 file integrity
app.get('/api/documents/:id/verify-integrity', (req, res) => {
  const id = Number(req.params.id);
  const doc = db.prepare('SELECT id, title, reference_no, file_path, checksum_sha256 FROM documents WHERE id = ?').get(id);
  if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });
  if (!doc.file_path || !fs.existsSync(doc.file_path)) {
    return res.json({ success: true, hasFile: false, verified: false, message: 'No physical file attached to verify.' });
  }
  const plainBuffer = readDecryptedFile(doc.file_path);
  const actualHash = crypto.createHash('sha256').update(plainBuffer).digest('hex');
  const expectedHash = doc.checksum_sha256 || actualHash;
  const verified = actualHash === expectedHash;

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    verified ? 'INTEGRITY_VERIFIED' : 'INTEGRITY_MISMATCH',
    'Records Management Office',
    `${verified ? 'Verified untampered SHA-256 integrity' : 'ALERT: SHA-256 mismatch detected'} for ${doc.reference_no || '#' + id} ("${doc.title}").`
  );

  res.json({ success: true, hasFile: true, verified, expectedHash, actualHash });
});

// Lock / Unlock official record (WORM protection)
app.put('/api/documents/:id/lock', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Document not found.' });

  const nextLocked = req.body.isLocked ? 1 : 0;
  db.prepare('UPDATE documents SET is_locked = ? WHERE id = ?').run(nextLocked, id);
  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    nextLocked ? 'RECORD_LOCKED' : 'RECORD_UNLOCKED',
    'Records Management Office',
    `${nextLocked ? 'Locked official record' : 'Unlocked record'} ${updated.reference_no || '#' + id}: "${updated.title}".`
  );

  res.json({ success: true, document: formatDocRow(updated) });
});

// Place / Release Retention Hold
app.put('/api/documents/:id/hold', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Document not found.' });

  const nextHold = req.body.onHold ? 1 : 0;
  const reason = nextHold ? (req.body.holdReason || 'Institutional Audit / Accreditation') : '';
  db.prepare('UPDATE documents SET on_hold = ?, hold_reason = ? WHERE id = ?').run(nextHold, reason, id);
  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    nextHold ? 'RETENTION_HOLD_PLACED' : 'RETENTION_HOLD_RELEASED',
    'Records Management Office',
    `${nextHold ? `Placed retention hold (${reason})` : 'Released retention hold'} on ${updated.reference_no || '#' + id}.`
  );

  res.json({ success: true, document: formatDocRow(updated) });
});

// Update document
app.put('/api/documents/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ success: false, message: `Document #${id} not found.` });
  }
  if (existing.is_locked === 1) {
    return res.status(403).json({ success: false, message: 'Record is locked as an official archive. Unlock it first to edit.' });
  }

  const { title, category, department, type, size, uploadedBy, documentOwner, description, year, retentionStatus, documentDate, confidentiality, referenceNo } = req.body;
  const nextTitle = (title ?? existing.title).trim();
  const nextCategory = category ?? existing.category;
  const nextDepartment = department ?? existing.department;
  const nextType = type ?? existing.type;
  const nextSize = size ?? existing.size;
  const nextUploadedBy = uploadedBy ?? existing.uploaded_by;
  const nextDocumentOwner = documentOwner !== undefined ? documentOwner.trim() : (existing.document_owner || '');
  const nextDescription = description ?? existing.description;
  const nextYear = year ?? existing.year;
  const nextRetention = retentionStatus ?? existing.retention_status;
  const nextDocDate = documentDate ?? existing.document_date;
  const nextConf = confidentiality ?? existing.confidentiality;
  const nextRef = referenceNo ?? existing.reference_no;

  db.prepare(`
    UPDATE documents
    SET title = ?, category = ?, department = ?, type = ?, size = ?, uploaded_by = ?, document_owner = ?, description = ?, year = ?, retention_status = ?, document_date = ?, confidentiality = ?, reference_no = ?
    WHERE id = ?
  `).run(nextTitle, nextCategory, nextDepartment, nextType, nextSize, nextUploadedBy, nextDocumentOwner, nextDescription, nextYear, nextRetention, nextDocDate, nextConf, nextRef, id);

  const updatedRow = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'DOCUMENT_UPDATED',
    'Records Management Office',
    `Updated record ${updatedRow.reference_no || '#' + id}: "${nextTitle}".`
  );

  res.json({ success: true, document: formatDocRow(updatedRow) });
});

// Delete document
app.delete('/api/documents/:id', (req, res) => {
  const id = Number(req.params.id);
  const doc = db.prepare('SELECT title, file_path, is_locked, on_hold, hold_reason FROM documents WHERE id = ?').get(id);
  if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });
  if (doc.is_locked === 1) {
    return res.status(403).json({ success: false, message: `Cannot delete "${doc.title}" because it is locked as an official record.` });
  }
  if (doc.on_hold === 1) {
    return res.status(409).json({ success: false, message: `Cannot delete "${doc.title}" while under Retention Hold (${doc.hold_reason || 'Audit'}).` });
  }

  db.prepare('DELETE FROM documents WHERE id = ?').run(id);

  if (doc?.file_path && fs.existsSync(doc.file_path)) {
    try { fs.unlinkSync(doc.file_path); } catch { /* ignore */ }
  }

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'DOCUMENT_DELETED',
    'Records Management Office',
    `Deleted record #${id}: "${doc.title}".`
  );

  res.json({ success: true, message: `Document #${id} removed from SQLite database.` });
});

// 5. Student Requests
app.get('/api/requests', (req, res) => {
  const requests = db.prepare('SELECT * FROM student_requests ORDER BY created_at DESC').all();
  const formatted = requests.map(r => ({
    id: r.id,
    studentId: r.student_id,
    studentName: r.student_name,
    program: r.program,
    yearLevel: r.year_level,
    documentType: r.document_type,
    purpose: r.purpose,
    dateFiled: r.date_filed,
    status: r.status,
    priority: r.priority,
    contact: r.contact,
    verified: Boolean(r.verified),
    verifiedAt: r.verified_at,
    verifiedBy: r.verified_by,
    verifiedDocumentId: r.verified_document_id || null,
    verifiedDocumentRef: r.verified_document_ref || null,
    requestedFromRecords: Boolean(r.requested_from_records),
    recordsNote: r.records_note || ''
  }));
  res.json(formatted);
});

app.post('/api/requests', (req, res) => {
  const { studentId, studentName, program, yearLevel, documentType, purpose, priority, contact } = req.body;
  if (!studentId || !studentName || !documentType) {
    return res.status(400).json({ success: false, message: 'Student ID, name, and document type are required.' });
  }

  const total = db.prepare('SELECT COUNT(*) as count FROM student_requests').get().count;
  const newId = `REQ-${new Date().getFullYear()}-${String(total + 1).padStart(3, '0')}`;
  const dateFiled = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  db.prepare(`
    INSERT INTO student_requests (id, student_id, student_name, program, year_level, document_type, purpose, date_filed, status, priority, contact, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, 0)
  `).run(
    newId,
    studentId,
    studentName,
    program || 'BS Information Technology',
    yearLevel || '4th Year',
    documentType,
    purpose || 'Official Institutional Document Request',
    dateFiled,
    priority || 'Standard',
    contact || 'N/A'
  );

  const newReq = {
    id: newId,
    studentId,
    studentName,
    program: program || 'BS Information Technology',
    yearLevel: yearLevel || '4th Year',
    documentType,
    purpose: purpose || 'Official Institutional Document Request',
    dateFiled,
    status: 'Pending',
    priority: priority || 'Standard',
    contact: contact || 'N/A',
    verified: false,
    verifiedAt: null,
    verifiedBy: null
  };

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'STUDENT_REQUEST_FILED',
    'Office of the Registrar',
    `Logged request ${newId} for ${studentName} (${documentType}).`
  );

  res.status(201).json({ success: true, request: newReq });
});

app.put('/api/requests/:id/status', (req, res) => {
  const id = req.params.id;
  const { status, verified, verifiedAt, verifiedBy, verifiedDocumentId, verifiedDocumentRef } = req.body;
  const existing = db.prepare('SELECT * FROM student_requests WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Request not found.' });

  const isTargetReadyOrReleased = status === 'Ready for Release' || status === 'Released';
  const isApproved = existing.verified === 1 || Boolean(verified);
  if (isTargetReadyOrReleased && !isApproved) {
    return res.status(400).json({
      success: false,
      message: 'Request must be verified against an archived record before it can be marked Ready for Release or Released.'
    });
  }

  if (verified !== undefined) {
    db.prepare(`
      UPDATE student_requests 
      SET status = ?, verified = ?, verified_at = ?, verified_by = ?, verified_document_id = ?, verified_document_ref = ?
      WHERE id = ?
    `).run(status, verified ? 1 : 0, verifiedAt || null, verifiedBy || null, verifiedDocumentId || null, verifiedDocumentRef || null, id);
  } else {
    db.prepare('UPDATE student_requests SET status = ? WHERE id = ?').run(status, id);
  }

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'REQUEST_STATUS_UPDATED',
    'Office of the Registrar',
    `Updated request ${id} to status: ${status}${verifiedDocumentRef ? ` (Verified against ${verifiedDocumentRef})` : ''}.`
  );

  res.json({ success: true, message: `Request ${id} updated to ${status}.` });
});

// Registrar submits request to Records Office for review & approval (locks request until approved)
app.put('/api/requests/:id/request-records', (req, res) => {
  const id = req.params.id;
  const existing = db.prepare('SELECT * FROM student_requests WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Request not found.' });

  const note = req.body?.recordsNote || `Requested review & archival copy for ${existing.student_name} (${existing.document_type})`;
  const candidateDocId = req.body?.candidateDocumentId ? Number(req.body.candidateDocumentId) : null;
  let candidateDocRef = null;
  if (candidateDocId) {
    const docRow = db.prepare('SELECT id, reference_no, year FROM documents WHERE id = ?').get(candidateDocId);
    if (docRow) {
      candidateDocRef = docRow.reference_no || `RMO-${docRow.year || '2026'}-${String(docRow.id).padStart(4, '0')}`;
    }
  }

  db.prepare(`
    UPDATE student_requests
    SET status = 'Processing',
        verified = 0,
        requested_from_records = 1,
        records_note = ?,
        verified_document_id = COALESCE(?, verified_document_id),
        verified_document_ref = COALESCE(?, verified_document_ref)
    WHERE id = ?
  `).run(note, candidateDocId, candidateDocRef, id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'REQUESTED_FROM_RECORDS',
    'Office of the Registrar',
    `Submitted ${id} (${existing.student_name}) to Records Office for review and approval.${candidateDocRef ? ` Suggested record: ${candidateDocRef}.` : ''}`
  );

  res.json({ success: true, message: `Request ${id} locked and sent to Records Management Office for approval.` });
});

// Records Office fulfills a Registrar document request (upload new file OR link existing document)
app.post('/api/requests/:id/fulfill', upload.single('file'), async (req, res) => {
  const id = req.params.id;
  const existingReq = db.prepare('SELECT * FROM student_requests WHERE id = ?').get(id);
  if (!existingReq) return res.status(404).json({ success: false, message: 'Request not found.' });

  let linkedDoc = null;

  if (req.body.documentId) {
    const docRow = db.prepare('SELECT * FROM documents WHERE id = ?').get(Number(req.body.documentId));
    if (!docRow) return res.status(404).json({ success: false, message: 'Selected document not found.' });
    linkedDoc = formatDocRow(docRow);
  } else {
    const title = (req.body.title || `${existingReq.documentType} — ${existingReq.studentName}`).trim();
    const category = req.body.category || 'Reports';
    const department = req.body.department || 'Office of the University Registrar';
    const docYear = req.body.year || String(new Date().getFullYear());
    const dateUploaded = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const fileBytes = req.file ? req.file.size : 0;
    const formattedSize = req.file
      ? (fileBytes >= 1024 * 1024 ? `${(fileBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(fileBytes / 1024))} KB`)
      : '1.2 MB';
    const filePath = req.file ? req.file.path : null;
    const extractedText = filePath ? await extractPdfText(filePath) : '';
    const checksumSha256 = filePath ? encryptFileInPlace(filePath) : null;

    const result = db.prepare(`
      INSERT INTO documents (title, category, department, type, date_uploaded, document_date, size, size_bytes, uploaded_by, description, year, retention_status, confidentiality, file_path, checksum_sha256, current_version, extracted_text)
      VALUES (?, ?, ?, 'PDF', ?, ?, ?, ?, 'Records Officer', ?, ?, 'Permanent Archival', 'Internal', ?, ?, 1, ?)
    `).run(
      title,
      category,
      department,
      dateUploaded,
      dateUploaded,
      formattedSize,
      fileBytes,
      `Fulfilled for Registrar Request ${id} (${existingReq.studentName} • ${existingReq.studentId}).`,
      docYear,
      filePath,
      checksumSha256,
      extractedText
    );

    const newDocId = Number(result.lastInsertRowid);
    const generatedRef = `RMO-${docYear}-${String(newDocId).padStart(4, '0')}`;
    db.prepare('UPDATE documents SET reference_no = ? WHERE id = ?').run(generatedRef, newDocId);
    if (filePath) {
      db.prepare(`
        INSERT INTO document_versions (document_id, version_number, file_path, size, size_bytes, checksum_sha256, notes, uploaded_by)
        VALUES (?, 1, ?, ?, ?, ?, ?, 'Records Officer')
      `).run(newDocId, filePath, formattedSize, fileBytes, checksumSha256, `Uploaded to fulfill ${id}`);
    }
    linkedDoc = formatDocRow(db.prepare('SELECT * FROM documents WHERE id = ?').get(newDocId));
  }

  const todayLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const nextStatus = existingReq.status === 'Released' ? 'Released' : 'Ready for Release';
  db.prepare(`
    UPDATE student_requests
    SET status = ?,
        requested_from_records = 0,
        verified = 1,
        verified_at = ?,
        verified_by = 'Records Management Office → Registrar',
        verified_document_id = ?,
        verified_document_ref = ?,
        records_note = ?
    WHERE id = ?
  `).run(nextStatus, todayLabel, linkedDoc.id, linkedDoc.referenceNo, `Approved & fulfilled with ${linkedDoc.referenceNo}`, id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'RECORDS_FULFILLED_REQUEST',
    'Records Management Office',
    `Fulfilled Registrar request ${id} with ${linkedDoc.referenceNo} ("${linkedDoc.title}").`
  );

  res.json({ success: true, document: linkedDoc, requestId: id });
});

app.put('/api/requests/:id', (req, res) => {
  const id = req.params.id;
  const existing = db.prepare('SELECT * FROM student_requests WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ success: false, message: `Request ${id} not found.` });
  }

  const { studentId, studentName, program, yearLevel, documentType, purpose, status, priority, contact } = req.body;
  const nextStudentId = studentId ?? existing.student_id;
  const nextStudentName = studentName ?? existing.student_name;
  const nextProgram = program ?? existing.program;
  const nextYearLevel = yearLevel ?? existing.year_level;
  const nextDocumentType = documentType ?? existing.document_type;
  const nextPurpose = purpose ?? existing.purpose;
  const nextStatus = status ?? existing.status;
  const nextPriority = priority ?? existing.priority;
  const nextContact = contact ?? existing.contact;

  db.prepare(`
    UPDATE student_requests
    SET student_id = ?, student_name = ?, program = ?, year_level = ?, document_type = ?, purpose = ?, status = ?, priority = ?, contact = ?
    WHERE id = ?
  `).run(nextStudentId, nextStudentName, nextProgram, nextYearLevel, nextDocumentType, nextPurpose, nextStatus, nextPriority, nextContact, id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'REQUEST_UPDATED',
    'Office of the Registrar',
    `Updated request ${id} details for ${nextStudentName}.`
  );

  res.json({
    success: true,
    request: {
      id,
      studentId: nextStudentId,
      studentName: nextStudentName,
      program: nextProgram,
      yearLevel: nextYearLevel,
      documentType: nextDocumentType,
      purpose: nextPurpose,
      dateFiled: existing.date_filed,
      status: nextStatus,
      priority: nextPriority,
      contact: nextContact,
      verified: Boolean(existing.verified),
      verifiedAt: existing.verified_at,
      verifiedBy: existing.verified_by
    }
  });
});

app.delete('/api/requests/:id', (req, res) => {
  const id = req.params.id;
  const existing = db.prepare('SELECT student_name FROM student_requests WHERE id = ?').get(id);
  db.prepare('DELETE FROM student_requests WHERE id = ?').run(id);

  if (existing) {
    db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
      'REQUEST_DELETED',
      'Office of the Registrar',
      `Deleted request ${id} for ${existing.student_name}.`
    );
  }

  res.json({ success: true, message: `Request ${id} deleted from SQLite database.` });
});

// 6. Categories (with LIVE document counts)
app.get('/api/categories', (req, res) => {
  const categories = db.prepare(`
    SELECT c.id, c.name, c.description, c.default_retention as defaultRetention,
           COUNT(d.id) as count
    FROM categories c
    LEFT JOIN documents d ON d.category = c.name
    GROUP BY c.id
    ORDER BY c.id ASC
  `).all();
  res.json(categories);
});

app.post('/api/categories', (req, res) => {
  const { name, description, defaultRetention } = req.body;
  if (!name) return res.status(400).json({ success: false, message: 'Category name is required.' });

  const retention = defaultRetention || '5-Year Administrative';
  const result = db.prepare('INSERT INTO categories (name, description, default_retention, count) VALUES (?, ?, ?, 0)').run(name.trim(), description || '', retention);
  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'CATEGORY_CREATED',
    'Records Management Office',
    `Created category "${name.trim()}".`
  );
  res.status(201).json({
    success: true,
    category: { id: Number(result.lastInsertRowid), name: name.trim(), description: description || '', defaultRetention: retention, count: 0 }
  });
});

app.put('/api/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Category not found.' });

  const { name, description, defaultRetention } = req.body;
  const nextName = (name ?? existing.name).trim();
  const nextDesc = description ?? existing.description;
  const nextRetention = defaultRetention ?? existing.default_retention;

  db.prepare('UPDATE categories SET name = ?, description = ?, default_retention = ? WHERE id = ?').run(nextName, nextDesc, nextRetention, id);
  if (nextName !== existing.name) {
    db.prepare('UPDATE documents SET category = ? WHERE category = ?').run(nextName, existing.name);
  }

  const liveCount = db.prepare('SELECT COUNT(*) as count FROM documents WHERE category = ?').get(nextName).count;

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'CATEGORY_UPDATED',
    'Records Management Office',
    `Updated category #${id} to "${nextName}".`
  );
  res.json({ success: true, category: { id, name: nextName, description: nextDesc, defaultRetention: nextRetention, count: liveCount } });
});

app.delete('/api/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT name FROM categories WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Category not found.' });

  const docCount = db.prepare('SELECT COUNT(*) as count FROM documents WHERE category = ?').get(existing.name).count;
  if (docCount > 0) {
    return res.status(409).json({
      success: false,
      message: `Cannot delete "${existing.name}" because ${docCount} document(s) still use it. Reassign them first.`
    });
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'CATEGORY_DELETED',
    'Records Management Office',
    `Deleted category "${existing.name}".`
  );
  res.json({ success: true, message: `Category #${id} removed.` });
});

// 7. Accounts / User Management
app.get('/api/accounts', (req, res) => {
  const accounts = db.prepare('SELECT id, username, name, role, office_name as officeName, department, email, status FROM accounts ORDER BY id ASC').all();
  res.json(accounts);
});

app.post('/api/accounts', (req, res) => {
  const { username, password, name, role, officeName, department, email, status } = req.body;
  if (!username || !name || !email || !role) {
    return res.status(400).json({ success: false, message: 'Username, name, email, and role are required.' });
  }

  try {
    const result = db.prepare(`
      INSERT INTO accounts (username, password, name, role, office_name, department, email, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      username.trim(),
      hashPassword(password || 'chmsu123'),
      name.trim(),
      role,
      officeName || role,
      department || 'Records Management',
      email.trim(),
      status || 'Active'
    );

    const newAcc = {
      id: Number(result.lastInsertRowid),
      username: username.trim(),
      name: name.trim(),
      role,
      officeName: officeName || role,
      department: department || 'Records Management',
      email: email.trim(),
      status: status || 'Active'
    };

    db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
      'ACCOUNT_CREATED',
      'Records Management Office',
      `Created institutional account "${newAcc.name}" (${newAcc.role}).`
    );

    res.status(201).json({ success: true, account: newAcc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.put('/api/accounts/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Account not found.' });

  const { username, password, name, role, officeName, department, email, status } = req.body;
  const nextUsername = (username ?? existing.username).trim();
  const nextPassword = password ? hashPassword(password) : existing.password;
  const nextName = (name ?? existing.name).trim();
  const nextRole = role ?? existing.role;
  const nextOfficeName = officeName ?? existing.office_name;
  const nextDept = department ?? existing.department;
  const nextEmail = (email ?? existing.email).trim();
  const nextStatus = status ?? existing.status;

  db.prepare(`
    UPDATE accounts
    SET username = ?, password = ?, name = ?, role = ?, office_name = ?, department = ?, email = ?, status = ?
    WHERE id = ?
  `).run(nextUsername, nextPassword, nextName, nextRole, nextOfficeName, nextDept, nextEmail, nextStatus, id);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'ACCOUNT_UPDATED',
    'Records Management Office',
    `Updated account #${id}: "${nextName}".`
  );

  res.json({
    success: true,
    account: {
      id,
      username: nextUsername,
      name: nextName,
      role: nextRole,
      officeName: nextOfficeName,
      department: nextDept,
      email: nextEmail,
      status: nextStatus
    }
  });
});

app.delete('/api/accounts/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT name FROM accounts WHERE id = ?').get(id);
  db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
  if (existing) {
    db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
      'ACCOUNT_DELETED',
      'Records Management Office',
      `Removed account "${existing.name}".`
    );
  }
  res.json({ success: true, message: `Account #${id} removed.` });
});

// 8. Settings
app.get('/api/settings', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = {};
  for (const r of rows) {
    result[r.key] = r.value;
  }
  res.json(result);
});

app.put('/api/settings', (req, res) => {
  const entries = Object.entries(req.body || {});
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of entries) {
    upsert.run(k, String(v));
  }
  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'SETTINGS_UPDATED',
    'Records Management Office',
    `Updated repository configuration (${entries.map(([k]) => k).join(', ')}).`
  );
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = {};
  for (const r of rows) result[r.key] = r.value;
  res.json({ success: true, settings: result });
});

// 9. Server-Side SQLite Backups & Restore
app.get('/api/backups', (req, res) => {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const files = fs.readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.sqlite'))
    .map((f) => {
      const fullPath = path.join(BACKUP_DIR, f);
      const stat = fs.statSync(fullPath);
      return {
        id: f,
        name: f,
        date: stat.mtime.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        timestamp: stat.mtime.toISOString(),
        type: 'Full SQLite Backup',
        size: stat.size >= 1024 * 1024 ? `${(stat.size / (1024 * 1024)).toFixed(2)} MB` : `${Math.max(1, Math.round(stat.size / 1024))} KB`,
        status: 'Completed'
      };
    })
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  res.json(files);
});

app.post('/api/backups', (req, res) => {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const fileName = `chmsu_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`;
  const destPath = path.join(BACKUP_DIR, fileName);
  db.exec(`VACUUM INTO '${destPath.replace(/\\/g, '/')}'`);
  const stat = fs.statSync(destPath);

  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'BACKUP_CREATED',
    'Records Management Office',
    `Created full SQLite database backup "${fileName}".`
  );

  res.status(201).json({
    success: true,
    backup: {
      id: fileName,
      name: fileName,
      date: stat.mtime.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      timestamp: stat.mtime.toISOString(),
      type: 'Full SQLite Backup',
      size: stat.size >= 1024 * 1024 ? `${(stat.size / (1024 * 1024)).toFixed(2)} MB` : `${Math.max(1, Math.round(stat.size / 1024))} KB`,
      status: 'Completed'
    }
  });
});

app.get('/api/backups/:name/download', (req, res) => {
  const safeName = path.basename(req.params.name);
  const fullPath = path.join(BACKUP_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ success: false, message: 'Backup file not found.' });
  }
  res.download(fullPath, safeName);
});

app.post('/api/backups/:name/restore', (req, res) => {
  const safeName = path.basename(req.params.name);
  const fullPath = path.join(BACKUP_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ success: false, message: 'Backup file not found.' });
  }

  // Copy backup over live database safely via SQLite attach/copy
  fs.copyFileSync(fullPath, DB_PATH);
  db.prepare('INSERT INTO audit_logs (action, office, details) VALUES (?, ?, ?)').run(
    'BACKUP_RESTORED',
    'Records Management Office',
    `Restored repository database from backup "${safeName}".`
  );
  res.json({ success: true, message: `Restored database from ${safeName}.` });
});

// 10. Audit Logs
app.get('/api/audit-logs', (req, res) => {
  const limit = Math.min(200, Number(req.query.limit) || 100);
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?').all(limit);
  res.json(logs);
});

// Error handler for Multer file upload errors
app.use((err, req, res, next) => {
  if (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
  next();
});

app.listen(PORT, () => {
  console.log(`🚀 CHMSU Digital Repository Express API Server running on http://localhost:${PORT}`);
  console.log(`🗄️ Database: SQLite (chmsu_repository.sqlite)`);
});
