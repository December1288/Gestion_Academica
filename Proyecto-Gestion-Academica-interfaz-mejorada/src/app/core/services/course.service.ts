import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Course, CoursePayload } from '../models/course.model';
import { BaseCrudService } from './base-crud.service';

@Injectable({ providedIn: 'root' })
export class CourseService extends BaseCrudService<Course, CoursePayload> {
  protected override readonly resource = 'courses';

  /** Cursos asignados a un docente. */
  listByTeacher(teacherName: string): Observable<Course[]> {
    return this.list({ teacher: teacherName });
  }
}
