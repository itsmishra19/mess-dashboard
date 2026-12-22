import {
  AttendanceResponse,
  AuthUser,
  MealFeedback,
  MealPrice,
  MealType,
  MenuMeta,
  Overview,
  PaymentRequest,
  MessEntry,
  Student,
  TodayStats,
  WeeklyMenuRow,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('The API returned an unexpected response. Please try again.');
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data as T;
}

export const api = {
  getOverview: () => request<Overview>('/api/overview'),
  getPayments: () => request<PaymentRequest[]>('/api/payments'),
  login: (body: { role: 'student' | 'admin' | 'vendor'; roll_no?: string; password?: string }) =>
    request<AuthUser>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  kioskCheckin: (body: {
    roll_no?: string;
    meal_type: MealType;
    confirm_payment?: boolean;
    is_guest?: boolean;
    guest_name?: string;
  }) =>
    request<{
      status: 'ENTRY_GRANTED' | 'PAYMENT_REQUIRED' | 'ALREADY_CHECKED_IN' | 'NOT_FOUND';
      student?: Student;
      entry?: MessEntry;
      price?: number;
      meal_type?: MealType;
      is_guest?: boolean;
      guest_name?: string;
      roll_no?: string;
    }>('/api/kiosk/checkin', { method: 'POST', body: JSON.stringify(body) }),

  getStudents: () => request<Student[]>('/api/students'),
  createStudent: (body: Omit<Student, 'id' | 'created_at'>) =>
    request<Student>('/api/students', { method: 'POST', body: JSON.stringify(body) }),
  updateStudent: (id: number, body: Omit<Student, 'id' | 'created_at'>) =>
    request<Student>(`/api/students/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteStudent: (id: number) => request<{ ok: boolean }>(`/api/students/${id}`, { method: 'DELETE' }),

  getAttendance: (rollNo: string, days = 15) =>
    request<AttendanceResponse>(`/api/attendance/${encodeURIComponent(rollNo)}?days=${days}`),

  getTodayStats: () => request<TodayStats>('/api/stats/today'),

  getEntries: (filters: { date?: string; from?: string; to?: string; meal_type?: string; roll_no?: string }) => {
    const params = new URLSearchParams();
    if (filters.date) params.set('date', filters.date);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    if (filters.meal_type) params.set('meal_type', filters.meal_type);
    if (filters.roll_no) params.set('roll_no', filters.roll_no);
    return request<MessEntry[]>(`/api/entries?${params.toString()}`);
  },

  getMenu: () => request<{ meta: MenuMeta; rows: WeeklyMenuRow[] }>('/api/menu'),
  updateMenu: (body: { meta: MenuMeta; rows: WeeklyMenuRow[] }) =>
    request<{ ok: boolean }>('/api/menu', { method: 'PUT', body: JSON.stringify(body) }),

  getPrices: () => request<MealPrice[]>('/api/prices'),
  updatePrices: (prices: MealPrice[]) =>
    request<{ ok: boolean }>('/api/prices', { method: 'PUT', body: JSON.stringify({ prices }) }),

  getFeedback: () => request<MealFeedback[]>('/api/feedback'),
  submitFeedback: (body: {
    roll_no: string;
    student_name: string;
    meal_type: MealType;
    rating: number;
    comment: string;
  }) => request<MealFeedback>('/api/feedback', { method: 'POST', body: JSON.stringify(body) }),
};
