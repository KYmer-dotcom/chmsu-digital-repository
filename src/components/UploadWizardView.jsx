import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle2, FileText, ArrowRight, ArrowLeft, AlertTriangle, Files, Trash2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { chmsuTalisayDepartments } from '../data/mockData';

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXTS = ['.pdf', '.docx', '.doc', '.xlsx', '.xls'];

export default function UploadWizardView({
  departments = [],
  categories = [],
  documents = [],
  onCancel,
  onUploadSuccess,
  onBatchUploadSuccess,
  showToast
}) {
  const [uploadMode, setUploadMode] = useState('single'); // 'single' | 'batch'
  const [currentStep, setCurrentStep] = useState(1);
  const fileInputRef = useRef(null);
  const batchInputRef = useRef(null);

  const deptList = departments.length > 0 ? departments : chmsuTalisayDepartments;
  const catList = categories.length > 0
    ? categories
    : [
        { name: 'Policies', defaultRetention: 'Permanent Archival' },
        { name: 'Reports', defaultRetention: '5-Year Administrative' },
        { name: 'Manuals', defaultRetention: '5-Year Administrative' },
        { name: 'Forms', defaultRetention: '5-Year Administrative' },
        { name: 'Plans', defaultRetention: '10-Year Fiscal' },
        { name: 'Others', defaultRetention: '5-Year Administrative' }
      ];

  // Single Upload States
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [docType, setDocType] = useState('');
  const [department, setDepartment] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [author, setAuthor] = useState('Records Officer');
  const [documentDate, setDocumentDate] = useState(new Date().toISOString().slice(0, 10));
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [retentionStatus, setRetentionStatus] = useState('5-Year Administrative');
  const [confidentiality, setConfidentiality] = useState('Internal');
  const [referenceNo, setReferenceNo] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Batch Upload States
  const [batchFiles, setBatchFiles] = useState([]);
  const [batchTitles, setBatchTitles] = useState([]);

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

  const handleBatchFilesAdded = (fileList) => {
    const valid = Array.from(fileList || []).filter(isFileValid).slice(0, 20);
    if (valid.length === 0) return;
    setBatchFiles((prev) => [...prev, ...valid].slice(0, 20));
    setBatchTitles((prev) => [
      ...prev,
      ...valid.map((f) => f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '))
    ].slice(0, 20));
  };

  const handleCategoryChange = (val) => {
    setCategory(val);
    const matched = catList.find((c) => c.name === val);
    if (matched?.defaultRetention) {
      setRetentionStatus(matched.defaultRetention);
    }
  };

  const isDuplicate = Boolean(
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
      if (!title.trim()) return showToast('Please enter a document title');
      if (!category) return showToast('Please select a category');
      if (!docType) return showToast('Please select a document type');
      if (!department) return showToast('Please select an originating department');
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    } else if (currentStep === 3) {
      setIsSubmitting(true);
      const newDoc = {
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
        description: description.trim() || 'Official university record archived into CHMSU repository.',
        year: year || String(new Date().getFullYear()),
        documentDate: documentDate || undefined,
        retentionStatus,
        confidentiality,
        referenceNo: referenceNo.trim() || undefined
      };

      await onUploadSuccess(newDoc, selectedFile);
      setIsSubmitting(false);

      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      } catch { /* ignore */ }
      showToast('Document ingested and archived in SQLite repository!');
    }
  };

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    if (batchFiles.length === 0) return showToast('Please select at least one file.');
    if (!category) return showToast('Please select a category for the batch.');
    if (!department) return showToast('Please select an originating department.');

    setIsSubmitting(true);
    const res = await onBatchUploadSuccess(
      batchFiles,
      {
        category,
        department,
        year: year || String(new Date().getFullYear()),
        retentionStatus,
        confidentiality,
        uploadedBy: author.trim() || 'Records Officer'
      },
      batchTitles
    );
    setIsSubmitting(false);

    if (res?.success) {
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      } catch { /* ignore */ }
      showToast(`Batch uploaded ${res.documents.length} file(s) to SQLite repository!`);
    } else {
      showToast(res?.message || 'Batch upload failed.');
    }
  };

  return (
    <div className="page-content">
      <div className="card upload-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <h2 className="page-title" style={{ margin: 0 }}>Upload Document</h2>

          <div className="tabs-header" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab-btn ${uploadMode === 'single' ? 'active' : ''}`}
              onClick={() => setUploadMode('single')}
            >
              Single Document
            </button>
            <button
              type="button"
              className={`tab-btn ${uploadMode === 'batch' ? 'active' : ''}`}
              onClick={() => setUploadMode('batch')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Files size={15} /> Batch Upload
            </button>
          </div>
        </div>

        {uploadMode === 'batch' ? (
          <form onSubmit={handleBatchSubmit} className="upload-step-content">
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Shared Category <span className="req">*</span></label>
                <select className="form-select" value={category} onChange={(e) => handleCategoryChange(e.target.value)} required>
                  <option value="">Select category</option>
                  {catList.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Originating Department / Office <span className="req">*</span></label>
                <select className="form-select" value={department} onChange={(e) => setDepartment(e.target.value)} required>
                  <option value="">Select originating department / office...</option>
                  <optgroup label="Academic Colleges (Talisay Main Campus)">
                    {deptList.filter(d => d.type === 'Academic').map(d => (
                      <option key={d.code || d.id} value={d.name}>{d.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Administrative & Support Offices">
                    {deptList.filter(d => d.type === 'Administrative').map(d => (
                      <option key={d.code || d.id} value={d.name}>{d.name}</option>
                    ))}
                  </optgroup>
                </select>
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
                <label className="form-label">Fiscal / Academic Year</label>
                <input type="text" className="form-input" value={year} onChange={(e) => setYear(e.target.value)} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Select Multiple Files (Up to 20 files • PDF, DOCX, XLSX • Max 25 MB each)</label>
              <input
                type="file"
                ref={batchInputRef}
                multiple
                style={{ display: 'none' }}
                accept=".pdf,.docx,.doc,.xlsx,.xls"
                onChange={(e) => handleBatchFilesAdded(e.target.files)}
              />
              <div
                className={`dropzone-box ${isDragOver ? 'drag-over' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragOver(false); handleBatchFilesAdded(e.dataTransfer.files); }}
                onClick={() => batchInputRef.current?.click()}
              >
                <div className="dropzone-icon"><UploadCloud size={38} /></div>
                <div className="dropzone-text">
                  Drag and drop multiple files here <br />
                  or <span className="dropzone-choose-btn">Choose Files</span>
                </div>
                <div className="dropzone-subtext">Selected: {batchFiles.length} file(s)</div>
              </div>
            </div>

            {batchFiles.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                {batchFiles.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <FileText size={16} color="#0e8345" />
                    <input
                      type="text"
                      className="form-input"
                      value={batchTitles[idx] || ''}
                      onChange={(e) => {
                        const next = [...batchTitles];
                        next[idx] = e.target.value;
                        setBatchTitles(next);
                      }}
                      style={{ flex: 1, height: '34px' }}
                    />
                    <span style={{ fontSize: '0.75rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </span>
                    <button
                      type="button"
                      className="action-icon-btn delete"
                      onClick={() => {
                        setBatchFiles((prev) => prev.filter((_, i) => i !== idx));
                        setBatchTitles((prev) => prev.filter((_, i) => i !== idx));
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="wizard-actions">
              <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={isSubmitting}>
                {isSubmitting ? 'Uploading Batch...' : `Upload ${batchFiles.length || ''} File(s) to Repository`}
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Stepper */}
            <div className="stepper-header">
              <div className={`step-item ${currentStep === 1 ? 'active' : ''} ${currentStep > 1 ? 'completed' : ''}`}>
                <div className="step-circle">{currentStep > 1 ? <CheckCircle2 size={16} /> : '1'}</div>
                <span>Document Details</span>
              </div>
              <div className={`step-item ${currentStep === 2 ? 'active' : ''} ${currentStep > 2 ? 'completed' : ''}`}>
                <div className="step-circle">{currentStep > 2 ? <CheckCircle2 size={16} /> : '2'}</div>
                <span>Metadata & NAP</span>
              </div>
              <div className={`step-item ${currentStep === 3 ? 'active' : ''}`}>
                <div className="step-circle">3</div>
                <span>Review</span>
              </div>
            </div>

            {/* Step 1 */}
            {currentStep === 1 && (
              <div className="upload-step-content">
                <div className="form-group">
                  <label className="form-label">Title <span className="req">*</span></label>
                  <input type="text" className="form-input" placeholder="Enter document title" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>

                {isDuplicate && (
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

                <div className="form-group">
                  <label className="form-label">Originating Department / Office <span className="req">*</span></label>
                  <select className="form-select" value={department} onChange={(e) => setDepartment(e.target.value)}>
                    <option value="">Select originating department / office...</option>
                    <optgroup label="Academic Colleges (Talisay Main Campus)">
                      {deptList.filter(d => d.type === 'Academic').map(d => (
                        <option key={d.code || d.id} value={d.name}>{d.name}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Administrative & Support Offices">
                      {deptList.filter(d => d.type === 'Administrative').map(d => (
                        <option key={d.code || d.id} value={d.name}>{d.name}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="form-textarea" rows={3} placeholder="Enter a brief description..." value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>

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
                    onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={(e) => { e.preventDefault(); setIsDragOver(false); validateAndSetFile(e.dataTransfer.files?.[0]); }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="dropzone-icon"><UploadCloud size={38} /></div>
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
                          Drag and drop files here <br />
                          or <span className="dropzone-choose-btn">Choose File</span>
                        </div>
                        <div className="dropzone-subtext">(PDF, DOCX, XLSX • Max file size: 25 MB)</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Step 2 */}
            {currentStep === 2 && (
              <div className="upload-step-content">
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Reference / Control No.</label>
                    <input type="text" className="form-input" placeholder="Auto-generated (e.g. RMO-2026-0021)" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Uploaded By / Archivist</label>
                    <input type="text" className="form-input" value={author} onChange={(e) => setAuthor(e.target.value)} />
                  </div>
                </div>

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
                    <label className="form-label">Fiscal / Academic Year</label>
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
                      <option value="Internal">Internal (Records & Registrar Only)</option>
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
                  <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', rowGap: '10px', fontSize: '0.88rem' }}>
                    <span style={{ color: '#64748b', fontWeight: 600 }}>Reference No.:</span>
                    <span style={{ fontFamily: 'monospace' }}>{referenceNo.trim() || `Auto (RMO-${year}-XXXX)`}</span>

                    <span style={{ color: '#64748b', fontWeight: 600 }}>Title:</span>
                    <span style={{ color: '#0f172a', fontWeight: 600 }}>{title}</span>

                    <span style={{ color: '#64748b', fontWeight: 600 }}>Originating Dept:</span>
                    <span style={{ color: '#0e8345', fontWeight: 700 }}>{department}</span>

                    <span style={{ color: '#64748b', fontWeight: 600 }}>Category / Type:</span>
                    <span>{category} • {docType}</span>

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

              <button className="btn-primary" onClick={handleNext} disabled={isSubmitting}>
                {currentStep === 3 ? (isSubmitting ? 'Uploading...' : 'Submit to Repository') : 'Next'}
                {currentStep < 3 && <ArrowRight size={16} />}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
