import React, { useState } from 'react';
import { ClipboardList, UploadCloud, Link2, CheckCircle2, FileText, X, Search } from 'lucide-react';
import { api } from '../services/api';

export default function RegistrarRequestsView({
  studentRequests = [],
  documents = [],
  categories = [],
  departments = [],
  onFulfilled,
  onSelectDocument,
  showToast
}) {
  const [fulfillingReq, setFulfillingReq] = useState(null);
  const [fulfillMode, setFulfillMode] = useState('upload'); // 'upload' | 'link'
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Memo');
  const [uploadDepartment, setUploadDepartment] = useState('Office of the University Registrar');
  const [linkSearch, setLinkSearch] = useState('');
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const officeList = departments.filter((d) => d.type !== 'Academic');
  const categoryList = categories.length > 0
    ? categories
    : [
        { name: 'Travel Orders' },
        { name: 'Policies' },
        { name: 'Memo' },
        { name: 'Manuals' }
      ];

  const pendingFromRegistrar = studentRequests.filter((r) => r.requestedFromRecords);
  const fulfilledHistory = studentRequests.filter((r) => !r.requestedFromRecords && r.verifiedDocumentId);

  const openFulfillModal = (req) => {
    setFulfillingReq(req);
    setFulfillMode(req.verifiedDocumentId ? 'link' : 'upload');
    setUploadFile(null);
    setUploadTitle(`${req.documentType} — ${req.studentName} (${req.studentId})`);
    setUploadCategory(categoryList[0]?.name || 'Memo');
    setUploadDepartment('Office of the University Registrar');
    setLinkSearch('');
    setSelectedDocId(req.verifiedDocumentId || documents[0]?.id || null);
  };

  const handleSubmitFulfill = async (e) => {
    e.preventDefault();
    if (!fulfillingReq) return;
    if (fulfillMode === 'upload' && !uploadFile) {
      showToast('Please select a file to upload, or switch to Link Existing Record.');
      return;
    }
    if (fulfillMode === 'link' && !selectedDocId) {
      showToast('Please select an existing repository document to link.');
      return;
    }

    setSubmitting(true);
    const res = await api.fulfillRegistrarRequest(
      fulfillingReq.id,
      fulfillMode === 'upload'
        ? { file: uploadFile, title: uploadTitle, category: uploadCategory, department: uploadDepartment }
        : { documentId: selectedDocId }
    );
    setSubmitting(false);

    if (res.success) {
      showToast(`Fulfilled ${fulfillingReq.id} with ${res.document?.referenceNo || 'archived record'}!`);
      setFulfillingReq(null);
      if (onFulfilled) await onFulfilled();
    } else {
      showToast(res.message || 'Could not fulfill request.');
    }
  };

  const matchingDocs = documents.filter((d) => {
    if (!linkSearch.trim()) return true;
    const q = linkSearch.toLowerCase().trim();
    return (
      d.title.toLowerCase().includes(q) ||
      (d.referenceNo && d.referenceNo.toLowerCase().includes(q)) ||
      (d.department && d.department.toLowerCase().includes(q))
    );
  });

  return (
    <div className="page-content">
      <div className="page-header">
        <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ClipboardList size={22} color="#0e8345" /> Incoming Registrar Document Requests
        </h2>
        <p className="page-subtitle">
          Records Management Office • Upload or link archived documents requested by the Office of the University Registrar
        </p>
      </div>

      {/* Pending Requests from Registrar */}
      <div className="card" style={{ padding: '0px', overflow: 'hidden', marginBottom: '24px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="card-title">Pending Requests from Registrar ({pendingFromRegistrar.length})</h3>
        </div>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Requester</th>
                <th>Document Needed</th>
                <th>Registrar Note</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingFromRegistrar.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                    No pending document requests from the Registrar right now.
                  </td>
                </tr>
              ) : pendingFromRegistrar.map((req) => (
                <tr key={req.id}>
                  <td><span className="req-id-code">{req.id}</span></td>
                  <td>
                    <div className="student-info-cell">
                      <span className="student-name">{req.studentName}</span>
                      <span className="student-id-sub">ID: {req.studentId} • {req.program}</span>
                    </div>
                  </td>
                  <td style={{ fontWeight: 500 }}>{req.documentType}</td>
                  <td style={{ color: '#475569', fontSize: '0.82rem' }}>
                    <div>{req.recordsNote || req.purpose}</div>
                    {req.verifiedDocumentRef && (
                      <div style={{ marginTop: '4px', fontSize: '0.74rem', color: '#0e8345', fontWeight: 600 }}>
                        Suggested Record: <span style={{ fontFamily: 'monospace' }}>{req.verifiedDocumentRef}</span>
                      </div>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn-primary" style={{ padding: '7px 14px', fontSize: '0.8rem' }} onClick={() => openFulfillModal(req)}>
                      Upload / Link Document
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fulfilled Cross-Office History */}
      <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <h3 className="card-title">Linked & Fulfilled Cross-Office Documents ({fulfilledHistory.length})</h3>
        </div>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Requester</th>
                <th>Document Requested</th>
                <th>Linked Archive</th>
                <th style={{ textAlign: 'right' }}>View</th>
              </tr>
            </thead>
            <tbody>
              {fulfilledHistory.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                    No cross-office fulfilled documents yet.
                  </td>
                </tr>
              ) : fulfilledHistory.map((req) => {
                const linkedDoc = documents.find((d) => d.id === req.verifiedDocumentId);
                return (
                  <tr key={req.id}>
                    <td><span className="req-id-code">{req.id}</span></td>
                    <td><span className="student-name">{req.studentName}</span></td>
                    <td>{req.documentType}</td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#ecfdf5', color: '#047857', padding: '3px 8px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 600, fontFamily: 'monospace' }}>
                        <CheckCircle2 size={13} /> {req.verifiedDocumentRef || `Doc #${req.verifiedDocumentId}`}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {linkedDoc && onSelectDocument && (
                        <button className="btn-outline" style={{ padding: '5px 10px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }} onClick={() => onSelectDocument(linkedDoc)}>
                          <FileText size={13} /> Open File
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fulfill Modal */}
      {fulfillingReq && (
        <div className="modal-backdrop" onClick={() => setFulfillingReq(null)}>
          <div className="modal-card" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Fulfill Registrar Request ({fulfillingReq.id})</h3>
                <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {fulfillingReq.studentName} • {fulfillingReq.documentType}
                </p>
              </div>
              <button className="action-icon-btn" onClick={() => setFulfillingReq(null)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSubmitFulfill}>
              <div className="modal-body">
                <div className="tabs-header" style={{ marginBottom: '16px' }}>
                  <button
                    type="button"
                    className={`tab-btn ${fulfillMode === 'upload' ? 'active' : ''}`}
                    onClick={() => setFulfillMode('upload')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <UploadCloud size={15} /> Upload New File
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${fulfillMode === 'link' ? 'active' : ''}`}
                    onClick={() => setFulfillMode('link')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Link2 size={15} /> Link Existing Record
                  </button>
                </div>

                {fulfillMode === 'upload' ? (
                  <div>
                    <div className="form-group">
                      <label className="form-label">Select File (PDF, DOCX, XLSX) *</label>
                      <input
                        type="file"
                        accept=".pdf,.docx,.doc,.xlsx,.xls"
                        onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                        className="form-input"
                        style={{ padding: '8px' }}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Document Title *</label>
                      <input type="text" className="form-input" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} required />
                    </div>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label className="form-label">Category</label>
                        <select className="form-select" value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)}>
                          {categoryList.map((c) => (
                            <option key={c.name} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Intended Office</label>
                        <select className="form-select" value={uploadDepartment} onChange={(e) => setUploadDepartment(e.target.value)}>
                          {officeList.map((d) => (
                            <option key={d.code || d.id} value={d.name}>{d.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ position: 'relative', marginBottom: '12px' }}>
                      <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                      <input
                        type="text"
                        className="form-input"
                        style={{ paddingLeft: '30px' }}
                        placeholder="Search existing records by Control No. or title..."
                        value={linkSearch}
                        onChange={(e) => setLinkSearch(e.target.value)}
                      />
                    </div>
                    <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {matchingDocs.slice(0, 15).map((doc) => {
                        const isSelected = selectedDocId === doc.id;
                        const refNo = doc.referenceNo || `RMO-${doc.year || '2026'}-${String(doc.id).padStart(4, '0')}`;
                        return (
                          <div
                            key={doc.id}
                            onClick={() => setSelectedDocId(doc.id)}
                            style={{
                              padding: '10px 12px',
                              borderRadius: '8px',
                              border: isSelected ? '1.5px solid #0e8345' : '1px solid #e2e8f0',
                              background: isSelected ? '#f0fdf4' : '#ffffff',
                              cursor: 'pointer'
                            }}
                          >
                            <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#0f172a' }}>{doc.title}</div>
                            <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{refNo} • {doc.department}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setFulfillingReq(null)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Sending to Registrar...' : 'Fulfill & Send to Registrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
