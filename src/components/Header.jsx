import React, { useState } from 'react';
import { Menu, Search, Bell, LogOut, ChevronDown, ArrowLeftRight, Database } from 'lucide-react';

export default function Header({
  toggleSidebar,
  onSearch,
  searchQuery,
  setSearchQuery,
  onLogout,
  onSwitchOffice,
  currentUser,
  auditLogs = [],
  onNavigate
}) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const isRegistrar = currentUser?.role === 'Registrar';
  const officeName = isRegistrar ? 'Registrar Office' : 'Records Office';
  const avatarInitials = 'RO';

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      onSearch(searchQuery);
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

        <div className="search-box">
          <Search size={17} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder={
              isRegistrar
                ? "Search student ID, name, or document..."
                : "Search by Control No. (e.g. RMO-2026-0001), title, or office..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
      </div>

      {/* Right: Notifications & Office Account */}
      <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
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
              {onSwitchOffice && (
                <button
                  type="button"
                  onClick={() => {
                    onSwitchOffice(isRegistrar ? 'records' : 'registrar');
                    setShowUserMenu(false);
                  }}
                  className="user-menu-action-btn"
                  style={{ color: '#0e8345', fontWeight: 600 }}
                >
                  <ArrowLeftRight size={15} />
                  <span>Switch to {isRegistrar ? 'Records Office' : 'Registrar Office'}</span>
                </button>
              )}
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
