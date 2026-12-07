export type MealType = 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';

export const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

export const MEAL_TIMINGS: Record<MealType, string> = {
  Breakfast: '7:30 AM – 9:30 AM',
  Lunch: '12:30 PM – 2:30 PM',
  Snacks: '4:30 PM – 6:00 PM',
  Dinner: '7:30 PM – 9:30 PM',
};

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export type StudentCategory = 'HOSTELITE' | 'NON_HOSTELITE' | 'GUEST';

export interface Student {
  id: number;
  roll_no: string;
  name: string;
  is_hostelite: number; // 1 or 0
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
  entry_date: string; // YYYY-MM-DD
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
  day_of_week: DayOfWeek;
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
