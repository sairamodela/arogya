// ============ Domain models (single source of truth) ============

export type Sex = 'male' | 'female' | 'other';
export type Goal = 'lose' | 'maintain' | 'gain';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type ExerciseType = 'steps' | 'walking' | 'running' | 'gym' | 'cycling' | 'sports' | 'other';

export const MEAL_TYPES: { id: MealType; label: string; icon: string }[] = [
  { id: 'breakfast', label: 'Breakfast', icon: 'sunrise' },
  { id: 'lunch', label: 'Lunch', icon: 'sun' },
  { id: 'dinner', label: 'Dinner', icon: 'moon' },
  { id: 'snack', label: 'Snacks', icon: 'cookie' }
];

export const ACTIVITY_LEVELS: { id: ActivityLevel; label: string; multiplier: number }[] = [
  { id: 'sedentary', label: 'Sedentary (desk job)', multiplier: 1.2 },
  { id: 'light', label: 'Light (1–3 workouts/wk)', multiplier: 1.375 },
  { id: 'moderate', label: 'Moderate (3–5 workouts/wk)', multiplier: 1.55 },
  { id: 'active', label: 'Active (6–7 workouts/wk)', multiplier: 1.725 },
  { id: 'very_active', label: 'Very active (physical job)', multiplier: 1.9 }
];

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  source: 'system' | 'user' | 'off';
  barcode?: string;
  servingSizeG?: number;
  servingLabel: string;   // "1 cup (150 g)"
  calories: number;       // kcal per serving
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sugarG?: number;
  imageUrl?: string;
  shared?: boolean;      // community food — visible to everyone (cloud)
}

export interface MealEntry {
  id: string;
  foodItemId?: string | null;
  foodName: string;
  mealType: MealType;
  quantity: number;       // servings
  // snapshot per serving (food data may change later)
  calories: number; proteinG: number; carbsG: number; fatG: number;
  fiberG?: number; sugarG?: number;
  loggedAt: string;       // ISO datetime — date part = the day it belongs to
}

export interface WaterLog { id: string; amountMl: number; loggedAt: string; }
export interface WeightLog { id: string; weightKg: number; loggedAt: string; }

export interface ExerciseLog {
  id: string;
  type: ExerciseType;
  name?: string;
  durationMin?: number;
  steps?: number;
  distanceKm?: number;
  calories: number;
  loggedAt: string;
}

export interface MealPreset {
  id: string;
  name: string;
  mealType: MealType;
  items: { foodItemId: string; quantity: number }[];
}

export interface Profile {
  fullName: string;
  nickname?: string;
  sex: Sex;
  age: number;
  heightCm: number;   // cm
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: Goal;
  weeklyTargetKg: number;   // -0.5, 0, +0.25 …
  // targets (auto-computed, can be overridden)
  calorieTarget: number;
  proteinTarget: number;    // g
  carbsTarget: number;      // g
  fatTarget: number;        // g
  waterTargetMl: number;
  stepTarget: number;
  isCustomTargets: boolean;
}

export interface DayTotals {
  calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; sugarG: number;
}

export interface SessionUser {
  id: string;
  email: string;
  name?: string;
  isDemo: boolean;
  isRemote: boolean;
}

export interface LocalUserData {
  profile: Profile | null;
  mealEntries: MealEntry[];
  waterLogs: WaterLog[];
  weightLogs: WeightLog[];
  exerciseLogs: ExerciseLog[];
  customFoods: FoodItem[];
  presets: MealPreset[];
}
