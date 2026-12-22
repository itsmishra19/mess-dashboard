import app, { ensureDb } from './app.js';

await ensureDb();

export default app;
