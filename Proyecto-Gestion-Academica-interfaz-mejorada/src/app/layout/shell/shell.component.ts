import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PERMISSIONS } from '../../core/constants/permissions';
import { AuthService } from '../../core/services/auth.service';
import { HasRoleDirective } from '../../shared/directives/has-role.directive';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { RoleLabelPipe } from '../../shared/pipes/role-label.pipe';
import { Role } from '../../core/models/role.enum';

/** Estructura común de las rutas privadas: menú lateral, barra superior y contenido. */
@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, HasRoleDirective, InitialsPipe, RoleLabelPipe],
  templateUrl: './shell.component.html',
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly permissions = PERMISSIONS;
  protected readonly Role = Role;

  protected logout(): void {
    this.auth.logout();
  }
}
