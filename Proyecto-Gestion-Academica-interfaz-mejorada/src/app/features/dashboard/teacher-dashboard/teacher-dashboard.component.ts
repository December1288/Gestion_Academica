import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Course } from '../../../core/models/course.model';
import { AuthService } from '../../../core/services/auth.service';
import { CourseService } from '../../../core/services/course.service';
import { CourseTableComponent } from '../../../shared/components/course-table/course-table.component';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';

@Component({
  selector: 'app-teacher-dashboard',
  imports: [StatCardComponent, CourseTableComponent],
  templateUrl: './teacher-dashboard.component.html',
})
export class TeacherDashboardComponent implements OnInit {
  private readonly courseService = inject(CourseService);
  protected readonly auth = inject(AuthService);

  protected readonly courses = signal<Course[]>([]);
  protected readonly loading = signal(true);

  protected readonly activeCourses = computed(() => this.courses().filter((c) => c.status === 'Activo').length);
  protected readonly totalStudents = computed(() => this.courses().reduce((total, c) => total + c.students, 0));

  ngOnInit(): void {
    const name = this.auth.user()?.name ?? '';
    this.courseService.listByTeacher(name).subscribe({
      next: (courses) => {
        this.courses.set(courses);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
