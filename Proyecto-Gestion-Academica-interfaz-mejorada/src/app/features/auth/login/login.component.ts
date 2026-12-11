import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Credentials } from '../../../core/models/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { getErrorMessage } from '../../../shared/validators/error-messages';

interface DemoAccount {
  label: string;
  credentials: Credentials;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  /** Cuentas de la base de datos de demostración, para agilizar la exposición. */
  protected readonly demoAccounts: readonly DemoAccount[] = [
    { label: 'Administrador', credentials: { email: 'admin@idat.edu.pe', password: 'Admin2026' } },
    { label: 'Profesor', credentials: { email: 'maria@idat.edu.pe', password: 'Profesor2026' } },
    { label: 'Estudiante', credentials: { email: 'ana@idat.edu.pe', password: 'Alumno2026' } },
  ];

  protected errorOf(field: 'email' | 'password'): string | null {
    return getErrorMessage(this.form.controls[field]);
  }

  protected fillDemo(account: DemoAccount): void {
    this.form.setValue(account.credentials);
    this.errorMessage.set('');
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigateByUrl(this.safeReturnUrl() ?? this.auth.homeUrl());
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(this.messageFor(error));
      },
    });
  }

  /** Solo se acepta una ruta interna como returnUrl (evita redirecciones a sitios externos). */
  private safeReturnUrl(): string | null {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    return url && url.startsWith('/') && !url.startsWith('//') ? url : null;
  }

  private messageFor(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Ejecuta "npm run api".';
    }
    return (error.error as { message?: string } | null)?.message ?? 'No se pudo iniciar sesión.';
  }
}
