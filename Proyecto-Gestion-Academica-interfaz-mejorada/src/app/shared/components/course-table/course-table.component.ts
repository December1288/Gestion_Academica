import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Course } from '../../../core/models/course.model';
import { StatusBadgeDirective } from '../../directives/status-badge.directive';

/** Tabla de solo lectura de cursos, reutilizada por los tres paneles. */
@Component({
  selector: 'app-course-table',
  imports: [RouterLink, StatusBadgeDirective],
  template: `
    <div class="table-card">
      <table>
        <thead>
          <tr>
            <th>CURSO</th>
            <th>DOCENTE</th>
            <th>MODALIDAD</th>
            <th>ESTUDIANTES</th>
            <th>ESTADO</th>
          </tr>
        </thead>
        <tbody>
          @for (course of courses(); track course.id) {
            <tr>
              <td>
                @if (linkToDetail()) {
                  <a class="table-link" [routerLink]="['/courses', course.id]">{{ course.name }}</a>
                } @else {
                  <b>{{ course.name }}</b>
                }
              </td>
              <td>{{ course.teacher }}</td>
              <td>{{ course.modality }}</td>
              <td>{{ course.students }}</td>
              <td><span [appStatusBadge]="course.status">{{ course.status }}</span></td>
            </tr>
          }
        </tbody>
      </table>
      @if (!courses().length) {
        <p class="empty">{{ emptyMessage() }}</p>
      }
    </div>
  `,
})
export class CourseTableComponent {
  readonly courses = input.required<readonly Course[]>();
  readonly emptyMessage = input('No hay cursos para mostrar.');
  readonly linkToDetail = input(false);
}
