import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataService } from '../../core/services/data.service';
import { ProfileService } from '../../core/services/profile.service';
import { ToastService } from '../../core/services/toast.service';
import { NutritionCalculator } from '../../core/nutrition';
import { CalorieRingComponent } from '../../shared/components/calorie-ring/calorie-ring.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { addDays, prettyDay, isToday, timeLabel } from '../../core/date-utils';
import { MEAL_TYPES, type MealEntry } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, CalorieRingComponent, IconComponent, EmptyStateComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent {
  private data = inject(DataService);
  private profileService = inject(ProfileService);
  private toast = inject(ToastService);

  protected readonly dataService = this.data;
  protected readonly profile = this.profileService.profile;
  protected readonly isToday = isToday;
  protected readonly prettyDay = prettyDay;
  protected readonly timeLabel = timeLabel;
  protected readonly MEAL_TYPES = MEAL_TYPES;
  protected readonly calc = NutritionCalculator;
  protected readonly Math = Math;

  mealKcal(entries: { calories: number; quantity: number }[]): number {
    return Math.round(entries.reduce((s, e) => s + e.calories * e.quantity, 0));
  }

  bmiCategoryLabel(): string {
    const p = this.profile();
    const w = this.latestWeight();
    if (!p || !w) return '';
    return NutritionCalculator.bmiCategory(NutritionCalculator.bmi(w.weightKg, p.heightCm)).label;
  }

  readonly totals = this.data.dayTotals;
  readonly waterPct = computed(() => {
    const target = this.profile()?.waterTargetMl ?? 2000;
    return Math.min(100, Math.round((this.data.waterMl() / target) * 100));
  });
  readonly stepsPct = computed(() => {
    const target = this.profile()?.stepTarget ?? 8000;
    return Math.min(100, Math.round((this.data.stepsToday() / target) * 100));
  });
  readonly caloriesLeft = computed(() => {
    const target = this.profile()?.calorieTarget ?? 2000;
    return target - this.totals().calories;
  });
  readonly macroPct = computed(() => {
    const p = this.profile();
    const t = this.totals();
    const pct = (v: number, target: number) => Math.min(100, Math.round((v / Math.max(target, 1)) * 100));
    return {
      protein: pct(t.proteinG, p?.proteinTarget ?? 100),
      carbs: pct(t.carbsG, p?.carbsTarget ?? 250),
      fat: pct(t.fatG, p?.fatTarget ?? 60)
    };
  });
  readonly latestWeight = computed(() => this.data.weightLogs()[0] ?? null);
  readonly bmi = computed(() => {
    const p = this.profile();
    if (!p || !this.latestWeight()) return null;
    return NutritionCalculator.bmi(this.latestWeight()!.weightKg, p.heightCm);
  });
  readonly entriesByMeal = computed(() => {
    const map = new Map<string, MealEntry[]>();
    for (const m of MEAL_TYPES) map.set(m.id, []);
    for (const e of this.data.mealEntries()) map.get(e.mealType)?.push(e);
    return map;
  });
  readonly entriesCount = computed(() => this.data.mealEntries().length);

  prevDay() { this.data.loadDay(addDays(this.data.day(), -1)); }
  nextDay() { this.data.loadDay(addDays(this.data.day(), 1)); }
  today() { this.data.loadDay(); }

  async addWater() {
    try { await this.data.addWater(250); }
    catch (e) { console.error(e); this.toast.show('Could not save water — try again', 'error'); }
  }
  async undoWater() {
    try { await this.data.undoWater(); }
    catch (e) { console.error(e); this.toast.show('Could not undo — try again', 'error'); }
  }
  async addSteps(amount: number) {
    try {
      await this.data.addExercise({ type: 'steps', steps: amount, calories: Math.round((amount / 2000) * 100) });
    } catch (e) {
      console.error(e);
      this.toast.show('Could not save steps — try again', 'error');
    }
  }
}
