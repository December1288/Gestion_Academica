import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { User, UserPayload } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { UserService } from '../../../core/services/user.service';
import { StatusBadgeDirective } from '../../../shared/directives/status-badge.directive';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { RoleLabelPipe } from '../../../shared/pipes/role-label.pipe';
import { SearchPipe } from '../../../shared/pipes/search.pipe';
import { UserFormComponent } from '../user-form/user-form.component';

@Component({
  selector: 'app-user-list',
  imports: [FormsModule, SearchPipe, InitialsPipe, RoleLabelPipe, StatusBadgeDirective, UserFormComponent],
  templateUrl: './user-list.component.html',
})
export class UserListComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly notifications = inject(NotificationService);
  protected readonly auth = inject(AuthService);

  protected readonly users = signal<User[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<User | null>(null);
  protected query = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.userService.list().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(user: User): void {
    this.editing.set(user);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
  }

  protected save(payload: UserPayload): void {
    const current = this.editing();
    const request = current
      ? this.userService.update(current.id, payload)
      : this.userService.create(payload);

    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeForm();
        this.notifications.success(current ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.');
        this.load();
      },
      error: () => this.saving.set(false),
    });
  }

  protected remove(user: User): void {
    if (!confirm(`¿Eliminar a ${user.name}?`)) {
      return;
    }
    this.userService.remove(user.id).subscribe({
      next: () => {
        this.notifications.success('Usuario eliminado.');
        this.load();
      },
    });
  }
}
