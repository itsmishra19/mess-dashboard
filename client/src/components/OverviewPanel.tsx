import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { MEAL_TYPES, Overview, TodayStats } from '../types';

export function OverviewPanel() {
  const [data, setData] = useState<Overview | null>(null);
  const [stats, setStats] = useState<TodayStats | null>(null);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState('');
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    try {
      const [overview, today] = await Promise.all([api.getOverview(), api.getTodayStats()]);
      setData(overview);
      setStats(today);
      setUpdated(new Date().toLocaleTimeString());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load overview');
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const max = Math.max(1, ...(data?.days.map(d => d.total) ?? []));
  return <section>
    <div className="row overview-heading">
      <div><h2>Mess overview</h2><p className="muted">Daily operations and recent trends</p></div>
      <button onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
    </div>
    {error && <p className="alert error" role="alert">{error}</p>}
    {updated && <p className="muted">Updated {updated} · {stats?.date}</p>}
    {!data && !error && <p>Loading overview…</p>}
    {stats && <div className="grid-4">
      {[
        ['Meals served today', stats.totalEntries],
        ['Hostelite meals', stats.hosteliteCount],
        ['Guest meals', stats.guestCount],
        ['Recorded UPI revenue', '₹' + stats.todayUpiRevenue.toLocaleString('en-IN')],
      ].map(([label, value]) => <div className="stat-box" key={label}><div className="stat-label">{label}</div><div className="stat-value">{value}</div></div>)}
    </div>}
    {data && <>
      <div className="overview-grid">
        <div className="card">
          <h3>Meals served · last 7 days</h3>
          <div className="chart-list">
            {data.days.map(d => <div className="chart-row" key={d.date}>
              <span>{d.date.slice(5)}</span>
              <div className="chart-track"><div className="chart-bar" style={{ width: (d.total / max * 100) + '%' }} /></div>
              <strong>{d.total}</strong>
            </div>)}
          </div>
        </div>
        <div className="card">
          <h3>Today's demand estimate</h3>
          <p className="muted">{data.sampleDays ? 'Average of ' + data.sampleDays + ' previous matching weekdays with records.' : 'No comparable days yet.'}</p>
          {MEAL_TYPES.map(m => <div className="metric-row" key={m}><span>{m}</span><strong>{data.forecast[m] ?? '—'}</strong></div>)}
        </div>
      </div>
      <div className="card">
        <h3>Meal ratings · last 7 days</h3>
        {data.ratings.length ? data.ratings.map(r => <div className="metric-row" key={r.meal_type}>
          <span>{r.meal_type}</span><strong>{r.average.toFixed(1)} / 5 · {r.count} reviews</strong>
        </div>) : <p className="muted">No recent ratings.</p>}
      </div>
      <div className="card">
        <h3>Recent check-ins</h3>
        <div className="table-wrap"><table><thead><tr><th>Date</th><th>Student</th><th>Meal</th><th>Category</th></tr></thead>
          <tbody>{data.recent.map(r => <tr key={r.id}><td>{r.entry_date}</td><td>{r.student_name}</td><td>{r.meal_type}</td><td>{r.student_category}</td></tr>)}</tbody>
        </table></div>
        {!data.recent.length && <p className="muted">No check-ins yet.</p>}
      </div>
    </>}
  </section>;
}
