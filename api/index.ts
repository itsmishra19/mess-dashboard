import type { IncomingMessage, ServerResponse } from 'http';
import app, { ensureDb } from '../server/src/app.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ensureDb();
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
