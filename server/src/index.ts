import app, { ensureDb } from './app.js';

const PORT = 3001;

await ensureDb();

app.listen(PORT, () => {
  console.log(`Hostel Mess Server running at http://localhost:${PORT}`);
});
