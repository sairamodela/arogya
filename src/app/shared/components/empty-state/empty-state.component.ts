import { Component, input } from '@angular/core';
import { IconComponent, IconName } from '../icon/icon.component';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="empty">
      <div class="empty-icon"><app-icon [name]="icon()" [size]="24"/></div>
      <div class="empty-title">{{ title() }}</div>
      @if (sub()) { <div class="empty-sub">{{ sub() }}</div> }
      <ng-content></ng-content>
    </div>
  `
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('sparkle');
  readonly title = input<string>('Nothing here yet');
  readonly sub = input<string>('');
}
