import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, Bell, LogOut, ChevronDown, Database, X, FileText, ClipboardList } from 'lucide-react';

export default function Header({
  toggleSidebar,
  onSearch,
  searchQuery,
  setSearchQuery,
  onLogout,
  currentUser,
  documents = [],
  onSelectDocument,
  auditLogs = [],
  pendingRecordsCount = 0,
  onNavigate
}) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchWrapperRef = useRef(null);

  const isRegistrar = currentUser?.role === 'Registrar';
  const officeName = isRegistrar ? 'Registrar Office' : 'Records Office';
  const avatarInitials = 'RO';

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const trimmedQuery = searchQuery.trim();
  const qLower = trimmedQuery.toLowerCase();
  const quickMatches = qLower
    ? documents
        .filter((doc) =>
          (doc.referenceNo && doc.referenceNo.toLowerCase().includes(qLower)) ||
          doc.title.toLowerCase().includes(qLower) ||
          (doc.department && doc.department.toLowerCase().includes(qLower)) ||
          (doc.documentOwner && doc.documentOwner.toLowerCase().includes(qLower)) ||
          (doc.uploadedBy && doc.uploadedBy.toLowerCase().includes(qLower)) ||
          (doc.category && doc.category.toLowerCase().includes(qLower))
        )
        .sort((a, b) => {
          const aRef = (a.referenceNo || '').toLowerCase();
          const bRef = (b.referenceNo || '').toLowerCase();
          const aScore = aRef === qLower ? 2 : aRef.includes(qLower) ? 1 : 0;
          const bScore = bRef === qLower ? 2 : bRef.includes(qLower) ? 1 : 0;
          return bScore - aScore;
        })
        .slice(0, 6)
    : [];

  const submitSearch = () => {
    if (!trimmedQuery) return;
    setShowSearchDropdown(false);
    onSearch(trimmedQuery);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitSearch();
    } else if (e.key === 'Escape') {
      setShowSearchDropdown(false);
    }
  };

  return (
    <header className="top-header">
      {/* Left: Sidebar Toggle & Search */}
      <div className="header-left">
        <button
          className="toggle-btn"
          onClick={toggleSidebar}
          aria-label="Toggle Sidebar"
          title="Toggle Navigation"
        >
          <Menu size={20} />
        </button>

        <div ref={searchWrapperRef} style={{ position: 'relative', flex: 1, maxWidth: '460px' }}>
          <div className="search-box" style={{ maxWidth: '100%' }}>
            <button
              type="button"
              onClick={submitSearch}
              aria-label="Search"
              title="Search Repository"
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                padding: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                color: '#64748b'
              }}
            >
              <Search size={17} />
            </button>
            <input
              type="text"
              className="search-input"
              style={{ paddingRight: trimmedQuery ? '34px' : '14px' }}
              placeholder={
                isRegistrar
                  ? "Search student ID, name, or document..."
                  : "Search by Control No. (e.g. RMO-2026-0001), title, or office..."
              }
              value={searchQuery}
              onFocus={() => {
                if (trimmedQuery) setShowSearchDropdown(true);
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchDropdown(Boolean(e.target.value.trim()));
              }}
              onKeyDown={handleKeyDown}
            />
            {trimmedQuery && (
              <button
                type="button"
                aria-label="Clear search"
                title="Clear"
                onClick={() => {
                  setSearchQuery('');
                  setShowSearchDropdown(false);
                }}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: '#e2e8f0',
                  border: 'none',
                  borderRadius: '50%',
                  width: '20px',
                  height: '20px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#475569'
                }}
              >
                <X size={12} />
              </button>
            )}
          </div>

          {showSearchDropdown && trimmedQuery && (
            <div
              className="header-dropdown-card"
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                right: 0,
                width: '100%',
                minWidth: '340px',
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                zIndex: 1200,
                overflow: 'hidden'
              }}
            >
              {quickMatches.length === 0 ? (
                <div style={{ padding: '14px 16px', fontSize: '0.84rem', color: '#64748b', textAlign: 'center' }}>
                  No matching documents found for "{trimmedQuery}".
                </div>
              ) : (
                <div>
                  {quickMatches.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        setShowSearchDropdown(false);
                        if (onSelectDocument) onSelectDocument(doc);
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: '#ffffff',
                        border: 'none',
                        borderBottom: '1px solid #f1f5f9',
                        padding: '10px 14px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; }}
                    >
                      <FileText size={16} color="#0e8345" style={{ flexShrink: 0 }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                          {doc.referenceNo && (
                            <span style={{ fontFamily: 'monospace', fontSize: '0.74rem', fontWeight: 700, background: '#f1f5f9', color: '#0f172a', padding: '1px 6px', borderRadius: '4px' }}>
                              {doc.referenceNo}
                            </span>
                          )}
                          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {doc.title}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {doc.category} • {doc.department || 'Records Management Office'}{doc.documentOwner ? ` • Owner: ${doc.documentOwner}` : ''}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={submitSearch}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  background: '#f8fafc',
                  border: 'none',
                  borderTop: '1px solid #e2e8f0',
                  color: '#0e8345',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                View all search results for "{trimmedQuery}" →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Registrar Requests Button, Notifications & Office Account */}
      <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        {!isRegistrar && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('registrar-requests')}
            title="Incoming Registrar Document Requests"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <ClipboardList size={15} color="#0e8345" />
            <span>Registrar Requests</span>
            {pendingRecordsCount > 0 && (
              <span
                style={{
                  background: '#0e8345',
                  color: '#ffffff',
                  borderRadius: '999px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '1px 7px',
                  lineHeight: 1.4
                }}
              >
                {pendingRecordsCount}
              </span>
            )}
          </button>
        )}

        {/* Notifications */}
        <div style={{ position: 'relative' }}>
          <button
            className="bell-btn-modern"
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell size={18} />
            <span className="bell-dot"></span>
          </button>

          {showNotifications && (
            <div className="header-dropdown-card notifications-menu">
              <div className="dropdown-menu-header">
                <h4>Recent Activity</h4>
                {!isRegistrar && onNavigate && (
                  <button
                    type="button"
                    onClick={() => { onNavigate('audit'); setShowNotifications(false); }}
                    style={{ background: 'none', border: 'none', color: '#0e8345', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    View all
                  </button>
                )}
              </div>
              <div className="notifications-list">
                {auditLogs.length === 0 ? (
                  <div className="notification-item">No recent activity logged.</div>
                ) : auditLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="notification-item">
                    <strong>{log.action}:</strong> {log.details}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Office Account Profile (Just Office Name) */}
        <div style={{ position: 'relative' }}>
          <div
            className="user-profile-pill"
            onClick={() => setShowUserMenu(!showUserMenu)}
            title="Office Account Menu"
          >
            <div className="user-avatar-modern">{avatarInitials}</div>
            <span className="office-account-name">{officeName}</span>
            <ChevronDown size={14} className={`profile-chevron ${showUserMenu ? 'rotated' : ''}`} />
          </div>

          {showUserMenu && (
            <div className="header-dropdown-card user-menu-dropdown">
              <div className="user-menu-info-header">
                <div className="user-menu-full-name">{currentUser?.name || officeName}</div>
                <div className="user-menu-email">{currentUser?.email || (isRegistrar ? 'registrar@chmsu.edu.ph' : 'records@chmsu.edu.ph')}</div>
              </div>
              <div className="user-menu-divider" />
              <button
                onClick={onLogout}
                className="user-menu-action-btn logout-danger"
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
