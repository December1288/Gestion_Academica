import { Component, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Course, CourseModality, CoursePayload } from '../../../core/models/course.model';
import { EntityStatus } from '../../../core/models/entity.model';
import { getErrorMessage } from '../../../shared/validators/error-messages';
import { integerValidator, notBlankValidator } from '../../../shared/validators/custom.validators';

type CourseField = 'name' | 'teacher' | 'modality' | 'students' | 'status';

/** Formulario reactivo (modal) para crear o editar un curso. */
@Component({
  selector: 'app-course-form',
  imports: [ReactiveFormsModule],
  templateUrl: './course-form.component.html',
})
export class CourseFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly course = input<Course | null>(null);
  readonly saving = input(false);
  readonly saved = output<CoursePayload>();
  readonly closed = output<void>();

  protected readonly modalities: readonly CourseModality[] = ['Presencial', 'Virtual', 'Híbrido'];
  protected readonly statuses: readonly EntityStatus[] = ['Activo', 'Inactivo'];

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80), notBlankValidator]],
    teacher: [
      '',
      [Validators.required, Validators.minLength(3), Validators.pattern(/^[\p{L}\s.'-]+$/u), notBlankValidator],
    ],
    modality: ['Presencial' as CourseModality, Validators.required],
    students: [0, [Validators.required, Validators.min(0), Validators.max(60), integerValidator]],
    status: ['Activo' as EntityStatus, Validators.required],
  });

  ngOnInit(): void {
    const current = this.course();
    if (current) {
      const { id: _id, ...data } = current;
      this.form.setValue(data);
    }
  }

  protected errorOf(field: CourseField): string | null {
    return getErrorMessage(this.form.controls[field]);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saved.emit({ ...value, name: value.name.trim(), teacher: value.teacher.trim() });
  }
}
