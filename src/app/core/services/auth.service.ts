import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SupabaseBackend } from './backend';
import type { SessionUser } from '../models';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private router = inject(Router);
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

  get configured(): boolean { return this.supabase.isConfigured(); }

  constructor() {
    // Purge legacy local-storage leftovers from the older (pre-cloud) versions
    try {
      localStorage.removeItem('arogya_session');
      localStorage.removeItem('arogya_local_users');
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k?.startsWith('arogya_data_') || k === 'arogya_recent_foods') localStorage.removeItem(k);
      }
    } catch { /* ignore */ }
    void this.init();
  }

  private async init() {
    await this.supabase.init();

    if (!this.configured) {
      // No Supabase keys → app is intentionally unusable; show setup screen.
      this.ready.set(true);
      this.readyResolve();
      return;
    }

    const { data } = await this.supabase.getClient()!.auth.getSession();
    if (data.session?.user) this.user.set(mapUser(data.session.user));

    // Keep the session in sync (sign-in/out, token refresh, expiry)
    this.supabase.getClient()!.auth.onAuthStateChange((_event, session) => {
      this.user.set(session?.user ? mapUser(session.user) : null);
    });

    this.ready.set(true);
    this.readyResolve();
  }

  async login(email: string, password: string): Promise<void> {
    const { error } = await this.supabase.getClient()!.auth.signInWithPassword({ email, password });
    if (error) throw new Error(prettyAuthError(error.message));
    const { data } = await this.supabase.getClient()!.auth.getUser();
    if (data.user) this.user.set(mapUser(data.user));
  }

  async register(firstName: string, lastName: string, email: string, password: string): Promise<void> {
    const { error } = await this.supabase.getClient()!.auth.signUp({
      email, password, options: {
        data: { first_name: firstName, last_name: lastName, full_name: `${firstName} ${lastName}`.trim() }
      }
    });
    if (error) throw new Error(prettyAuthError(error.message));
    // If email confirmation is enabled, there is no session yet — tell the user.
    const { data } = await this.supabase.getClient()!.auth.getUser();
    if (!data.user) throw new Error('__confirm__');
    this.user.set(mapUser(data.user));
  }

  async logout(silent = false) {
    await this.supabase.getClient()!.auth.signOut();
    this.user.set(null);
    if (!silent) {
      this.toast.show('Signed out. See you soon!', 'info');
    }
    this.router.navigate(['/login']);
  }
}

function mapUser(u: any): SessionUser {
  const m = u.user_metadata ?? {};
  const name = m.full_name || [m.first_name, m.last_name].filter(Boolean).join(' ') || undefined;
  return { id: u.id, email: u.email ?? '', name };
}

function prettyAuthError(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'Invalid email or password.';
  if (/already registered/i.test(msg)) return 'An account with this email already exists.';
  if (/password should be at least/i.test(msg)) return 'Password must be at least 6 characters.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email before signing in.';
  return msg;
}
