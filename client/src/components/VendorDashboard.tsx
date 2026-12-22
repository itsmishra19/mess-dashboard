import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { MealFeedback, MenuMeta, WeeklyMenuRow } from '../types';
import { MessRecordsPanel } from './MessRecordsPanel';
import { OverviewPanel } from './OverviewPanel';

interface VendorDashboardProps {
  onLogout: () => void;
}

export const VendorDashboard: React.FC<VendorDashboardProps> = ({ onLogout }) => {
  const [tab, setTab] = useState<'overview' | 'records' | 'menu' | 'feedback'>('overview');
  const [meta, setMeta] = useState<MenuMeta>({ month_title: '', vendor_note: '' });
  const [rows, setRows] = useState<WeeklyMenuRow[]>([]);
  const [feedback, setFeedback] = useState<MealFeedback[]>([]);
  const [menuSaved, setMenuSaved] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadMenu = async () => {
    const data = await api.getMenu();
    setMeta(data.meta);
    setRows(data.rows);
  };

  const loadFeedback = async () => {
    const data = await api.getFeedback();
    setFeedback(data);
  };

  useEffect(() => {
    loadMenu();
    loadFeedback();
  }, []);

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setMenuSaved(false);
    await api.updateMenu({ meta, rows });
    setMenuSaved(true);
    setTimeout(() => setMenuSaved(false), 3000);
  };

  const updateCell = (
    idx: number,
    field: 'breakfast' | 'lunch' | 'snacks' | 'dinner',
    value: string
  ) => {
    const next = [...rows];
    next[idx] = { ...next[idx], [field]: value };
    setRows(next);
  };

  return (
    <div>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Mess Vendor Dashboard</h2>
            <div style={{ fontSize: 13, color: '#4b5563' }}>
              Manage weekly-recurring monthly menu, monitor live meal headcounts, and read student feedback.
            </div>
          </div>
          <button type="button" onClick={onLogout}>
            Logout
          </button>
        </div>

      </div>
      <div className="dashboard-layout">
        <nav className="dashboard-nav" aria-label="Vendor dashboard">
          <button type="button" className={`tab-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            Overview
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'records' ? 'active' : ''}`}
            onClick={() => {
              setTab('records');
              setRefreshTick((t) => t + 1);
            }}
          >
            Headcounts & Records
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'menu' ? 'active' : ''}`}
            onClick={() => {
              setTab('menu');
              loadMenu();
            }}
          >
            Monthly Menu Editor
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'feedback' ? 'active' : ''}`}
            onClick={() => {
              setTab('feedback');
              loadFeedback();
            }}
          >
            Student Feedback ({feedback.length})
          </button>
        </nav>
        <div className="dashboard-content">

      {tab === 'overview' && <OverviewPanel />}
      {tab === 'records' && <MessRecordsPanel refreshTrigger={refreshTick} />}

      {tab === 'menu' && (
        <div className="card">
          <h3>Monthly Menu (Repeats Every Week)</h3>
          <form onSubmit={handleSaveMenu}>
            <div className="row" style={{ marginBottom: 12 }}>
              <div style={{ minWidth: 220 }}>
                <label>Month Title</label>
                <input
                  type="text"
                  value={meta.month_title}
                  onChange={(e) => setMeta({ ...meta, month_title: e.target.value })}
                  placeholder="e.g. December 2026"
                />
              </div>
              <div style={{ flex: 1, minWidth: 260 }}>
                <label>Vendor Note (visible to students)</label>
                <input
                  type="text"
                  value={meta.vendor_note}
                  onChange={(e) => setMeta({ ...meta, vendor_note: e.target.value })}
                  placeholder="Optional note or timings..."
                />
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Breakfast</th>
                    <th>Lunch</th>
                    <th>Snacks</th>
                    <th>Dinner</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => (
                    <tr key={r.day_of_week}>
                      <td>
                        <strong>{r.day_of_week}</strong>
                      </td>
                      <td>
                        <textarea
                          rows={2}
                          value={r.breakfast}
                          onChange={(e) => updateCell(idx, 'breakfast', e.target.value)}
                        />
                      </td>
                      <td>
                        <textarea
                          rows={2}
                          value={r.lunch}
                          onChange={(e) => updateCell(idx, 'lunch', e.target.value)}
                        />
                      </td>
                      <td>
                        <textarea
                          rows={2}
                          value={r.snacks}
                          onChange={(e) => updateCell(idx, 'snacks', e.target.value)}
                        />
                      </td>
                      <td>
                        <textarea
                          rows={2}
                          value={r.dinner}
                          onChange={(e) => updateCell(idx, 'dinner', e.target.value)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="row" style={{ marginTop: 12 }}>
              <button type="submit" className="primary">
                Save Monthly Menu
              </button>
              {menuSaved && (
                <span style={{ color: '#16a34a', fontSize: 13 }}>
                  Monthly menu saved to database!
                </span>
              )}
            </div>
          </form>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Recent Student Meal Feedback</h3>
            <button type="button" onClick={loadFeedback}>
              Refresh
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Meal</th>
                  <th>Student</th>
                  <th>Rating</th>
                  <th>Comment</th>
                </tr>
              </thead>
              <tbody>
                {feedback.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#6b7280' }}>
                      No feedback yet.
                    </td>
                  </tr>
                ) : (
                  feedback.map((f) => (
                    <tr key={f.id}>
                      <td>{f.feedback_date}</td>
                      <td>{f.meal_type}</td>
                      <td>
                        {f.student_name} ({f.roll_no})
                      </td>
                      <td>{'★'.repeat(f.rating) + '☆'.repeat(5 - f.rating)}</td>
                      <td>{f.comment || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
};
