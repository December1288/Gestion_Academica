import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Course } from '../../../core/models/course.model';
import { CourseService } from '../../../core/services/course.service';
import { StatusBadgeDirective } from '../../../shared/directives/status-badge.directive';

/** Detalle de un curso: ejemplo de ruta con parámetro (/courses/:id) y ciclo de vida del componente. */
@Component({
  selector: 'app-course-detail',
  imports: [RouterLink, StatusBadgeDirective],
  templateUrl: './course-detail.component.html',
})
export class CourseDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly courseService = inject(CourseService);
  private subscription?: Subscription;

  protected readonly course = signal<Course | null>(null);
  protected readonly loading = signal(true);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.subscription = this.courseService.getById(id).subscribe({
      next: (course) => {
        this.course.set(course);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }
}
