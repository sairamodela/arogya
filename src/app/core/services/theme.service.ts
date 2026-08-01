import { Injectable, signal } from '@angular/core';
import { StorageService } from './storage.service';

export type Theme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>('light');

  constructor(private storage: StorageService) {
    const saved = this.storage.get<Theme>('arogya_theme');
    const preferred = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    this.apply(saved ?? preferred);
  }

  toggle() { this.apply(this.theme() === 'light' ? 'dark' : 'light'); }

  private apply(t: Theme) {
    this.theme.set(t);
    document.documentElement.setAttribute('data-theme', t);
    this.storage.set('arogya_theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0b1220' : '#0e9f6e');
  }
}
