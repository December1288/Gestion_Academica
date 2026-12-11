import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Rechaza textos formados solo por espacios en blanco. */
export const notBlankValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  return typeof value === 'string' && value.length > 0 && value.trim().length === 0 ? { blank: true } : null;
};

/** Exige un número entero. */
export const integerValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  return value === null || value === '' || Number.isInteger(Number(value)) ? null : { notInteger: true };
};

/** Exige que el correo pertenezca al dominio institucional. */
export function emailDomainValidator(domain: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '').toLowerCase();
    return !value || value.endsWith(`@${domain.toLowerCase()}`) ? null : { emailDomain: { domain } };
  };
}

/** Contraseña con al menos una mayúscula, una minúscula y un número. */
export const strongPasswordValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '');
  if (!value) {
    return null;
  }
  const valid = /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
  return valid ? null : { weakPassword: true };
};
