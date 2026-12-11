import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** URL base de la API REST. Se inyecta en servicios e interceptores. */
export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});
