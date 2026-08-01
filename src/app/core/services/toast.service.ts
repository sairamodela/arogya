import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; message: string; tone: 'success' | 'error' | 'info'; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private counter = 0;

  show(message: string, tone: Toast['tone'] = 'success', ms = 2600) {
    const id = ++this.counter;
    this.toasts.update(t => [...t, { id, message, tone }]);
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number) { this.toasts.update(t => t.filter(x => x.id !== id)); }
}
