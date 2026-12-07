import React, { useState } from 'react';
import { api } from '../api';
import { AuthUser } from '../types';

interface LoginViewProps {
  onLogin: (user: AuthUser) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [role, setRole] = useState<'student' | 'admin' | 'vendor'>('student');
  const [rollNo, setRollNo] = useState('CS2024001');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const doLogin = async (
    targetRole: 'student' | 'admin' | 'vendor',
    overrideRoll?: string,
    overridePass?: string
  ) => {
    setError(null);
    setLoading(true);
    try {
      const user = await api.login({
        role: targetRole,
        roll_no: targetRole === 'student' ? overrideRoll ?? rollNo : undefined,
        password: targetRole !== 'student' ? overridePass ?? password : undefined,
      });
      onLogin(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: 480, margin: '20px auto' }}>
      <h2>Login to Dashboard</h2>
      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${role === 'student' ? 'active' : ''}`}
          onClick={() => {
            setRole('student');
            setError(null);
          }}
        >
          Student
        </button>
        <button
          type="button"
          className={`tab-btn ${role === 'admin' ? 'active' : ''}`}
          onClick={() => {
            setRole('admin');
            setPassword('admin123');
            setError(null);
          }}
        >
          College Admin
        </button>
        <button
          type="button"
          className={`tab-btn ${role === 'vendor' ? 'active' : ''}`}
          onClick={() => {
            setRole('vendor');
            setPassword('vendor123');
            setError(null);
          }}
        >
          Mess Vendor
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          doLogin(role);
        }}
      >
        {role === 'student' ? (
          <div>
            <label htmlFor="login-roll">Student Roll Number</label>
            <input
              id="login-roll"
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="e.g. CS2024001"
            />
            <div className="row" style={{ marginTop: 10 }}>
              <button type="submit" className="primary" disabled={loading}>
                {loading ? 'Logging in...' : 'Login as Student'}
              </button>
            </div>
            <div style={{ marginTop: 14, fontSize: 13 }}>
              <div style={{ color: '#6b7280', marginBottom: 6 }}>One-click Demo Students:</div>
              <div className="row">
                <button
                  type="button"
                  className="small"
                  onClick={() => doLogin('student', 'CS2024001')}
                >
                  Aarav (Hostelite - CS2024001)
                </button>
                <button
                  type="button"
                  className="small"
                  onClick={() => doLogin('student', 'CS2024101')}
                >
                  Devika (Non-Hostelite - CS2024101)
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="login-pass">
              {role === 'admin' ? 'Admin Password (demo: admin123)' : 'Vendor Password (demo: vendor123)'}
            </label>
            <input
              id="login-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={role === 'admin' ? 'admin123' : 'vendor123'}
            />
            <div className="row" style={{ marginTop: 10 }}>
              <button type="submit" className="primary" disabled={loading}>
                {loading ? 'Logging in...' : `Login as ${role === 'admin' ? 'College Admin' : 'Mess Vendor'}`}
              </button>
              <button
                type="button"
                className="small"
                onClick={() => doLogin(role, undefined, role === 'admin' ? 'admin123' : 'vendor123')}
              >
                One-Click Demo Login
              </button>
            </div>
          </div>
        )}
      </form>

      {error && <div className="alert error">{error}</div>}
    </div>
  );
};
