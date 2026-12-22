import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { MEAL_TYPES, MealPrice, MessEntry, PaymentRequest, TodayStats } from '../types';
import { exportEntriesToCsv, exportEntriesToExcel } from '../utils';

interface MessRecordsPanelProps {
  refreshTrigger?: number;
}

export const MessRecordsPanel: React.FC<MessRecordsPanelProps> = ({ refreshTrigger = 0 }) => {
  const [stats, setStats] = useState<TodayStats | null>(null);
  const [entries, setEntries] = useState<MessEntry[]>([]);
  const [prices, setPrices] = useState<MealPrice[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [paymentError, setPaymentError] = useState('');

  const [filterDate, setFilterDate] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterMeal, setFilterMeal] = useState('ALL');
  const [filterRoll, setFilterRoll] = useState('');
  const [loading, setLoading] = useState(false);
  const [priceSaved, setPriceSaved] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      try {
        setPayments(await api.getPayments());
        setPaymentError('');
      } catch {
        setPaymentError('Payment records could not be loaded.');
      }
      const [s, e, p] = await Promise.all([
        api.getTodayStats(),
        api.getEntries({ from: filterDate, to: filterTo, meal_type: filterMeal, roll_no: filterRoll }),
        api.getPrices(),
      ]);
      setStats(s);
      setEntries(e);
      setPrices(p);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [refreshTrigger]);

  const handleFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await api.getEntries({
        from: filterDate,
        to: filterTo,
        meal_type: filterMeal,
        roll_no: filterRoll,
      });
      setEntries(data);
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = async () => {
    setFilterDate('');
    setFilterTo('');
    setFilterMeal('ALL');
    setFilterRoll('');
    setLoading(true);
    try {
      const data = await api.getEntries({});
      setEntries(data);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePrices = async (e: React.FormEvent) => {
    e.preventDefault();
    setPriceSaved(false);
    await api.updatePrices(prices);
    setPriceSaved(true);
    setTimeout(() => setPriceSaved(false), 3000);
  };

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>Today's Live Mess Stats ({stats?.date || '...'})</h3>
        <button type="button" onClick={loadAll} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh Stats'}
        </button>
      </div>

      {stats && (
        <>
          <div className="grid-4">
            {MEAL_TYPES.map((meal) => (
              <div className="stat-box" key={meal}>
                <div className="stat-label">{meal}</div>
                <div className="stat-value">{stats.mealCounts[meal]}</div>
                <div className="stat-sub">{stats.timings[meal]}</div>
              </div>
            ))}
          </div>

          <div className="grid-4">
            <div className="stat-box">
              <div className="stat-label">Today Total Served</div>
              <div className="stat-value">{stats.totalEntries}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Hostelites Today</div>
              <div className="stat-value" style={{ color: '#16a34a' }}>
                {stats.hosteliteCount}
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Non-Hostelites + Guests</div>
              <div className="stat-value" style={{ color: '#2563eb' }}>
                {stats.nonHosteliteCount + stats.guestCount}
              </div>
              <div className="stat-sub">
                {stats.nonHosteliteCount} Non-Hostelite, {stats.guestCount} Guest
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">UPI Revenue</div>
              <div className="stat-value">₹{stats.todayUpiRevenue}</div>
              <div className="stat-sub">All-time: ₹{stats.allTimeUpiRevenue}</div>
            </div>
          </div>
        </>
      )}

      <div className="card">
        <h3>Payment requests</h3>
        <p className="muted">Recorded payments are manually confirmed at the kiosk.</p>
        {paymentError && <p role="alert">{paymentError}</p>}
        <div className="table-wrap"><table>
          <thead><tr><th>Date</th><th>Payer</th><th>Meal</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>{payments.map(p => <tr key={p.id}>
            <td>{p.entry_date}</td><td>{p.payer_name}</td><td>{p.meal_type}</td><td>₹{p.amount}</td>
            <td><span className={'badge ' + (p.status === 'RECORDED' ? 'green' : 'amber')}>{p.status}</span></td>
          </tr>)}</tbody>
        </table></div>
        {!payments.length && !paymentError && <p className="muted">No payment requests yet.</p>}
      </div>

      <div className="card">
        <h3>Non-Hostelite / Guest Meal Rates (INR)</h3>
        <form onSubmit={handleSavePrices}>
          <div className="grid-4">
            {prices.map((p, idx) => (
              <div key={p.meal_type}>
                <label>{p.meal_type} (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={p.price}
                  onChange={(e) => {
                    const next = [...prices];
                    next[idx] = { ...p, price: Number(e.target.value) };
                    setPrices(next);
                  }}
                />
              </div>
            ))}
          </div>
          <div className="row">
            <button type="submit" className="primary small">
              Save Meal Prices
            </button>
            {priceSaved && <span style={{ color: '#16a34a', fontSize: 13 }}>Prices saved!</span>}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Mess Entry Logs ({entries.length})</h3>
          <div className="row">
          <button type="button" className="small" disabled={!entries.length} onClick={() => {
            void exportEntriesToExcel(entries, 'mess-records-' + (filterDate || 'all') + '.xlsx')
              .catch(() => setPaymentError('Excel export failed. Try CSV export.'));
          }}>Export Excel</button>
          <button
            type="button"
            className="success small"
            onClick={() => exportEntriesToCsv(entries, `mess-records-${filterDate || 'all'}.csv`)}
            disabled={entries.length === 0}
          >
            Export CSV ({entries.length} rows)
          </button>
          </div>
        </div>

        <form onSubmit={handleFilter} className="row" style={{ marginBottom: 12, alignItems: 'flex-end' }}>
          <div style={{ minWidth: 150 }}>
            <label>From date</label>
            <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
          </div>
          <div style={{ minWidth: 150 }}>
            <label>To date</label>
            <input type="date" min={filterDate || undefined} value={filterTo} onChange={(e) => setFilterTo(e.target.value)} />
          </div>
          <div style={{ minWidth: 140 }}>
            <label>Meal</label>
            <select value={filterMeal} onChange={(e) => setFilterMeal(e.target.value)}>
              <option value="ALL">All Meals</option>
              {MEAL_TYPES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <label>Roll No or Name</label>
            <input
              type="text"
              placeholder="Search roll no or name..."
              value={filterRoll}
              onChange={(e) => setFilterRoll(e.target.value)}
            />
          </div>
          <button type="submit" className="primary">
            Apply Filters
          </button>
          <button type="button" onClick={handleResetFilters}>
            Reset
          </button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Meal</th>
                <th>Roll No</th>
                <th>Name</th>
                <th>Category</th>
                <th>Payment</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: '#6b7280' }}>
                    No entries found.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.entry_date}</td>
                    <td>{entry.meal_type}</td>
                    <td>{entry.roll_no}</td>
                    <td>{entry.student_name}</td>
                    <td>
                      <span
                        className={`badge ${
                          entry.student_category === 'HOSTELITE'
                            ? 'green'
                            : entry.student_category === 'NON_HOSTELITE'
                            ? 'blue'
                            : 'amber'
                        }`}
                      >
                        {entry.student_category}
                      </span>
                    </td>
                    <td>
                      {entry.payment_status === 'FREE_HOSTELITE'
                        ? 'Hostel Pass (₹0)'
                        : `UPI Paid (₹${entry.amount_paid})`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
