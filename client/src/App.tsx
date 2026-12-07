import React, { useState } from 'react';
import { AuthUser } from './types';
import { KioskView } from './components/KioskView';
import { LoginView } from './components/LoginView';
import { StudentDashboard } from './components/StudentDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { VendorDashboard } from './components/VendorDashboard';

export const App: React.FC = () => {
  const [view, setView] = useState<'kiosk' | 'dashboard'>('kiosk');
  const [user, setUser] = useState<AuthUser | null>(null);

  const handleLogin = (loggedInUser: AuthUser) => {
    setUser(loggedInUser);
    setView('dashboard');
  };

  const handleLogout = () => {
    setUser(null);
  };

  return (
    <div>
      <header className="topbar">
        <h1>Hostel Mess Management (Prototype)</h1>
        <nav className="nav-buttons">
          <button
            type="button"
            className={`nav-btn ${view === 'kiosk' ? 'active' : ''}`}
            onClick={() => setView('kiosk')}
          >
            Mess Entrance Kiosk
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'dashboard' ? 'active' : ''}`}
            onClick={() => setView('dashboard')}
          >
            {user
              ? user.role === 'student'
                ? `Student (${user.student.roll_no})`
                : user.role === 'admin'
                ? 'College Admin'
                : 'Mess Vendor'
              : 'Login / Dashboards'}
          </button>
        </nav>
      </header>

      <main className="container">
        {view === 'kiosk' && <KioskView />}

        {view === 'dashboard' && !user && <LoginView onLogin={handleLogin} />}

        {view === 'dashboard' && user?.role === 'student' && (
          <StudentDashboard student={user.student} onLogout={handleLogout} />
        )}

        {view === 'dashboard' && user?.role === 'admin' && (
          <AdminDashboard onLogout={handleLogout} />
        )}

        {view === 'dashboard' && user?.role === 'vendor' && (
          <VendorDashboard onLogout={handleLogout} />
        )}
      </main>
    </div>
  );
};

export default App;
