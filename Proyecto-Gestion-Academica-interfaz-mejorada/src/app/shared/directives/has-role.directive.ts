import { Directive, EmbeddedViewRef, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { Role } from '../../core/models/role.enum';
import { AuthService } from '../../core/services/auth.service';

/**
 * Directiva estructural propia: muestra el elemento solo si el usuario tiene uno de los roles.
 * Uso: <a *appHasRole="[Role.Admin]">Usuarios</a>
 */
@Directive({ selector: '[appHasRole]' })
export class HasRoleDirective {
  private readonly auth = inject(AuthService);
  private readonly templateRef = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly viewContainer = inject(ViewContainerRef);
  private view: EmbeddedViewRef<unknown> | null = null;

  readonly appHasRole = input.required<readonly Role[]>();

  constructor() {
    effect(() => {
      const allowed = this.auth.hasRole(this.appHasRole());
      if (allowed && !this.view) {
        this.view = this.viewContainer.createEmbeddedView(this.templateRef);
      } else if (!allowed && this.view) {
        this.viewContainer.clear();
        this.view = null;
      }
    });
  }
}
