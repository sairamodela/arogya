// ============================================================
// Arogya Nutrition Engine — pure TypeScript, no Angular deps.
// Ported & extended from the original NutriTrack calculator
// (Mifflin-St Jeor BMR, goal-based targets, Compendium METs).
// ============================================================
import type { ActivityLevel, Goal, Sex } from './models';

export type WalkingPace = 'slow' | 'normal' | 'brisk' | 'fast';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9
};

export const GOAL_TARGETS: Record<Goal, { value: number; label: string; calorieAdjustment: number }[]> = {
  lose: [
    { value: -0.25, label: 'Lose 0.25 kg / week', calorieAdjustment: -275 },
    { value: -0.5, label: 'Lose 0.5 kg / week', calorieAdjustment: -550 },
    { value: -0.75, label: 'Lose 0.75 kg / week', calorieAdjustment: -825 },
    { value: -1, label: 'Lose 1 kg / week', calorieAdjustment: -1100 }
  ],
  maintain: [{ value: 0, label: 'Maintain weight', calorieAdjustment: 0 }],
  gain: [
    { value: 0.25, label: 'Gain 0.25 kg / week', calorieAdjustment: 275 },
    { value: 0.5, label: 'Gain 0.5 kg / week', calorieAdjustment: 550 }
  ]
};

const PROTEIN_MULTIPLIER: Record<Goal, number> = { lose: 2.0, maintain: 1.6, gain: 1.8 };

export class NutritionCalculator {
  static bmr(sex: Sex, age: number, heightCm: number, weightKg: number): number {
    const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
    return sex === 'male' ? base + 5 : base - 161;   // 'other' uses the female formula (most common standard)
  }

  static tdee(bmr: number, activity: ActivityLevel): number {
    return bmr * ACTIVITY_MULTIPLIERS[activity];
  }

  static targetCalories(tdee: number, goal: Goal, weeklyTargetKg: number, sex: Sex): number {
    const option = GOAL_TARGETS[goal].find(t => Math.abs(t.value - weeklyTargetKg) < 0.001) ?? GOAL_TARGETS[goal][0];
    const min = sex === 'male' ? 1500 : 1200;
    return Math.max(Math.round(tdee + option.calorieAdjustment), min);
  }

  static macros(calories: number, weightKg: number, goal: Goal) {
    const protein = weightKg * PROTEIN_MULTIPLIER[goal];
    const fat = (calories * 0.25) / 9;
    const carbCalories = Math.max(0, calories - protein * 4 - fat * 9);
    return {
      calories: Math.round(calories),
      protein: Math.round(protein),
      fat: Math.round(fat),
      carbs: Math.round(carbCalories / 4)
    };
  }

  static waterGoalMl(weightKg: number, activity: ActivityLevel): number {
    const bonus: Record<ActivityLevel, number> = {
      sedentary: 0, light: 250, moderate: 500, active: 750, very_active: 1000
    };
    return Math.round(weightKg * 35 + bonus[activity]);
  }

  static recommendedGoals(profile: {
    sex: Sex; age: number; heightCm: number; weightKg: number;
    activityLevel: ActivityLevel; goal: Goal; weeklyTargetKg: number;
  }) {
    const bmr = this.bmr(profile.sex, profile.age, profile.heightCm, profile.weightKg);
    const tdee = this.tdee(bmr, profile.activityLevel);
    const calories = this.targetCalories(tdee, profile.goal, profile.weeklyTargetKg, profile.sex);
    const macros = this.macros(calories, profile.weightKg, profile.goal);
    return { bmr: Math.round(bmr), tdee: Math.round(tdee), ...macros };
  }

  // ---------- Walking / steps (Compendium of Physical Activities METs) ----------
  static readonly WALKING_PACES: Record<WalkingPace, { label: string; speedKmh: number; met: number }> = {
    slow:   { label: 'Slow',   speedKmh: 3.2, met: 2.8 },
    normal: { label: 'Normal', speedKmh: 4.8, met: 3.5 },
    brisk:  { label: 'Brisk',  speedKmh: 5.6, met: 4.5 },
    fast:   { label: 'Fast',   speedKmh: 6.4, met: 5.8 }
  };

  static stepLengthM(heightCm: number, sex: Sex): number {
    const factor = sex === 'female' ? 0.413 : 0.415;
    return (heightCm * factor) / 100;
  }

  static walkingBySteps(steps: number, pace: WalkingPace, heightCm: number, weightKg: number, sex: Sex) {
    const p = this.WALKING_PACES[pace];
    const stepLengthM = this.stepLengthM(heightCm, sex);
    const distanceKm = (steps * stepLengthM) / 1000;
    const timeHours = distanceKm / p.speedKmh;
    const calories = Math.round(p.met * weightKg * timeHours);
    return { pace: p.label, speedKmh: p.speedKmh, met: p.met, stepLengthM, distanceKm: round2(distanceKm), timeHours: round2(timeHours), calories };
  }

  static walkingByDistance(distanceKm: number, pace: WalkingPace, weightKg: number) {
    const p = this.WALKING_PACES[pace];
    const timeHours = distanceKm / p.speedKmh;
    const calories = Math.round(p.met * weightKg * timeHours);
    return { pace: p.label, speedKmh: p.speedKmh, met: p.met, distanceKm: round2(distanceKm), timeHours: round2(timeHours), calories };
  }

  /** Estimated kcal burned per minute for common activities (MET × 3.5 × kg / 200). */
  static activityKcalPerMin(met: number, weightKg: number): number {
    return (met * 3.5 * weightKg) / 200;
  }

  /** Servings for an eaten weight in grams (4-decimal precision so 100 g doesn't drift). */
  static servingsForGrams(servingSizeG: number, grams: number): number {
    if (!servingSizeG || servingSizeG <= 0) return Math.max(0.01, Math.round(grams * 100) / 100);
    return Math.max(0.01, Math.round((grams / servingSizeG) * 10000) / 10000);
  }

  /** Grams shown for a given number of servings. */
  static gramsForServings(servingSizeG: number, servings: number): number {
    return Math.round(servings * (servingSizeG || 1));
  }

  static bmi(weightKg: number, heightCm: number): number {
    const h = heightCm / 100;
    return round1(weightKg / (h * h));
  }

  static bmiCategory(bmi: number): { label: string; tone: 'ok' | 'warn' | 'bad' } {
    if (bmi < 18.5) return { label: 'Underweight', tone: 'warn' };
    if (bmi < 25) return { label: 'Healthy', tone: 'ok' };
    if (bmi < 30) return { label: 'Overweight', tone: 'warn' };
    return { label: 'Obese', tone: 'bad' };
  }
}

function round2(n: number): number { return Math.round(n * 100) / 100; }
function round1(n: number): number { return Math.round(n * 10) / 10; }
