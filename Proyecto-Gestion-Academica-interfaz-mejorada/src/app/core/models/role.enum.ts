export enum Role {
  Admin = 'admin',
  Profesor = 'profesor',
  Estudiante = 'estudiante',
}

export const ROLE_LABELS: Readonly<Record<Role, string>> = {
  [Role.Admin]: 'Administrador',
  [Role.Profesor]: 'Profesor',
  [Role.Estudiante]: 'Estudiante',
};

/** Ruta de inicio a la que se redirige a cada rol de forma automática. */
export const ROLE_HOME: Readonly<Record<Role, string>> = {
  [Role.Admin]: '/dashboard',
  [Role.Profesor]: '/dashboard',
  [Role.Estudiante]: '/dashboard',
};
