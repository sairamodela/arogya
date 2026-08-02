import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfileService } from '../../core/services/profile.service';
import { ToastService } from '../../core/services/toast.service';
import { NutritionCalculator, GOAL_TARGETS } from '../../core/nutrition';
import type { ActivityLevel, Goal, Profile, Sex } from '../../core/models';
import { LogoComponent } from '../../shared/components/logo/logo.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, LogoComponent, IconComponent],
  templateUrl: './onboarding.component.html',
  styleUrls: ['./onboarding.component.scss']
})
export class OnboardingComponent {
  private auth = inject(AuthService);
  private profileService = inject(ProfileService);
  private router = inject(Router);
  private toast = inject(ToastService);

  /** Full name comes from the account — shown read-only, never re-entered. */
  readonly accountName = computed(() => this.auth.user()?.name ?? '');

  readonly step = signal(1);
  readonly GOAL_TARGETS = GOAL_TARGETS;
  protected readonly sexOptions: Sex[] = ['male', 'female', 'other'];
  protected readonly activityOptions: { id: ActivityLevel; label: string; desc: string }[] = [
    { id: 'sedentary', label: 'Sedentary', desc: 'Desk job, little exercise' },
    { id: 'light', label: 'Lightly active', desc: '1–3 workouts per week' },
    { id: 'moderate', label: 'Moderately active', desc: '3–5 workouts per week' },
    { id: 'active', label: 'Very active', desc: '6–7 workouts per week' },
    { id: 'very_active', label: 'Extremely active', desc: 'Physical job or training 2×/day' }
  ];
  protected readonly goalOptions: { id: Goal; label: string; desc: string }[] = [
    { id: 'lose', label: 'Lose weight', desc: 'Calorie deficit' },
    { id: 'maintain', label: 'Maintain weight', desc: 'Balanced' },
    { id: 'gain', label: 'Gain weight', desc: 'Calorie surplus' }
  ];

  // form state — all EMPTY (placeholder guidance in the UI, no fake pre-filled data)
  nickname = '';
  sex: Sex = 'male';
  age: number | null = null;
  heightCm: number | null = null;
  weightKg: number | null = null;
  activity: ActivityLevel = 'moderate';
  goal: Goal = 'lose';
  weeklyTargetKg = -0.5;

  error = signal('');
  saving = signal(false);

  // NOTE: plain getter, NOT computed() — computed() only re-runs when a signal
  // it reads changes, but these form fields are plain properties, so a computed
  // would stay frozen at its initial value and the button would never enable.
  get step1Valid(): boolean {
    return this.age !== null && this.age >= 13 && this.age <= 100
      && this.heightCm !== null && this.heightCm >= 100 && this.heightCm <= 250
      && this.weightKg !== null && this.weightKg >= 30 && this.weightKg <= 300;
  }

  get preview() {
    if (!this.step1Valid) return null;
    const r = this.profileService.recommended({
      fullName: this.accountName(), nickname: this.nickname, sex: this.sex, age: this.age, heightCm: this.heightCm, weightKg: this.weightKg,
      activityLevel: this.activity, goal: this.goal, weeklyTargetKg: this.weeklyTargetKg,
      calorieTarget: 0, proteinTarget: 0, carbsTarget: 0, fatTarget: 0, waterTargetMl: 0, stepTarget: 0, isCustomTargets: false
    } as Profile);
    return { ...r, waterMl: NutritionCalculator.waterGoalMl(Number(this.weightKg ?? 0), this.activity) };
  }

  constructor() {
    // Already onboarded (e.g. visiting /onboarding directly) → go to dashboard
    if (this.profileService.profile()) {
      void this.router.navigate(['/dashboard']);
    }
  }

  /** ✕ Skip — create a sensible default profile so nothing is asked again.
   *  The user can complete details anytime in Profile → Edit. */
  async skip() {
    if (this.saving()) return;
    this.saving.set(true);
    try {
      const profile = this.profileService.buildProfile({
        fullName: this.accountName(), nickname: this.nickname.trim(), sex: this.sex, age: 25,
        heightCm: 170, weightKg: 65, activityLevel: this.activity, goal: this.goal,
        weeklyTargetKg: Number(this.weeklyTargetKg)
      });
      await this.profileService.save(profile, { silent: true });
      this.toast.show('Profile set up with defaults — complete it anytime in Profile', 'info');
      void this.router.navigate(['/dashboard']);
    } catch (e) {
      console.error('skip failed', e);
      this.toast.show('Could not save profile', 'error');
      this.saving.set(false);
    }
  }

  next() { if (this.step() < 3) this.step.update(s => s + 1); }

  back() { if (this.step() > 1) this.step.update(s => s - 1); }

  async finish() {
    this.saving.set(true);
    const profile = this.profileService.buildProfile({
      fullName: this.accountName(), nickname: this.nickname.trim(), sex: this.sex, age: Number(this.age ?? 25),
      heightCm: Number(this.heightCm ?? 170), weightKg: Number(this.weightKg ?? 65),
      activityLevel: this.activity, goal: this.goal, weeklyTargetKg: Number(this.weeklyTargetKg)
    });
    await this.profileService.save(profile, { silent: true });
    this.router.navigate(['/dashboard']);
  }
}
