export type MealType = 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';

export const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

export const MEAL_TIMINGS: Record<MealType, string> = {
  Breakfast: '7:30 AM – 9:30 AM',
  Lunch: '12:30 PM – 2:30 PM',
  Snacks: '4:30 PM – 6:00 PM',
  Dinner: '7:30 PM – 9:30 PM',
};

export type StudentCategory = 'HOSTELITE' | 'NON_HOSTELITE' | 'GUEST';

export interface Student {
  id: number;
  roll_no: string;
  name: string;
  is_hostelite: number;
  hostel_block: string;
  department: string;
  year: number;
  created_at: string;
}

export interface MessEntry {
  id: number;
  roll_no: string;
  student_name: string;
  is_hostelite: number;
  student_category: StudentCategory;
  entry_date: string;
  meal_type: MealType;
  payment_status: 'FREE_HOSTELITE' | 'PAID_UPI';
  amount_paid: number;
  created_at: string;
}

export interface MealPrice {
  meal_type: MealType;
  price: number;
}

export interface WeeklyMenuRow {
  day_of_week: string;
  breakfast: string;
  lunch: string;
  snacks: string;
  dinner: string;
}

export interface MenuMeta {
  month_title: string;
  vendor_note: string;
}

export interface MealFeedback {
  id: number;
  roll_no: string;
  student_name: string;
  feedback_date: string;
  meal_type: MealType;
  rating: number;
  comment: string;
  created_at: string;
}

export interface AttendanceDay {
  date: string;
  breakfast: boolean;
  lunch: boolean;
  snacks: boolean;
  dinner: boolean;
  present: boolean;
}

export interface AttendanceResponse {
  student: Student;
  summary: {
    totalDays: number;
    daysPresent: number;
    daysAbsent: number;
    totalMeals: number;
  };
  days: AttendanceDay[];
}

export interface TodayStats {
  date: string;
  timings: Record<MealType, string>;
  mealCounts: Record<MealType, number>;
  hosteliteCount: number;
  nonHosteliteCount: number;
  guestCount: number;
  totalEntries: number;
  todayUpiRevenue: number;
  allTimeUpiRevenue: number;
}

export interface Overview {
  days: Array<{ date: string; meals: Record<MealType, number>; total: number }>;
  forecast: Record<MealType, number | null>;
  sampleDays: number;
  ratings: Array<{ meal_type: MealType; average: number; count: number }>;
  recent: MessEntry[];
}

export interface PaymentRequest {
  id: string;
  payer_name: string;
  entry_date: string;
  meal_type: MealType;
  amount: number;
  status: 'PENDING' | 'RECORDED';
}

export type AuthUser =
  | { role: 'student'; student: Student }
  | { role: 'admin'; name: string }
  | { role: 'vendor'; name: string };
