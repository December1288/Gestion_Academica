import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `
    <div class="state-card">
      <span class="state-code">403</span>
      <h1>Acceso denegado</h1>
      <p class="muted">Tu perfil no tiene permisos para realizar esta acción o ver este contenido.</p>
      <a class="primary link-primary" [routerLink]="auth.homeUrl()">Volver a mi panel</a>
    </div>
  `,
})
export class ForbiddenComponent {
  protected readonly auth = inject(AuthService);
}
