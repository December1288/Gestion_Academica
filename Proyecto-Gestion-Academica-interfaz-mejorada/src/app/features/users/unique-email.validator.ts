import { AbstractControl, AsyncValidatorFn, ValidationErrors } from '@angular/forms';
import { Observable, catchError, map, of, switchMap, timer } from 'rxjs';
import { UserService } from '../../core/services/user.service';

/**
 * Validador asíncrono: consulta a la API si el correo ya está registrado.
 * Espera 400 ms desde la última tecla (debounce) para no saturar el servidor.
 */
export function uniqueEmailValidator(userService: UserService, excludeId?: string): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> => {
    const email = String(control.value ?? '').trim();
    if (!email) {
      return of(null);
    }
    return timer(400).pipe(
      switchMap(() => userService.emailExists(email, excludeId)),
      map((exists) => (exists ? { emailTaken: true } : null)),
      catchError(() => of(null)),
    );
  };
}
