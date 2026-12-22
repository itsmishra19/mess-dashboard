import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { QrCode } from './QrCode';
import { MealReminder } from './MealReminder';
import {
  AttendanceResponse,
  MEAL_TIMINGS,
  MEAL_TYPES,
  MealType,
  MenuMeta,
  Student,
  WeeklyMenuRow,
} from '../types';

interface StudentDashboardProps {
  student: Student;
  onLogout: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ student, onLogout }) => {
  const [tab, setTab] = useState<'attendance' | 'menu' | 'feedback'>('attendance');
  const [daysCount, setDaysCount] = useState(15);
  const [attendance, setAttendance] = useState<AttendanceResponse | null>(null);
  const [menu, setMenu] = useState<{ meta: MenuMeta; rows: WeeklyMenuRow[] } | null>(null);
  const [loading, setLoading] = useState(false);

  // Feedback form
  const [fbMeal, setFbMeal] = useState<MealType>('Lunch');
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState('');
  const [fbSuccess, setFbSuccess] = useState<string | null>(null);

  const loadAttendance = async (d = daysCount) => {
    setLoading(true);
    try {
      const data = await api.getAttendance(student.roll_no, d);
      setAttendance(data);
    } finally {
      setLoading(false);
    }
  };

  const loadMenu = async () => {
    const data = await api.getMenu();
    setMenu(data);
  };

  useEffect(() => {
    loadAttendance(daysCount);
    loadMenu();
  }, [student.roll_no, daysCount]);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFbSuccess(null);
    await api.submitFeedback({
      roll_no: student.roll_no,
      student_name: student.name,
      meal_type: fbMeal,
      rating: fbRating,
      comment: fbComment,
    });
    setFbComment('');
    setFbSuccess('Feedback submitted to Mess Vendor!');
  };

  return (
    <div>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>
              Welcome, {student.name} ({student.roll_no})
            </h2>
            <div style={{ fontSize: 13, color: '#4b5563' }}>
              {student.department} • Year {student.year} •{' '}
              <span className={`badge ${student.is_hostelite ? 'green' : 'blue'}`}>
                {student.is_hostelite ? `Hostelite (${student.hostel_block || 'Hostel'})` : 'Non-Hostelite (UPI)'}
              </span>
            </div>
          </div>
          <button type="button" onClick={onLogout}>
            Logout
          </button>
        </div>

        <div className="tabs" style={{ marginTop: 14, marginBottom: 0 }}>
          <button
            type="button"
            className={`tab-btn ${tab === 'attendance' ? 'active' : ''}`}
            onClick={() => {
              setTab('attendance');
              loadAttendance(daysCount);
            }}
          >
            My Mess Attendance
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'menu' ? 'active' : ''}`}
            onClick={() => {
              setTab('menu');
              loadMenu();
            }}
          >
            Monthly Mess Menu
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'feedback' ? 'active' : ''}`}
            onClick={() => setTab('feedback')}
          >
            Rate a Meal
          </button>
        </div>
      </div>

      <MealReminder />
      <details className="card">
        <summary>My kiosk QR code</summary>
        <div className="qr-center">
          <QrCode value={student.roll_no} label="Student roll number QR code" />
          <p>Scan at the kiosk to enter {student.roll_no}.</p>
        </div>
      </details>
      {tab === 'attendance' && (
        <div>
          {attendance && (
            <div className="grid-4">
              <div className="stat-box">
                <div className="stat-label">Period</div>
                <div className="stat-value">Last {attendance.summary.totalDays} Days</div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Days Present</div>
                <div className="stat-value" style={{ color: '#16a34a' }}>
                  {attendance.summary.daysPresent}
                </div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Days Absent</div>
                <div className="stat-value" style={{ color: '#dc2626' }}>
                  {attendance.summary.daysAbsent}
                </div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Total Meals Taken</div>
                <div className="stat-value">{attendance.summary.totalMeals}</div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Daily Attendance Record</h3>
              <div className="row">
                <select
                  value={daysCount}
                  onChange={(e) => setDaysCount(Number(e.target.value))}
                  style={{ width: 'auto' }}
                >
                  <option value={7}>Last 7 Days</option>
                  <option value={15}>Last 15 Days</option>
                  <option value={30}>Last 30 Days</option>
                </select>
                <button type="button" onClick={() => loadAttendance(daysCount)} disabled={loading}>
                  Refresh
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Breakfast</th>
                    <th>Lunch</th>
                    <th>Snacks</th>
                    <th>Dinner</th>
                  </tr>
                </thead>
                <tbody>
                  {attendance?.days.map((d) => (
                    <tr key={d.date}>
                      <td>{d.date}</td>
                      <td>
                        <span className={`badge ${d.present ? 'green' : 'red'}`}>
                          {d.present ? 'Present' : 'Absent'}
                        </span>
                      </td>
                      <td>{d.breakfast ? '✓' : '✗'}</td>
                      <td>{d.lunch ? '✓' : '✗'}</td>
                      <td>{d.snacks ? '✓' : '✗'}</td>
                      <td>{d.dinner ? '✓' : '✗'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'menu' && menu && (
        <div className="card">
          <h3>Monthly Mess Menu — {menu.meta.month_title}</h3>
          {menu.meta.vendor_note && (
            <div className="alert info" style={{ marginBottom: 12, marginTop: 0 }}>
              {menu.meta.vendor_note}
            </div>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Breakfast ({MEAL_TIMINGS.Breakfast})</th>
                  <th>Lunch ({MEAL_TIMINGS.Lunch})</th>
                  <th>Snacks ({MEAL_TIMINGS.Snacks})</th>
                  <th>Dinner ({MEAL_TIMINGS.Dinner})</th>
                </tr>
              </thead>
              <tbody>
                {menu.rows.map((r) => (
                  <tr key={r.day_of_week}>
                    <td>
                      <strong>{r.day_of_week}</strong>
                    </td>
                    <td>{r.breakfast}</td>
                    <td>{r.lunch}</td>
                    <td>{r.snacks}</td>
                    <td>{r.dinner}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="card" style={{ maxWidth: 520 }}>
          <h3>Submit Meal Feedback</h3>
          <form onSubmit={handleFeedbackSubmit}>
            <div style={{ marginBottom: 10 }}>
              <label>Meal</label>
              <select value={fbMeal} onChange={(e) => setFbMeal(e.target.value as MealType)}>
                {MEAL_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label>Rating (1 to 5 Stars)</label>
              <select value={fbRating} onChange={(e) => setFbRating(Number(e.target.value))}>
                <option value={5}>5 — Excellent</option>
                <option value={4}>4 — Good</option>
                <option value={3}>3 — Average</option>
                <option value={2}>2 — Below Average</option>
                <option value={1}>1 — Poor</option>
              </select>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label>Comment (optional)</label>
              <textarea
                rows={3}
                value={fbComment}
                onChange={(e) => setFbComment(e.target.value)}
                placeholder="Share feedback about food quality, hygiene, or taste..."
              />
            </div>
            <button type="submit" className="primary">
              Submit Feedback
            </button>
          </form>
          {fbSuccess && <div className="alert success">{fbSuccess}</div>}
        </div>
      )}
    </div>
  );
};
