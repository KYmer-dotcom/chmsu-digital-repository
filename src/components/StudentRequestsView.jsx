import React, { useState } from 'react';
import { 
  ClipboardList, 
  Search, 
  PlusCircle, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  FileText, 
  Download, 
  Printer, 
  X, 
  Filter, 
  Check, 
  ChevronRight,
  ShieldCheck,
  CheckSquare,
  FileCheck,
  Building2,
  Edit2,
  Trash2
} from 'lucide-react';

export default function StudentRequestsView({ 
  requests, 
  documents = [],
  courses = [],
  onUpdateRequestStatus, 
  onAddRequest, 
  onUpdateRequest,
  onDeleteRequest,
  onSelectDocument,
  onRequestFromRecords,
  showToast 
}) {
  const [activeTab, setActiveTab] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [selectedRequestForSlip, setSelectedRequestForSlip] = useState(null);
  const [verifyingRequest, setVerifyingRequest] = useState(null);
  const [selectedVerifyDocId, setSelectedVerifyDocId] = useState(null);
  const [verifySearchQuery, setVerifySearchQuery] = useState('');
  const [recordsNoteInput, setRecordsNoteInput] = useState('');
  const [requestingFileReq, setRequestingFileReq] = useState(null);
  const [requestFileNote, setRequestFileNote] = useState('');

  // New Request Form State
  const [newStudentId, setNewStudentId] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newProgram, setNewProgram] = useState('BS Information Technology');
  const [newYearLevel, setNewYearLevel] = useState('4th Year');
  const [newDocumentType, setNewDocumentType] = useState('Official Transcript of Records (TOR)');
  const [newPurpose, setNewPurpose] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newPriority, setNewPriority] = useState('Standard');

  // Filter requests
  const filteredRequests = requests.filter((req) => {
    const matchesTab = 
      activeTab === 'all' ? true :
      req.status.toLowerCase().replace(/\s+/g, '-') === activeTab;

    const query = searchQuery.toLowerCase().trim();
    const matchesSearch = 
      !query ||
      req.studentId.toLowerCase().includes(query) ||
      req.studentName.toLowerCase().includes(query) ||
      req.documentType.toLowerCase().includes(query) ||
      req.program.toLowerCase().includes(query);

    const matchesPriority = priorityFilter === 'All' || req.priority === priorityFilter;

    return matchesTab && matchesSearch && matchesPriority;
  });

  const counts = {
    all: requests.length,
    pending: requests.filter((r) => r.status === 'Pending').length,
    processing: requests.filter((r) => r.status === 'Processing').length,
    'ready-for-release': requests.filter((r) => r.status === 'Ready for Release').length,
    released: requests.filter((r) => r.status === 'Released').length,
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Pending':
        return <span className="req-badge badge-pending"><Clock size={12} /> Pending</span>;
      case 'Processing':
        return <span className="req-badge badge-processing"><Clock size={12} /> In Review</span>;
      case 'Ready for Release':
        return <span className="req-badge badge-ready"><Check size={12} /> Ready for Release</span>;
      case 'Released':
        return <span className="req-badge badge-released"><CheckCircle2 size={12} /> Released</span>;
      default:
        return <span className="req-badge">{status}</span>;
    }
  };

  const openCreateModal = () => {
    setEditingRequest(null);
    setNewStudentId('');
    setNewStudentName('');
    setNewProgram('BS Information Technology');
    setNewYearLevel('4th Year');
    setNewDocumentType('Official Transcript of Records (TOR)');
    setNewPurpose('');
    setNewContact('');
    setNewPriority('Standard');
    setIsModalOpen(true);
  };

  const openEditModal = (req) => {
    setEditingRequest(req);
    setNewStudentId(req.studentId);
    setNewStudentName(req.studentName);
    setNewProgram(req.program);
    setNewYearLevel(req.yearLevel);
    setNewDocumentType(req.documentType);
    setNewPurpose(req.purpose);
    setNewContact(req.contact || '');
    setNewPriority(req.priority || 'Standard');
    setIsModalOpen(true);
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!newStudentId || !newStudentName || !newPurpose) {
      showToast('Please fill in all required fields.');
      return;
    }

    if (editingRequest && onUpdateRequest) {
      await onUpdateRequest(editingRequest.id, {
        studentId: newStudentId,
        studentName: newStudentName,
        program: newProgram,
        yearLevel: newYearLevel,
        documentType: newDocumentType,
        purpose: newPurpose,
        priority: newPriority,
        contact: newContact || 'N/A'
      });
      setIsModalOpen(false);
      setEditingRequest(null);
      showToast(`Request ${editingRequest.id} updated in database!`);
      return;
    }

    const newReq = {
      studentId: newStudentId,
      studentName: newStudentName,
      program: newProgram,
      yearLevel: newYearLevel,
      documentType: newDocumentType,
      purpose: newPurpose,
      priority: newPriority,
      contact: newContact || 'N/A'
    };

    await onAddRequest(newReq);
    setIsModalOpen(false);
    showToast(`Request filed successfully for ${newStudentName}!`);

    // Reset Form
    setNewStudentId('');
    setNewStudentName('');
    setNewPurpose('');
    setNewContact('');
  };

  return (
    <div className="page-content">
      {/* Header */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 className="page-title">Document Requests</h2>
          <p className="page-subtitle">
            Office of the University Registrar • Verify, process, and release academic credentials for students & alumni
          </p>
        </div>
        <button 
          className="btn-primary"
          onClick={openCreateModal}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px' }}
        >
          <PlusCircle size={18} />
          <span>Log New Request</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="requests-filter-bar">
        <div className="requests-tabs">
          <button 
            className={`tab-btn ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            All Requests <span className="tab-count">{counts.all}</span>
          </button>
          <button 
            className={`tab-btn ${activeTab === 'pending' ? 'active' : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            Pending <span className="tab-count">{counts.pending}</span>
          </button>
          <button 
            className={`tab-btn ${activeTab === 'processing' ? 'active' : ''}`}
            onClick={() => setActiveTab('processing')}
          >
            In Review <span className="tab-count">{counts.processing}</span>
          </button>
          <button 
            className={`tab-btn ${activeTab === 'ready-for-release' ? 'active' : ''}`}
            onClick={() => setActiveTab('ready-for-release')}
          >
            Ready for Release <span className="tab-count">{counts['ready-for-release']}</span>
          </button>
          <button 
            className={`tab-btn ${activeTab === 'released' ? 'active' : ''}`}
            onClick={() => setActiveTab('released')}
          >
            Released <span className="tab-count">{counts.released}</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <select
            className="filter-select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="All">All Priorities</option>
            <option value="Urgent">Urgent Only</option>
            <option value="Standard">Standard Only</option>
          </select>

          <div className="requests-search">
            <Search size={16} className="search-icon" />
            <input 
              type="text" 
              placeholder="Search by ID, requester name, or document..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Requests Table */}
      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Requester Information</th>
                <th>Document Requested</th>
                <th>Purpose</th>
                <th>Date Filed</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    No student document requests found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => (
                  <tr key={req.id}>
                    <td>
                      <span className="req-id-code">{req.id}</span>
                      {req.priority === 'Urgent' && (
                        <span className="priority-pill">Urgent</span>
                      )}
                    </td>
                    <td>
                      <div className="student-info-cell">
                        <span className="student-name">{req.studentName}</span>
                        <span className="student-id-sub">ID: {req.studentId} • {req.program} • {req.yearLevel}</span>
                      </div>
                    </td>
                    <td>
                      <div className="doc-type-cell">
                        <FileText size={16} color="#0e8345" />
                        <span>{req.documentType}</span>
                      </div>
                    </td>
                    <td style={{ maxWidth: '200px', fontSize: '0.84rem', color: '#475569' }}>
                      {req.purpose}
                    </td>
                    <td style={{ fontSize: '0.84rem', color: '#64748b' }}>
                      {req.dateFiled}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {getStatusBadge(req.status)}
                        {req.requestedFromRecords && !req.verified && (
                          <span style={{ fontSize: '0.72rem', color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                            <Clock size={12} color="#d97706" /> Waiting on Records Office
                          </span>
                        )}
                        {req.verified && (
                          <span style={{ fontSize: '0.72rem', color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            <ShieldCheck size={12} color="#10b981" /> Verified
                            {req.verifiedDocumentRef && (
                              <span style={{ fontFamily: 'monospace', color: '#475569', marginLeft: '3px' }}>({req.verifiedDocumentRef})</span>
                            )}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="action-button-group">
                        {/* Step 1: Pending -> Start Review */}
                        {req.status === 'Pending' && (
                          <button 
                            className="btn-status-action btn-process"
                            onClick={() => {
                              onUpdateRequestStatus(req.id, 'Processing');
                              showToast(`Request ${req.id} moved to In Review.`);
                            }}
                            title="Begin reviewing and verifying this request"
                          >
                            Start Review
                          </button>
                        )}

                        {/* Step 2: In Review -> Verify against Repository Archive (or Request File from Records Office) */}
                        {req.status === 'Processing' && !req.verified && (
                          <>
                            <button 
                              className="btn-status-action"
                              style={{
                                background: '#ecfdf5',
                                color: '#0e8345',
                                border: '1px solid #86efac',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontWeight: 600,
                                whiteSpace: 'nowrap'
                              }}
                              onClick={() => {
                                setVerifyingRequest(req);
                                setSelectedVerifyDocId(req.verifiedDocumentId || null);
                              }}
                              title="Verify requester records against Registrar archived records"
                            >
                              <ShieldCheck size={14} color="#0e8345" />
                              <span>Verify Archive</span>
                            </button>
                            {!req.requestedFromRecords && onRequestFromRecords && (
                              <button
                                className="btn-status-action"
                                style={{
                                  background: '#fffbeb',
                                  color: '#b45309',
                                  border: '1px solid #fde68a',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontWeight: 600,
                                  whiteSpace: 'nowrap'
                                }}
                                onClick={() => {
                                  setRequestingFileReq(req);
                                  setRequestFileNote(`Need archived copy for ${req.studentName} (${req.documentType})`);
                                }}
                                title="Request missing file from Records Management Office"
                              >
                                Request File
                              </button>
                            )}
                          </>
                        )}

                        {req.status === 'Processing' && req.verified && (
                          <button 
                            className="btn-status-action btn-ready"
                            onClick={() => {
                              onUpdateRequestStatus(req.id, 'Ready for Release');
                              showToast(`Request ${req.id} marked as Ready for Release.`);
                            }}
                            title="Mark as Ready for Release"
                          >
                            Mark Ready
                          </button>
                        )}

                        {/* Step 3: Ready for Release -> Release to Requester */}
                        {req.status === 'Ready for Release' && (
                          <button 
                            className="btn-status-action btn-release"
                            onClick={() => {
                              onUpdateRequestStatus(req.id, 'Released');
                              showToast(`Document ${req.id} released to requester.`);
                            }}
                            title="Confirm Document Handed Over to Requester"
                          >
                            Release
                          </button>
                        )}

                        {/* Open Linked Document Directly (only once approved by Records Office) */}
                        {req.verified && req.verifiedDocumentId && onSelectDocument && (() => {
                          const linkedDoc = documents.find((d) => d.id === req.verifiedDocumentId);
                          if (!linkedDoc) return null;
                          return (
                            <button
                              className="btn-status-action"
                              style={{
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #bfdbfe',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontWeight: 600,
                                whiteSpace: 'nowrap'
                              }}
                              onClick={() => onSelectDocument(linkedDoc)}
                              title={`Open ${linkedDoc.title}`}
                            >
                              <FileText size={13} /> View Doc
                            </button>
                          );
                        })()}

                        {/* View Verification Link (shown once verified) */}
                        {req.verified && (
                          <button 
                            className="btn-status-action"
                            style={{
                              background: '#f0fdf4',
                              color: '#15803d',
                              border: '1px solid #86efac',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontWeight: 600
                            }}
                            onClick={() => {
                              setVerifyingRequest(req);
                              setSelectedVerifyDocId(req.verifiedDocumentId || null);
                            }}
                            title="View linked repository verification"
                          >
                            <ShieldCheck size={14} color="#16a34a" />
                            <span>Verification</span>
                          </button>
                        )}

                        <button 
                          className="btn-status-action btn-slip"
                          onClick={() => setSelectedRequestForSlip(req)}
                          title="View Official Release Slip"
                        >
                          <Printer size={14} /> Slip
                        </button>
                        {req.status !== 'Released' && (
                          <>
                            <button
                              className="btn-status-action"
                              style={{ background: '#f8fafc', color: '#0284c7', border: '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              onClick={() => openEditModal(req)}
                              title="Edit Request Details"
                            >
                              <Edit2 size={13} />
                            </button>
                            {onDeleteRequest && (
                              <button
                                className="btn-status-action"
                                style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                onClick={async () => {
                                  await onDeleteRequest(req.id);
                                  showToast(`Deleted request ${req.id}.`);
                                }}
                                title="Delete Request"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Log New Student Request */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h3 className="modal-title">{editingRequest ? `Edit Request (${editingRequest.id})` : 'Log Document Request'}</h3>
              <button 
                className="modal-close-btn"
                onClick={() => { setIsModalOpen(false); setEditingRequest(null); }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateRequest} className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label className="form-label">Student / Alumni ID *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. 2023-0142" 
                    value={newStudentId}
                    onChange={(e) => setNewStudentId(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Requester Full Name *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Lastname, Firstname M." 
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label className="form-label">Degree Program / College *</label>
                  <select 
                    className="form-select"
                    value={newProgram}
                    onChange={(e) => setNewProgram(e.target.value)}
                  >
                    {(courses.length > 0
                      ? courses.map((c) => c.name)
                      : [
                          'BS Information Technology',
                          'BS Civil Engineering',
                          'BSED Major in English',
                          'BS Hospitality Management',
                          'BS Criminology',
                          'BS Industrial Technology'
                        ]
                    ).map((progName) => (
                      <option key={progName} value={progName}>{progName}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Year Level / Standing</label>
                  <select 
                    className="form-select"
                    value={newYearLevel}
                    onChange={(e) => setNewYearLevel(e.target.value)}
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="Graduated / Alumnus">Graduated / Alumnus</option>
                    <option value="Former Student / Transferee">Former Student / Transferee</option>
                    <option value="Graduate Studies">Graduate Studies</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label">Document Requested *</label>
                <select 
                  className="form-select"
                  value={newDocumentType}
                  onChange={(e) => setNewDocumentType(e.target.value)}
                >
                  <option value="Official Transcript of Records (TOR)">Official Transcript of Records (TOR)</option>
                  <option value="Certificate of Good Moral Character">Certificate of Good Moral Character</option>
                  <option value="Certification of Grades">Certification of Grades</option>
                  <option value="Certificate of Enrollment">Certificate of Enrollment</option>
                  <option value="Honorable Dismissal & Transfer Credential">Honorable Dismissal & Transfer Credential</option>
                  <option value="Diploma / CAV Authentication">Diploma / CAV Authentication</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label">Purpose of Request *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. Employment, Board Exam, Scholarship, Transfer" 
                  value={newPurpose}
                  onChange={(e) => setNewPurpose(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Contact Number</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. 0917-123-4567" 
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Priority</label>
                  <select 
                    className="form-select"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                  >
                    <option value="Standard">Standard (3-5 Working Days)</option>
                    <option value="Urgent">Urgent / Express (1-2 Working Days)</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button 
                  type="button" 
                  className="btn-outline"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Submit & Log Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Official Release Slip */}
      {selectedRequestForSlip && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '520px', background: '#ffffff' }}>
            <div className="modal-header">
              <h3 className="modal-title">CHMSU Document Release Slip</h3>
              <button 
                className="modal-close-btn"
                onClick={() => setSelectedRequestForSlip(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="slip-container" style={{ padding: '24px', border: '1px dashed #cbd5e1', borderRadius: '10px', margin: '16px 24px', background: '#f8fafc' }}>
              <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                <img src="./chmsu_logo.png" alt="Seal" style={{ width: '48px', height: '48px', marginBottom: '6px' }} />
                <h4 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Carlos Hilado Memorial State University</h4>
                <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>Office of the University Registrar • Talisay Campus</p>
                <div style={{ marginTop: '8px', fontSize: '0.82rem', fontWeight: 700, color: '#0e8345' }}>
                  DOCUMENT CLAIM & RELEASE ACKNOWLEDGMENT
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
                <div><strong>Claim No:</strong> {selectedRequestForSlip.id}</div>
                <div><strong>Date Filed:</strong> {selectedRequestForSlip.dateFiled}</div>
                <div><strong>Student ID:</strong> {selectedRequestForSlip.studentId}</div>
                <div><strong>Status:</strong> {selectedRequestForSlip.status}</div>
              </div>

              <div style={{ fontSize: '0.82rem', padding: '12px 0' }}>
                <div style={{ marginBottom: '6px' }}><strong>Student Name:</strong> {selectedRequestForSlip.studentName}</div>
                <div style={{ marginBottom: '6px' }}><strong>Program:</strong> {selectedRequestForSlip.program} ({selectedRequestForSlip.yearLevel})</div>
                <div style={{ marginBottom: '6px' }}><strong>Document:</strong> {selectedRequestForSlip.documentType}</div>
                <div><strong>Purpose:</strong> {selectedRequestForSlip.purpose}</div>
              </div>

              {/* Verification Clearance Badge */}
              {selectedRequestForSlip.verified ? (
                <div style={{
                  margin: '12px 0',
                  padding: '10px 14px',
                  background: '#ecfdf5',
                  border: '1px solid #10b981',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <ShieldCheck size={26} color="#059669" style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: '#065f46', textTransform: 'uppercase' }}>
                      Official Archival Verification Clearance
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#047857' }}>
                      Verified against CHMSU Digital Repository • Eligible for Official Release
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                      Cleared on: {selectedRequestForSlip.verifiedAt || 'Nov 14, 2026'} • Registrar Officer
                      {selectedRequestForSlip.verifiedDocumentRef && (
                        <span> • Ref: <strong style={{ fontFamily: 'monospace' }}>{selectedRequestForSlip.verifiedDocumentRef}</strong></span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{
                  margin: '12px 0',
                  padding: '8px 12px',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  color: '#92400e',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  <AlertCircle size={14} color="#d97706" />
                  <span>Pending archival clearance check by Registrar.</span>
                </div>
              )}

              {/* Barcode representation */}
              <div style={{ textAlign: 'center', margin: '14px 0 6px', padding: '8px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                <div style={{ fontFamily: 'monospace', letterSpacing: '5px', fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                  ||| | ||||| || |||| |||| | |||
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', letterSpacing: '1px' }}>
                  * {selectedRequestForSlip.id} *
                </div>
              </div>

              <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px dashed #cbd5e1', display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b' }}>
                <div>
                  <div style={{ borderBottom: '1px solid #94a3b8', width: '140px', height: '24px' }}></div>
                  <div style={{ marginTop: '4px' }}>Student Signature</div>
                </div>
                <div>
                  <div style={{ borderBottom: '1px solid #94a3b8', width: '140px', height: '24px' }}></div>
                  <div style={{ marginTop: '4px' }}>Registrar Officer</div>
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ padding: '16px 24px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button 
                type="button" 
                className="btn-outline"
                onClick={() => setSelectedRequestForSlip(null)}
              >
                Close
              </button>
              <button 
                type="button" 
                className="btn-primary"
                onClick={() => {
                  window.print();
                  showToast('Sent to university receipt printer.');
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Printer size={15} /> Print Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cross-Office Archival Verification */}
      {verifyingRequest && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '640px', background: '#ffffff' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="pdf-badge" style={{ background: '#ecfdf5', color: '#10b981' }}>
                  <ShieldCheck size={20} />
                </span>
                <div>
                  <h3 className="modal-title">Repository Archival Verification</h3>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Cross-Office Validation • Records Office ⇄ Registrar Pipeline
                  </span>
                </div>
              </div>
              <button 
                className="modal-close-btn"
                onClick={() => setVerifyingRequest(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              {/* Student Target Summary */}
              <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.84rem' }}>
                  <div><strong>Student Name:</strong> {verifyingRequest.studentName}</div>
                  <div><strong>Student ID:</strong> {verifyingRequest.studentId}</div>
                  <div><strong>Degree Program:</strong> {verifyingRequest.program}</div>
                  <div><strong>Requested File:</strong> {verifyingRequest.documentType}</div>
                </div>
              </div>

              {/* Matched Archival Documents (Searchable & Select to Link) */}
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Building2 size={15} color="#0e8345" /> Search & Select Archived Record to Link
                </h4>
                <div style={{ position: 'relative', marginBottom: '10px' }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '30px', height: '36px' }}
                    placeholder="Search all repository files by title, ref no., or department..."
                    value={verifySearchQuery}
                    onChange={(e) => setVerifySearchQuery(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                  {(() => {
                    const q = verifySearchQuery.toLowerCase().trim();
                    const candidates = q
                      ? documents.filter((d) =>
                          d.title.toLowerCase().includes(q) ||
                          (d.referenceNo && d.referenceNo.toLowerCase().includes(q)) ||
                          (d.department && d.department.toLowerCase().includes(q))
                        )
                      : (() => {
                          const matched = documents.filter((d) => {
                            const p = (verifyingRequest.program || '').toLowerCase();
                            const dept = (d.department || '').toLowerCase();
                            const title = (d.title || '').toLowerCase();
                            if (p.includes('engineering') && (dept.includes('engineering') || title.includes('engineering'))) return true;
                            if (p.includes('industrial') && (dept.includes('industrial') || title.includes('trades'))) return true;
                            if ((p.includes('english') || p.includes('education')) && (dept.includes('education') || title.includes('teacher'))) return true;
                            if ((p.includes('hospitality') || p.includes('accountancy')) && (dept.includes('business') || dept.includes('cbma'))) return true;
                            if (dept.includes('registrar') || title.includes('transcript') || title.includes('handbook')) return true;
                            return false;
                          });
                          return matched.length > 0 ? matched : documents;
                        })();
                    const activeDocId = selectedVerifyDocId || candidates[0]?.id || null;
                    return candidates.slice(0, 12).map((doc) => {
                      const isSelected = activeDocId === doc.id;
                      const refNo = doc.referenceNo || `RMO-${doc.year || '2026'}-${String(doc.id).padStart(4, '0')}`;
                      return (
                        <div 
                          key={doc.id}
                          onClick={() => setSelectedVerifyDocId(doc.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '10px 12px',
                            background: isSelected ? '#f0fdf4' : '#ffffff',
                            border: isSelected ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                            borderRadius: '6px',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FileCheck size={18} color={isSelected ? '#059669' : '#94a3b8'} />
                            <div>
                              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1e293b' }}>{doc.title}</div>
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                <span style={{ fontFamily: 'monospace' }}>{refNo}</span> • {doc.department} ({doc.year})
                              </div>
                            </div>
                          </div>
                          <span style={{ fontSize: '0.72rem', background: isSelected ? '#10b981' : '#f1f5f9', color: isSelected ? '#ffffff' : '#475569', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>
                            {isSelected ? 'Selected' : 'Select'}
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Verification Checklist */}
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '14px 16px' }}>
                <h4 style={{ fontSize: '0.84rem', fontWeight: 700, color: '#166534', marginBottom: '8px' }}>
                  Registrar Verification Criteria
                </h4>
                <div style={{ fontSize: '0.8rem', color: '#14532d', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckSquare size={16} color="#15803d" />
                    <span>Degree program & curriculum checklist confirmed in CHMSU archive</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckSquare size={16} color="#15803d" />
                    <span>Grading standards & retention schedule compliant (NAP Standard)</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckSquare size={16} color="#15803d" />
                    <span>No outstanding university liabilities or clearance flags</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', padding: '16px 24px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button 
                type="button" 
                className="btn-outline"
                onClick={() => setVerifyingRequest(null)}
              >
                {verifyingRequest.status === 'Released' ? 'Close' : 'Cancel'}
              </button>
              {verifyingRequest.status !== 'Released' && !verifyingRequest.verified && (
                <button 
                  type="button" 
                  className="btn-primary"
                  onClick={() => {
                    const matched = documents.filter((d) => {
                      const p = (verifyingRequest.program || '').toLowerCase();
                      const dept = (d.department || '').toLowerCase();
                      const title = (d.title || '').toLowerCase();
                      if (p.includes('engineering') && (dept.includes('engineering') || title.includes('engineering'))) return true;
                      if (p.includes('industrial') && (dept.includes('industrial') || title.includes('trades'))) return true;
                      if ((p.includes('english') || p.includes('education')) && (dept.includes('education') || title.includes('teacher'))) return true;
                      if ((p.includes('hospitality') || p.includes('accountancy')) && (dept.includes('business') || dept.includes('cbma'))) return true;
                      if (dept.includes('registrar') || title.includes('transcript') || title.includes('handbook')) return true;
                      return false;
                    });
                    const fallbackDoc = (matched.length > 0 ? matched : documents)[0];
                    const linkedDoc = documents.find((d) => d.id === selectedVerifyDocId) || fallbackDoc;
                    const linkedRef = linkedDoc ? (linkedDoc.referenceNo || `RMO-${linkedDoc.year || '2026'}-${String(linkedDoc.id).padStart(4, '0')}`) : null;
                    const todayLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                    onUpdateRequestStatus(verifyingRequest.id, 'Processing', {
                      verified: true,
                      verifiedAt: todayLabel,
                      verifiedBy: 'Office of the University Registrar',
                      verifiedDocumentId: linkedDoc?.id || null,
                      verifiedDocumentRef: linkedRef
                    });
                    showToast(`Verified against ${linkedRef || 'archive'}! You can now click Mark Ready when prepared for release.`);
                    setVerifyingRequest(null);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <ShieldCheck size={16} /> Confirm Verification
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Request File from Records Office */}
      {requestingFileReq && (
        <div className="modal-backdrop" onClick={() => setRequestingFileReq(null)}>
          <div className="modal-card" style={{ maxWidth: '480px', background: '#ffffff' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Request File from Records Office</h3>
              <button className="modal-close-btn" onClick={() => setRequestingFileReq(null)}>
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onRequestFromRecords(requestingFileReq.id, requestFileNote.trim());
                showToast(`Sent file request for ${requestingFileReq.id} to Records Office!`);
                setRequestingFileReq(null);
                setRequestFileNote('');
              }}
            >
              <div className="modal-body">
                <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '14px', fontSize: '0.84rem' }}>
                  <div><strong>Request ID:</strong> {requestingFileReq.id}</div>
                  <div><strong>Requester:</strong> {requestingFileReq.studentName} ({requestingFileReq.studentId})</div>
                  <div><strong>Document Needed:</strong> {requestingFileReq.documentType}</div>
                </div>
                <div className="form-group">
                  <label className="form-label">Note to Records Management Office (Optional)</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder="Specify what archived file or scanned copy is needed..."
                    value={requestFileNote}
                    onChange={(e) => setRequestFileNote(e.target.value)}
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setRequestingFileReq(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Send to Records Office</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
