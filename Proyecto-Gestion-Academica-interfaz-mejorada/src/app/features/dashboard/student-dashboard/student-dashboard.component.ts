import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Course } from '../../../core/models/course.model';
import { AuthService } from '../../../core/services/auth.service';
import { CourseService } from '../../../core/services/course.service';
import { CourseTableComponent } from '../../../shared/components/course-table/course-table.component';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';

@Component({
  selector: 'app-student-dashboard',
  imports: [StatCardComponent, CourseTableComponent],
  templateUrl: './student-dashboard.component.html',
})
export class StudentDashboardComponent implements OnInit {
  private readonly courseService = inject(CourseService);
  protected readonly auth = inject(AuthService);

  protected readonly courses = signal<Course[]>([]);
  protected readonly loading = signal(true);

  protected readonly availableCourses = computed(() => this.courses().filter((c) => c.status === 'Activo'));
  protected readonly virtualCount = computed(
    () => this.availableCourses().filter((c) => c.modality === 'Virtual').length,
  );

  ngOnInit(): void {
    this.courseService.list().subscribe({
      next: (courses) => {
        this.courses.set(courses);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
