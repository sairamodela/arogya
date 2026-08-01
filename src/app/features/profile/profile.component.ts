import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfileService } from '../../core/services/profile.service';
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

  protected readonly authService = this.authSvc;
  protected readonly profileService = this.profileSvc;
  protected readonly theme = this.themeSvc;
  protected readonly GOAL_TARGETS = GOAL_TARGETS;
  protected readonly Math = Math;

  readonly editMode = signal(false);
  readonly saving = signal(false);

  // editable copies
  form = {
    fullName: '', nickname: '', sex: 'male' as Sex, age: 25, heightCm: 170, weightKg: 65,
    activityLevel: 'moderate' as ActivityLevel, goal: 'maintain' as Goal, weeklyTargetKg: 0,
    calorieTarget: 2000, proteinTarget: 120, carbsTarget: 250, fatTarget: 60,
    waterTargetMl: 2500, stepTarget: 8000
  };

  readonly profile = computed(() => this.profileSvc.profile());
  readonly bmi = computed(() => {
    const p = this.profile();
    return p ? NutritionCalculator.bmi(p.weightKg, p.heightCm) : null;
  });

  startEdit() {
    const p = this.profile();
    if (!p) return;
    this.form = { ...p, nickname: p.nickname ?? '' };
    this.editMode.set(true);
  }

  async save() {
    this.saving.set(true);
    try {
      const p: Profile = { ...this.form, isCustomTargets: true };
      await this.profileSvc.save(p);
      this.editMode.set(false);
    } finally { this.saving.set(false); }
  }

  async resetTargets() { await this.profileSvc.resetToRecommended(); }

  logout() { void this.authSvc.logout(); }
}
