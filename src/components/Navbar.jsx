import React from 'react';
import { UserCheck, ShieldCheck, Database, LogOut, Code } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

export default function Navbar({ currentRole, setCurrentRole, isAdminLoggedIn, setIsAdminLoggedIn, onOpenConfigModal }) {
  const handleLogout = () => {
    setIsAdminLoggedIn(false);
    setCurrentRole('tester');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <div className="brand">
          <span className="brand-badge">SI BAPAK</span>
          <div>
            <div className="brand-title">Usability Tester</div>
            <div className="brand-sub">Sistem Aplikasi Posbankum Berdampak</div>
          </div>
        </div>

        <div className="nav-actions">
          {/* Role Switcher Pill */}
          <div className="role-pill">
            <button
              type="button"
              className={`role-btn ${currentRole === 'tester' ? 'active' : ''}`}
              onClick={() => setCurrentRole('tester')}
            >
              <UserCheck size={14} />
              Role Tester
            </button>
            <button
              type="button"
              className={`role-btn ${currentRole === 'admin' ? 'active' : ''}`}
              onClick={() => setCurrentRole('admin')}
            >
              <ShieldCheck size={14} />
              Role Admin {isAdminLoggedIn && '(Logged In)'}
            </button>
          </div>

          {currentRole === 'admin' && isAdminLoggedIn && (
            <button
              type="button"
              className="btn-action danger"
              style={{ padding: '6px 12px', fontSize: '12px' }}
              onClick={handleLogout}
              title="Logout Admin"
            >
              <LogOut size={13} />
              Logout
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
