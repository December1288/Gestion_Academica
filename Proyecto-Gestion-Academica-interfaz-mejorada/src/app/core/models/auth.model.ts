import { Role } from './role.enum';

export interface Credentials {
  email: string;
  password: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  user: SessionUser;
  expiresIn: number;
}

export interface Session {
  accessToken: string;
  user: SessionUser;
}

/** Datos (claims) que el servidor guarda dentro del JWT. */
export interface JwtPayload {
  sub: string;
  name: string;
  email: string;
  role: Role;
  iat: number;
  exp: number;
}
