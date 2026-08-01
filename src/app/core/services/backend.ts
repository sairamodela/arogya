// ============================================================
// Storage backend abstraction — LocalBackend (localStorage,
// works today) and SupabaseBackend (cloud, auto-enabled when
// environment keys are set). Same interface, zero UI changes.
// ============================================================
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { ExerciseLog, FoodItem, LocalUserData, MealEntry, MealPreset, Profile, WaterLog, WeightLog } from '../models';
import { StorageService } from './storage.service';

export interface Backend {
  readonly isRemote: boolean;
  init(): Promise<void>;
  getProfile(uid: string): Promise<Profile | null>;
  saveProfile(uid: string, p: Profile): Promise<void>;
  listMealEntries(uid: string, fromDay: string, toDay: string): Promise<MealEntry[]>;
  saveMealEntry(uid: string, e: MealEntry): Promise<void>;
  deleteMealEntry(uid: string, id: string): Promise<void>;
  listWaterLogs(uid: string, day: string): Promise<WaterLog[]>;
  addWaterLog(uid: string, w: WaterLog): Promise<void>;
  deleteWaterLog(uid: string, id: string): Promise<void>;
  listWeightLogs(uid: string, limit: number): Promise<WeightLog[]>;
  addWeightLog(uid: string, w: WeightLog): Promise<void>;
  deleteWeightLog(uid: string, id: string): Promise<void>;
  listExerciseLogs(uid: string, day: string): Promise<ExerciseLog[]>;
  addExerciseLog(uid: string, e: ExerciseLog): Promise<void>;
  deleteExerciseLog(uid: string, id: string): Promise<void>;
  listCustomFoods(uid: string): Promise<FoodItem[]>;
  saveCustomFood(uid: string, f: FoodItem): Promise<void>;
  deleteCustomFood(uid: string, id: string): Promise<void>;
  listPresets(uid: string): Promise<MealPreset[]>;
  savePreset(uid: string, p: MealPreset): Promise<void>;
  deletePreset(uid: string, id: string): Promise<void>;
}

const DATA_KEY = (uid: string) => `arogya_data_${uid}`;

function emptyData(): LocalUserData {
  return { profile: null, mealEntries: [], waterLogs: [], weightLogs: [], exerciseLogs: [], customFoods: [], presets: [] };
}

@Injectable({ providedIn: 'root' })
export class LocalBackend implements Backend {
  readonly isRemote = false;
  constructor(private storage: StorageService) {}
  async init() {}

  private data(uid: string): LocalUserData {
    return this.storage.get<LocalUserData>(DATA_KEY(uid)) ?? emptyData();
  }
  private save(uid: string, d: LocalUserData) { this.storage.set(DATA_KEY(uid), d); }

  async getProfile(uid: string) { return this.data(uid).profile; }
  async saveProfile(uid: string, p: Profile) { const d = this.data(uid); d.profile = p; this.save(uid, d); }

  async listMealEntries(uid: string, fromDay: string, toDay: string) {
    const d = this.data(uid);
    return d.mealEntries.filter(e => { const k = e.loggedAt.slice(0, 10); return k >= fromDay && k <= toDay; })
      .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  }
  async saveMealEntry(uid: string, e: MealEntry) {
    const d = this.data(uid);
    const i = d.mealEntries.findIndex(x => x.id === e.id);
    if (i >= 0) d.mealEntries[i] = e; else d.mealEntries.push(e);
    this.save(uid, d);
  }
  async deleteMealEntry(uid: string, id: string) {
    const d = this.data(uid); d.mealEntries = d.mealEntries.filter(x => x.id !== id); this.save(uid, d);
  }

  async listWaterLogs(uid: string, day: string) {
    return this.data(uid).waterLogs.filter(w => w.loggedAt.slice(0, 10) === day);
  }
  async addWaterLog(uid: string, w: WaterLog) { const d = this.data(uid); d.waterLogs.push(w); this.save(uid, d); }
  async deleteWaterLog(uid: string, id: string) {
    const d = this.data(uid); d.waterLogs = d.waterLogs.filter(x => x.id !== id); this.save(uid, d);
  }

  async listWeightLogs(uid: string, limit: number) {
    return this.data(uid).weightLogs.sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)).slice(0, limit);
  }
  async addWeightLog(uid: string, w: WeightLog) { const d = this.data(uid); d.weightLogs.push(w); this.save(uid, d); }
  async deleteWeightLog(uid: string, id: string) {
    const d = this.data(uid); d.weightLogs = d.weightLogs.filter(x => x.id !== id); this.save(uid, d);
  }

  async listExerciseLogs(uid: string, day: string) {
    return this.data(uid).exerciseLogs.filter(e => e.loggedAt.slice(0, 10) === day);
  }
  async addExerciseLog(uid: string, e: ExerciseLog) { const d = this.data(uid); d.exerciseLogs.push(e); this.save(uid, d); }
  async deleteExerciseLog(uid: string, id: string) {
    const d = this.data(uid); d.exerciseLogs = d.exerciseLogs.filter(x => x.id !== id); this.save(uid, d);
  }

  async listCustomFoods(uid: string) { return this.data(uid).customFoods; }
  async saveCustomFood(uid: string, f: FoodItem) {
    const d = this.data(uid);
    const i = d.customFoods.findIndex(x => x.id === f.id);
    if (i >= 0) d.customFoods[i] = f; else d.customFoods.push(f);
    this.save(uid, d);
  }
  async deleteCustomFood(uid: string, id: string) {
    const d = this.data(uid); d.customFoods = d.customFoods.filter(x => x.id !== id); this.save(uid, d);
  }

  async listPresets(uid: string) { return this.data(uid).presets; }
  async savePreset(uid: string, p: MealPreset) {
    const d = this.data(uid);
    const i = d.presets.findIndex(x => x.id === p.id);
    if (i >= 0) d.presets[i] = p; else d.presets.push(p);
    this.save(uid, d);
  }
  async deletePreset(uid: string, id: string) {
    const d = this.data(uid); d.presets = d.presets.filter(x => x.id !== id); this.save(uid, d);
  }
}

// ---------- Supabase (cloud) backend ----------
// Type-only import (erased at compile time). The SDK itself is loaded
// lazily in init() so local/demo users never download it.
import type { SupabaseClient } from '@supabase/supabase-js';

function rowToMeal(r: any): MealEntry {
  return {
    id: r.id, foodItemId: r.food_item_id, foodName: r.food_name, mealType: r.meal_type,
    quantity: Number(r.quantity), calories: Number(r.calories), proteinG: Number(r.protein_g),
    carbsG: Number(r.carbs_g), fatG: Number(r.fat_g), fiberG: r.fiber_g ? Number(r.fiber_g) : 0,
    sugarG: r.sugar_g ? Number(r.sugar_g) : 0, loggedAt: r.logged_at
  };
}

@Injectable({ providedIn: 'root' })
export class SupabaseBackend implements Backend {
  readonly isRemote = true;
  private client: SupabaseClient | null = null;

  constructor(private storage: StorageService) {}

  async init() {
    if (!environment.supabaseUrl || !environment.supabaseAnonKey) return;
    const { createClient } = await import('@supabase/supabase-js');
    this.client = createClient(environment.supabaseUrl, environment.supabaseAnonKey);
  }

  getClient(): SupabaseClient | null { return this.client; }

  async getProfile(uid: string) {
    const { data } = await this.client!.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (!data) return null;
    return {
      fullName: data.full_name ?? '', nickname: data.nickname ?? undefined, sex: data.sex ?? 'male', age: data.age ?? 25,
      heightCm: Number(data.height_cm ?? 170), weightKg: Number(data.weight_kg ?? 65),
      activityLevel: data.activity_level ?? 'moderate', goal: data.goal ?? 'maintain',
      weeklyTargetKg: Number(data.weekly_target_kg ?? 0),
      calorieTarget: data.calorie_target, proteinTarget: data.protein_target,
      carbsTarget: data.carbs_target, fatTarget: data.fat_target,
      waterTargetMl: data.water_target_ml, stepTarget: data.step_target,
      isCustomTargets: data.is_custom_targets ?? false
    } as Profile;
  }

  async saveProfile(uid: string, p: Profile) {
    await this.client!.from('profiles').upsert({
      id: uid, full_name: p.fullName, nickname: p.nickname ?? null, sex: p.sex, age: p.age, height_cm: p.heightCm,
      weight_kg: p.weightKg, activity_level: p.activityLevel, goal: p.goal,
      weekly_target_kg: p.weeklyTargetKg, calorie_target: p.calorieTarget,
      protein_target: p.proteinTarget, carbs_target: p.carbsTarget, fat_target: p.fatTarget,
      water_target_ml: p.waterTargetMl, step_target: p.stepTarget, is_custom_targets: p.isCustomTargets
    });
  }

  async listMealEntries(uid: string, fromDay: string, toDay: string) {
    const { data } = await this.client!.from('meal_entries')
      .select('*').eq('user_id', uid)
      .gte('logged_at', `${fromDay}T00:00:00`).lt('logged_at', `${addDay(toDay)}T00:00:00`)
      .order('logged_at', { ascending: true });
    return (data ?? []).map(rowToMeal);
  }

  async saveMealEntry(uid: string, e: MealEntry) {
    await this.client!.from('meal_entries').upsert({
      id: e.id, user_id: uid, food_item_id: e.foodItemId, food_name: e.foodName,
      meal_type: e.mealType, quantity: e.quantity, calories: e.calories,
      protein_g: e.proteinG, carbs_g: e.carbsG, fat_g: e.fatG,
      fiber_g: e.fiberG ?? 0, sugar_g: e.sugarG ?? 0, logged_at: e.loggedAt
    });
  }

  async deleteMealEntry(uid: string, id: string) {
    await this.client!.from('meal_entries').delete().eq('id', id).eq('user_id', uid);
  }

  async listWaterLogs(uid: string, day: string) {
    const { data } = await this.client!.from('water_logs').select('*').eq('user_id', uid)
      .gte('logged_at', `${day}T00:00:00`).lt('logged_at', `${addDay(day)}T00:00:00`);
    return (data ?? []).map((r: any) => ({ id: r.id, amountMl: r.amount_ml, loggedAt: r.logged_at }));
  }

  async addWaterLog(uid: string, w: WaterLog) {
    await this.client!.from('water_logs').insert({ id: w.id, user_id: uid, amount_ml: w.amountMl, logged_at: w.loggedAt });
  }

  async deleteWaterLog(uid: string, id: string) {
    await this.client!.from('water_logs').delete().eq('id', id).eq('user_id', uid);
  }

  async listWeightLogs(uid: string, limit: number) {
    const { data } = await this.client!.from('weight_logs').select('*').eq('user_id', uid)
      .order('logged_at', { ascending: false }).limit(limit);
    return (data ?? []).map((r: any) => ({ id: r.id, weightKg: Number(r.weight_kg), loggedAt: r.logged_at }));
  }

  async addWeightLog(uid: string, w: WeightLog) {
    await this.client!.from('weight_logs').insert({ id: w.id, user_id: uid, weight_kg: w.weightKg, logged_at: w.loggedAt });
  }

  async deleteWeightLog(uid: string, id: string) {
    await this.client!.from('weight_logs').delete().eq('id', id).eq('user_id', uid);
  }

  async listExerciseLogs(uid: string, day: string) {
    const { data } = await this.client!.from('exercise_logs').select('*').eq('user_id', uid)
      .gte('logged_at', `${day}T00:00:00`).lt('logged_at', `${addDay(day)}T00:00:00`);
    return (data ?? []).map((r: any) => ({
      id: r.id, type: r.type, name: r.name, durationMin: r.duration_min, steps: r.steps,
      distanceKm: r.distance_km, calories: r.calories, loggedAt: r.logged_at
    }));
  }

  async addExerciseLog(uid: string, e: ExerciseLog) {
    await this.client!.from('exercise_logs').insert({
      id: e.id, user_id: uid, type: e.type, name: e.name, duration_min: e.durationMin,
      steps: e.steps, distance_km: e.distanceKm, calories: e.calories, logged_at: e.loggedAt
    });
  }

  async deleteExerciseLog(uid: string, id: string) {
    await this.client!.from('exercise_logs').delete().eq('id', id).eq('user_id', uid);
  }

  async listCustomFoods(uid: string) {
    const { data } = await this.client!.from('food_items').select('*').eq('user_id', uid).eq('source', 'user');
    return (data ?? []).map((r: any): FoodItem => ({
      id: r.id, name: r.name, brand: r.brand, source: 'user', barcode: r.barcode,
      servingSizeG: r.serving_size_g, servingLabel: r.serving_label, calories: Number(r.calories),
      proteinG: Number(r.protein_g), carbsG: Number(r.carbs_g), fatG: Number(r.fat_g),
      fiberG: r.fiber_g ?? undefined, sugarG: r.sugar_g ?? undefined, imageUrl: r.image_url ?? undefined,
      shared: r.shared ?? false
    }));
  }

  async saveCustomFood(uid: string, f: FoodItem) {
    await this.client!.from('food_items').upsert({
      id: f.id, user_id: uid, source: 'user', name: f.name, brand: f.brand, barcode: f.barcode,
      serving_size_g: f.servingSizeG, serving_label: f.servingLabel, calories: f.calories,
      protein_g: f.proteinG, carbs_g: f.carbsG, fat_g: f.fatG, fiber_g: f.fiberG ?? 0, sugar_g: f.sugarG ?? 0
    });
  }

  async deleteCustomFood(uid: string, id: string) {
    await this.client!.from('food_items').delete().eq('id', id).eq('user_id', uid);
  }

  async listPresets(uid: string) { return []; }
  async savePreset(uid: string, p: MealPreset) {}
  async deletePreset(uid: string, id: string) {}
}

function addDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
