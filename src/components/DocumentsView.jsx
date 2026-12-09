import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { getAuthFileUrl } from '../services/api';
import {
  FileCode2,
  Eye,
  Download,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Share2,
  Building2,
  RotateCcw,
  FileSpreadsheet,
  Printer,
  X,
  ShieldCheck,
  CheckCircle2,
  Edit2,
  Search,
  ArrowUpDown,
  Lock,
  Unlock,
  PauseCircle
} from 'lucide-react';
import { chmsuTalisayDepartments } from '../data/mockData';

function getDeptShortCode(deptName, deptList) {
  if (!deptName) return 'RMO';
  const match = deptList.find((d) => d.name === deptName);
  if (match?.code) return match.code;
  const paren = deptName.match(/\(([^)]+)\)/);
  if (paren) return paren[1];
  return deptName.split(' ').filter(w => w.length > 2).map(w => w[0]).join('').slice(0, 4).toUpperCase() || 'RMO';
}

export default function DocumentsView({
  currentUser,
  documents = [],
  departments = [],
  categories = [],
  initialCategoryFilter = 'All',
  initialDepartmentFilter = 'All',
  onNavigate,
  onSelectDocument,
  onUpdateDocument,
  onDeleteDocument,
  onToggleLock,
  onToggleHold,
  showToast
}) {
  const isRegistrar = currentUser?.role === 'Registrar';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategoryFilter || 'All');
  const [selectedDepartment, setSelectedDepartment] = useState(initialDepartmentFilter || 'All');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedYear, setSelectedYear] = useState('All');
  const [sortKey, setSortKey] = useState('id');
  const [sortDir, setSortDir] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [isTransmittalOpen, setIsTransmittalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Policies');
  const [editDepartment, setEditDepartment] = useState('');
  const [editType, setEditType] = useState('PDF');
  const [editYear, setEditYear] = useState('2026');
  const [editDescription, setEditDescription] = useState('');
  const [editRetention, setEditRetention] = useState('5-Year Administrative');

  useEffect(() => {
    if (initialCategoryFilter) {
      setSelectedCategory(initialCategoryFilter);
      setCurrentPage(1);
    }
  }, [initialCategoryFilter]);

  useEffect(() => {
    if (initialDepartmentFilter) {
      setSelectedDepartment(initialDepartmentFilter);
      setCurrentPage(1);
    }
  }, [initialDepartmentFilter]);

  const deptList = departments.length > 0 ? departments : chmsuTalisayDepartments;
  const availableYears = [...new Set(documents.map((d) => d.year).filter(Boolean))].sort().reverse();
  const categoryOptions = categories.length > 0 ? categories.map(c => c.name) : ['Travel Orders', 'Policies', 'Memo', 'Manuals'];

  const openEditDocModal = (doc) => {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditCategory(doc.category);
    setEditDepartment(doc.department || 'Records Management Office');
    setEditType(doc.type || 'PDF');
    setEditYear(doc.year || '2026');
    setEditDescription(doc.description || '');
    setEditRetention(doc.retentionStatus || '5-Year Administrative');
    setActiveMenuId(null);
  };

  const handleSaveEditDoc = async (e) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      showToast('Document title is required.');
      return;
    }
    if (onUpdateDocument && editingDoc) {
      const res = await onUpdateDocument(editingDoc.id, {
        title: editTitle.trim(),
        category: editCategory,
        department: editDepartment,
        type: editType,
        year: editYear,
        description: editDescription.trim(),
        retentionStatus: editRetention
      });
      if (res && res.ok === false) {
        showToast(res.message || 'Could not update document.');
      } else {
        showToast(`Updated "${editTitle.trim()}" in SQLite database.`);
      }
    }
    setEditingDoc(null);
  };

  const getBadgeClass = (category) => {
    switch (category?.toLowerCase()) {
      case 'reports': return 'badge-reports';
      case 'policies': return 'badge-policies';
      case 'manuals': return 'badge-manuals';
      case 'forms': return 'badge-forms';
      case 'plans': return 'badge-plans';
      default: return 'badge-others';
    }
  };

  const getDocIconColor = (category) => {
    switch (category?.toLowerCase()) {
      case 'reports': return '#0284c7';
      case 'policies': return '#0e8345';
      case 'manuals': return '#8b5cf6';
      case 'forms': return '#f43f5e';
      case 'plans': return '#d97706';
      default: return '#64748b';
    }
  };

  // Filter & Sort documents
  const filteredDocs = documents.filter((doc) => {
    if (selectedCategory !== 'All' && doc.category !== selectedCategory) return false;
    if (selectedDepartment !== 'All' && doc.department !== selectedDepartment) return false;
    if (selectedType !== 'All' && doc.type !== selectedType) return false;
    if (selectedYear !== 'All' && doc.year !== selectedYear) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const hit =
        doc.title.toLowerCase().includes(q) ||
        (doc.referenceNo && doc.referenceNo.toLowerCase().includes(q)) ||
        (doc.description && doc.description.toLowerCase().includes(q)) ||
        (doc.documentOwner && doc.documentOwner.toLowerCase().includes(q)) ||
        (doc.uploadedBy && doc.uploadedBy.toLowerCase().includes(q)) ||
        (doc.extractedText && doc.extractedText.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });

  const sortedDocs = [...filteredDocs].sort((a, b) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const aRef = (a.referenceNo || '').toLowerCase();
      const bRef = (b.referenceNo || '').toLowerCase();
      const aScore = aRef === q ? 2 : aRef.includes(q) ? 1 : 0;
      const bScore = bRef === q ? 2 : bRef.includes(q) ? 1 : 0;
      if (aScore !== bScore) return bScore - aScore;
    }
    const dir = sortDir === 'asc' ? 1 : -1;
    if (sortKey === 'title') return a.title.localeCompare(b.title) * dir;
    if (sortKey === 'size') return ((a.sizeBytes || 0) - (b.sizeBytes || 0)) * dir;
    if (sortKey === 'date') return (new Date(a.dateUploaded) - new Date(b.dateUploaded)) * dir;
    return (a.id - b.id) * dir;
  });

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(sortedDocs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedDocs = sortedDocs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
  };

  const toggleSelectAll = () => {
    const pageIds = pagedDocs.map((d) => d.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    else setSelectedIds((prev) => [...new Set([...prev, ...pageIds])]);
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownload = (e, doc) => {
    e.stopPropagation();
    if (doc.hasFile) {
      window.open(getAuthFileUrl(doc.id, true), '_blank');
      showToast(`Downloading "${doc.title}"...`);
    } else {
      onSelectDocument(doc);
      showToast(`Opened official repository copy for "${doc.title}".`);
    }
  };

  const handleShare = (e, doc) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(window.location.href);
    showToast(`Repository link copied for "${doc.title}"!`);
    setActiveMenuId(null);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedDepartment('All');
    setSelectedType('All');
    setSelectedYear('All');
    setCurrentPage(1);
  };

  const handleExportCSV = (onlySelected = false) => {
    const source = onlySelected && selectedIds.length > 0
      ? sortedDocs.filter((d) => selectedIds.includes(d.id))
      : sortedDocs;
    const rows = source.map((d) => ({
      'Control No.': d.referenceNo || `RMO-${d.year || '2026'}-${String(d.id).padStart(4, '0')}`,
      'Document Title': d.title,
      'Category': d.category,
      'Intended Office': d.department || 'Records Management Office',
      'File Type': d.type,
      'Date Uploaded': d.dateUploaded,
      'Size': d.size,
      'Document Owner': d.documentOwner || '',
      'Uploaded By': d.uploadedBy || 'Records Officer',
      'NAP Retention': d.retentionStatus || (d.category === 'Policies' ? 'Permanent Archival' : '5-Year Administrative'),
      'Confidentiality': d.confidentiality || 'Internal'
    }));

    const headers = [
      'Control No.',
      'Document Title',
      'Category',
      'Intended Office',
      'File Type',
      'Date Uploaded',
      'Size',
      'Document Owner',
      'Uploaded By',
      'NAP Retention',
      'Confidentiality'
    ];
    const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
    worksheet['!cols'] = headers.map((header) => {
      const maxCellLen = rows.reduce((max, row) => Math.max(max, String(row[header] ?? '').length), header.length);
      return { wch: Math.min(Math.max(maxCellLen + 4, 12), 70) };
    });
    if (rows.length > 0) {
      worksheet['!autofilter'] = {
        ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: headers.length - 1 } })
      };
    }
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Records Inventory');
    XLSX.writeFile(workbook, `chmsu_records_inventory_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast(`Exported ${source.length} record(s) to Excel (.xlsx)!`);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'All' ||
    selectedDepartment !== 'All' ||
    selectedType !== 'All' ||
    selectedYear !== 'All';

  return (
    <div className="page-content">
      <div className="page-header">
        <h2 className="page-title">{isRegistrar ? 'Archived Records' : 'Repository Files'}</h2>
        <p className="page-subtitle">
          {isRegistrar
            ? 'Browse, inspect, and retrieve official CHMSU Talisay archives for verification'
            : 'Browse, filter, and retrieve official CHMSU Talisay records'}
        </p>
      </div>

      {/* Filters & Export Action Bar */}
      <div className="filters-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div className="filter-selects" style={{ flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: '250px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '30px', width: '100%', height: '38px' }}
              placeholder="Search Control No., title, or uploader..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            />
          </div>

          <select
            className="filter-select"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="All">All Categories</option>
            {categoryOptions.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Office Filter */}
          <select
            className="filter-select"
            value={selectedDepartment}
            onChange={(e) => {
              setSelectedDepartment(e.target.value);
              setCurrentPage(1);
            }}
            style={{ minWidth: '200px' }}
          >
            <option value="All">All Offices</option>
            {deptList
              .filter(d => d.type !== 'Academic')
              .map(d => (
                <option key={d.code || d.id} value={d.name}>{d.name}</option>
              ))}
          </select>

          <select
            className="filter-select"
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="All">All Types</option>
            <option value="PDF">PDF</option>
            <option value="DOCX">DOCX</option>
            <option value="XLSX">XLSX</option>
          </select>

          <select
            className="filter-select"
            value={selectedYear}
            onChange={(e) => {
              setSelectedYear(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="All">All Years</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                background: '#f1f5f9',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                fontSize: '0.8rem',
                color: '#475569',
                cursor: 'pointer',
                fontWeight: 600
              }}
              title="Reset all filters"
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}
        </div>

        {/* Archival Export & Transmittal Sheet Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {selectedIds.length > 0 && (
            <button
              className="btn-outline"
              onClick={() => handleExportCSV(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '38px', fontSize: '0.82rem', padding: '0 12px', borderColor: '#0e8345', color: '#0e8345' }}
              title="Export selected records to CSV"
            >
              <Download size={14} />
              <span>Export Selected ({selectedIds.length})</span>
            </button>
          )}
          {!isRegistrar && (
            <button
              className="btn-outline"
              onClick={() => setIsTransmittalOpen(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '38px', fontSize: '0.82rem', padding: '0 14px' }}
              title="Generate Official CHMSU Transmittal Sheet"
            >
              <FileSpreadsheet size={15} color="#0e8345" />
              <span>Transmittal Sheet</span>
            </button>
          )}
          <button
            className="btn-outline"
            onClick={() => handleExportCSV(false)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '38px', fontSize: '0.82rem', padding: '0 12px' }}
            title="Export filtered records directly to an Excel (.xlsx) workbook"
          >
            <FileSpreadsheet size={15} color="#0e8345" />
            <span>Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Documents Table */}
      <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '36px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={pagedDocs.length > 0 && pagedDocs.every((d) => selectedIds.includes(d.id))}
                    onChange={toggleSelectAll}
                    aria-label="Select all on page"
                  />
                </th>
                <th>Control No.</th>
                <th onClick={() => toggleSort('title')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Title <ArrowUpDown size={13} color="#94a3b8" />
                  </span>
                </th>
                <th>Category</th>
                <th>Office</th>
                <th>NAP Retention</th>
                <th onClick={() => toggleSort('date')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Date <ArrowUpDown size={13} color="#94a3b8" />
                  </span>
                </th>
                <th onClick={() => toggleSort('size')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Size <ArrowUpDown size={13} color="#94a3b8" />
                  </span>
                </th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedDocs.map((doc) => {
                const deptCode = getDeptShortCode(doc.department, deptList);
                const retention = doc.retentionStatus || '5-Year Administrative';
                return (
                  <tr key={doc.id}>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(doc.id)}
                        onChange={() => toggleSelectOne(doc.id)}
                        aria-label={`Select ${doc.title}`}
                      />
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#475569', whiteSpace: 'nowrap' }}>
                      {doc.referenceNo || `RMO-${doc.year || '2026'}-${String(doc.id).padStart(4, '0')}`}
                    </td>
                    <td>
                      <div
                        className="doc-title-cell"
                        style={{ cursor: 'pointer' }}
                        onClick={() => onSelectDocument(doc)}
                      >
                        <span
                          className="pdf-badge"
                          style={{
                            backgroundColor: `${getDocIconColor(doc.category)}15`,
                            color: getDocIconColor(doc.category)
                          }}
                        >
                          <FileCode2 size={16} />
                        </span>
                        <span>{doc.title}</span>
                        {doc.isLocked && (
                          <span title="Locked Official Record" style={{ display: 'inline-flex', color: '#1d4ed8', marginLeft: '4px' }}>
                            <Lock size={13} />
                          </span>
                        )}
                        {doc.onHold && (
                          <span title={`Retention Hold: ${doc.holdReason || 'Audit'}`} style={{ display: 'inline-flex', color: '#b45309', marginLeft: '4px' }}>
                            <PauseCircle size={13} />
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${getBadgeClass(doc.category)}`}>
                        {doc.category}
                      </span>
                    </td>
                    <td>
                      <span
                        className="dept-pill"
                        title={doc.department || 'Records Management Office'}
                        onClick={() => setSelectedDepartment(doc.department || 'All')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontSize: '0.76rem',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          background: '#f1f5f9',
                          color: '#1e293b',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid #e2e8f0',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <Building2 size={12} color="#0e8345" style={{ flexShrink: 0 }} />
                        <span>{deptCode}</span>
                      </span>
                    </td>
                    <td>
                      <span className="badge" style={{
                        fontSize: '0.72rem',
                        whiteSpace: 'nowrap',
                        background: retention === 'Permanent Archival' ? '#ecfdf5' : retention === '10-Year Fiscal' ? '#fef3c7' : '#f1f5f9',
                        color: retention === 'Permanent Archival' ? '#047857' : retention === '10-Year Fiscal' ? '#92400e' : '#334155'
                      }}>
                        {retention}
                      </span>
                    </td>
                    <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{doc.dateUploaded}</td>
                    <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{doc.size}</td>
                    <td>
                      <div className="table-actions" style={{ justifyContent: 'center', position: 'relative' }}>
                        <button
                          className="action-icon-btn"
                          title="View Document"
                          onClick={() => onSelectDocument(doc)}
                        >
                          <Eye size={17} />
                        </button>
                        <button
                          className="action-icon-btn"
                          title="Download PDF"
                          onClick={(e) => handleDownload(e, doc)}
                        >
                          <Download size={17} />
                        </button>
                        <div style={{ position: 'relative' }}>
                          <button
                            className="action-icon-btn"
                            title="More options"
                            onClick={() => setActiveMenuId(activeMenuId === doc.id ? null : doc.id)}
                          >
                            <MoreVertical size={17} />
                          </button>
                          {activeMenuId === doc.id && (
                            <div style={{
                              position: 'absolute',
                              right: 0,
                              top: '30px',
                              background: '#ffffff',
                              borderRadius: '8px',
                              border: '1px solid #e2e8f0',
                              boxShadow: '0 8px 20px rgba(0,0,0,0.1)',
                              padding: '4px',
                              zIndex: 20,
                              minWidth: '130px'
                            }}>
                              <button
                                onClick={(e) => handleShare(e, doc)}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  width: '100%',
                                  padding: '8px 10px',
                                  border: 'none',
                                  background: 'transparent',
                                  fontSize: '0.8rem',
                                  color: '#1e293b',
                                  cursor: 'pointer',
                                  borderRadius: '4px'
                                }}
                              >
                                <Share2 size={14} /> Share Link
                              </button>
                              {!isRegistrar && (
                                <>
                                  <button
                                    onClick={() => openEditDocModal(doc)}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      width: '100%',
                                      padding: '8px 10px',
                                      border: 'none',
                                      background: 'transparent',
                                      fontSize: '0.8rem',
                                      color: doc.isLocked ? '#94a3b8' : '#0e8345',
                                      cursor: 'pointer',
                                      borderRadius: '4px'
                                    }}
                                  >
                                    <Edit2 size={14} /> Edit Record
                                  </button>
                                  {onToggleLock && (
                                    <button
                                      onClick={async () => {
                                        await onToggleLock(doc.id, !doc.isLocked);
                                        setActiveMenuId(null);
                                        showToast(doc.isLocked ? 'Record unlocked.' : 'Record locked as official archive.');
                                      }}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        width: '100%',
                                        padding: '8px 10px',
                                        border: 'none',
                                        background: 'transparent',
                                        fontSize: '0.8rem',
                                        color: '#1d4ed8',
                                        cursor: 'pointer',
                                        borderRadius: '4px'
                                      }}
                                    >
                                      {doc.isLocked ? <Unlock size={14} /> : <Lock size={14} />}
                                      {doc.isLocked ? 'Unlock Record' : 'Lock Record'}
                                    </button>
                                  )}
                                  {onToggleHold && (
                                    <button
                                      onClick={async () => {
                                        setActiveMenuId(null);
                                        if (doc.onHold) {
                                          await onToggleHold(doc.id, false, '');
                                          showToast('Retention hold released.');
                                        } else {
                                          const reason = window.prompt('Reason for Retention Hold:', 'AACCUP Accreditation');
                                          if (reason !== null) {
                                            await onToggleHold(doc.id, true, reason.trim() || 'Institutional Audit');
                                            showToast('Retention hold placed.');
                                          }
                                        }
                                      }}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        width: '100%',
                                        padding: '8px 10px',
                                        border: 'none',
                                        background: 'transparent',
                                        fontSize: '0.8rem',
                                        color: '#b45309',
                                        cursor: 'pointer',
                                        borderRadius: '4px'
                                      }}
                                    >
                                      <PauseCircle size={14} />
                                      {doc.onHold ? 'Release Hold' : 'Place Hold'}
                                    </button>
                                  )}
                                </>
                              )}
                              {!isRegistrar && (
                                <button
                                  onClick={async () => {
                                    const res = await onDeleteDocument(doc.id);
                                    setActiveMenuId(null);
                                    if (res && res.ok === false) {
                                      showToast(res.message || 'Cannot delete this record.');
                                    } else {
                                      showToast(`Deleted "${doc.title}"`);
                                    }
                                  }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    width: '100%',
                                    padding: '8px 10px',
                                    border: 'none',
                                    background: 'transparent',
                                    fontSize: '0.8rem',
                                    color: '#ef4444',
                                    cursor: 'pointer',
                                    borderRadius: '4px'
                                  }}
                                >
                                  <Trash2 size={14} /> Delete
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Real Pagination Bar */}
        <div className="pagination-container" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Showing {sortedDocs.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sortedDocs.length)} of {sortedDocs.length} {sortedDocs.length === 1 ? 'record' : 'records'}
            {selectedDepartment !== 'All' && (
              <span style={{ marginLeft: '6px', color: '#0e8345', fontWeight: 600 }}>
                • {selectedDepartment}
              </span>
            )}
          </div>

          <div className="pagination-controls">
            <button
              className="page-btn"
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
              disabled={safePage === 1}
            >
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                className={`page-btn ${safePage === pageNum ? 'active' : ''}`}
                onClick={() => setCurrentPage(pageNum)}
              >
                {pageNum}
              </button>
            ))}
            <button
              className="page-btn"
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage === totalPages}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Official CHMSU Transmittal Sheet */}
      {isTransmittalOpen && (
        <div className="modal-backdrop" onClick={() => setIsTransmittalOpen(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: '820px', width: '95%', maxHeight: '90vh', overflowY: 'auto', background: '#ffffff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ borderBottom: '1px solid #e2e8f0', padding: '16px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="pdf-badge" style={{ background: '#ecfdf5', color: '#0e8345', padding: '6px' }}>
                  <FileSpreadsheet size={20} />
                </span>
                <div>
                  <h3 className="modal-title">Official Records Transmittal Sheet</h3>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Republic Act 9470 (National Archives of the Philippines) Compliance
                  </span>
                </div>
              </div>
              <button
                className="action-icon-btn"
                onClick={() => setIsTransmittalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '24px' }}>
              {/* Official CHMSU Letterhead */}
              <div style={{ textAlign: 'center', borderBottom: '2px solid #0f382c', paddingBottom: '16px', marginBottom: '20px' }}>
                <img
                  src="./chmsu_logo.png"
                  alt="Seal"
                  style={{ width: '56px', height: '56px', margin: '0 auto 8px' }}
                />
                <div style={{ fontSize: '0.78rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Republic of the Philippines
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f382c', letterSpacing: '0.5px' }}>
                  CARLOS HILADO MEMORIAL STATE UNIVERSITY
                </div>
                <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                  Talisay Main Campus • Talisay City, Negros Occidental 6115
                </div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0e8345', marginTop: '6px' }}>
                  RECORDS MANAGEMENT OFFICE • CENTRAL REPOSITORY
                </div>
                <div style={{
                  marginTop: '10px',
                  display: 'inline-block',
                  background: '#f1f5f9',
                  color: '#0f172a',
                  padding: '4px 16px',
                  borderRadius: '20px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  letterSpacing: '0.5px'
                }}>
                  OFFICIAL ARCHIVAL RECORDS TRANSMITTAL & INVENTORY
                </div>
              </div>

              {/* Transmittal Metadata */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                background: '#f8fafc',
                padding: '14px 18px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                fontSize: '0.82rem',
                marginBottom: '20px'
              }}>
                <div><strong>Transmittal Ref:</strong> CHMSU-RMO-TR-2026-088</div>
                <div><strong>Custodian Office:</strong> Records Management Office</div>
                <div><strong>Scope / College:</strong> {selectedDepartment !== 'All' ? selectedDepartment : 'Consolidated Repository'}</div>
                <div><strong>Date Generated:</strong> {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
                <div><strong>Total Holdings:</strong> {filteredDocs.length} Archival Records</div>
                <div><strong>Classification:</strong> Quality Records (ISO 9001:2015)</div>
              </div>

              {/* Inventory Table */}
              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '20px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', color: '#334155', borderBottom: '1px solid #cbd5e1' }}>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Item #</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Record Title</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Originating Office / College</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Category</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Date Archived</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Retention Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDocs.map((doc, idx) => {
                      const retention = doc.category === 'Policies' ? 'Permanent' : doc.category === 'Plans' ? '10-Yr Fiscal' : '5-Yr Admin';
                      return (
                        <tr key={doc.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: '8px 12px', color: '#64748b' }}>{String(idx + 1).padStart(2, '0')}</td>
                          <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0f172a' }}>{doc.title}</td>
                          <td style={{ padding: '8px 12px', color: '#475569' }}>{doc.department || 'Records Office'}</td>
                          <td style={{ padding: '8px 12px' }}>
                            <span className={`badge ${getBadgeClass(doc.category)}`} style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                              {doc.category}
                            </span>
                          </td>
                          <td style={{ padding: '8px 12px', color: '#64748b' }}>{doc.dateUploaded}</td>
                          <td style={{ padding: '8px 12px' }}>
                            <span style={{
                              fontSize: '0.72rem',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              background: retention === 'Permanent' ? '#ecfdf5' : '#f1f5f9',
                              color: retention === 'Permanent' ? '#065f46' : '#475569',
                              fontWeight: 600
                            }}>
                              {retention}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Official Certification Statement */}
              <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: '1.6', marginBottom: '24px', fontStyle: 'italic', background: '#fafafa', padding: '10px 14px', borderRadius: '6px', borderLeft: '3px solid #0e8345' }}>
                "I hereby certify under official oath that the institutional records enumerated above have been verified, inventoried, and secured in the Carlos Hilado Memorial State University digital repository in accordance with Republic Act No. 9470 and university records retention guidelines."
              </div>

              {/* Signature Block */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginTop: '20px', paddingTop: '10px' }}>
                <div>
                  <div style={{ borderBottom: '1px solid #94a3b8', height: '36px' }}></div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>
                    University Records Management Officer
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Archivist & Repository Custodian
                  </div>
                </div>
                <div>
                  <div style={{ borderBottom: '1px solid #94a3b8', height: '36px' }}></div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>
                    Receiving Dean / Department Head
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Originating College / Unit Verification
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', padding: '16px 24px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setIsTransmittalOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={handleExportCSV}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Download size={15} /> Export CSV
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  window.print();
                  showToast('Sent to university document printer.');
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Printer size={15} /> Print Transmittal Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Document Modal */}
      {editingDoc && (
        <div className="modal-backdrop" onClick={() => setEditingDoc(null)}>
          <div className="modal-card" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Edit Repository Record #{editingDoc.id}</h3>
              <button className="action-icon-btn" onClick={() => setEditingDoc(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEditDoc}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Document Title *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="form-select" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
                      {(categories.length > 0 ? categories.map(c => c.name) : ['Policies', 'Reports', 'Manuals', 'Forms', 'Plans', 'Others']).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Document Type</label>
                    <select className="form-select" value={editType} onChange={(e) => setEditType(e.target.value)}>
                      <option value="PDF">PDF</option>
                      <option value="DOCX">DOCX</option>
                      <option value="XLSX">XLSX</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.6fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Originating Department</label>
                    <select className="form-select" value={editDepartment} onChange={(e) => setEditDepartment(e.target.value)}>
                      {deptList.map((d) => (
                        <option key={d.code} value={d.name}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Year</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editYear}
                      onChange={(e) => setEditYear(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">NAP Retention Status</label>
                  <select className="form-select" value={editRetention} onChange={(e) => setEditRetention(e.target.value)}>
                    <option value="Permanent Archival">Permanent Archival</option>
                    <option value="10-Year Fiscal">10-Year Fiscal</option>
                    <option value="5-Year Administrative">5-Year Administrative</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Description & Scope</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setEditingDoc(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
