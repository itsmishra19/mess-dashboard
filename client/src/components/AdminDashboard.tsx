import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Student } from '../types';
import { MessRecordsPanel } from './MessRecordsPanel';
import { OverviewPanel } from './OverviewPanel';

interface AdminDashboardProps {
  onLogout: () => void;
}

const emptyForm = {
  roll_no: '',
  name: '',
  is_hostelite: 1,
  hostel_block: '',
  department: 'CSE',
  year: 1,
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const [tab, setTab] = useState<'overview' | 'records' | 'students'>('overview');
  const [students, setStudents] = useState<Student[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadStudents = async () => {
    const data = await api.getStudents();
    setStudents(data);
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const handleSubmitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      if (editingId !== null) {
        await api.updateStudent(editingId, form);
        setSuccess(`Updated student ${form.roll_no}`);
      } else {
        await api.createStudent(form);
        setSuccess(`Added student ${form.roll_no}`);
      }
      setForm(emptyForm);
      setEditingId(null);
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save student');
    }
  };

  const handleEdit = (s: Student) => {
    setEditingId(s.id);
    setForm({
      roll_no: s.roll_no,
      name: s.name,
      is_hostelite: s.is_hostelite,
      hostel_block: s.hostel_block,
      department: s.department,
      year: s.year,
    });
    setError(null);
    setSuccess(null);
  };

  const handleDelete = async (s: Student) => {
    if (!window.confirm(`Remove student ${s.name} (${s.roll_no})?`)) return;
    await api.deleteStudent(s.id);
    await loadStudents();
  };

  const filteredStudents = students.filter(
    (s) =>
      s.roll_no.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>College Admin Dashboard</h2>
            <div style={{ fontSize: 13, color: '#4b5563' }}>
              Manage student database records, view mess headcounts, UPI revenue, and entry logs.
            </div>
          </div>
          <button type="button" onClick={onLogout}>
            Logout
          </button>
        </div>

      </div>
      <div className="dashboard-layout">
        <nav className="dashboard-nav" aria-label="Admin dashboard">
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
            Mess Records & Stats
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'students' ? 'active' : ''}`}
            onClick={() => {
              setTab('students');
              loadStudents();
            }}
          >
            Student Database ({students.length})
          </button>
        </nav>
        <div className="dashboard-content">

      {tab === 'overview' && <OverviewPanel />}
      {tab === 'records' && <MessRecordsPanel refreshTrigger={refreshTick} />}

      {tab === 'students' && (
        <div>
          <div className="card">
            <h3>{editingId !== null ? 'Edit Student Record' : 'Add New Student'}</h3>
            <form onSubmit={handleSubmitStudent}>
              <div className="grid-4">
                <div>
                  <label>Roll Number *</label>
                  <input
                    type="text"
                    required
                    value={form.roll_no}
                    onChange={(e) => setForm({ ...form, roll_no: e.target.value })}
                    placeholder="e.g. CS2024010"
                  />
                </div>
                <div>
                  <label>Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Student Name"
                  />
                </div>
                <div>
                  <label>Hostel Status</label>
                  <select
                    value={form.is_hostelite}
                    onChange={(e) => setForm({ ...form, is_hostelite: Number(e.target.value) })}
                  >
                    <option value={1}>Hostelite (Free Mess)</option>
                    <option value={0}>Non-Hostelite (UPI Pay)</option>
                  </select>
                </div>
                <div>
                  <label>Hostel Block / Room</label>
                  <input
                    type="text"
                    value={form.hostel_block}
                    disabled={form.is_hostelite === 0}
                    onChange={(e) => setForm({ ...form, hostel_block: e.target.value })}
                    placeholder={form.is_hostelite ? 'e.g. Block A - 102' : 'N/A'}
                  />
                </div>
              </div>

              <div className="row" style={{ alignItems: 'flex-end' }}>
                <div style={{ width: 140 }}>
                  <label>Department</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  />
                </div>
                <div style={{ width: 100 }}>
                  <label>Year</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                  />
                </div>
                <button type="submit" className="primary">
                  {editingId !== null ? 'Update Student' : 'Add Student'}
                </button>
                {editingId !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm(emptyForm);
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
            {error && <div className="alert error">{error}</div>}
            {success && <div className="alert success">{success}</div>}
          </div>

          <div className="card">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Registered Students ({filteredStudents.length})</h3>
              <input
                type="text"
                style={{ maxWidth: 260 }}
                placeholder="Search by roll no or name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Roll No</th>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Hostel Block</th>
                    <th>Dept / Year</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.roll_no}</strong>
                      </td>
                      <td>{s.name}</td>
                      <td>
                        <span className={`badge ${s.is_hostelite ? 'green' : 'blue'}`}>
                          {s.is_hostelite ? 'Hostelite' : 'Non-Hostelite'}
                        </span>
                      </td>
                      <td>{s.is_hostelite ? s.hostel_block || '—' : '—'}</td>
                      <td>
                        {s.department} (Yr {s.year})
                      </td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          <button type="button" className="small" onClick={() => handleEdit(s)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="small danger"
                            onClick={() => handleDelete(s)}
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
};
