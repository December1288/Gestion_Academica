import { Entity, EntityStatus } from './entity.model';
import { Role } from './role.enum';

export interface User extends Entity {
  name: string;
  email: string;
  role: Role;
  status: EntityStatus;
}

/** Datos enviados a la API. La contraseña solo viaja al crear o cambiarla. */
export type UserPayload = Omit<User, 'id'> & { password?: string };
