import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-toast-host',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="toast-stack">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [class.error]="t.tone === 'error'" [class.info]="t.tone === 'info'" (click)="toasts.dismiss(t.id)">
          <app-icon [name]="t.tone === 'error' ? 'alert' : t.tone === 'info' ? 'sparkle' : 'check'" [size]="16"/>
          {{ t.message }}
        </div>
      }
    </div>
  `
})
export class ToastHostComponent {
  protected readonly toasts = inject(ToastService);
}
