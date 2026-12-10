import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'company' | 'admin' | 'super_admin' | string;
  status?: string;
  phone?: string;
  avatar?: string;
  created_at?: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  company?: string;
  phone?: string;
}

export interface RegisterResponse {
  status: string;
  message: string;
  user: AuthUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/auth';
  private readonly tokenKey = 'dobbhypay_token';
  private readonly userKey = 'dobbhypay_user';

  private readonly _user = signal<AuthUser | null>(this.loadStoredUser());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this.getToken() && !!this._user());

  private loadStoredUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(this.userKey);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.apiUrl}/login`, { email, password })
      .pipe(
        tap((res) => {
          if (res?.token) {
            localStorage.setItem(this.tokenKey, res.token);
          }
          if (res?.user) {
            localStorage.setItem(this.userKey, JSON.stringify(res.user));
            this._user.set(res.user);
          }
        })
      );
  }

  register(payload: RegisterPayload): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>(`${this.apiUrl}/register`, payload);
  }

  fetchMe(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${this.apiUrl}/me`).pipe(
      tap((user) => {
        if (user) {
          localStorage.setItem(this.userKey, JSON.stringify(user));
          this._user.set(user);
        }
      })
    );
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this._user.set(null);
  }
}
