import { Injectable, computed, inject, signal } from '@angular/core';
import type { Backend } from './backend';
import { LocalBackend, SupabaseBackend } from './backend';
import { AuthService } from './auth.service';
import type { DayTotals, ExerciseLog, MealEntry, WaterLog, WeightLog } from '../models';
import { addDays, isoNow, todayKey, uid } from '../date-utils';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class DataService {
  private local = inject(LocalBackend);
  private supabase = inject(SupabaseBackend);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  /** The day currently being viewed (YYYY-MM-DD). */
  readonly day = signal(todayKey());
  readonly mealEntries = signal<MealEntry[]>([]);
  readonly waterLogs = signal<WaterLog[]>([]);
  readonly exerciseLogs = signal<ExerciseLog[]>([]);
  readonly weightLogs = signal<WeightLog[]>([]);
  readonly loading = signal(false);

  readonly dayTotals = computed<DayTotals>(() => {
    const t: DayTotals = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0 };
    for (const e of this.mealEntries()) {
      t.calories += e.calories * e.quantity;
      t.proteinG += e.proteinG * e.quantity;
      t.carbsG += e.carbsG * e.quantity;
      t.fatG += e.fatG * e.quantity;
      t.fiberG += (e.fiberG ?? 0) * e.quantity;
      t.sugarG += (e.sugarG ?? 0) * e.quantity;
    }
    t.calories = Math.round(t.calories); t.proteinG = Math.round(t.proteinG * 10) / 10;
    t.carbsG = Math.round(t.carbsG * 10) / 10; t.fatG = Math.round(t.fatG * 10) / 10;
    return t;
  });

  readonly waterMl = computed(() => this.waterLogs().reduce((s, w) => s + w.amountMl, 0));
  readonly stepsToday = computed(() => this.exerciseLogs().filter(e => e.type === 'steps').reduce((s, e) => s + (e.steps ?? 0), 0));
  readonly exerciseCalories = computed(() => this.exerciseLogs().filter(e => e.type !== 'steps').reduce((s, e) => s + e.calories, 0));

  private backend(): Backend {
    return this.supabase.getClient() ? this.supabase : this.local;
  }

  private get uid(): string { return this.auth.user()?.id ?? 'anonymous'; }

  /** Load everything for the currently selected day. */
  async loadDay(day = this.day()): Promise<void> {
    this.day.set(day);
    this.loading.set(true);
    try {
      const b = this.backend();
      const [meals, water, exercise, weight] = await Promise.all([
        b.listMealEntries(this.uid, day, day),
        b.listWaterLogs(this.uid, day),
        b.listExerciseLogs(this.uid, day),
        b.listWeightLogs(this.uid, 14)
      ]);
      this.mealEntries.set(meals);
      this.waterLogs.set(water);
      this.exerciseLogs.set(exercise);
      this.weightLogs.set(weight);
    } catch (e) {
      console.error('loadDay failed', e);
      this.toast.show('Could not load data', 'error');
    } finally {
      this.loading.set(false);
    }
  }

  // ---------- Food entries ----------
  async addMeal(partial: { foodName: string; mealType: MealEntry['mealType']; quantity: number; calories: number; proteinG: number; carbsG: number; fatG: number; fiberG?: number; sugarG?: number; foodItemId?: string; loggedAt?: string }) {
    const entry: MealEntry = {
      id: uid(), foodItemId: partial.foodItemId ?? null, foodName: partial.foodName,
      mealType: partial.mealType, quantity: partial.quantity,
      calories: partial.calories, proteinG: partial.proteinG, carbsG: partial.carbsG, fatG: partial.fatG,
      fiberG: partial.fiberG ?? 0, sugarG: partial.sugarG ?? 0,
      loggedAt: partial.loggedAt ?? `${this.day()}T${timeNow()}`
    };
    await this.backend().saveMealEntry(this.uid, entry);
    await this.loadDay();
    return entry;
  }

  async updateMealQuantity(id: string, quantity: number) {
    const entry = this.mealEntries().find(e => e.id === id);
    if (!entry || quantity <= 0) return;
    await this.backend().saveMealEntry(this.uid, { ...entry, quantity });
    await this.loadDay();
  }

  async deleteMeal(id: string) {
    await this.backend().deleteMealEntry(this.uid, id);
    await this.loadDay();
  }

  // ---------- Water ----------
  async addWater(amountMl: number) {
    await this.backend().addWaterLog(this.uid, { id: uid(), amountMl, loggedAt: isoNow() });
    await this.loadDay();
  }

  async undoWater() {
    const last = this.waterLogs().at(-1);
    if (!last) return;
    await this.backend().deleteWaterLog(this.uid, last.id);
    await this.loadDay();
  }

  // ---------- Weight ----------
  async addWeight(weightKg: number) {
    await this.backend().addWeightLog(this.uid, { id: uid(), weightKg, loggedAt: isoNow() });
    await this.loadDay();
  }

  async deleteWeight(id: string) {
    await this.backend().deleteWeightLog(this.uid, id);
    await this.loadDay();
  }

  // ---------- Exercise ----------
  async addExercise(e: Omit<ExerciseLog, 'id' | 'loggedAt'> & { loggedAt?: string }) {
    await this.backend().addExerciseLog(this.uid, { ...e, id: uid(), loggedAt: e.loggedAt ?? isoNow() });
    await this.loadDay();
  }

  async deleteExercise(id: string) {
    await this.backend().deleteExerciseLog(this.uid, id);
    await this.loadDay();
  }

  /** Weekly calorie totals for the last 7 days ending at `day`. */
  async weeklyCalories(day: string): Promise<{ day: string; calories: number }[]> {
    const b = this.backend();
    const from = addDays(day, -6);
    const all = await b.listMealEntries(this.uid, from, day);
    const map = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const k = addDays(day, -i);
      map.set(k, 0);
    }
    for (const e of all) {
      const k = e.loggedAt.slice(0, 10);
      if (map.has(k)) map.set(k, (map.get(k) ?? 0) + e.calories * e.quantity);
    }
    return [...map.entries()].map(([k, v]) => ({ day: k, calories: Math.round(v) }));
  }
}

function timeNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;
}
