import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import initSqlJs, { Database as SqlJsDatabase, SqlValue } from 'sql.js';
import { DAYS_OF_WEEK, MEAL_TYPES, MealType } from './types.js';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = process.env.SQLITE_PATH || (process.env.VERCEL
  ? path.join(os.tmpdir(), 'mess.db')
  : path.join(__dirname, '..', 'mess.db'));

let rawDb: SqlJsDatabase;
let initialized = false;
let inTransaction = false;

function persist(): void {
  if (inTransaction || !rawDb) return;
  const data = rawDb.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
}

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

class StatementWrapper {
  constructor(private sql: string) {}

  get(...params: unknown[]): unknown {
    const stmt = rawDb.prepare(this.sql);
    try {
      stmt.bind(params as SqlValue[]);
      if (stmt.step()) {
        return stmt.getAsObject();
      }
      return undefined;
    } finally {
      stmt.free();
    }
  }

  all(...params: unknown[]): unknown[] {
    const stmt = rawDb.prepare(this.sql);
    const rows: unknown[] = [];
    try {
      stmt.bind(params as SqlValue[]);
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  run(...params: unknown[]): RunResult {
    const stmt = rawDb.prepare(this.sql);
    try {
      stmt.bind(params as SqlValue[]);
      stmt.step();
    } finally {
      stmt.free();
    }
    const changes = rawDb.getRowsModified();
    const idRes = rawDb.exec('SELECT last_insert_rowid() as id');
    const lastInsertRowid =
      idRes.length > 0 && idRes[0].values.length > 0 ? Number(idRes[0].values[0][0]) : 0;
    persist();
    return { changes, lastInsertRowid };
  }
}

const db = {
  prepare(sql: string) {
    return new StatementWrapper(sql);
  },
  exec(sql: string) {
    rawDb.exec(sql);
    persist();
  },
  transaction<T extends (...args: never[]) => unknown>(fn: T) {
    return (...args: Parameters<T>): ReturnType<T> => {
      inTransaction = true;
      rawDb.exec('BEGIN TRANSACTION');
      try {
        const result = fn(...args) as ReturnType<T>;
        rawDb.exec('COMMIT');
        inTransaction = false;
        persist();
        return result;
      } catch (err) {
        rawDb.exec('ROLLBACK');
        inTransaction = false;
        throw err;
      }
    };
  },
};

export async function initDb(): Promise<void> {
  if (initialized && rawDb) return;
  const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
  const SQL = await initSqlJs({
    locateFile: () => wasmPath,
  });
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    rawDb = new SQL.Database(buffer);
  } else {
    rawDb = new SQL.Database();
  }
  initialized = true;

  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_no TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      is_hostelite INTEGER NOT NULL DEFAULT 1,
      hostel_block TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT 'CSE',
      year INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mess_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_no TEXT NOT NULL,
      student_name TEXT NOT NULL,
      is_hostelite INTEGER NOT NULL,
      student_category TEXT NOT NULL DEFAULT 'HOSTELITE',
      entry_date TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      amount_paid INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(roll_no, entry_date, meal_type)
    );

    CREATE TABLE IF NOT EXISTS meal_prices (
      meal_type TEXT PRIMARY KEY,
      price INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS weekly_menu (
      day_of_week TEXT PRIMARY KEY,
      breakfast TEXT NOT NULL,
      lunch TEXT NOT NULL,
      snacks TEXT NOT NULL,
      dinner TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS menu_meta (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      month_title TEXT NOT NULL,
      vendor_note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meal_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_no TEXT NOT NULL,
      student_name TEXT NOT NULL,
      feedback_date TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS payment_requests (
      id TEXT PRIMARY KEY, roll_no TEXT NOT NULL, payer_name TEXT NOT NULL,
      entry_date TEXT NOT NULL, meal_type TEXT NOT NULL, amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  seedIfEmpty();
}

export function formatDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function seedIfEmpty(): void {
  const studentCount = db.prepare('SELECT COUNT(*) as count FROM students').get() as { count: number };
  if (studentCount.count === 0) {
    const insertStudent = db.prepare(`
      INSERT INTO students (roll_no, name, is_hostelite, hostel_block, department, year)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const sampleStudents: Array<[string, string, number, string, string, number]> = [
      ['CS2024001', 'Aarav Sharma', 1, 'Block A - 101', 'CSE', 2],
      ['CS2024002', 'Priya Patel', 1, 'Block B - 204', 'CSE', 2],
      ['EC2024003', 'Rohan Verma', 1, 'Block A - 105', 'ECE', 3],
      ['ME2024004', 'Ananya Iyer', 1, 'Block C - 312', 'ME', 1],
      ['CS2024005', 'Kabir Nair', 1, 'Block A - 210', 'CSE', 4],
      ['EE2024006', 'Sneha Reddy', 1, 'Block B - 118', 'EEE', 2],
      ['CE2024007', 'Vikram Joshi', 1, 'Block C - 102', 'CE', 3],
      ['CS2024101', 'Devika Menon', 0, '', 'CSE', 2],
      ['EC2024102', 'Arjun Kulkarni', 0, '', 'ECE', 3],
      ['ME2024103', 'Meera Gupta', 0, '', 'ME', 1],
    ];

    const insertManyStudents = db.transaction((rows: typeof sampleStudents) => {
      for (const row of rows) {
        insertStudent.run(...row);
      }
    });
    insertManyStudents(sampleStudents);
  }

  const priceCount = db.prepare('SELECT COUNT(*) as count FROM meal_prices').get() as { count: number };
  if (priceCount.count === 0) {
    const insertPrice = db.prepare('INSERT INTO meal_prices (meal_type, price) VALUES (?, ?)');
    insertPrice.run('Breakfast', 40);
    insertPrice.run('Lunch', 70);
    insertPrice.run('Snacks', 30);
    insertPrice.run('Dinner', 70);
  }

  const menuCount = db.prepare('SELECT COUNT(*) as count FROM weekly_menu').get() as { count: number };
  if (menuCount.count === 0) {
    const insertMenu = db.prepare(`
      INSERT INTO weekly_menu (day_of_week, breakfast, lunch, snacks, dinner)
      VALUES (?, ?, ?, ?, ?)
    `);
    const sampleMenu: Record<(typeof DAYS_OF_WEEK)[number], [string, string, string, string]> = {
      Monday: [
        'Aloo Paratha, Curd, Tea/Coffee',
        'Rice, Dal Tadka, Mix Veg, Roti, Salad',
        'Samosa & Tea',
        'Jeera Rice, Paneer Butter Masala, Roti, Gulab Jamun',
      ],
      Tuesday: [
        'Poha, Jalebi, Boiled Egg / Banana, Tea',
        'Rice, Rajma, Aloo Jeera, Roti, Raita',
        'Bread Pakora & Coffee',
        'Rice, Dal Fry, Bhindi Masala, Roti',
      ],
      Wednesday: [
        'Idli, Sambar, Coconut Chutney, Coffee',
        'Rice, Chole, Puri / Roti, Boondi Raita',
        'Veg Sandwich & Tea',
        'Egg Curry / Matar Paneer, Rice, Roti',
      ],
      Thursday: [
        'Upma, Sprouts, Tea/Milk',
        'Kadhi Pakora, Jeera Rice, Aloo Gobhi, Roti',
        'Bhel Puri & Nimbu Pani',
        'Dal Makhani, Veg Pulao, Roti, Kheer',
      ],
      Friday: [
        'Masala Dosa, Sambar, Chutney, Tea',
        'Rice, Dal Arhar, Cabbage Peas, Roti',
        'Pav Bhaji & Tea',
        'Chilli Paneer / Chicken Curry, Fried Rice, Roti',
      ],
      Saturday: [
        'Chole Bhature, Pickle, Tea',
        'Khichdi, Kadhi, Aloo Chokha, Papad',
        'Maggi / Cutlet & Coffee',
        'Rice, Dal Tadka, Dum Aloo, Roti',
      ],
      Sunday: [
        'Puri Sabzi, Halwa, Tea/Coffee',
        'Veg Biryani, Mirchi Ka Salan, Raita',
        'Vada Pav & Tea',
        'Special Thali: Pulao, Paneer Tikka Masala, Naan, Ice Cream',
      ],
    };

    for (const day of DAYS_OF_WEEK) {
      const [b, l, s, d] = sampleMenu[day];
      insertMenu.run(day, b, l, s, d);
    }
  }

  const metaCount = db.prepare('SELECT COUNT(*) as count FROM menu_meta').get() as { count: number };
  if (metaCount.count === 0) {
    db.prepare('INSERT INTO menu_meta (id, month_title, vendor_note) VALUES (1, ?, ?)').run(
      'December 2026',
      'Same weekly menu repeats for all weeks of the month. Timings: Breakfast 7:30-9:30 AM, Lunch 12:30-2:30 PM, Snacks 4:30-6:00 PM, Dinner 7:30-9:30 PM.'
    );
  }

  const entryCount = db.prepare('SELECT COUNT(*) as count FROM mess_entries').get() as { count: number };
  if (entryCount.count === 0) {
    const students = db.prepare('SELECT * FROM students').all() as Array<{
      roll_no: string;
      name: string;
      is_hostelite: number;
    }>;
    const priceMap = new Map<MealType, number>();
    const priceRows = db.prepare('SELECT meal_type, price FROM meal_prices').all() as Array<{
      meal_type: MealType;
      price: number;
    }>;
    for (const r of priceRows) priceMap.set(r.meal_type, r.price);

    const insertEntry = db.prepare(`
      INSERT OR IGNORE INTO mess_entries (roll_no, student_name, is_hostelite, student_category, entry_date, meal_type, payment_status, amount_paid)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const today = new Date();
    const seedEntries = db.transaction(() => {
      for (let daysAgo = 14; daysAgo >= 1; daysAgo--) {
        const d = new Date(today);
        d.setDate(today.getDate() - daysAgo);
        const dateStr = formatDate(d);

        students.forEach((stu, sIdx) => {
          if ((daysAgo + sIdx) % 5 === 0) {
            return;
          }
          MEAL_TYPES.forEach((meal, mIdx) => {
            if (stu.is_hostelite === 1) {
              if ((daysAgo + sIdx + mIdx) % 4 !== 0) {
                insertEntry.run(stu.roll_no, stu.name, 1, 'HOSTELITE', dateStr, meal, 'FREE_HOSTELITE', 0);
              }
            } else {
              if ((daysAgo + sIdx + mIdx) % 3 === 0) {
                insertEntry.run(
                  stu.roll_no,
                  stu.name,
                  0,
                  'NON_HOSTELITE',
                  dateStr,
                  meal,
                  'PAID_UPI',
                  priceMap.get(meal) ?? 50
                );
              }
            }
          });
        });
      }

      const todayStr = formatDate(today);
      const todaySeeds: Array<[string, MealType]> = [
        ['CS2024002', 'Breakfast'],
        ['EC2024003', 'Breakfast'],
        ['CS2024002', 'Lunch'],
        ['EC2024102', 'Lunch'],
      ];
      for (const [roll, meal] of todaySeeds) {
        const stu = students.find((s) => s.roll_no === roll);
        if (stu) {
          insertEntry.run(
            stu.roll_no,
            stu.name,
            stu.is_hostelite,
            stu.is_hostelite ? 'HOSTELITE' : 'NON_HOSTELITE',
            todayStr,
            meal,
            stu.is_hostelite ? 'FREE_HOSTELITE' : 'PAID_UPI',
            stu.is_hostelite ? 0 : priceMap.get(meal) ?? 50
          );
        }
      }
    });

    seedEntries();
  }

  const fbCount = db.prepare('SELECT COUNT(*) as count FROM meal_feedback').get() as { count: number };
  if (fbCount.count === 0) {
    const todayStr = formatDate(new Date());
    const insertFb = db.prepare(`
      INSERT INTO meal_feedback (roll_no, student_name, feedback_date, meal_type, rating, comment)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertFb.run('CS2024002', 'Priya Patel', todayStr, 'Breakfast', 4, 'Hot and fresh parathas today!');
    insertFb.run('EC2024003', 'Rohan Verma', todayStr, 'Breakfast', 5, 'Tea was great.');
    insertFb.run('CS2024001', 'Aarav Sharma', todayStr, 'Lunch', 3, 'Dal was a bit salty, rest was good.');
  }
}

export default db;
