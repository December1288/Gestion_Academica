import { Component, input } from '@angular/core';

@Component({
  selector: 'app-stat-card',
  template: `
    <article class="stat-card">
      <span [class]="'stat-icon ' + color()">{{ icon() }}</span>
      <span class="stat-label">{{ label() }}</span>
      <b>{{ value() }}</b>
      <small>{{ hint() }}</small>
    </article>
  `,
})
export class StatCardComponent {
  readonly icon = input('▤');
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input('');
  readonly color = input<'purple' | 'blue' | 'green' | 'amber'>('purple');
}
