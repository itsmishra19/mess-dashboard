import express from 'express';
import cors from 'cors';
import db, { formatDate, initDb } from './db.js';
import {
  DAYS_OF_WEEK,
  MEAL_TIMINGS,
  MEAL_TYPES,
  MealFeedback,
  MealPrice,
  MealType,
  MenuMeta,
  MessEntry,
  Student,
  WeeklyMenuRow,
} from './types.js';

let databaseReady: Promise<void> | undefined;

export function ensureDb(): Promise<void> {
  if (!databaseReady) {
    databaseReady = initDb().catch((error: unknown) => {
      databaseReady = undefined;
      throw error;
    });
  }
  return databaseReady;
}

const app = express();

app.use(cors());
app.use(express.json());
app.use((_req, _res, next) => {
  ensureDb().then(() => next(), next);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// --- Auth (Prototype) ---
app.post('/api/auth/login', (req, res) => {
  const { role, roll_no, password } = req.body as {
    role?: string;
    roll_no?: string;
    password?: string;
  };

  if (role === 'student') {
    const cleanRoll = (roll_no || '').trim().toUpperCase();
    if (!cleanRoll) {
      return res.status(400).json({ error: 'Roll number is required' });
    }
    const student = db.prepare('SELECT * FROM students WHERE UPPER(roll_no) = ?').get(cleanRoll) as
      | Student
      | undefined;
    if (!student) {
      return res.status(404).json({ error: `Student with Roll No "${cleanRoll}" not found.` });
    }
    return res.json({ role: 'student', student });
  }

  if (role === 'admin') {
    if (password && password !== 'admin123') {
      return res.status(401).json({ error: 'Invalid admin password (demo: admin123)' });
    }
    return res.json({ role: 'admin', name: 'College Admin' });
  }

  if (role === 'vendor') {
    if (password && password !== 'vendor123') {
      return res.status(401).json({ error: 'Invalid vendor password (demo: vendor123)' });
    }
    return res.json({ role: 'vendor', name: 'Mess Vendor' });
  }

  return res.status(400).json({ error: 'Invalid role' });
});

// --- Kiosk Check-in ---
app.post('/api/kiosk/checkin', (req, res) => {
  const { roll_no, meal_type, confirm_payment, is_guest, guest_name } = req.body as {
    roll_no?: string;
    meal_type?: MealType;
    confirm_payment?: boolean;
    is_guest?: boolean;
    guest_name?: string;
  };

  if (!meal_type || !MEAL_TYPES.includes(meal_type)) {
    return res.status(400).json({ error: 'Valid meal_type is required' });
  }

  const todayStr = formatDate(new Date());
  const priceRow = db.prepare('SELECT price FROM meal_prices WHERE meal_type = ?').get(meal_type) as
    | { price: number }
    | undefined;
  const mealPrice = priceRow?.price ?? 50;

  if (is_guest) {
    const cleanGuest = (guest_name || '').trim();
    if (!cleanGuest) {
      return res.status(400).json({ error: 'Guest name is required' });
    }
    if (!confirm_payment) {
      return res.json({
        status: 'PAYMENT_REQUIRED',
        is_guest: true,
        guest_name: cleanGuest,
        meal_type,
        price: mealPrice,
      });
    }
    const guestRoll = `GUEST-${Date.now().toString().slice(-5)}`;
    const info = db
      .prepare(
        `INSERT INTO mess_entries (roll_no, student_name, is_hostelite, student_category, entry_date, meal_type, payment_status, amount_paid)
         VALUES (?, ?, 0, 'GUEST', ?, ?, 'PAID_UPI', ?)`
      )
      .run(guestRoll, cleanGuest, todayStr, meal_type, mealPrice);
    const entry = db.prepare('SELECT * FROM mess_entries WHERE id = ?').get(info.lastInsertRowid) as MessEntry;
    return res.json({ status: 'ENTRY_GRANTED', entry });
  }

  const cleanRoll = (roll_no || '').trim().toUpperCase();
  if (!cleanRoll) {
    return res.status(400).json({ error: 'Roll number is required' });
  }

  const student = db.prepare('SELECT * FROM students WHERE UPPER(roll_no) = ?').get(cleanRoll) as
    | Student
    | undefined;

  if (!student) {
    return res.json({ status: 'NOT_FOUND', roll_no: cleanRoll });
  }

  const existing = db
    .prepare('SELECT * FROM mess_entries WHERE roll_no = ? AND entry_date = ? AND meal_type = ?')
    .get(student.roll_no, todayStr, meal_type) as MessEntry | undefined;

  if (existing) {
    return res.json({
      status: 'ALREADY_CHECKED_IN',
      student,
      entry: existing,
    });
  }

  if (student.is_hostelite === 1) {
    const info = db
      .prepare(
        `INSERT INTO mess_entries (roll_no, student_name, is_hostelite, student_category, entry_date, meal_type, payment_status, amount_paid)
         VALUES (?, ?, 1, 'HOSTELITE', ?, ?, 'FREE_HOSTELITE', 0)`
      )
      .run(student.roll_no, student.name, todayStr, meal_type);
    const entry = db.prepare('SELECT * FROM mess_entries WHERE id = ?').get(info.lastInsertRowid) as MessEntry;
    return res.json({ status: 'ENTRY_GRANTED', student, entry });
  }

  if (!confirm_payment) {
    return res.json({
      status: 'PAYMENT_REQUIRED',
      is_guest: false,
      student,
      meal_type,
      price: mealPrice,
    });
  }

  const info = db
    .prepare(
      `INSERT INTO mess_entries (roll_no, student_name, is_hostelite, student_category, entry_date, meal_type, payment_status, amount_paid)
       VALUES (?, ?, 0, 'NON_HOSTELITE', ?, ?, 'PAID_UPI', ?)`
    )
    .run(student.roll_no, student.name, todayStr, meal_type, mealPrice);
  const entry = db.prepare('SELECT * FROM mess_entries WHERE id = ?').get(info.lastInsertRowid) as MessEntry;
  return res.json({ status: 'ENTRY_GRANTED', student, entry });
});

// --- Students CRUD (Admin) ---
app.get('/api/students', (_req, res) => {
  const rows = db.prepare('SELECT * FROM students ORDER BY roll_no ASC').all() as Student[];
  res.json(rows);
});

app.post('/api/students', (req, res) => {
  const { roll_no, name, is_hostelite, hostel_block, department, year } = req.body as Partial<Student>;
  const cleanRoll = (roll_no || '').trim().toUpperCase();
  const cleanName = (name || '').trim();
  if (!cleanRoll || !cleanName) {
    return res.status(400).json({ error: 'Roll number and name are required' });
  }
  try {
    const info = db
      .prepare(
        `INSERT INTO students (roll_no, name, is_hostelite, hostel_block, department, year)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        cleanRoll,
        cleanName,
        is_hostelite ? 1 : 0,
        is_hostelite ? (hostel_block || '').trim() : '',
        (department || 'CSE').trim(),
        Number(year) || 1
      );
    const created = db.prepare('SELECT * FROM students WHERE id = ?').get(info.lastInsertRowid) as Student;
    return res.status(201).json(created);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Database error';
    if (msg.includes('UNIQUE')) {
      return res.status(409).json({ error: `Roll number "${cleanRoll}" already exists.` });
    }
    return res.status(500).json({ error: msg });
  }
});

app.put('/api/students/:id', (req, res) => {
  const id = Number(req.params.id);
  const { roll_no, name, is_hostelite, hostel_block, department, year } = req.body as Partial<Student>;
  const cleanRoll = (roll_no || '').trim().toUpperCase();
  const cleanName = (name || '').trim();
  if (!cleanRoll || !cleanName) {
    return res.status(400).json({ error: 'Roll number and name are required' });
  }
  try {
    const result = db
      .prepare(
        `UPDATE students
         SET roll_no = ?, name = ?, is_hostelite = ?, hostel_block = ?, department = ?, year = ?
         WHERE id = ?`
      )
      .run(
        cleanRoll,
        cleanName,
        is_hostelite ? 1 : 0,
        is_hostelite ? (hostel_block || '').trim() : '',
        (department || 'CSE').trim(),
        Number(year) || 1,
        id
      );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }
    const updated = db.prepare('SELECT * FROM students WHERE id = ?').get(id) as Student;
    return res.json(updated);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Database error';
    if (msg.includes('UNIQUE')) {
      return res.status(409).json({ error: `Roll number "${cleanRoll}" already exists.` });
    }
    return res.status(500).json({ error: msg });
  }
});

app.delete('/api/students/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM students WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Student not found' });
  }
  res.json({ ok: true });
});

// --- Student Attendance ---
app.get('/api/attendance/:roll_no', (req, res) => {
  const rollNo = req.params.roll_no.trim().toUpperCase();
  const days = Math.min(Math.max(Number(req.query.days) || 15, 1), 60);

  const student = db.prepare('SELECT * FROM students WHERE UPPER(roll_no) = ?').get(rollNo) as
    | Student
    | undefined;
  if (!student) {
    return res.status(404).json({ error: 'Student not found' });
  }

  const today = new Date();
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - (days - 1));
  const startStr = formatDate(startDate);

  const entries = db
    .prepare('SELECT * FROM mess_entries WHERE roll_no = ? AND entry_date >= ?')
    .all(student.roll_no, startStr) as MessEntry[];

  const byDate = new Map<string, Set<MealType>>();
  for (const e of entries) {
    if (!byDate.has(e.entry_date)) byDate.set(e.entry_date, new Set());
    byDate.get(e.entry_date)!.add(e.meal_type);
  }

  const dailyRows = [];
  let daysPresent = 0;
  let totalMeals = 0;

  for (let i = 0; i < days; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = formatDate(d);
    const meals = byDate.get(dateStr) ?? new Set<MealType>();
    const present = meals.size > 0;
    if (present) daysPresent++;
    totalMeals += meals.size;

    dailyRows.push({
      date: dateStr,
      breakfast: meals.has('Breakfast'),
      lunch: meals.has('Lunch'),
      snacks: meals.has('Snacks'),
      dinner: meals.has('Dinner'),
      present,
    });
  }

  res.json({
    student,
    summary: {
      totalDays: days,
      daysPresent,
      daysAbsent: days - daysPresent,
      totalMeals,
    },
    days: dailyRows,
  });
});

// --- Stats & Entries ---
app.get('/api/stats/today', (_req, res) => {
  const todayStr = formatDate(new Date());
  const rows = db.prepare('SELECT * FROM mess_entries WHERE entry_date = ?').all(todayStr) as MessEntry[];

  const mealCounts: Record<MealType, number> = {
    Breakfast: 0,
    Lunch: 0,
    Snacks: 0,
    Dinner: 0,
  };
  let hosteliteCount = 0;
  let nonHosteliteCount = 0;
  let guestCount = 0;
  let totalUpiRevenue = 0;

  for (const r of rows) {
    if (r.meal_type in mealCounts) {
      mealCounts[r.meal_type]++;
    }
    if (r.student_category === 'HOSTELITE') hosteliteCount++;
    else if (r.student_category === 'NON_HOSTELITE') nonHosteliteCount++;
    else guestCount++;

    totalUpiRevenue += r.amount_paid;
  }

  const allRevRow = db.prepare('SELECT COALESCE(SUM(amount_paid), 0) as total FROM mess_entries').get() as {
    total: number;
  };

  res.json({
    date: todayStr,
    timings: MEAL_TIMINGS,
    mealCounts,
    hosteliteCount,
    nonHosteliteCount,
    guestCount,
    totalEntries: rows.length,
    todayUpiRevenue: totalUpiRevenue,
    allTimeUpiRevenue: allRevRow.total,
  });
});

app.get('/api/entries', (req, res) => {
  const { date, meal_type, roll_no } = req.query as {
    date?: string;
    meal_type?: string;
    roll_no?: string;
  };

  const conditions: string[] = [];
  const params: string[] = [];

  if (date && date.trim()) {
    conditions.push('entry_date = ?');
    params.push(date.trim());
  }
  if (meal_type && meal_type.trim() && meal_type !== 'ALL') {
    conditions.push('meal_type = ?');
    params.push(meal_type.trim());
  }
  if (roll_no && roll_no.trim()) {
    conditions.push('(UPPER(roll_no) LIKE ? OR UPPER(student_name) LIKE ?)');
    const q = `%${roll_no.trim().toUpperCase()}%`;
    params.push(q, q);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM mess_entries ${where} ORDER BY entry_date DESC, id DESC LIMIT 500`)
    .all(...params) as MessEntry[];

  res.json(rows);
});

// --- Menu & Prices ---
app.get('/api/menu', (_req, res) => {
  const meta = db.prepare('SELECT month_title, vendor_note FROM menu_meta WHERE id = 1').get() as MenuMeta;
  const rows = db.prepare('SELECT * FROM weekly_menu').all() as WeeklyMenuRow[];
  const ordered = DAYS_OF_WEEK.map((day) => rows.find((r) => r.day_of_week === day)!).filter(Boolean);
  res.json({ meta, rows: ordered });
});

app.put('/api/menu', (req, res) => {
  const { meta, rows } = req.body as { meta?: MenuMeta; rows?: WeeklyMenuRow[] };
  const updateTx = db.transaction(() => {
    if (meta) {
      db.prepare('UPDATE menu_meta SET month_title = ?, vendor_note = ? WHERE id = 1').run(
        meta.month_title ?? '',
        meta.vendor_note ?? ''
      );
    }
    if (Array.isArray(rows)) {
      const stmt = db.prepare(
        `UPDATE weekly_menu SET breakfast = ?, lunch = ?, snacks = ?, dinner = ? WHERE day_of_week = ?`
      );
      for (const r of rows) {
        stmt.run(r.breakfast, r.lunch, r.snacks, r.dinner, r.day_of_week);
      }
    }
  });
  updateTx();
  res.json({ ok: true });
});

app.get('/api/prices', (_req, res) => {
  const rows = db.prepare('SELECT * FROM meal_prices').all() as MealPrice[];
  const ordered = MEAL_TYPES.map((m) => rows.find((r) => r.meal_type === m)!).filter(Boolean);
  res.json(ordered);
});

app.put('/api/prices', (req, res) => {
  const { prices } = req.body as { prices?: MealPrice[] };
  if (!Array.isArray(prices)) {
    return res.status(400).json({ error: 'prices array is required' });
  }
  const stmt = db.prepare('UPDATE meal_prices SET price = ? WHERE meal_type = ?');
  const tx = db.transaction((items: MealPrice[]) => {
    for (const item of items) {
      const val = Math.max(0, Math.round(Number(item.price) || 0));
      stmt.run(val, item.meal_type);
    }
  });
  tx(prices);
  res.json({ ok: true });
});

// --- Meal Feedback ---
app.get('/api/feedback', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM meal_feedback ORDER BY id DESC LIMIT 50')
    .all() as MealFeedback[];
  res.json(rows);
});

app.post('/api/feedback', (req, res) => {
  const { roll_no, student_name, meal_type, rating, comment } = req.body as {
    roll_no?: string;
    student_name?: string;
    meal_type?: MealType;
    rating?: number;
    comment?: string;
  };
  if (!roll_no || !student_name || !meal_type || !MEAL_TYPES.includes(meal_type)) {
    return res.status(400).json({ error: 'roll_no, student_name, and valid meal_type are required' });
  }
  const safeRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
  const todayStr = formatDate(new Date());
  const info = db
    .prepare(
      `INSERT INTO meal_feedback (roll_no, student_name, feedback_date, meal_type, rating, comment)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(roll_no.trim().toUpperCase(), student_name.trim(), todayStr, meal_type, safeRating, (comment || '').trim());
  const created = db.prepare('SELECT * FROM meal_feedback WHERE id = ?').get(info.lastInsertRowid) as MealFeedback;
  res.status(201).json(created);
});

export default app;
