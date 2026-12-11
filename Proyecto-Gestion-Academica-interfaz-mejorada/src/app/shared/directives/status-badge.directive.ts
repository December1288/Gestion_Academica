import { Directive, computed, input } from '@angular/core';

/**
 * Directiva de atributo propia: aplica el estilo de insignia según el estado.
 * Uso: <span [appStatusBadge]="course.status">{{ course.status }}</span>
 */
@Directive({
  selector: '[appStatusBadge]',
  host: {
    class: 'badge',
    '[class.badge-off]': 'isInactive()',
  },
})
export class StatusBadgeDirective {
  readonly appStatusBadge = input.required<string>();
  readonly isInactive = computed(() => this.appStatusBadge().toLowerCase() === 'inactivo');
}
