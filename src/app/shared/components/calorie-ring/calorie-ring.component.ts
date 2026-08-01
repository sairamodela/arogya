import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-calorie-ring',
  standalone: true,
  template: `
    <div class="ring-wrap">
      <svg [attr.viewBox]="'0 0 220 220'" class="ring-svg">
        <circle class="track" cx="110" cy="110" r="96"/>
        <circle class="progress" cx="110" cy="110" r="96"
          [attr.stroke-dasharray]="circ"
          [attr.stroke-dashoffset]="dashOffset()"
          [attr.stroke]="strokeColor()"/>
      </svg>
      <div class="ring-center">
        <ng-content select="[ringValue]"></ng-content>
      </div>
      <ng-content select="[ringBelow]"></ng-content>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .ring-wrap { position: relative; width: 100%; max-width: 230px; margin: 0 auto; }
    .ring-svg { width: 100%; height: auto; transform: rotate(-90deg); }
    .track { fill: none; stroke: var(--surface-2); stroke-width: 16; }
    .progress { fill: none; stroke-width: 16; stroke-linecap: round; transition: stroke-dashoffset 0.8s var(--ease), stroke 0.4s; }
    .ring-center {
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      transform: none;
    }
    ::ng-deep .ring-value { text-align: center; }
    ::ng-deep .ring-value .num { font-size: 44px; font-weight: 800; line-height: 1.1; letter-spacing: -0.03em; }
    ::ng-deep .ring-value .lbl { color: var(--text-3); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; }
    ::ng-deep .ring-value .sub { color: var(--text-2); font-size: 13.5px; font-weight: 600; margin-top: 2px; }
  `]
})
export class CalorieRingComponent {
  readonly consumed = input<number>(0);
  readonly target = input<number>(2000);
  readonly circ = 2 * Math.PI * 96;

  readonly fraction = computed(() => {
    const t = Math.max(this.target(), 1);
    return Math.min(this.consumed() / t, 1.25);
  });
  readonly dashOffset = computed(() => this.circ * (1 - this.fraction()));
  readonly strokeColor = computed(() => {
    const f = this.fraction();
    if (f > 1) return 'var(--danger)';
    if (f > 0.85) return 'var(--warning)';
    return 'var(--primary)';
  });
}
