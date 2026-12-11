import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_URL } from '../config/api.config';
import { Credentials, LoginResponse, Session } from '../models/auth.model';
import { ROLE_HOME, Role } from '../models/role.enum';
import { decodeJwt, isTokenExpired } from '../utils/jwt.util';
import { NotificationService } from './notification.service';

const SESSION_KEY = 'gestion-academica.session';
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Gestiona la autenticación JWT: login contra la API, persistencia de la sesión,
 * detección de expiración del token y cierre de sesión.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly apiUrl = inject(API_URL);

  private readonly session = signal<Session | null>(this.restoreSession());
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;

  /** Usuario autenticado (o null). */
  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);

  constructor() {
    const current = this.session();
    if (current) {
      this.scheduleExpiry(current.accessToken);
    }
  }

  login(credentials: Credentials): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.apiUrl}/auth/login`, credentials)
      .pipe(tap((response) => this.startSession(response)));
  }

  /** Cierre de sesión voluntario. */
  logout(): void {
    this.clearSession();
    void this.router.navigate(['/login']);
  }

  /** Cierre de sesión forzado (token vencido o rechazado por el servidor). */
  expireSession(): void {
    if (!this.session()) {
      return;
    }
    this.clearSession();
    this.notifications.warning('Tu sesión ha expirado. Inicia sesión nuevamente.');
    void this.router.navigate(['/login']);
  }

  token(): string | null {
    return this.session()?.accessToken ?? null;
  }

  /** Verifica sesión y vigencia del token en el momento de la consulta. */
  isAuthenticated(): boolean {
    const token = this.token();
    if (!token) {
      return false;
    }
    if (isTokenExpired(token)) {
      // Dentro de un guard la redirección la devuelve el propio guard (evita navegar dos veces).
      this.clearSession();
      this.notifications.warning('Tu sesión ha expirado. Inicia sesión nuevamente.');
      return false;
    }
    return true;
  }

  hasRole(allowed: readonly Role[]): boolean {
    const role = this.user()?.role;
    return !!role && allowed.includes(role);
  }

  /** Ruta de inicio según el rol del usuario autenticado. */
  homeUrl(): string {
    const role = this.user()?.role;
    return role ? ROLE_HOME[role] : '/login';
  }

  private startSession(response: LoginResponse): void {
    const session: Session = { accessToken: response.accessToken, user: response.user };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
    this.scheduleExpiry(session.accessToken);
  }

  private clearSession(): void {
    clearTimeout(this.expiryTimer);
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
  }

  /** Cierra la sesión automáticamente cuando el token llega a su fecha de expiración. */
  private scheduleExpiry(token: string): void {
    clearTimeout(this.expiryTimer);
    const exp = decodeJwt(token)?.exp;
    if (!exp) {
      return;
    }
    const remaining = Math.min(Math.max(exp * 1000 - Date.now(), 0), MAX_TIMEOUT_MS);
    this.expiryTimer = setTimeout(() => this.expireSession(), remaining);
  }

  private restoreSession(): Session | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) {
        return null;
      }
      const stored = JSON.parse(raw) as Session;
      if (!stored.accessToken || isTokenExpired(stored.accessToken)) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return stored;
    } catch {
      return null;
    }
  }
}
