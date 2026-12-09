import React, { useState, useEffect } from 'react';
import { Search, FileCode2, Eye, Download, Building2 } from 'lucide-react';

export default function SearchResultsView({
  query,
  onSearch,
  currentUser,
  studentRequests = [],
  documents = [],
  departments = [],
  onNavigate,
  onSelectDocument,
  showToast
}) {
  const isRegistrar = currentUser?.role === 'Registrar';
  const [searchInput, setSearchInput] = useState(query || '');

  useEffect(() => {
    setSearchInput(query || '');
  }, [query]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedYear, setSelectedYear] = useState('All');

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(searchInput);
    }
  };

  const getBadgeClass = (category) => {
    switch (category?.toLowerCase()) {
      case 'travel orders': return 'badge-reports';
      case 'policies': return 'badge-policies';
      case 'manuals': return 'badge-manuals';
      case 'memo': return 'badge-forms';
      default: return 'badge-others';
    }
  };

  // Filter based on searchInput and dropdowns, prioritizing Control Number matches
  const qLower = searchInput.trim().toLowerCase();
  const matchedDocs = documents
    .filter((doc) => {
      const matchesQuery =
        !qLower ||
        (doc.referenceNo && doc.referenceNo.toLowerCase().includes(qLower)) ||
        doc.title.toLowerCase().includes(qLower) ||
        (doc.description && doc.description.toLowerCase().includes(qLower)) ||
        (doc.department && doc.department.toLowerCase().includes(qLower)) ||
        (doc.documentOwner && doc.documentOwner.toLowerCase().includes(qLower)) ||
        (doc.uploadedBy && doc.uploadedBy.toLowerCase().includes(qLower)) ||
        (doc.extractedText && doc.extractedText.toLowerCase().includes(qLower)) ||
        doc.category.toLowerCase().includes(qLower);

      if (!matchesQuery) return false;
      if (selectedCategory !== 'All' && doc.category !== selectedCategory) return false;
      if (selectedDepartment !== 'All' && doc.department !== selectedDepartment) return false;
      if (selectedType !== 'All' && doc.type !== selectedType) return false;
      if (selectedYear !== 'All' && doc.year !== selectedYear) return false;
      return true;
    })
    .sort((a, b) => {
      if (!qLower) return 0;
      const aRef = (a.referenceNo || '').toLowerCase();
      const bRef = (b.referenceNo || '').toLowerCase();
      const aExact = aRef === qLower ? 2 : aRef.includes(qLower) ? 1 : 0;
      const bExact = bRef === qLower ? 2 : bRef.includes(qLower) ? 1 : 0;
      return bExact - aExact;
    });

  const matchedRequests = isRegistrar
    ? studentRequests.filter((r) => {
      const q = searchInput.toLowerCase().trim();
      if (!q) return false;
      return (
        r.id.toLowerCase().includes(q) ||
        r.studentId.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.program.toLowerCase().includes(q) ||
        r.documentType.toLowerCase().includes(q) ||
        (r.purpose && r.purpose.toLowerCase().includes(q))
      );
    })
    : [];

  return (
    <div className="page-content">
      <div className="page-header">
        <h2 className="page-title">Search & Retrieval</h2>
        <p className="page-subtitle">
          {isRegistrar
            ? 'Search student requests and official CHMSU archival records'
            : 'Instant multi-parameter search by Control No., title, office, and category'}
        </p>
      </div>

      {/* Search Input Bar with Green Button */}
      <form onSubmit={handleSearchSubmit} className="search-results-bar">
        <div className="search-box" style={{ maxWidth: '600px' }}>
          <Search size={17} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search by Control No. (e.g. RMO-2026-0001), title, or office..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary">
          <Search size={16} /> Search Repository
        </button>
      </form>

      {/* Filters row */}
      {isRegistrar && matchedRequests.length > 0 && (
        <div className="card" style={{ padding: '0px', overflow: 'hidden', marginBottom: '20px' }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="card-title">Matching Student Requests ({matchedRequests.length})</h3>
            {onNavigate && (
              <button type="button" className="card-action-link" style={{ background: 'none', border: 'none', cursor: 'pointer' }} onClick={() => onNavigate('requests')}>
                Open Requests Queue →
              </button>
            )}
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Student</th>
                  <th>Document Requested</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {matchedRequests.map((r) => (
                  <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => onNavigate && onNavigate('requests')}>
                    <td><span className="req-id-code">{r.id}</span></td>
                    <td>
                      <div className="student-info-cell">
                        <span className="student-name">{r.studentName}</span>
                        <span className="student-id-sub">ID: {r.studentId} • {r.program}</span>
                      </div>
                    </td>
                    <td>{r.documentType}</td>
                    <td><span className="req-badge badge-processing">{r.status === 'Processing' ? 'In Review' : r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="filters-bar" style={{ justifyContent: 'flex-start', gap: '12px' }}>
        <select
          className="filter-select"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          <option value="All">All Categories</option>
          <option value="Travel Orders">Travel Orders</option>
          <option value="Policies">Policies</option>
          <option value="Memo">Memo</option>
          <option value="Manuals">Manuals</option>
        </select>

        {/* Office Filter */}
        <select
          className="filter-select"
          value={selectedDepartment}
          onChange={(e) => setSelectedDepartment(e.target.value)}
          style={{ minWidth: '220px' }}
        >
          <option value="All">All Offices</option>
          {departments
            .filter(d => d.type !== 'Academic')
            .map(d => (
              <option key={d.id || d.code} value={d.name}>{d.name}</option>
            ))}
        </select>

        <select
          className="filter-select"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        >
          <option value="All">All Document Types</option>
          <option value="PDF">PDF</option>
          <option value="DOCX">DOCX</option>
          <option value="XLSX">XLSX</option>
        </select>

        <select
          className="filter-select"
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
        >
          <option value="All">All Years</option>
          {[...new Set(documents.map((d) => d.year).filter(Boolean))].sort().reverse().map((yr) => (
            <option key={yr} value={yr}>{yr}</option>
          ))}
        </select>
      </div>

      {/* Results Title Count */}
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
          Search Results for "{searchInput || 'all'}"
        </h3>
        <p style={{ fontSize: '0.86rem', color: '#64748b', marginTop: '2px' }}>
          Found {matchedDocs.length} {matchedDocs.length === 1 ? 'record' : 'records'} matching criteria
          {selectedDepartment !== 'All' && (
            <span style={{ color: '#0e8345', fontWeight: 600, marginLeft: '6px' }}>
              • {selectedDepartment}
            </span>
          )}
        </p>
      </div>

      {/* Results List */}
      <div className="search-results-list">
        {matchedDocs.map((doc) => (
          <div key={doc.id} className="search-result-card">
            <div className="search-card-top">
              <div className="search-card-title-group" style={{ flexWrap: 'wrap', gap: '8px' }}>
                <span className="pdf-badge">
                  <FileCode2 size={16} />
                </span>
                {doc.referenceNo && (
                  <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 700, background: '#f1f5f9', color: '#0f172a', padding: '2px 8px', borderRadius: '4px', border: '1px solid #cbd5e1' }}>
                    {doc.referenceNo}
                  </span>
                )}
                <span
                  className="search-card-title"
                  onClick={() => onSelectDocument(doc)}
                >
                  {doc.title}
                </span>
                <span className={`badge ${getBadgeClass(doc.category)}`}>
                  {doc.category}
                </span>
                <span
                  className="dept-pill"
                  title={`Originating Department: ${doc.department || 'Records Office'}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '0.78rem',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: '#f1f5f9',
                    color: '#334155',
                    fontWeight: 500,
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <Building2 size={13} color="#0e8345" />
                  {doc.department || 'Records Office'}
                </span>
                {doc.documentOwner && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      fontSize: '0.78rem',
                      padding: '3px 8px',
                      borderRadius: '6px',
                      background: '#ecfdf5',
                      color: '#047857',
                      fontWeight: 600,
                      border: '1px solid #a7f3d0'
                    }}
                  >
                    Owner: {doc.documentOwner}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <span className="search-card-date">{doc.dateUploaded}</span>
                <div className="table-actions">
                  <button
                    className="action-icon-btn"
                    title="View Document"
                    onClick={() => onSelectDocument(doc)}
                  >
                    <Eye size={17} />
                  </button>
                  <button
                    className="action-icon-btn"
                    title="Download Document"
                    onClick={() => showToast(`Downloading "${doc.title}.pdf"...`)}
                  >
                    <Download size={17} />
                  </button>
                </div>
              </div>
            </div>

            <p className="search-card-desc">
              {doc.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
