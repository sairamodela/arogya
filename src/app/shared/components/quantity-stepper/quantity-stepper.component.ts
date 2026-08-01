import { Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-quantity-stepper',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="stepper">
      <button type="button" (click)="step(-0.5)" aria-label="Decrease">−</button>
      <input class="qty num" type="number" [ngModel]="value()"
        (ngModelChange)="value.set($event)" (change)="commit()" (keydown.enter)="commit()"
        min="0.01" step="0.01" inputmode="decimal" aria-label="Quantity"/>
      <button type="button" (click)="step(0.5)" aria-label="Increase">+</button>
    </div>
  `,
  styles: [`
    .stepper { display: inline-flex; align-items: center; gap: 4px; background: var(--surface-2); border-radius: var(--radius-md); padding: 4px; }
    button { width: 32px; height: 32px; border: none; border-radius: 9px; background: var(--surface); color: var(--text); font-size: 17px; font-weight: 700; box-shadow: var(--shadow-sm); transition: transform .1s; }
    button:hover { background: var(--surface-3); }
    button:active { transform: scale(.92); }
    .qty {
      min-width: 56px; text-align: center; font-size: 14px; font-weight: 800;
      background: transparent; border: 1px solid var(--border); border-radius: 8px;
      padding: 6px 4px; -moz-appearance: textfield; color: var(--text);
    }
    .qty::-webkit-outer-spin-button, .qty::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
    .qty:focus { outline: none; border-color: var(--primary); background: var(--surface); }
  `]
})
export class QuantityStepperComponent {
  readonly quantity = input.required<number>();
  readonly qtyChange = output<number>();
  readonly min = input<number>(0.05);
  readonly max = input<number>(99);

  /** Editable copy — commits on blur/Enter (typing shouldn't fire events per keystroke). */
  readonly value = signal(1);

  constructor() {
    // Sync when the parent changes the quantity (e.g. via the grams field).
    // NOTE: signal inputs do NOT trigger ngOnChanges in Angular 17+, so use effect.
    effect(() => { this.value.set(this.quantity()); });
  }

  step(delta: number) {
    this.emit(this.quantity() + delta);
  }

  commit() {
    const n = Number(this.value());
    if (!Number.isFinite(n) || n <= 0) { this.value.set(this.quantity()); return; }
    this.emit(n);
  }

  private emit(next: number) {
    this.qtyChange.emit(Math.min(this.max(), Math.max(this.min(), Math.round(next * 100) / 100)));
  }
}
