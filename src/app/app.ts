import { Component, computed, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { ProfileService } from './core/services/profile.service';
import { DataService } from './core/services/data.service';
import { FoodService } from './core/services/food.service';
import { ThemeService } from './core/services/theme.service';
import { ToastService } from './core/services/toast.service';
import { IconComponent, IconName } from './shared/components/icon/icon.component';
import { LogoComponent } from './shared/components/logo/logo.component';
import { ToastHostComponent } from './shared/components/toast-host/toast-host.component';
import { todayKey, prettyDay } from './core/date-utils';

interface NavItem { path: string; label: string; icon: IconName; }

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent, ToastHostComponent],
  templateUrl: './app.html',
  styleUrls: ['./app.scss']
})
export class App {
  private authSvc = inject(AuthService);
  private profileSvc = inject(ProfileService);
  private dataSvc = inject(DataService);
  private foodSvc = inject(FoodService);
  private themeSvc = inject(ThemeService);
  private toastSvc = inject(ToastService);
  private routerSvc = inject(Router);

  protected readonly authService = this.authSvc;
  protected readonly profileService = this.profileSvc;
  protected readonly data = this.dataSvc;
  protected readonly theme = this.themeSvc;
  protected readonly prettyDay = prettyDay;
  protected readonly today = todayKey;

  protected readonly nav: NavItem[] = [
    { path: '/dashboard', label: 'Home', icon: 'dashboard' },
    { path: '/diary', label: 'Diary', icon: 'utensils' },
    { path: '/health', label: 'Health', icon: 'droplet' },
    { path: '/history', label: 'History', icon: 'calendar' },
    { path: '/profile', label: 'Profile', icon: 'user' }
  ];

  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  });

  protected readonly firstName = computed(() => {
    const p = this.profileSvc.profile();
    // nickname takes priority; fall back to first name; then account name
    if (p?.nickname?.trim()) return p.nickname.trim();
    const n = p?.fullName ?? this.authSvc.user()?.name ?? '';
    return n.trim().split(' ')[0] || 'friend';
  });

  constructor() {
    effect(async () => {
      const user = this.authSvc.user();
      if (user) {
        await Promise.all([this.profileSvc.load(), this.dataSvc.loadDay(), this.foodSvc.load()]);
        if (this.profileSvc.needsOnboarding()) {
          this.routerSvc.navigate(['/onboarding']);
        }
      } else {
        this.dataSvc.mealEntries.set([]);
        this.dataSvc.waterLogs.set([]);
        this.dataSvc.exerciseLogs.set([]);
        this.dataSvc.weightLogs.set([]);
      }
    });

    // skip demo param after seeding
    if (new URLSearchParams(window.location.search).get('demo') === '1') {
      history.replaceState(null, '', window.location.pathname);
    }
  }

  logout() { void this.authSvc.logout(); }
}
