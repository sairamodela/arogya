import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../core/services/data.service';
import { ProfileService } from '../../core/services/profile.service';
import { NutritionCalculator, type WalkingPace } from '../../core/nutrition';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ToastService } from '../../core/services/toast.service';
import type { ExerciseType } from '../../core/models';
import { todayKey, timeLabel } from '../../core/date-utils';

@Component({
  selector: 'app-health',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, EmptyStateComponent],
  templateUrl: './health.component.html',
  styleUrls: ['./health.component.scss']
})
export class HealthComponent {
  private data = inject(DataService);
  private profileService = inject(ProfileService);
  private toast = inject(ToastService);

  protected readonly dataService = this.data;
  protected readonly profile = this.profileService.profile;
  protected readonly timeLabel = timeLabel;
  protected readonly isToday = () => this.data.day() === todayKey();
  protected readonly dayLabel = () => new Date(this.data.day() + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

  readonly waterPct = computed(() => {
    const target = this.profile()?.waterTargetMl ?? 2000;
    return Math.min(100, Math.round((this.data.waterMl() / target) * 100));
  });

  readonly glassCount = computed(() => Math.min(16, Math.max(6, Math.ceil((this.profile()?.waterTargetMl ?? 2000) / 250))));
  readonly glassList = computed(() => Array.from({ length: this.glassCount() }, (_, i) => i));
  readonly filledGlasses = computed(() => Math.floor(this.data.waterMl() / 250));
  readonly hasPartial = computed(() => this.data.waterMl() % 250 !== 0);
  readonly partialPct = computed(() => ((this.data.waterMl() % 250) / 250) * 100);

  // steps & walking
  readonly stepsInput = signal(0);
  readonly pace = signal<WalkingPace>('normal');
  protected readonly paces = NutritionCalculator.WALKING_PACES;
  protected readonly paceOrder: WalkingPace[] = ['slow', 'normal', 'brisk', 'fast'];

  readonly walking = computed(() => {
    const p = this.profile();
    if (!p) return null;
    const steps = this.stepsInput();
    if (steps <= 0) return null;
    return NutritionCalculator.walkingBySteps(steps, this.pace(), p.heightCm, p.weightKg, p.sex);
  });

  readonly exerciseCalories = computed(() => this.data.exerciseLogs().reduce((s, e) => s + e.calories, 0));
  readonly isSteps = (e: { type: string }) => e.type === 'steps';

  // weight
  readonly weightInput = signal(this.profile()?.weightKg ?? 65);
  readonly latestWeight = computed(() => this.data.weightLogs()[0] ?? null);
  readonly bmi = computed(() => {
    const p = this.profile();
    const w = this.latestWeight();
    if (!p || !w) return null;
    return NutritionCalculator.bmi(w.weightKg, p.heightCm);
  });
  readonly bmiCategory = computed(() => this.bmi() ? NutritionCalculator.bmiCategory(this.bmi()!) : null);

  // sparkline points for weight history (last 14, chronological)
  readonly weightPoints = computed(() => {
    const logs = [...this.data.weightLogs()].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt)).slice(-14);
    if (logs.length < 2) return null;
    const min = Math.min(...logs.map(l => l.weightKg));
    const max = Math.max(...logs.map(l => l.weightKg));
    const range = Math.max(max - min, 0.5);
    const W = 280, H = 90, pad = 8;
    return logs.map((l, i) => {
      const x = pad + (i / (logs.length - 1)) * (W - pad * 2);
      const y = H - pad - ((l.weightKg - min) / range) * (H - pad * 2);
      return { x, y, w: l.weightKg, label: l.loggedAt.slice(5, 10) };
    });
  });

  readonly sparkPoints = computed(() => {
    const pts = this.weightPoints();
    if (!pts) return '';
    return pts.map(pt => `${pt.x},${pt.y}`).join(' ');
  });

  async addWater(amount: number) {
    try { await this.data.addWater(amount); }
    catch (e) { console.error(e); this.toast.show('Could not save water — try again', 'error'); }
  }
  async undoWater() {
    try { await this.data.undoWater(); }
    catch (e) { console.error(e); this.toast.show('Could not undo — try again', 'error'); }
  }

  async logSteps() {
    const steps = this.stepsInput();
    if (steps <= 0) return;
    try {
      const w = this.walking();
      await this.data.addExercise({ type: 'steps', steps, calories: w?.calories ?? 0, distanceKm: w?.distanceKm });
      this.stepsInput.set(0);
      this.toast.show('Steps logged');
    } catch (e) {
      console.error(e);
      this.toast.show('Could not save steps — try again', 'error');
    }
  }

  async logWorkout(name: string, durationMin: number, met: number) {
    const p = this.profile();
    if (!p) return;
    try {
      const kcal = Math.round(NutritionCalculator.activityKcalPerMin(met, p.weightKg) * durationMin);
      await this.data.addExercise({ type: 'gym', name, durationMin, calories: kcal });
      this.toast.show(`Logged ${name} — ~${kcal} kcal burned`);
    } catch (e) {
      console.error(e);
      this.toast.show('Could not save workout — try again', 'error');
    }
  }

  async logWeight() {
    const w = Number(this.weightInput());
    const p = this.profile();
    if (!w || w < 25 || w > 400) { this.toast.show('Enter a valid weight', 'error'); return; }
    try {
      await this.data.addWeight(w);
      if (p && Math.abs(p.weightKg - w) > 0.05) {
        await this.profileService.save({ ...p, weightKg: w }, { silent: true });
      }
      this.toast.show('Weight logged');
    } catch (e) {
      console.error(e);
      this.toast.show('Could not save weight — try again', 'error');
    }
  }

  async removeExercise(id: string) {
    try { await this.data.deleteExercise(id); }
    catch (e) { console.error(e); this.toast.show('Could not delete — try again', 'error'); }
  }
}
