import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="split">
        <!-- Brand Panel -->
        <div class="brand-panel">
          <div class="brand-logo">Dobby<span>Pay</span></div>
          <p class="brand-tagline">
            Unified billing, GST invoicing, and instant UPI payments for modern SaaS teams.
          </p>
          <ul class="feature-list">
            <li><i class="fas fa-bolt"></i> Automated GST Invoice Engine</li>
            <li><i class="fas fa-qrcode"></i> Instant UPI &amp; PayPal Checkout</li>
            <li><i class="fas fa-shield-halved"></i> JWT-Secured Role Access</li>
            <li><i class="fas fa-chart-line"></i> Real-time Revenue Dashboard</li>
          </ul>
          <div class="role-badges">
            <span class="role-badge user">Company / Client</span>
            <span class="role-badge admin">Admin</span>
            <span class="role-badge superadmin">Super Admin</span>
          </div>
        </div>

        <!-- Login Form Panel -->
        <div class="login-panel">
          <div class="login-box">
            <div class="login-header">
              <div class="login-icon">⚡</div>
              <h1 class="login-title">Sign in to <span>DobbyPay</span></h1>
              <p class="login-subtitle">Enter your credentials to access your account</p>
            </div>

            @if (errorMsg()) {
              <div class="alert alert-error">
                <i class="fas fa-exclamation-circle"></i>
                <span>{{ errorMsg() }}</span>
              </div>
            }

            <form (ngSubmit)="onSubmit()">
              <div class="form-group">
                <label for="email">Email Address or Username</label>
                <div class="input-wrap">
                  <i class="fas fa-envelope"></i>
                  <input
                    id="email"
                    type="text"
                    name="email"
                    [(ngModel)]="email"
                    placeholder="you@company.com"
                    required
                    autocomplete="username"
                  />
                </div>
              </div>

              <div class="form-group">
                <label for="password">Password</label>
                <div class="input-wrap">
                  <i class="fas fa-lock"></i>
                  <input
                    id="password"
                    [type]="showPassword() ? 'text' : 'password'"
                    name="password"
                    [(ngModel)]="password"
                    placeholder="Enter your password"
                    required
                    autocomplete="current-password"
                  />
                  <button
                    type="button"
                    class="eye-btn"
                    (click)="showPassword.set(!showPassword())"
                    aria-label="Toggle password visibility"
                  >
                    <i class="fas" [class.fa-eye]="!showPassword()" [class.fa-eye-slash]="showPassword()"></i>
                  </button>
                </div>
              </div>

              <button type="submit" class="btn-login" [disabled]="loading()">
                @if (loading()) {
                  <span class="spinner"></span> Signing in...
                } @else {
                  <i class="fas fa-right-to-bracket"></i> Sign In
                }
              </button>
            </form>

            <div class="divider">new to DobbyPay?</div>
            <div class="link-row">
              Don't have an account? <a routerLink="/register">Create Account</a>
            </div>
            <a routerLink="/" class="back-link">
              <i class="fas fa-arrow-left"></i> Back to Home
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background-image:
        radial-gradient(ellipse at 20% 50%, rgba(255, 107, 0, 0.09) 0%, transparent 60%),
        radial-gradient(ellipse at 80% 20%, rgba(255, 107, 0, 0.05) 0%, transparent 50%);
    }
    .split {
      display: grid;
      grid-template-columns: 1fr 1fr;
      min-height: 100vh;
      width: 100%;
      max-width: 1200px;
      margin: auto;
    }
    @media (max-width: 768px) {
      .split { grid-template-columns: 1fr; }
      .brand-panel { display: none; }
    }
    .brand-panel {
      background: linear-gradient(135deg, rgba(255, 107, 0, 0.12), rgba(204, 85, 0, 0.06));
      border-right: 1px solid rgba(255, 255, 255, 0.09);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 60px 48px;
      gap: 28px;
    }
    .brand-logo {
      font-size: 52px;
      font-weight: 800;
      letter-spacing: -2px;
    }
    .brand-logo span { color: var(--primary); }
    .brand-tagline {
      font-size: 16px;
      color: var(--text2);
      text-align: center;
      max-width: 320px;
    }
    .feature-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: 100%;
      max-width: 300px;
    }
    .feature-list li {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 14px;
      color: var(--text2);
    }
    .feature-list i { color: var(--primary); width: 20px; }
    .role-badges {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .role-badge {
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
      border: 1px solid;
    }
    .role-badge.user { border-color: rgba(34, 197, 94, 0.4); color: #22c55e; background: rgba(34, 197, 94, 0.08); }
    .role-badge.admin { border-color: rgba(255, 107, 0, 0.4); color: var(--primary); background: rgba(255, 107, 0, 0.08); }
    .role-badge.superadmin { border-color: rgba(239, 68, 68, 0.4); color: #ef4444; background: rgba(239, 68, 68, 0.08); }
    .login-panel {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px 32px;
    }
    .login-box { width: 100%; max-width: 420px; }
    .login-header { text-align: center; margin-bottom: 32px; }
    .login-icon { font-size: 40px; margin-bottom: 10px; }
    .login-title { font-size: 28px; font-weight: 800; margin-bottom: 6px; }
    .login-title span { color: var(--primary); }
    .login-subtitle { font-size: 14px; color: var(--text2); }
    .form-group { margin-bottom: 18px; }
    .form-group label { display: block; font-size: 13px; font-weight: 600; color: var(--text2); margin-bottom: 7px; }
    .input-wrap { position: relative; }
    .input-wrap > i {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text3);
      font-size: 15px;
      pointer-events: none;
    }
    .form-group input {
      width: 100%;
      background: #1a1a1a;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 10px;
      padding: 13px 40px 13px 42px;
      color: #fff;
      font-size: 15px;
      font-family: inherit;
    }
    .form-group input:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 0 3px rgba(255, 107, 0, 0.12);
    }
    .eye-btn {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      color: var(--text3);
      cursor: pointer;
    }
    .btn-login {
      width: 100%;
      background: linear-gradient(135deg, var(--primary), var(--primary-dark));
      color: #fff;
      border: none;
      border-radius: 10px;
      padding: 14px;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-top: 8px;
    }
    .btn-login:disabled { opacity: 0.6; cursor: not-allowed; }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: #fff;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .alert {
      border-radius: 10px;
      padding: 13px 16px;
      font-size: 14px;
      margin-bottom: 20px;
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .alert-error {
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #f87171;
    }
    .divider {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 24px 0;
      color: var(--text3);
      font-size: 13px;
    }
    .divider::before, .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: rgba(255, 255, 255, 0.09);
    }
    .link-row { text-align: center; font-size: 14px; color: var(--text2); }
    .link-row a { color: var(--primary); font-weight: 600; }
    .back-link {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: var(--text3);
      font-size: 13px;
      margin-top: 24px;
    }
    .back-link:hover { color: var(--primary); }
  `],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly errorMsg = signal('');

  onSubmit(): void {
    if (!this.email.trim() || !this.password) {
      this.errorMsg.set('Email and password are required.');
      return;
    }

    this.loading.set(true);
    this.errorMsg.set('');

    this.auth.login(this.email.trim(), this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(
          err?.error?.error || err?.error?.message || 'Invalid credentials or account pending approval.'
        );
      },
    });
  }
}
