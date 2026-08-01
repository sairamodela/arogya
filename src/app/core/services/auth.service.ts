import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { StorageService } from './storage.service';
import { SupabaseBackend } from './backend';
import type { SessionUser } from '../models';
import { uid } from '../date-utils';
import { ToastService } from './toast.service';

const SESSION_KEY = 'arogya_session';
const USERS_KEY = 'arogya_local_users';

interface LocalUser { email: string; password: string; name: string; isDemo?: boolean; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private router = inject(Router);
  private storage = inject(StorageService);
  private supabase = inject(SupabaseBackend);
  private toast = inject(ToastService);

  readonly user = signal<SessionUser | null>(null);
  readonly ready = signal(false);
  private readyResolve!: () => void;
  private readonly readyPromise = new Promise<void>(r => (this.readyResolve = r));

  /** Resolves once auth state has been determined (session restored). */
  waitReady(): Promise<void> {
    if (this.ready()) return Promise.resolve();
    return this.readyPromise;
  }
  readonly isDemo = computed(() => !!this.user()?.isDemo);

  constructor() { void this.init(); }

  get isRemote(): boolean { return this.supabase.getClient() !== null; }

  private async init() {
    // Capture BEFORE any await — App's history.replaceState() strips the param early
    const demoRequested = new URLSearchParams(window.location.search).get('demo') === '1';

    await this.supabase.init();

    // Demo shortcut: ?demo=1 previews the app with a seeded account
    if (demoRequested && !this.storage.get<SessionUser>(SESSION_KEY)) {
      this.ensureDemoUser();
    }

    const saved = this.storage.get<SessionUser>(SESSION_KEY);
    if (saved) { this.user.set(saved); this.ready.set(true); this.readyResolve(); return; }

    if (this.isRemote) {
      const { data } = await this.supabase.getClient()!.auth.getSession();
      if (data.session?.user) {
        const su: SessionUser = { id: data.session.user.id, email: data.session.user.email ?? '', isDemo: false, isRemote: true };
        this.storage.set(SESSION_KEY, su);
        this.user.set(su);
      }
    }
    this.ready.set(true);
    this.readyResolve();
  }

  /** Seed a local demo account with sample data (one tap preview). */
  private ensureDemoUser() {
    const users = this.storage.get<Record<string, LocalUser>>(USERS_KEY) ?? {};
    if (!users['demo@arogya.app']) {
      users['demo@arogya.app'] = { email: 'demo@arogya.app', password: 'demo1234', name: 'Demo User', isDemo: true };
      this.storage.set(USERS_KEY, users);
      // Use the SAME id that login() would produce, so demo data survives re-login
      this.storage.set(`arogya_data_local-demo@arogya.app`, buildDemoData());
    }
    this.storage.set(SESSION_KEY, { id: 'local-demo@arogya.app', email: 'demo@arogya.app', name: 'Demo User', isDemo: true, isRemote: false } satisfies SessionUser);
  }

  async login(email: string, password: string): Promise<void> {
    if (this.isRemote) {
      const { error } = await this.supabase.getClient()!.auth.signInWithPassword({ email, password });
      if (error) throw new Error(prettyAuthError(error.message));
      const { data } = await this.supabase.getClient()!.auth.getUser();
      const u = data.user;
      this.user.set({ id: u!.id, email: u!.email ?? email, name: u?.user_metadata?.['full_name'], isDemo: false, isRemote: true });
      this.storage.set(SESSION_KEY, this.user());
    } else {
      const users = this.storage.get<Record<string, LocalUser>>(USERS_KEY) ?? {};
      const u = users[email.toLowerCase()];
      if (!u || u.password !== password) throw new Error('Invalid email or password.');
      this.user.set({ id: `local-${email}`, email, name: u.name, isDemo: !!u.isDemo, isRemote: false });
      this.storage.set(SESSION_KEY, this.user());
    }
  }

  async register(name: string, email: string, password: string): Promise<void> {
    if (this.isRemote) {
      const { error } = await this.supabase.getClient()!.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) throw new Error(prettyAuthError(error.message));
      // Supabase may require email confirmation — try immediate session; if none, tell user
      const { data } = await this.supabase.getClient()!.auth.getUser();
      if (data.user) {
        this.user.set({ id: data.user.id, email, name, isDemo: false, isRemote: true });
        this.storage.set(SESSION_KEY, this.user());
      } else {
        throw new Error('__confirm__');
      }
    } else {
      const users = this.storage.get<Record<string, LocalUser>>(USERS_KEY) ?? {};
      const key = email.toLowerCase();
      if (users[key]) throw new Error('An account with this email already exists.');
      users[key] = { email: key, password, name };
      this.storage.set(USERS_KEY, users);
      this.user.set({ id: `local-${key}`, email: key, name, isDemo: false, isRemote: false });
      this.storage.set(SESSION_KEY, this.user());
    }
  }

  async logout() {
    if (this.isRemote) await this.supabase.getClient()!.auth.signOut();
    this.storage.remove(SESSION_KEY);
    this.user.set(null);
    this.toast.show('Signed out. See you soon!', 'info');
    this.router.navigate(['/login']);
  }
}

function prettyAuthError(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'Invalid email or password.';
  if (/already registered/i.test(msg)) return 'An account with this email already exists.';
  if (/password should be at least/i.test(msg)) return 'Password must be at least 6 characters.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email before signing in.';
  return msg;
}

function buildDemoData(): import('../models').LocalUserData {
  const now = Date.now();
  const day = (offset: number, hour: number) => new Date(now - offset * 86400000).toISOString().slice(0, 10) + `T${String(hour).padStart(2, '0')}:30:00.000Z`;
  const me = (id: string, foodName: string, mealType: any, quantity: number, cals: number, p: number, c: number, f: number, loggedAt: string) =>
    ({ id, foodItemId: null, foodName, mealType, quantity, calories: cals, proteinG: p, carbsG: c, fatG: f, loggedAt });
  return {
    profile: {
      fullName: 'Demo User', sex: 'male', age: 28, heightCm: 172, weightKg: 72,
      activityLevel: 'moderate', goal: 'lose', weeklyTargetKg: -0.5,
      calorieTarget: 2050, proteinTarget: 144, carbsTarget: 245, fatTarget: 57,
      waterTargetMl: 2800, stepTarget: 8000, isCustomTargets: false
    },
    mealEntries: [
      me('d1', 'Masala Omelette', 'breakfast', 1, 190, 12, 2, 14, day(0, 8)),
      me('d2', 'Brown Bread', 'breakfast', 2, 80, 3, 14, 1, day(0, 8)),
      me('d3', 'Banana', 'breakfast', 1, 105, 1.3, 27, 0.4, day(0, 8)),
      me('d4', 'Dal (lentil soup)', 'lunch', 1, 180, 11, 28, 2.5, day(0, 13)),
      me('d5', 'Cooked White Rice', 'lunch', 1, 205, 4.4, 45, 0.4, day(0, 13)),
      me('d6', 'Grilled Chicken Breast', 'lunch', 1, 165, 31, 0, 3.6, day(0, 13)),
      me('d7', 'Mango (fresh)', 'snack', 1, 90, 0.8, 22, 0.5, day(0, 16)),
      me('d8', 'Masala Chai', 'snack', 1, 100, 2.5, 14, 4, day(0, 17)),
      me('d9', 'Chapati', 'dinner', 3, 104, 3, 18, 2, day(0, 20)),
      me('d10', 'Paneer Butter Masala', 'dinner', 1, 340, 14, 10, 27, day(0, 20)),
      me('d11', 'Idli (steamed rice cake)', 'breakfast', 2, 58, 1.9, 12, 0.2, day(1, 8)),
      me('d12', 'Masala Chai', 'breakfast', 1, 100, 2.5, 14, 4, day(1, 9)),
      me('d13', 'Plain Dosa', 'lunch', 2, 135, 3.2, 24, 2.8, day(1, 13)),
      me('d14', 'Mixed Vegetable Curry', 'lunch', 1, 120, 3, 15, 6, day(1, 13)),
      me('d15', 'Chicken Curry (home style)', 'dinner', 1, 260, 24, 6, 15, day(1, 20)),
      me('d16', 'Boiled Egg', 'dinner', 1, 78, 6.3, 0.6, 5.3, day(1, 20)),
      me('d17', 'Masala Chai', 'breakfast', 1, 100, 2.5, 14, 4, day(2, 8)),
      me('d18', 'Milk (whole)', 'breakfast', 1, 150, 8, 12, 8, day(2, 8)),
      me('d19', 'Curd / Yogurt', 'lunch', 1, 100, 6, 8, 5, day(2, 13)),
      me('d20', 'Cooked White Rice', 'lunch', 1, 205, 4.4, 45, 0.4, day(2, 13)),
      me('d21', 'Grilled Chicken Breast', 'lunch', 1, 165, 31, 0, 3.6, day(2, 13)),
      me('d22', 'Samosa (fried)', 'snack', 1, 210, 3.5, 22, 12, day(2, 17)),
      me('d23', 'Dal (lentil soup)', 'dinner', 1, 180, 11, 28, 2.5, day(2, 20)),
      me('d24', 'Chapati', 'dinner', 2, 104, 3, 18, 2, day(2, 20))
    ],
    waterLogs: Array.from({ length: 7 }, (_, i) => ({ id: `w${i}`, amountMl: 250, loggedAt: day(0, 9 + i) })),
    weightLogs: [
      { id: 'w1', weightKg: 73.4, loggedAt: day(14, 8) }, { id: 'w2', weightKg: 73.1, loggedAt: day(10, 8) },
      { id: 'w3', weightKg: 72.6, loggedAt: day(7, 8) }, { id: 'w4', weightKg: 72.2, loggedAt: day(3, 8) },
      { id: 'w5', weightKg: 72.0, loggedAt: day(1, 8) }
    ],
    exerciseLogs: [
      { id: 'e1', type: 'steps', steps: 4200, calories: 168, loggedAt: day(0, 9) },
      { id: 'e2', type: 'walking', name: 'Evening walk', durationMin: 35, distanceKm: 3.2, calories: 180, loggedAt: day(0, 19) },
      { id: 'e3', type: 'steps', steps: 2500, calories: 100, loggedAt: day(1, 10) },
      { id: 'e4', type: 'gym', name: 'Strength training', durationMin: 45, calories: 260, loggedAt: day(1, 18) }
    ],
    customFoods: [],
    presets: []
  };
}
