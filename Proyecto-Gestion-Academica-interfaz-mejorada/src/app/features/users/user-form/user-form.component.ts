import { Component, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EntityStatus } from '../../../core/models/entity.model';
import { ROLE_LABELS, Role } from '../../../core/models/role.enum';
import { User, UserPayload } from '../../../core/models/user.model';
import { UserService } from '../../../core/services/user.service';
import {
  emailDomainValidator,
  notBlankValidator,
  strongPasswordValidator,
} from '../../../shared/validators/custom.validators';
import { getErrorMessage } from '../../../shared/validators/error-messages';
import { uniqueEmailValidator } from '../unique-email.validator';

type UserField = 'name' | 'email' | 'role' | 'status' | 'password';

/** Formulario reactivo (modal) para crear o editar un usuario. */
@Component({
  selector: 'app-user-form',
  imports: [ReactiveFormsModule],
  templateUrl: './user-form.component.html',
})
export class UserFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);

  readonly user = input<User | null>(null);
  readonly saving = input(false);
  readonly saved = output<UserPayload>();
  readonly closed = output<void>();

  protected readonly roles = Object.values(Role).map((value) => ({ value, label: ROLE_LABELS[value] }));
  protected readonly statuses: readonly EntityStatus[] = ['Activo', 'Inactivo'];

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80), notBlankValidator]],
    email: ['', [Validators.required, Validators.email, emailDomainValidator('idat.edu.pe')]],
    role: [Role.Estudiante as Role, Validators.required],
    status: ['Activo' as EntityStatus, Validators.required],
    password: [''],
  });

  protected get isEditing(): boolean {
    return this.user() !== null;
  }

  ngOnInit(): void {
    const current = this.user();

    // El correo debe ser único: validación asíncrona contra la API (se ignora el propio usuario al editar).
    this.form.controls.email.addAsyncValidators(uniqueEmailValidator(this.userService, current?.id));

    // Al crear la contraseña es obligatoria; al editar es opcional (en blanco = no se cambia).
    const passwordRules = [Validators.minLength(8), strongPasswordValidator];
    this.form.controls.password.setValidators(
      current ? passwordRules : [Validators.required, ...passwordRules],
    );

    if (current) {
      this.form.patchValue({
        name: current.name,
        email: current.email,
        role: current.role,
        status: current.status,
      });
    }
    this.form.controls.password.updateValueAndValidity();
    this.form.controls.email.updateValueAndValidity();
  }

  protected errorOf(field: UserField): string | null {
    return getErrorMessage(this.form.controls[field]);
  }

  protected submit(): void {
    if (this.form.invalid || this.form.pending) {
      this.form.markAllAsTouched();
      return;
    }
    const { password, ...rest } = this.form.getRawValue();
    const payload: UserPayload = {
      ...rest,
      name: rest.name.trim(),
      email: rest.email.trim().toLowerCase(),
      ...(password ? { password } : {}),
    };
    this.saved.emit(payload);
  }
}
