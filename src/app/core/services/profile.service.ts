import { Injectable, computed, inject, signal } from '@angular/core';
import type { Backend } from './backend';
import { LocalBackend, SupabaseBackend } from './backend';
import { AuthService } from './auth.service';
import { NutritionCalculator } from '../nutrition';
import type { Profile } from '../models';
import { ToastService } from './toast.service';

export interface RecommendedTargets { bmr: number; tdee: number; calories: number; protein: number; carbs: number; fat: number; }

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private local = inject(LocalBackend);
  private supabase = inject(SupabaseBackend);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly profile = signal<Profile | null>(null);
  readonly loaded = signal(false);
  readonly needsOnboarding = computed(() => this.loaded() && !this.profile());

  private backend(): Backend { return this.supabase.getClient() ? this.supabase : this.local; }
  private get uid(): string { return this.auth.user()?.id ?? 'anonymous'; }

  async load() {
    if (!this.auth.user()) return;
    try {
      const p = await this.backend().getProfile(this.uid);
      this.profile.set(p);
    } catch (e) { console.error('profile load failed', e); }
    this.loaded.set(true);
  }

  async save(profile: Profile, opts: { silent?: boolean } = {}) {
    this.profile.set(profile);
    try {
      await this.backend().saveProfile(this.uid, profile);
      if (!opts.silent) this.toast.show('Profile saved');
    } catch (e) {
      console.error('profile save failed', e);
      this.toast.show('Could not save profile', 'error');
    }
  }

  recommended(p: Profile): RecommendedTargets {
    return NutritionCalculator.recommendedGoals(p);
  }

  /** Build a complete profile from body stats; computes all targets. */
  buildProfile(stats: { fullName: string; nickname?: string; sex: Profile['sex']; age: number; heightCm: number; weightKg: number; activityLevel: Profile['activityLevel']; goal: Profile['goal']; weeklyTargetKg: number }): Profile {
    const r = this.recommended({ ...stats } as Profile);
    return {
      ...stats,
      calorieTarget: r.calories,
      proteinTarget: r.protein,
      carbsTarget: r.carbs,
      fatTarget: r.fat,
      waterTargetMl: NutritionCalculator.waterGoalMl(stats.weightKg, stats.activityLevel),
      stepTarget: 8000,
      isCustomTargets: false
    };
  }

  async resetToRecommended() {
    const p = this.profile();
    if (!p) return;
    const r = this.recommended(p);
    await this.save({ ...p, calorieTarget: r.calories, proteinTarget: r.protein, carbsTarget: r.carbs, fatTarget: r.fat, waterTargetMl: NutritionCalculator.waterGoalMl(p.weightKg, p.activityLevel), isCustomTargets: false });
    this.toast.show('Targets reset to recommended');
  }
}
