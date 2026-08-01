import { Component, inject, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="modal-backdrop" (click)="close.emit()">
      <div class="modal" (click)="$event.stopPropagation()" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div class="modal-title"><ng-content select="[modalTitle]"></ng-content></div>
          <button class="modal-close" (click)="close.emit()" aria-label="Close"><app-icon name="x" [size]="18"/></button>
        </div>
        <ng-content></ng-content>
      </div>
    </div>
  `
})
export class ModalComponent {
  readonly close = output<void>();
}
