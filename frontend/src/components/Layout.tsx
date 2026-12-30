import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const initials = (user?.fullName || 'CF')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span className="brand-mark" style={{ width: 32, height: 32 }}>
            <Activity size={18} aria-hidden="true" />
          </span>
          <span className="brand-name">ClinicFlow</span>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ color: 'white', minWidth: 44 }}
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
        >
          {sidebarOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </header>

      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Navigation principale">
        <div className="brand">
          <div className="brand-mark">
            <Activity size={20} aria-hidden="true" />
          </div>
          <div>
            <div className="brand-name">ClinicFlow</div>
            <span className="brand-sub">Gestion Clinique</span>
          </div>
        </div>

        <nav style={{ flex: 1 }}>
          <ul className="nav-list">
            <li>
              <NavLink
                to="/"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <LayoutDashboard size={18} aria-hidden="true" />
                Dashboard
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/patients"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Users size={18} aria-hidden="true" />
                Patients
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/appointments"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <CalendarDays size={18} aria-hidden="true" />
                Rendez-vous
              </NavLink>
            </li>
            {isAdmin && (
              <li>
                <NavLink
                  to="/audit-logs"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <ShieldCheck size={18} aria-hidden="true" />
                  Journal d&apos;audit
                </NavLink>
              </li>
            )}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="user-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.fullName}</div>
              <span className={`role-chip ${user?.role}`}>{user?.role}</span>
            </div>
          </div>

          <button type="button" className="logout-btn" onClick={logout}>
            <LogOut size={16} aria-hidden="true" />
            Déconnexion
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

