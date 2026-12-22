import { MessEntry } from './types';

export async function exportEntriesToExcel(entries: MessEntry[], filename = 'mess-entries.xlsx'): Promise<void> {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Mess entries');
  sheet.columns = [
    { header: 'ID', key: 'id' }, { header: 'Date', key: 'entry_date' },
    { header: 'Meal', key: 'meal_type' }, { header: 'Roll No', key: 'roll_no' },
    { header: 'Student Name', key: 'student_name', width: 24 },
    { header: 'Category', key: 'student_category', width: 20 },
    { header: 'Payment Status', key: 'payment_status', width: 20 },
    { header: 'Amount (INR)', key: 'amount_paid' },
  ];
  sheet.addRows(entries);
  sheet.getRow(1).font = { bold: true };
  const buffer = await workbook.xlsx.writeBuffer();
  const bytes = new Uint8Array(buffer);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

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
