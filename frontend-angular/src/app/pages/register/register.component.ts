import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="reg-page">
      <div class="box">
        <div class="hd">
          <div class="icon">📝</div>
          <h1>Create your <span>DobbyPay</span> Account</h1>
          <p>Fill in the details below. An admin will review and approve your account.</p>
        </div>

        @if (errorMsg()) {
          <div class="alert alert-error">
            <i class="fas fa-exclamation-circle"></i>
            <span>{{ errorMsg() }}</span>
          </div>
        }

        <form (ngSubmit)="onSubmit()">
          <div class="row2">
            <div class="fg">
              <label for="name">Full Name *</label>
              <div class="fw">
                <i class="fas fa-user"></i>
                <input id="name" type="text" name="name" [(ngModel)]="name" placeholder="John Doe" required />
              </div>
            </div>
            <div class="fg">
              <label for="phone">Phone</label>
              <div class="fw">
                <i class="fas fa-phone"></i>
                <input id="phone" type="tel" name="phone" [(ngModel)]="phone" placeholder="+91 XXXXX XXXXX" />
              </div>
            </div>
          </div>

          <div class="fg">
            <label for="email">Email Address *</label>
            <div class="fw">
              <i class="fas fa-envelope"></i>
              <input id="email" type="email" name="email" [(ngModel)]="email" placeholder="you@example.com" required />
            </div>
          </div>

          <div class="fg">
            <label for="company">Company Name</label>
            <div class="fw">
              <i class="fas fa-building"></i>
              <input id="company" type="text" name="company" [(ngModel)]="company" placeholder="My Company Pvt. Ltd." />
            </div>
          </div>

          <div class="fg">
            <label for="password">Password *</label>
            <div class="fw">
              <i class="fas fa-lock"></i>
              <input
                id="password"
                type="password"
                name="password"
                [ngModel]="password()"
                (ngModelChange)="password.set($event)"
                placeholder="Min. 8 characters"
                required
              />
            </div>
            <div class="strength-bar" [class]="'strength-bar s' + strengthScore()"></div>
            <div class="hint">{{ strengthLabel() }}</div>
          </div>

          <div class="fg">
            <label for="confirm">Confirm Password *</label>
            <div class="fw">
              <i class="fas fa-lock"></i>
              <input
                id="confirm"
                type="password"
                name="confirm"
                [(ngModel)]="confirmPassword"
                placeholder="Repeat your password"
                required
              />
            </div>
          </div>

          <button type="submit" class="btn-submit" [disabled]="loading()">
            @if (loading()) {
              <span class="spinner"></span> Creating Account...
            } @else {
              <i class="fas fa-user-plus"></i> Create Account
            }
          </button>
        </form>

        <div class="divider">already have an account?</div>
        <div class="link-row">
          <a routerLink="/login"><i class="fas fa-right-to-bracket"></i> Sign in here</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .reg-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 20px;
      background-image:
        radial-gradient(ellipse at 20% 50%, rgba(255, 107, 0, 0.09) 0%, transparent 60%),
        radial-gradient(ellipse at 80% 20%, rgba(255, 107, 0, 0.05) 0%, transparent 50%);
    }
    .box {
      background: #111;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 20px;
      padding: 44px 40px;
      width: 100%;
      max-width: 500px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
    }
    .hd { text-align: center; margin-bottom: 28px; }
    .hd .icon { font-size: 38px; margin-bottom: 8px; }
    .hd h1 { font-size: 26px; font-weight: 800; margin-bottom: 6px; }
    .hd h1 span { color: var(--primary); }
    .hd p { font-size: 14px; color: var(--text2); }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 520px) { .row2 { grid-template-columns: 1fr; } }
    .fg { margin-bottom: 16px; }
    .fg label { display: block; font-size: 13px; font-weight: 600; color: var(--text2); margin-bottom: 6px; }
    .fw { position: relative; }
    .fw i {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text3);
      font-size: 14px;
    }
    .fg input {
      width: 100%;
      background: #1a1a1a;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 10px;
      padding: 12px 14px 12px 40px;
      color: #fff;
      font-size: 14px;
      font-family: inherit;
    }
    .fg input:focus { outline: none; border-color: var(--primary); }
    .strength-bar {
      height: 3px;
      border-radius: 2px;
      margin-top: 6px;
      background: rgba(255, 255, 255, 0.09);
      transition: all 0.25s;
    }
    .strength-bar.s1 { background: #ef4444; width: 25%; }
    .strength-bar.s2 { background: #f59e0b; width: 50%; }
    .strength-bar.s3 { background: #3b82f6; width: 75%; }
    .strength-bar.s4 { background: #22c55e; width: 100%; }
    .hint { font-size: 12px; color: var(--text3); margin-top: 4px; }
    .btn-submit {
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
      margin-top: 6px;
    }
    .btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }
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
      padding: 12px 16px;
      font-size: 14px;
      margin-bottom: 18px;
      display: flex;
      gap: 10px;
      align-items: flex-start;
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
      margin: 22px 0;
      color: var(--text3);
      font-size: 13px;
    }
    .divider::before, .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: rgba(255, 255, 255, 0.09);
    }
    .link-row { text-align: center; font-size: 14px; }
    .link-row a { color: var(--primary); font-weight: 600; }
  `],
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  name = '';
  phone = '';
  email = '';
  company = '';
  confirmPassword = '';

  readonly password = signal('');
  readonly loading = signal(false);
  readonly errorMsg = signal('');

  readonly strengthScore = computed(() => {
    const v = this.password();
    let score = 0;
    if (v.length >= 8) score++;
    if (/[A-Z]/.test(v)) score++;
    if (/[0-9]/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;
    return score;
  });

  readonly strengthLabel = computed(() => {
    const labels = ['Password strength', 'Weak', 'Fair', 'Good', 'Strong'];
    return labels[this.strengthScore()];
  });

  onSubmit(): void {
    if (!this.name.trim() || !this.email.trim() || !this.password()) {
      this.errorMsg.set('Name, email, and password are required.');
      return;
    }
    if (this.password().length < 8) {
      this.errorMsg.set('Password must be at least 8 characters.');
      return;
    }
    if (this.password() !== this.confirmPassword) {
      this.errorMsg.set('Passwords do not match.');
      return;
    }

    this.loading.set(true);
    this.errorMsg.set('');

    this.auth
      .register({
        name: this.name.trim(),
        email: this.email.trim(),
        password: this.password(),
        company: this.company.trim(),
        phone: this.phone.trim(),
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['/pending'], { queryParams: { email: this.email.trim() } });
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMsg.set(err?.error?.error || err?.error?.message || 'Registration failed. Please try again.');
        },
      });
  }
}
