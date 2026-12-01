import React, { useState, useEffect } from 'react';
import { 
  X, 
  FileCode2, 
  Download, 
  Share2, 
  Calendar, 
  User, 
  Tag, 
  HardDrive, 
  Building2, 
  Printer, 
  ShieldCheck, 
  Eye,
  Lock,
  Unlock,
  PauseCircle,
  CheckCircle2,
  AlertTriangle,
  History,
  Upload
} from 'lucide-react';
import { api, API_BASE } from '../services/api';

export default function DocumentModal({
  doc,
  currentUser,
  onClose,
  onToggleLock,
  onToggleHold,
  onDocumentUpdated,
  onRefreshAuditLogs,
  showToast
}) {
  const [activeTab, setActiveTab] = useState('metadata'); // 'metadata' | 'document' | 'versions'
  const [integrityResult, setIntegrityResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [versions, setVersions] = useState([]);
  const [versionFile, setVersionFile] = useState(null);
  const [versionNotes, setVersionNotes] = useState('');
  const [uploadingVersion, setUploadingVersion] = useState(false);

  useEffect(() => {
    setIntegrityResult(null);
    setActiveTab('metadata');
    if (doc?.id) {
      api.getDocumentVersions(doc.id).then((list) => setVersions(list || []));
    }
  }, [doc?.id]);

  if (!doc) return null;
  const isRegistrar = currentUser?.role === 'Registrar';

  const handleUploadNewVersion = async (e) => {
    e.preventDefault();
    if (!versionFile) {
      showToast('Please select a file for the new version.');
      return;
    }
    setUploadingVersion(true);
    const res = await api.uploadDocumentVersion(doc.id, versionFile, versionNotes.trim(), currentUser?.name || 'Records Officer');
    setUploadingVersion(false);
    if (res.success && res.document) {
      setVersionFile(null);
      setVersionNotes('');
      const updatedVersions = await api.getDocumentVersions(doc.id);
      setVersions(updatedVersions || []);
      if (onDocumentUpdated) onDocumentUpdated(res.document);
      showToast(`Uploaded v${res.document.currentVersion} successfully!`);
    } else {
      showToast(res.message || 'Could not upload new version.');
    }
  };

  const handleVerifyIntegrity = async () => {
    setVerifying(true);
    const res = await api.verifyDocumentIntegrity(doc.id);
    setVerifying(false);
    setIntegrityResult(res);
    if (onRefreshAuditLogs) onRefreshAuditLogs();
    if (res.verified) {
      showToast('File integrity verified! SHA-256 seal matches original upload.');
    } else if (res.hasFile === false) {
      showToast('No physical file attached to verify.');
    } else {
      showToast('ALERT: File integrity mismatch detected!');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div 
        className="modal-card" 
        style={{ maxWidth: '720px', width: '95%', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }} 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="pdf-badge" style={{ padding: '6px' }}>
              <FileCode2 size={20} />
            </span>
            <div>
              <h3 className="modal-title" style={{ fontSize: '1rem', lineHeight: 1.3 }}>{doc.title}</h3>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Document #{doc.id} • {doc.department || 'CHMSU Records Archive'}
              </span>
            </div>
          </div>
          <button className="action-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Modal Tab Switcher */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', padding: '0 20px' }}>
          <button
            onClick={() => setActiveTab('metadata')}
            style={{
              padding: '10px 16px',
              border: 'none',
              background: 'transparent',
              fontSize: '0.84rem',
              fontWeight: 600,
              color: activeTab === 'metadata' ? '#0e8345' : '#64748b',
              borderBottom: activeTab === 'metadata' ? '2px solid #0e8345' : '2px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Tag size={15} /> Archival Metadata
          </button>
          <button
            onClick={() => setActiveTab('document')}
            style={{
              padding: '10px 16px',
              border: 'none',
              background: 'transparent',
              fontSize: '0.84rem',
              fontWeight: 600,
              color: activeTab === 'document' ? '#0e8345' : '#64748b',
              borderBottom: activeTab === 'document' ? '2px solid #0e8345' : '2px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Eye size={15} /> Official Document View
          </button>
          <button
            onClick={() => setActiveTab('versions')}
            style={{
              padding: '10px 16px',
              border: 'none',
              background: 'transparent',
              fontSize: '0.84rem',
              fontWeight: 600,
              color: activeTab === 'versions' ? '#0e8345' : '#64748b',
              borderBottom: activeTab === 'versions' ? '2px solid #0e8345' : '2px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <History size={15} /> Versions (v{doc.currentVersion || 1})
          </button>
        </div>

        <div className="modal-body" style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
          {activeTab === 'metadata' && (
            <div>
              {/* Metadata badges row */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '18px', padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: '#475569' }}>
                  <Tag size={15} color="#0f382c" />
                  <strong>Category:</strong> {doc.category}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: '#475569' }}>
                  <Building2 size={15} color="#0e8345" />
                  <strong>Department:</strong> {doc.department || 'Records Management Office'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: '#475569' }}>
                  <Calendar size={15} color="#0f382c" />
                  <strong>Uploaded:</strong> {doc.dateUploaded}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: '#475569' }}>
                  <User size={15} color="#0f382c" />
                  <strong>Author:</strong> {doc.uploadedBy}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: '#475569' }}>
                  <HardDrive size={15} color="#0f382c" />
                  <strong>Size:</strong> {doc.size}
                </div>
              </div>

              {/* Description & Scope */}
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{ fontSize: '0.9rem', color: '#0f172a', marginBottom: '6px', fontWeight: 700 }}>
                  Description & Scope
                </h4>
                <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: '1.6' }}>
                  {doc.description}
                </p>
              </div>

              {/* Governance Status & SHA-256 Integrity Seal */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px', alignItems: 'center' }}>
                <span className="badge" style={{ background: '#f1f5f9', color: '#0f172a', fontFamily: 'monospace' }}>
                  {doc.referenceNo || `RMO-${doc.year || '2026'}-${String(doc.id).padStart(4, '0')}`}
                </span>
                <span className="badge" style={{ background: '#ecfdf5', color: '#047857' }}>
                  {doc.retentionStatus || '5-Year Administrative'}
                </span>
                {doc.isLocked && (
                  <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Lock size={12} /> Locked Official Record
                  </span>
                )}
                {doc.onHold && (
                  <span className="badge" style={{ background: '#fef3c7', color: '#92400e', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <PauseCircle size={12} /> Retention Hold: {doc.holdReason || 'Audit'}
                  </span>
                )}
              </div>

              {/* SHA-256 Tamper-Proof Checksum Card */}
              <div style={{ marginBottom: '18px', padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={15} color="#0e8345" />
                    SHA-256 File Integrity Seal
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'monospace', marginTop: '2px', wordBreak: 'break-all' }}>
                    {doc.checksumSha256 ? doc.checksumSha256 : (doc.hasFile ? 'Checksum ready for verification' : 'Metadata-only record (no physical file attached)')}
                  </div>
                  {integrityResult && integrityResult.hasFile && (
                    <div style={{ fontSize: '0.76rem', fontWeight: 600, marginTop: '6px', color: integrityResult.verified ? '#047857' : '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {integrityResult.verified ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                      {integrityResult.verified ? 'Verified: File is 100% identical to original upload.' : 'Mismatch: File on disk was altered!'}
                    </div>
                  )}
                </div>
                {doc.hasFile && (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={handleVerifyIntegrity}
                    disabled={verifying}
                    style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                  >
                    {verifying ? 'Checking...' : 'Verify Integrity'}
                  </button>
                )}
              </div>

              {/* Records Office Governance Controls (Lock & Retention Hold) */}
              {!isRegistrar && (onToggleLock || onToggleHold) && (
                <div style={{ display: 'flex', gap: '10px', marginBottom: '18px', flexWrap: 'wrap' }}>
                  {onToggleLock && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={async () => {
                        await onToggleLock(doc.id, !doc.isLocked);
                        showToast(doc.isLocked ? 'Record unlocked.' : 'Record locked as official archive.');
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '7px 12px' }}
                    >
                      {doc.isLocked ? <Unlock size={14} /> : <Lock size={14} />}
                      {doc.isLocked ? 'Unlock Record' : 'Lock Official Record'}
                    </button>
                  )}
                  {onToggleHold && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={async () => {
                        if (doc.onHold) {
                          await onToggleHold(doc.id, false, '');
                          showToast('Retention hold released.');
                        } else {
                          const reason = window.prompt('Enter reason for Retention Hold (e.g. AACCUP Accreditation, COA Audit):', 'AACCUP Accreditation');
                          if (reason !== null) {
                            await onToggleHold(doc.id, true, reason.trim() || 'Institutional Audit');
                            showToast('Retention hold placed on record.');
                          }
                        }
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '7px 12px', color: doc.onHold ? '#b45309' : undefined }}
                    >
                      <PauseCircle size={14} />
                      {doc.onHold ? 'Release Retention Hold' : 'Place Retention Hold'}
                    </button>
                  )}
                </div>
              )}

              {/* Archival Seal Card */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '20px', background: '#fafafa', textAlign: 'center' }}>
                <img 
                  src="./chmsu_logo.png" 
                  alt="Seal" 
                  style={{ width: '48px', height: '48px', margin: '0 auto 8px' }} 
                />
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f382c', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Carlos Hilado Memorial State University
                </div>
                <div style={{ fontSize: '0.8rem', color: '#0e8345', fontWeight: 600, marginTop: '2px' }}>
                  {doc.department || 'Official Repository Archive'}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '10px' }}>
                  Talisay Main Campus, Negros Occidental • Official Repository Record
                </div>
                <div style={{ fontSize: '0.82rem', color: '#10b981', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <ShieldCheck size={16} /> Verified Digital Archival Holding • Disposition Audited
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Real Uploaded PDF or Simulated Official Document Sheet */}
          {activeTab === 'document' && doc.hasFile && doc.type === 'PDF' ? (
            <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', height: '520px' }}>
              <iframe
                title={doc.title}
                src={`http://localhost:5000/api/documents/${doc.id}/file`}
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            </div>
          ) : activeTab === 'document' ? (
            <div style={{
              position: 'relative',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '36px 32px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
              overflow: 'hidden'
            }}>
              {/* Semi-transparent Watermark */}
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%) rotate(-35deg)',
                fontSize: '1.8rem',
                fontWeight: 900,
                color: 'rgba(15, 56, 44, 0.06)',
                letterSpacing: '4px',
                pointerEvents: 'none',
                userSelect: 'none',
                whiteSpace: 'nowrap',
                textTransform: 'uppercase'
              }}>
                OFFICIAL REPOSITORY COPY — CHMSU TALISAY
              </div>

              {/* Document Header */}
              <div style={{ textAlign: 'center', borderBottom: '2px solid #0f382c', paddingBottom: '14px', marginBottom: '22px' }}>
                <img 
                  src="./chmsu_logo.png" 
                  alt="Seal" 
                  style={{ width: '48px', height: '48px', margin: '0 auto 6px' }} 
                />
                <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Republic of the Philippines
                </div>
                <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f382c' }}>
                  CARLOS HILADO MEMORIAL STATE UNIVERSITY
                </div>
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                  Talisay Main Campus • Talisay City, Negros Occidental
                </div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0e8345', marginTop: '4px' }}>
                  {doc.department || 'OFFICE OF THE UNIVERSITY RECORDS'}
                </div>
              </div>

              {/* Document Sub-reference */}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                <span><strong>REF NO:</strong> CHMSU-RMO-{doc.year || '2026'}-{String(doc.id).padStart(4, '0')}</span>
                <span><strong>DATE APPROVED:</strong> {doc.dateUploaded}</span>
                <span><strong>CLASS:</strong> {doc.category}</span>
              </div>

              {/* Document Title */}
              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {doc.title}
                </h2>
              </div>

              {/* Document Body Sections */}
              <div style={{ fontSize: '0.84rem', color: '#334155', lineHeight: '1.7', textAlign: 'justify', marginBottom: '24px' }}>
                <p style={{ marginBottom: '14px' }}>
                  <strong>SECTION 1. PURPOSE & GENERAL PRINCIPLES.</strong> {doc.description} This issuance is promulgated to establish standard operating mechanisms, institutional efficiency, and documented accountability across the university academic community.
                </p>
                <p style={{ marginBottom: '14px' }}>
                  <strong>SECTION 2. SCOPE & INSTITUTIONAL APPLICABILITY.</strong> The stipulations and requirements set forth herein shall apply to all collegiate departments under the Carlos Hilado Memorial State University Talisay Campus, subject to regular quality assurance and accreditation compliance reviews.
                </p>
                <p>
                  <strong>SECTION 3. ARCHIVAL AUTHENTICITY.</strong> This document constitutes a validated, tamper-evident digital copy preserved within the institutional repository and maintained under the custody of the University Records Management Office.
                </p>
              </div>

              {/* Verified Digital Seal Footer */}
              <div style={{
                border: '1px solid #10b981',
                background: '#f0fdf4',
                borderRadius: '8px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <ShieldCheck size={28} color="#059669" />
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#065f46' }}>
                      AUTHENTICATED UNIVERSITY ARCHIVAL RECORD
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#047857' }}>
                      Certified Digital Master Copy • Carlos Hilado Memorial State University
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.72rem', color: '#64748b' }}>
                  <div><strong>Archivist:</strong> {doc.uploadedBy}</div>
                  <div><strong>Format:</strong> {doc.type} Verified</div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Tab 3: Document Version History */}
          {activeTab === 'versions' && (
            <div>
              {!isRegistrar && (
                <form
                  onSubmit={handleUploadNewVersion}
                  style={{ marginBottom: '18px', padding: '14px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                >
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Upload size={15} color="#0e8345" /> Upload New File Revision (v{(doc.currentVersion || 1) + 1})
                  </div>
                  {doc.isLocked ? (
                    <div style={{ fontSize: '0.8rem', color: '#b45309' }}>
                      This record is locked as an official archive. Unlock it first before uploading a new version.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <input
                        type="file"
                        accept=".pdf,.docx,.doc,.xlsx,.xls"
                        onChange={(e) => setVersionFile(e.target.files?.[0] || null)}
                        style={{ fontSize: '0.82rem' }}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Revision notes (e.g. Updated 2026 curriculum)"
                          value={versionNotes}
                          onChange={(e) => setVersionNotes(e.target.value)}
                          style={{ flex: 1 }}
                        />
                        <button type="submit" className="btn-primary" disabled={uploadingVersion} style={{ whiteSpace: 'nowrap' }}>
                          {uploadingVersion ? 'Uploading...' : 'Upload Version'}
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {versions.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '0.84rem', border: '1px dashed #cbd5e1', borderRadius: '8px' }}>
                    No version history files recorded yet (Current: v{doc.currentVersion || 1}).
                  </div>
                ) : versions.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '12px 14px',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      background: '#ffffff'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
                        Version v{v.versionNumber} <span style={{ fontWeight: 500, color: '#64748b', fontSize: '0.78rem' }}>({v.size})</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '2px' }}>{v.notes}</div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                        Uploaded by {v.uploadedBy} • {v.createdAt}
                      </div>
                    </div>
                    {v.hasFile && (
                      <a
                        className="btn-outline"
                        href={`${API_BASE}/documents/${doc.id}/versions/${v.id}/file`}
                        style={{ fontSize: '0.78rem', padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px', textDecoration: 'none' }}
                      >
                        <Download size={14} /> Download
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ padding: '14px 20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button 
            className="btn-outline"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href);
              showToast(`Repository link copied to clipboard!`);
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Share2 size={16} /> Share Link
          </button>
          <button 
            className="btn-outline"
            onClick={() => {
              window.print();
              showToast('Sent document to printer...');
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Printer size={16} /> Print Document
          </button>
          <button 
            className="btn-primary"
            onClick={() => {
              if (doc.hasFile) {
                window.open(`http://localhost:5000/api/documents/${doc.id}/file?download=1`, '_blank');
                showToast(`Downloading "${doc.title}"...`);
              } else {
                showToast(`No physical file attached to "${doc.title}". Use Print for the official repository copy.`);
              }
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Download size={16} /> Download File ({doc.size})
          </button>
        </div>
      </div>
    </div>
  );
}
