import { AbstractControl } from '@angular/forms';

/** Traduce los errores de validación de un control a un mensaje en español. */
export function getErrorMessage(control: AbstractControl | null): string | null {
  if (!control || !control.errors || !(control.touched || control.dirty)) {
    return null;
  }
  const errors = control.errors;

  if (errors['required']) return 'Este campo es obligatorio.';
  if (errors['blank']) return 'No puede contener solo espacios.';
  if (errors['email']) return 'Ingresa un correo válido.';
  if (errors['emailDomain']) return `El correo debe pertenecer a @${errors['emailDomain'].domain}.`;
  if (errors['emailTaken']) return 'Ya existe un usuario con este correo.';
  if (errors['minlength']) return `Debe tener al menos ${errors['minlength'].requiredLength} caracteres.`;
  if (errors['maxlength']) return `No puede superar los ${errors['maxlength'].requiredLength} caracteres.`;
  if (errors['min']) return `El valor mínimo es ${errors['min'].min}.`;
  if (errors['max']) return `El valor máximo es ${errors['max'].max}.`;
  if (errors['notInteger']) return 'Ingresa un número entero.';
  if (errors['weakPassword']) return 'Debe incluir mayúscula, minúscula y número.';
  if (errors['pattern']) return 'El formato no es válido.';
  return 'El valor ingresado no es válido.';
}
