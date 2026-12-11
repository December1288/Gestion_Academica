import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../config/api.config';
import { Entity } from '../models/entity.model';

/**
 * Clase abstracta que centraliza la lógica HTTP (GET, POST, PUT, DELETE).
 * Cada entidad hereda de ella e indica únicamente su recurso (`resource`).
 *
 * T: tipo de la entidad que devuelve la API.
 * P: tipo de los datos que se envían al crear o actualizar.
 */
export abstract class BaseCrudService<T extends Entity, P = Omit<T, 'id'>> {
  protected readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  /** Nombre del recurso REST, por ejemplo "courses". */
  protected abstract readonly resource: string;

  protected get endpoint(): string {
    return `${this.apiUrl}/${this.resource}`;
  }

  list(filters?: Record<string, string>): Observable<T[]> {
    return this.http.get<T[]>(this.endpoint, { params: filters });
  }

  getById(id: string): Observable<T> {
    return this.http.get<T>(`${this.endpoint}/${id}`);
  }

  create(payload: P): Observable<T> {
    return this.http.post<T>(this.endpoint, payload);
  }

  update(id: string, payload: P): Observable<T> {
    return this.http.put<T>(`${this.endpoint}/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
