import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle2, FileText, ArrowRight, ArrowLeft, AlertTriangle } from 'lucide-react';
import confetti from 'canvas-confetti';

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXTS = ['.pdf', '.docx', '.doc', '.xlsx', '.xls'];

function toTitleCase(value) {
  return value.replace(/(^|\s)([a-zA-Z])/g, (match, space, letter) => `${space}${letter.toUpperCase()}`);
}

export default function UploadWizardView({
  departments = [],
  categories = [],
  documents = [],
  currentUser,
  onCancel,
  onUploadSuccess,
  showToast
}) {
  const [currentStep, setCurrentStep] = useState(1);
  const fileInputRef = useRef(null);

  const [recordScope, setRecordScope] = useState('Official'); // 'Official' | 'Student'
  const officeList = departments.filter((d) => d.type !== 'Academic');
  const defaultOfficialCats = [
    { name: 'Travel Orders', defaultRetention: '5-Year Administrative', scope: 'Official' },
    { name: 'Policies', defaultRetention: 'Permanent Archival', scope: 'Official' },
    { name: 'Memo', defaultRetention: '5-Year Administrative', scope: 'Official' },
    { name: 'Manuals', defaultRetention: '5-Year Administrative', scope: 'Official' }
  ];
  const allCats = categories.length > 0 ? categories : defaultOfficialCats;
  const catList = allCats.filter((c) => (c.scope || 'Official') === recordScope);

  // Single Document Upload States
  const [referenceNo, setReferenceNo] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [docType, setDocType] = useState('');
  const [department, setDepartment] = useState('');
  const [author, setAuthor] = useState(currentUser?.name || 'Records Officer');
  const [documentOwner, setDocumentOwner] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [documentDate, setDocumentDate] = useState(new Date().toISOString().slice(0, 10));
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [retentionStatus, setRetentionStatus] = useState('5-Year Administrative');
  const [confidentiality, setConfidentiality] = useState('Internal');
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isFileValid = (file) => {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXTS.includes(ext)) {
      showToast(`Skipped "${file.name}": only PDF, DOCX, and XLSX are permitted.`);
      return false;
    }
    if (file.size > MAX_FILE_BYTES) {
      showToast(`Skipped "${file.name}": exceeds 25 MB limit.`);
      return false;
    }
    return true;
  };

  const validateAndSetFile = (file) => {
    if (!file || !isFileValid(file)) return;
    setSelectedFile(file);
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!docType) {
      if (ext === '.pdf') setDocType('PDF');
      else if (ext.startsWith('.doc')) setDocType('DOCX');
      else if (ext.startsWith('.xls')) setDocType('XLSX');
    }
  };

  const handleCategoryChange = (val) => {
    setCategory(val);
    const matched = catList.find((c) => c.name === val);
    if (matched?.defaultRetention) {
      setRetentionStatus(matched.defaultRetention);
    }
  };

  const isDuplicateControlNo = Boolean(
    referenceNo.trim() &&
    documents.some(
      (d) => d.referenceNo && d.referenceNo.toLowerCase().trim() === referenceNo.toLowerCase().trim()
    )
  );

  const isDuplicateTitle = Boolean(
    title.trim() &&
    department &&
    documents.some(
      (d) =>
        d.title.toLowerCase().trim() === title.toLowerCase().trim() &&
        d.department === department
    )
  );

  const handleNext = async () => {
    if (currentStep === 1) {
      if (!referenceNo.trim()) return showToast('Please enter a unique Control Number');
      if (isDuplicateControlNo) return showToast(`Control Number "${referenceNo.trim()}" already exists. Each document must have a unique number.`);
      if (!title.trim()) return showToast('Please enter a document title');
      if (!category) return showToast('Please select a category');
      if (!docType) return showToast('Please select a document type');
      if (!department) return showToast('Please select the intended office');
      if (!author.trim()) return showToast('Please specify who is uploading this document');
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    } else if (currentStep === 3) {
      setIsSubmitting(true);
      const newDoc = {
        referenceNo: referenceNo.trim(),
        title: title.trim(),
        category,
        department,
        type: docType,
        size: selectedFile
          ? (selectedFile.size >= 1024 * 1024
            ? `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(selectedFile.size / 1024))} KB`)
          : '1.5 MB',
        uploadedBy: author.trim() || 'Records Officer',
        documentOwner: documentOwner.trim(),
        description: description.trim() || 'Official university record archived into CHMSU repository.',
        year: year || String(new Date().getFullYear()),
        documentDate: documentDate || undefined,
        retentionStatus,
        confidentiality
      };

      const ok = await onUploadSuccess(newDoc, selectedFile);
      setIsSubmitting(false);

      if (ok) {
        try {
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch { /* ignore */ }
        showToast(`Document ${referenceNo.trim()} archived in SQLite repository!`);
      } else {
        showToast('Upload failed: ensure the Control Number is unique.');
      }
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <h2 className="page-title">Upload Document</h2>
        <p className="page-subtitle">Archive an institutional document one by one with a unique manual Control Number</p>
      </div>

      <div className="wizard-card">
        {/* Stepper */}
        <div className="stepper-header">
          <div className={`step-item ${currentStep === 1 ? 'active' : ''} ${currentStep > 1 ? 'completed' : ''}`}>
            <div className="step-circle">{currentStep > 1 ? <CheckCircle2 size={16} /> : '1'}</div>
            <span>Document Details</span>
          </div>
          <div className={`step-item ${currentStep === 2 ? 'active' : ''} ${currentStep > 2 ? 'completed' : ''}`}>
            <div className="step-circle">{currentStep > 2 ? <CheckCircle2 size={16} /> : '2'}</div>
            <span>Metadata & Retention</span>
          </div>
          <div className={`step-item ${currentStep === 3 ? 'active' : ''}`}>
            <div className="step-circle">3</div>
            <span>Review</span>
          </div>
        </div>

        {/* Step 1 */}
        {currentStep === 1 && (
          <div className="upload-step-content" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'start' }}>
            <div>
              <div className="form-group">
                <label className="form-label">Record Classification <span className="req">*</span></label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setRecordScope('Official');
                      setCategory('');
                    }}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '8px',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: recordScope === 'Official' ? '1.5px solid #0e8345' : '1px solid #cbd5e1',
                      background: recordScope === 'Official' ? '#ecfdf5' : '#ffffff',
                      color: recordScope === 'Official' ? '#047857' : '#475569'
                    }}
                  >
                    Official Document
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecordScope('Student');
                      setCategory('');
                    }}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '8px',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: recordScope === 'Student' ? '1.5px solid #0e8345' : '1px solid #cbd5e1',
                      background: recordScope === 'Student' ? '#ecfdf5' : '#ffffff',
                      color: recordScope === 'Student' ? '#047857' : '#475569'
                    }}
                  >
                    Student Record
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Control Number (Unique & Manual) <span className="req">*</span></label>
                <input
                  type="text"
                  className="form-input"
                  style={{ fontFamily: 'monospace', textTransform: 'uppercase' }}
                  placeholder="Enter unique control number (e.g. RMO-2026-0021)"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value.replace(/\s+/g, '-').toUpperCase())}
                />
              </div>

              {isDuplicateControlNo && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '10px 14px', marginBottom: '14px', borderRadius: '8px',
                  background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.84rem'
                }}>
                  <AlertTriangle size={16} />
                  <span>Control Number <strong>{referenceNo.trim()}</strong> already exists. Each document must have a unique number.</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Document Title <span className="req">*</span></label>
                <input type="text" className="form-input" placeholder="Enter document title" value={title} onChange={(e) => setTitle(toTitleCase(e.target.value))} />
              </div>

              {isDuplicateTitle && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '10px 14px', marginBottom: '14px', borderRadius: '8px',
                  background: '#fef3c7', border: '1px solid #fcd34d', color: '#92400e', fontSize: '0.84rem'
                }}>
                  <AlertTriangle size={16} />
                  <span>A record with this exact title already exists under <strong>{department}</strong>.</span>
                </div>
              )}

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Category <span className="req">*</span></label>
                  <select className="form-select" value={category} onChange={(e) => handleCategoryChange(e.target.value)}>
                    <option value="">Select category</option>
                    {catList.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Document Type <span className="req">*</span></label>
                  <select className="form-select" value={docType} onChange={(e) => setDocType(e.target.value)}>
                    <option value="">Select document type</option>
                    <option value="PDF">PDF Document</option>
                    <option value="DOCX">Microsoft Word (DOCX)</option>
                    <option value="XLSX">Microsoft Excel (XLSX)</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Intended Office (Destination) <span className="req">*</span></label>
                  <select className="form-select" value={department} onChange={(e) => setDepartment(e.target.value)}>
                    <option value="">Select intended office...</option>
                    {officeList.map((d) => (
                      <option key={d.code || d.id} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Uploaded By <span className="req">*</span></label>
                  <input type="text" className="form-input" placeholder="Name of uploader" value={author} onChange={(e) => setAuthor(toTitleCase(e.target.value))} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Document Owner</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter document owner (e.g. Dr. Juan Dela Cruz)"
                  value={documentOwner}
                  onChange={(e) => setDocumentOwner(toTitleCase(e.target.value))}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Description</label>
                <textarea className="form-textarea" rows={3} placeholder="Enter a brief description..." value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
            </div>

            <div>
              <div className="form-group">
                <label className="form-label">File Upload (Stored on Server)</label>
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  onChange={(e) => validateAndSetFile(e.target.files?.[0])}
                  accept=".pdf,.docx,.doc,.xlsx,.xls"
                />
                <div
                  className={`dropzone-box ${isDragOver ? 'drag-over' : ''}`}
                  style={{ minHeight: '260px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
                  onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setIsDragOver(false); validateAndSetFile(e.dataTransfer.files?.[0]); }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="dropzone-icon"><UploadCloud size={42} /></div>
                  {selectedFile ? (
                    <div>
                      <div style={{ fontWeight: 600, color: '#0f382c', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                        <FileText size={18} />
                        {selectedFile.name}
                      </div>
                      <div className="dropzone-subtext">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Click to change
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="dropzone-text">
                        Drag and drop file here <br />
                        or <span className="dropzone-choose-btn">Choose File</span>
                      </div>
                      <div className="dropzone-subtext">(PDF, DOCX, XLSX • Max file size: 25 MB)</div>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ padding: '12px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.8rem', color: '#475569' }}>
                <strong>Automatic Processing:</strong> Uploaded PDFs are automatically indexed for search and sealed with a SHA-256 integrity hash.
              </div>
            </div>
          </div>
        )}

        {/* Step 2 */}
        {currentStep === 2 && (
          <div className="upload-step-content">
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Document Date (on Record)</label>
                <input
                  type="date"
                  className="form-input"
                  value={documentDate}
                  onChange={(e) => {
                    setDocumentDate(e.target.value);
                    if (e.target.value) setYear(e.target.value.slice(0, 4));
                  }}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Fiscal / Year</label>
                <input type="text" className="form-input" value={year} onChange={(e) => setYear(e.target.value)} />
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">NAP Retention Schedule</label>
                <select className="form-select" value={retentionStatus} onChange={(e) => setRetentionStatus(e.target.value)}>
                  <option value="Permanent Archival">Permanent Archival</option>
                  <option value="10-Year Fiscal">10-Year Fiscal</option>
                  <option value="5-Year Administrative">5-Year Administrative</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Confidentiality Tier</label>
                <select className="form-select" value={confidentiality} onChange={(e) => setConfidentiality(e.target.value)}>
                  <option value="Internal">Internal (Records Office Only)</option>
                  <option value="Confidential">Confidential (Restricted Access)</option>
                  <option value="Public">Public (Open Institutional Issuance)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {currentStep === 3 && (
          <div className="upload-step-content">
            <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
              <h4 style={{ fontSize: '1rem', color: '#0f172a', marginBottom: '14px' }}>Review Document Submission</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '170px 1fr', rowGap: '10px', fontSize: '0.88rem' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Control Number:</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>{referenceNo.trim()}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Title:</span>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>{title}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Uploaded By:</span>
                <span>{author.trim()}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Document Owner:</span>
                <span>{documentOwner.trim() || 'Not specified'}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Classification:</span>
                <span>{recordScope === 'Student' ? 'Student Record' : 'Official Document'}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Category / Type:</span>
                <span>{category} • {docType}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Intended Office:</span>
                <span style={{ color: '#0e8345', fontWeight: 700 }}>{department}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Retention Schedule:</span>
                <span>{retentionStatus}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>Confidentiality:</span>
                <span>{confidentiality}</span>

                <span style={{ color: '#64748b', fontWeight: 600 }}>File Attachment:</span>
                <span>{selectedFile ? `${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)` : 'Metadata-only record (no file attached)'}</span>
              </div>
            </div>
          </div>
        )}

        <div className="wizard-actions">
          {currentStep === 1 ? (
            <button className="btn-outline" onClick={onCancel}>Cancel</button>
          ) : (
            <button className="btn-outline" onClick={() => setCurrentStep(currentStep - 1)} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ArrowLeft size={16} /> Back
            </button>
          )}

          <button className="btn-primary" onClick={handleNext} disabled={isSubmitting || (currentStep === 1 && isDuplicateControlNo)}>
            {currentStep === 3 ? (isSubmitting ? 'Uploading...' : 'Submit to Repository') : 'Next'}
            {currentStep < 3 && <ArrowRight size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
