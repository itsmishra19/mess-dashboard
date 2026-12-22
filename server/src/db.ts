import { AsyncLocalStorage } from 'node:async_hooks';
import pg, { PoolClient } from 'pg';
import sqlite, { initDb as initSqlite } from './sqlite.js';

export { formatDate } from './sqlite.js';

const connectionString = process.env.DATABASE_URL;
const pool = connectionString ? new pg.Pool({ connectionString, max: 3 }) : undefined;
const transactionClient = new AsyncLocalStorage<PoolClient>();

function placeholders(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function statement(sql: string) {
  async function query(params: unknown[], mode: 'get' | 'all' | 'run'): Promise<unknown> {
    if (!pool) return sqlite.prepare(sql)[mode](...params);
    const insert = mode === 'run' && /^\s*INSERT INTO (students|mess_entries|meal_feedback)\b/i.test(sql);
    const runner = transactionClient.getStore() ?? pool;
    const result = await runner.query(placeholders(sql) + (insert ? ' RETURNING id' : ''), params);
    if (mode === 'get') return result.rows[0];
    if (mode === 'all') return result.rows;
    return { changes: result.rowCount ?? 0, lastInsertRowid: insert ? Number(result.rows[0]?.id ?? 0) : 0 };
  }
  return {
    get: (...params: unknown[]) => query(params, 'get'),
    all: (...params: unknown[]) => query(params, 'all'),
    run: (...params: unknown[]) => query(params, 'run') as Promise<{ changes: number; lastInsertRowid: number }>,
  };
}

const db = {
  prepare: statement,
  transaction<T extends (...args: never[]) => Promise<unknown>>(fn: T) {
    return async (...args: Parameters<T>): Promise<Awaited<ReturnType<T>>> => {
      if (!pool) return await fn(...args) as Awaited<ReturnType<T>>;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await transactionClient.run(client, () => fn(...args));
        await client.query('COMMIT');
        return result as Awaited<ReturnType<T>>;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    };
  },
};

export async function initDb(): Promise<void> {
  if (!pool) {
    return initSqlite();
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(72461903)');
    await client.query(`
      CREATE TABLE IF NOT EXISTS students (
        id SERIAL PRIMARY KEY, roll_no TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
        is_hostelite INTEGER NOT NULL DEFAULT 1, hostel_block TEXT NOT NULL DEFAULT '',
        department TEXT NOT NULL DEFAULT 'CSE', year INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
      );
      CREATE TABLE IF NOT EXISTS mess_entries (
        id SERIAL PRIMARY KEY, roll_no TEXT NOT NULL, student_name TEXT NOT NULL,
        is_hostelite INTEGER NOT NULL, student_category TEXT NOT NULL DEFAULT 'HOSTELITE',
        entry_date TEXT NOT NULL, meal_type TEXT NOT NULL, payment_status TEXT NOT NULL,
        amount_paid INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text,
        UNIQUE(roll_no, entry_date, meal_type)
      );
      CREATE TABLE IF NOT EXISTS meal_prices (meal_type TEXT PRIMARY KEY, price INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS weekly_menu (
        day_of_week TEXT PRIMARY KEY, breakfast TEXT NOT NULL, lunch TEXT NOT NULL,
        snacks TEXT NOT NULL, dinner TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS menu_meta (
        id INTEGER PRIMARY KEY CHECK (id = 1), month_title TEXT NOT NULL, vendor_note TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meal_feedback (
        id SERIAL PRIMARY KEY, roll_no TEXT NOT NULL, student_name TEXT NOT NULL,
        feedback_date TEXT NOT NULL, meal_type TEXT NOT NULL, rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
        comment TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
      );
      CREATE TABLE IF NOT EXISTS payment_requests (
        id TEXT PRIMARY KEY, roll_no TEXT NOT NULL, payer_name TEXT NOT NULL,
        entry_date TEXT NOT NULL, meal_type TEXT NOT NULL, amount INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
      );
      INSERT INTO meal_prices VALUES ('Breakfast',40),('Lunch',70),('Snacks',30),('Dinner',70)
        ON CONFLICT DO NOTHING;
      INSERT INTO menu_meta VALUES (1,'Weekly menu','Edit the menu in the vendor dashboard.')
        ON CONFLICT DO NOTHING;
    `);
    for (const day of ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']) {
      await client.query('INSERT INTO weekly_menu VALUES ($1, $2, $2, $2, $2) ON CONFLICT DO NOTHING', [day, 'To be announced']);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export default db;
