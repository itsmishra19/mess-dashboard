import { MessEntry } from './types';

export function exportEntriesToCsv(entries: MessEntry[], filename = 'mess-entries.csv'): void {
  const headers = [
    'ID',
    'Date',
    'Meal',
    'Roll No',
    'Student Name',
    'Category',
    'Payment Status',
    'Amount Paid (INR)',
  ];
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [
    headers.join(','),
    ...entries.map((e) =>
      [
        e.id,
        e.entry_date,
        e.meal_type,
        e.roll_no,
        e.student_name,
        e.student_category,
        e.payment_status,
        e.amount_paid,
      ]
        .map(escape)
        .join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
