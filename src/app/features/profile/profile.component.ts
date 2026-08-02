import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfileService } from '../../core/services/profile.service';
import { ToastService } from '../../core/services/toast.service';
import { ThemeService } from '../../core/services/theme.service';
import { NutritionCalculator, GOAL_TARGETS } from '../../core/nutrition';
import { IconComponent } from '../../shared/components/icon/icon.component';
import type { ActivityLevel, Goal, Profile, Sex } from '../../core/models';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss']
})
export class ProfileComponent {
  private authSvc = inject(AuthService);
  private profileSvc = inject(ProfileService);
  private themeSvc = inject(ThemeService);
  private toastSvc = inject(ToastService);

  protected readonly authService = this.authSvc;
  protected readonly profileService = this.profileSvc;
  protected readonly theme = this.themeSvc;
  protected readonly GOAL_TARGETS = GOAL_TARGETS;
  protected readonly Math = Math;

  readonly editMode = signal(false);
  readonly saving = signal(false);

  // editable copies
  form = {
    firstName: '', lastName: '', nickname: '', sex: 'male' as Sex, age: 30, heightCm: 175, weightKg: 70,
    activityLevel: 'moderate' as ActivityLevel, goal: 'maintain' as Goal, weeklyTargetKg: 0,
    calorieTarget: 2000, proteinTarget: 120, carbsTarget: 250, fatTarget: 60,
    waterTargetMl: 2500, stepTarget: 8000
  };

  readonly profile = computed(() => this.profileSvc.profile());
  readonly bmi = computed(() => {
    const p = this.profile();
    return p ? NutritionCalculator.bmi(p.weightKg, p.heightCm) : null;
  });

  /** True when the user has customised targets (reset button makes sense). */
  readonly targetsCustomised = computed(() => {
    const p = this.profile();
    if (!p) return false;
    if (p.isCustomTargets) return true;
    const r = this.profileSvc.recommended(p);
    return p.calorieTarget !== r.calories || p.proteinTarget !== r.protein
      || p.carbsTarget !== r.carbs || p.fatTarget !== r.fat;
  });

  readonly resetBusy = signal(false);

  startEdit() {
    const p = this.profile();
    if (!p) return;
    const [first = '', ...rest] = (p.fullName ?? '').trim().split(' ');
    this.form = {
      ...p, firstName: first, lastName: rest.join(' '), nickname: p.nickname ?? ''
    };
    this.editMode.set(true);
  }

  async save() {
    this.saving.set(true);
    try {
      const p: Profile = {
        ...this.form,
        fullName: [this.form.firstName, this.form.lastName].filter(Boolean).join(' ').trim(),
        isCustomTargets: true
      };
      await this.profileSvc.save(p);
      this.editMode.set(false);
      this.toastSvc.show('Profile updated');
    } catch (e) {
      console.error(e);
      this.toastSvc.show('Could not save — try again', 'error');
    } finally { this.saving.set(false); }
  }

  async resetTargets() {
    if (this.resetBusy()) return;
    this.resetBusy.set(true);
    try {
      await this.profileSvc.resetToRecommended();
      this.toastSvc.show('Done — targets back to your recommended plan');
    } catch (e) {
      console.error(e);
      this.toastSvc.show('Could not reset — try again', 'error');
    } finally {
      this.resetBusy.set(false);
    }
  }

  logout() { void this.authSvc.logout(); }
}
