import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { MEAL_TIMINGS, MEAL_TYPES, MealType, MessEntry, Student, TodayStats } from '../types';
import { QrCode } from './QrCode';
import { QrScanner } from './QrScanner';

function detectCurrentMeal(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'Breakfast';
  if (hour < 15) return 'Lunch';
  if (hour < 19) return 'Snacks';
  return 'Dinner';
}

export const KioskView: React.FC = () => {
  const [selectedMeal, setSelectedMeal] = useState<MealType>(detectCurrentMeal);
  const detectedMeal = useRef(detectCurrentMeal());
  const [scanning, setScanning] = useState(false);
  const [rollNo, setRollNo] = useState('');
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<TodayStats | null>(null);

  const [grantedResult, setGrantedResult] = useState<{
    student?: Student;
    entry: MessEntry;
  } | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [notFoundRoll, setNotFoundRoll] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [paymentModal, setPaymentModal] = useState<{
    isGuest: boolean;
    rollNo?: string;
    guestName?: string;
    studentName: string;
    mealType: MealType;
    price: number;
  } | null>(null);

  const loadStats = async () => {
    try {
      const data = await api.getTodayStats();
      setStats(data);
    } catch {
      // ignore stats error on kiosk
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const meal = detectCurrentMeal();
      if (meal !== detectedMeal.current) {
        detectedMeal.current = meal;
        setSelectedMeal(meal);
      }
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!grantedResult) return;
    const timer = setTimeout(() => {
      setGrantedResult(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [grantedResult]);

  const clearFeedback = () => {
    setGrantedResult(null);
    setWarningMsg(null);
    setNotFoundRoll(null);
    setErrorMsg(null);
  };

  const handleCheckin = async (e?: React.FormEvent, overrideRoll?: string) => {
    if (e) e.preventDefault();
    clearFeedback();
    setLoading(true);
    try {
      const res = await api.kioskCheckin({
        roll_no: isGuestMode ? undefined : overrideRoll ?? rollNo,
        meal_type: selectedMeal,
        is_guest: isGuestMode,
        guest_name: isGuestMode ? guestName : undefined,
      });

      if (res.status === 'ENTRY_GRANTED' && res.entry) {
        setGrantedResult({ student: res.student, entry: res.entry });
        setRollNo('');
        setGuestName('');
        loadStats();
      } else if (res.status === 'ALREADY_CHECKED_IN') {
        setWarningMsg(
          `${res.student?.name} (${res.student?.roll_no}) has already checked in for ${selectedMeal} today.`
        );
      } else if (res.status === 'NOT_FOUND') {
        setNotFoundRoll(res.roll_no || rollNo);
      } else if (res.status === 'PAYMENT_REQUIRED') {
        setPaymentModal({
          isGuest: Boolean(res.is_guest),
          rollNo: res.student?.roll_no,
          guestName: res.guest_name,
          studentName: res.is_guest ? res.guest_name || 'Guest' : res.student?.name || '',
          mealType: selectedMeal,
          price: res.price ?? 50,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmUpiPayment = async () => {
    if (!paymentModal) return;
    setLoading(true);
    try {
      const res = await api.kioskCheckin({
        roll_no: paymentModal.isGuest ? undefined : paymentModal.rollNo,
        meal_type: paymentModal.mealType,
        confirm_payment: true,
        is_guest: paymentModal.isGuest,
        guest_name: paymentModal.isGuest ? paymentModal.guestName : undefined,
      });
      setPaymentModal(null);
      if (res.status === 'ENTRY_GRANTED' && res.entry) {
        setGrantedResult({ student: res.student, entry: res.entry });
        setRollNo('');
        setGuestName('');
        setIsGuestMode(false);
        loadStats();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment confirmation failed');
      setPaymentModal(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Mess Entrance Kiosk</h2>
            <div style={{ fontSize: 13, color: '#4b5563' }}>
              Select meal and enter Student Roll Number (or use Guest Walk-in).
            </div>
          </div>
          {stats && (
            <div className="badge blue">
              Served Today: {stats.totalEntries}
            </div>
          )}
        </div>

        <div style={{ marginTop: 14 }}>
          <label>Current Meal ({MEAL_TIMINGS[selectedMeal]})</label>
          <div className="row">
            {MEAL_TYPES.map((meal) => (
              <button
                key={meal}
                type="button"
                className={selectedMeal === meal ? 'primary' : ''}
                onClick={() => {
                  setSelectedMeal(meal);
                  clearFeedback();
                }}
              >
                {meal} {stats ? `(${stats.mealCounts[meal]})` : ''}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${!isGuestMode ? 'active' : ''}`}
            onClick={() => {
              setIsGuestMode(false);
              clearFeedback();
            }}
          >
            Student Roll Number
          </button>
          <button
            type="button"
            className={`tab-btn ${isGuestMode ? 'active' : ''}`}
            onClick={() => {
              setIsGuestMode(true);
              clearFeedback();
            }}
          >
            Guest / Walk-in (UPI)
          </button>
        </div>

        <form onSubmit={(e) => handleCheckin(e)}>
          {!isGuestMode ? (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <label htmlFor="kiosk-roll">Student Roll Number</label>
                <input
                  id="kiosk-roll"
                  type="text"
                  placeholder="e.g. CS2024001 or CS2024101"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  autoFocus
                />
              </div>
              <button type="submit" className="primary" disabled={loading || !rollNo.trim()}>
                {loading ? 'Checking...' : `Enter ${selectedMeal}`}
              </button>
              <button type="button" onClick={() => setScanning(true)} disabled={loading}>Scan QR</button>
            </div>
          ) : (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <label htmlFor="kiosk-guest">Guest / Walk-in Name</label>
                <input
                  id="kiosk-guest"
                  type="text"
                  placeholder="Enter visitor / guest name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  autoFocus
                />
              </div>
              <button type="submit" className="primary" disabled={loading || !guestName.trim()}>
                {loading ? 'Processing...' : `Pay & Enter ${selectedMeal}`}
              </button>
            </div>
          )}
        </form>

        {!isGuestMode && (
          <div className="row" style={{ marginTop: 12, fontSize: 13 }}>
            <span style={{ color: '#6b7280' }}>Quick Test:</span>
            <button
              type="button"
              className="small"
              onClick={() => {
                setRollNo('CS2024001');
                handleCheckin(undefined, 'CS2024001');
              }}
            >
              CS2024001 (Hostelite)
            </button>
            <button
              type="button"
              className="small"
              onClick={() => {
                setRollNo('CS2024101');
                handleCheckin(undefined, 'CS2024101');
              }}
            >
              CS2024101 (Non-Hostelite)
            </button>
          </div>
        )}

        {grantedResult && (
          <div className="alert success">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong style={{ fontSize: 16 }}>ENTRY GRANTED — {grantedResult.entry.meal_type}</strong>
                <div>
                  {grantedResult.entry.student_name} ({grantedResult.entry.roll_no})
                </div>
                <div style={{ fontSize: 13 }}>
                  {grantedResult.entry.student_category === 'HOSTELITE'
                    ? `Hostelite • ${grantedResult.student?.hostel_block || 'Hostel'} • Free Mess Pass`
                    : `${grantedResult.entry.student_category === 'GUEST' ? 'Guest' : 'Non-Hostelite'} • Paid ₹${grantedResult.entry.amount_paid} via UPI`}
                </div>
              </div>
              <button type="button" className="small" onClick={() => setGrantedResult(null)}>
                Clear / Next Student
              </button>
            </div>
          </div>
        )}

        {warningMsg && <div className="alert warn">{warningMsg}</div>}

        {notFoundRoll && (
          <div className="alert error">
            <div>
              Roll Number <strong>{notFoundRoll}</strong> was not found in the College Student Database.
            </div>
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="small primary"
                onClick={() => {
                  setIsGuestMode(true);
                  setNotFoundRoll(null);
                }}
              >
                Pay as Guest / Walk-in instead
              </button>
            </div>
          </div>
        )}

        {errorMsg && <div className="alert error">{errorMsg}</div>}
      </div>

      {scanning && <QrScanner onClose={() => setScanning(false)} onScan={(value) => {
        setScanning(false);
        setRollNo(value);
        void handleCheckin(undefined, value);
      }} />}

      {paymentModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3 style={{ marginTop: 0 }}>UPI Payment Required</h3>
            <p style={{ fontSize: 14, margin: '6px 0' }}>
              <strong>{paymentModal.studentName}</strong> ({paymentModal.isGuest ? 'Guest / Walk-in' : 'Non-Hostelite'})
            </p>
            <p style={{ fontSize: 14, margin: '6px 0' }}>
              Meal: <strong>{paymentModal.mealType}</strong> • Amount: <strong>₹{paymentModal.price}</strong>
            </p>

            {import.meta.env.VITE_UPI_ID ? <div className="qr-center">
              <QrCode label="UPI payment QR" value={`upi://pay?pa=${encodeURIComponent(import.meta.env.VITE_UPI_ID)}&pn=College%20Mess&am=${paymentModal.price}&cu=INR`} />
              <p>Scan with a UPI app · ₹{paymentModal.price}</p>
            </div> : <p className="alert info">Set VITE_UPI_ID to display a payment QR code.</p>}
            <p className="muted">Payment is recorded manually. Confirm only after checking receipt.</p>

            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" onClick={() => setPaymentModal(null)} disabled={loading}>
                Cancel
              </button>
              <button type="button" className="success" onClick={handleConfirmUpiPayment} disabled={loading}>
                {loading ? 'Recording...' : 'Confirm payment received'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
