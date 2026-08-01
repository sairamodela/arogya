import { Component, inject, signal } from '@angular/core';
import { DataService } from '../../core/services/data.service';
import { ProfileService } from '../../core/services/profile.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { addDays, shortDay, todayKey } from '../../core/date-utils';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './history.component.html',
  styleUrls: ['./history.component.scss']
})
export class HistoryComponent {
  private data = inject(DataService);
  private profileService = inject(ProfileService);

  protected readonly dataService = this.data;
  protected readonly profile = this.profileService.profile;
  protected readonly week = signal<{ day: string; calories: number }[]>([]);
  protected readonly loading = signal(false);
  protected readonly maxCal = signal(0);
  protected readonly avgCal = signal(0);

  constructor() { void this.load(); }

  async load() {
    this.loading.set(true);
    const today = todayKey();
    const week = await this.data.weeklyCalories(today);
    this.week.set(week);
    this.maxCal.set(Math.max(...week.map(w => w.calories), 1));
    this.avgCal.set(Math.round(week.reduce((s, w) => s + w.calories, 0) / 7));
    this.loading.set(false);
  }

  protected readonly Math = Math;
  protected readonly addDays = addDays;
  protected readonly shortDay = shortDay;
  protected readonly todayKey = todayKey;

  barHeight(calories: number): number {
    return Math.max(4, Math.round((calories / this.maxCal()) * 100));
  }

  dayCal(day: string): string {
    const week = this.week();
    const found = week.find(w => w.day === day);
    return found ? found.calories.toLocaleString('en-IN') + ' kcal' : '—';
  }
}
