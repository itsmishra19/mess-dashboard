# Hostel Mess Dashboard

## Local development

Install dependencies from the repository root.

```powershell
npm ci
npm --prefix server ci
npm --prefix client ci
```

Run `npm run dev:server` and `npm run dev:client` in separate terminals. Open the Vite URL shown in the client terminal.

## Database selection

- With `DATABASE_URL` set, the server uses PostgreSQL and creates the required tables on startup. A new PostgreSQL database starts with meal prices and an empty weekly menu. Existing SQLite records are not automatically imported.
- Without `DATABASE_URL`, the server uses SQLite through sql.js. Local development stores the file at `server/mess.db`. Set `SQLITE_PATH` to override the path.
- On Vercel, SQLite defaults to the temporary filesystem. Data can disappear on restart or differ between instances. Use PostgreSQL for durable attendance records.

## Vercel

Import the repository at its root using the Services configuration in `vercel.json`. Optionally set `DATABASE_URL` in the Vercel project environment variables and redeploy. Without it, SQLite is used.

Set `VITE_UPI_ID` to the college mess UPI ID at build time to display a payment QR code. Payment confirmation is manual. Pending and recorded requests appear in Mess Records.

## Features

- Admin and vendor overview with seven-day attendance, recent check-ins, ratings and demand estimates.
- Demand estimates average the previous four matching weekdays that have records. They are planning estimates.
- Student QR codes contain the roll number. The kiosk supports camera scanning where the browser provides BarcodeDetector, and keyboard scanners can enter the roll number in the normal field.
- Student meal reminders appear in the dashboard. They use the device's local time.
- CSV and Excel exports contain the currently loaded, filtered records, up to the API limit of 500.
- The theme toggle is saved in the browser.

## Verification

```powershell
npm run build
node server/test/smoke.mjs
```

The smoke test uses an isolated temporary SQLite database.
