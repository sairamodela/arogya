import { Component, input } from '@angular/core';

@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <div class="logo" [class.lg]="size() === 'lg'">
      <svg viewBox="0 0 48 48" width="100%" height="100%">
        <defs>
          <linearGradient id="lgGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#34d399"/>
            <stop offset="1" stop-color="#0e9f6e"/>
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#lgGrad)"/>
        <!-- plate -->
        <circle cx="24" cy="27" r="13" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.5"/>
        <!-- leaf -->
        <path d="M24 11c-7 0-11 5-11 11 0 6 4.5 9.5 11 10V11z" fill="#fff"/>
        <path d="M24 12c4.5.5 8 3.5 9 8-4-2-7-4-9-8z" fill="#0e9f6e" opacity=".55"/>
      </svg>
    </div>
  `,
  styles: [`
    .logo { width: 40px; height: 40px; border-radius: 13px; overflow: hidden; box-shadow: 0 4px 12px rgba(14,159,110,.35); flex-shrink: 0; }
    .logo.lg { width: 64px; height: 64px; border-radius: 19px; }
  `]
})
export class LogoComponent {
  readonly size = input<'sm' | 'lg'>('sm');
}
