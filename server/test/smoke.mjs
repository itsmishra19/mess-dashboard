import assert from 'node:assert/strict';
import { mkdtemp, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'mess-smoke-'));
process.env.SQLITE_PATH = join(dir, 'test.db');
delete process.env.DATABASE_URL;
delete process.env.VERCEL;
const { default: app } = await import('../dist/app.js');
const server = app.listen(0);
await new Promise(resolve => server.once('listening', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
async function request(path, body, method = 'POST') {
  const response = await fetch(base + path, body === undefined ? {} : {
    method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, 200, JSON.stringify(data));
  return data;
}
try {
  const overview = await request('/api/overview');
  assert.equal(overview.days.length, 7);
  assert.equal(typeof overview.forecast.Breakfast, 'number');
  const guest = { is_guest: true, guest_name: 'Test guest', meal_type: 'Breakfast' };
  const pending = await request('/api/kiosk/checkin', guest);
  assert.equal(pending.status, 'PAYMENT_REQUIRED');
  assert.equal((await request('/api/payments'))[0].status, 'PENDING');
  const recorded = await request('/api/kiosk/checkin', { ...guest, confirm_payment: true });
  assert.equal(recorded.status, 'ENTRY_GRANTED');
  assert.equal((await request('/api/payments'))[0].status, 'RECORDED');
  const prices = await request('/api/prices');
  await request('/api/prices', { prices }, 'PUT');
  const menu = await request('/api/menu');
  await request('/api/menu', menu, 'PUT');
  console.log('SQLite smoke tests passed');
} finally {
  await new Promise(resolve => server.close(resolve));
  await unlink(process.env.SQLITE_PATH).catch(() => {});
  await rmdir(dir).catch(() => {});
}
