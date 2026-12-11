import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { User, UserPayload } from '../models/user.model';
import { BaseCrudService } from './base-crud.service';

@Injectable({ providedIn: 'root' })
export class UserService extends BaseCrudService<User, UserPayload> {
  protected override readonly resource = 'users';

  /** Indica si ya existe un usuario con ese correo (se ignora `excludeId` al editar). */
  emailExists(email: string, excludeId?: string): Observable<boolean> {
    return this.list({ email }).pipe(map((users) => users.some((user) => user.id !== excludeId)));
  }
}
