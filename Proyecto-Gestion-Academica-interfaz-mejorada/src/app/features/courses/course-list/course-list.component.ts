import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Course, CoursePayload } from '../../../core/models/course.model';
import { CourseService } from '../../../core/services/course.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StatusBadgeDirective } from '../../../shared/directives/status-badge.directive';
import { SearchPipe } from '../../../shared/pipes/search.pipe';
import { CourseFormComponent } from '../course-form/course-form.component';
import { AuthService } from '../../../core/services/auth.service';
import { Role } from '../../../core/models/role.enum';

@Component({
  selector: 'app-course-list',
  imports: [FormsModule, RouterLink, SearchPipe, StatusBadgeDirective, CourseFormComponent],
  templateUrl: './course-list.component.html',
})
export class CourseListComponent implements OnInit {
  private readonly courseService = inject(CourseService);
  private readonly notifications = inject(NotificationService);
  protected readonly canManage = inject(AuthService).hasRole([Role.Admin]);

  protected readonly courses = signal<Course[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Course | null>(null);
  protected query = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.courseService.list().subscribe({
      next: (courses) => {
        this.courses.set(courses);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected openCreate(): void {
    if (!this.canManage) return;
    this.editing.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(course: Course): void {
    if (!this.canManage) return;
    this.editing.set(course);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
  }

  protected save(payload: CoursePayload): void {
    if (!this.canManage) return;
    const current = this.editing();
    const request = current
      ? this.courseService.update(current.id, payload)
      : this.courseService.create(payload);

    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeForm();
        this.notifications.success(current ? 'Curso actualizado correctamente.' : 'Curso creado correctamente.');
        this.load();
      },
      error: () => this.saving.set(false),
    });
  }

  protected remove(course: Course): void {
    if (!this.canManage) return;
    if (!confirm(`¿Eliminar el curso "${course.name}"?`)) {
      return;
    }
    this.courseService.remove(course.id).subscribe({
      next: () => {
        this.notifications.success('Curso eliminado.');
        this.load();
      },
    });
  }
}
