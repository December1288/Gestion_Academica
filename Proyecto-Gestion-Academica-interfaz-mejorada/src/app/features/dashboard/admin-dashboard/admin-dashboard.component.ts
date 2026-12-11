import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Course } from '../../../core/models/course.model';
import { User } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { CourseService } from '../../../core/services/course.service';
import { UserService } from '../../../core/services/user.service';
import { CourseTableComponent } from '../../../shared/components/course-table/course-table.component';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';

@Component({
  selector: 'app-admin-dashboard',
  imports: [StatCardComponent, CourseTableComponent],
  templateUrl: './admin-dashboard.component.html',
})
export class AdminDashboardComponent implements OnInit {
  private readonly courseService = inject(CourseService);
  private readonly userService = inject(UserService);
  protected readonly auth = inject(AuthService);

  protected readonly courses = signal<Course[]>([]);
  protected readonly users = signal<User[]>([]);
  protected readonly loading = signal(true);

  protected readonly activeCourses = computed(() => this.courses().filter((c) => c.status === 'Activo').length);
  protected readonly enrollments = computed(() => this.courses().reduce((total, c) => total + c.students, 0));
  protected readonly averageStudents = computed(() =>
    this.courses().length ? Math.round(this.enrollments() / this.courses().length) : 0,
  );
  protected readonly topCourses = computed(() =>
    [...this.courses()].sort((a, b) => b.students - a.students).slice(0, 5),
  );

  ngOnInit(): void {
    forkJoin({ courses: this.courseService.list(), users: this.userService.list() }).subscribe({
      next: ({ courses, users }) => {
        this.courses.set(courses);
        this.users.set(users);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
