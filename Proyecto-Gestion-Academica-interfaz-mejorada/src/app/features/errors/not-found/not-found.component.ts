import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <main class="state-page">
      <div class="state-card">
        <span class="state-code">404</span>
        <h1>Página no encontrada</h1>
        <p class="muted">La dirección que intentas abrir no existe o fue movida.</p>
        <a class="primary link-primary" [routerLink]="auth.isLoggedIn() ? auth.homeUrl() : '/login'">
          {{ auth.isLoggedIn() ? 'Volver a mi panel' : 'Ir al inicio de sesión' }}
        </a>
      </div>
    </main>
  `,
})
export class NotFoundComponent {
  protected readonly auth = inject(AuthService);
}
