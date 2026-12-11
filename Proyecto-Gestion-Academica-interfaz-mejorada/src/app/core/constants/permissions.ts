import { Role } from '../models/role.enum';

/** Roles autorizados por módulo. Se usa en rutas, menú y directivas. */
export const PERMISSIONS = {
  courses: [Role.Admin, Role.Profesor, Role.Estudiante],
  users: [Role.Admin],
} as const satisfies Record<string, readonly Role[]>;
