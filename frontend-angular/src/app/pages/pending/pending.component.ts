import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-pending',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="pending-page">
      <div class="box">
        <div class="icon-wrap">⏳</div>
        <h1>Account <span>Pending</span> Approval</h1>
        <p class="subtitle">
          Your account has been created successfully!<br />
          It needs to be approved by our team before you can log in.
        </p>

        @if (email()) {
          <div class="email-chip">
            <i class="fas fa-envelope"></i> {{ email() }}
          </div>
        }

        <div class="tracker">
          <div class="step">
            <div class="step-dot done"><i class="fas fa-check"></i></div>
            <div class="step-info">
              <div class="step-label">Account Registered</div>
              <div class="step-desc">Your details have been saved in our system.</div>
              <span class="step-badge badge-done"><i class="fas fa-check"></i> Completed</span>
            </div>
          </div>

          <div class="step">
            <div class="step-dot active"><i class="fas fa-clock"></i></div>
            <div class="step-info">
              <div class="step-label">Admin Approval</div>
              <div class="step-desc">An admin will review your registration and verify your details.</div>
              <span class="step-badge badge-pending"><i class="fas fa-hourglass-half"></i> Pending</span>
            </div>
          </div>

          <div class="step">
            <div class="step-dot waiting"><i class="fas fa-crown"></i></div>
            <div class="step-info">
              <div class="step-label">Super Admin Activation</div>
              <div class="step-desc">The super admin grants final account access.</div>
              <span class="step-badge badge-waiting"><i class="fas fa-lock"></i> Waiting</span>
            </div>
          </div>

          <div class="step">
            <div class="step-dot waiting"><i class="fas fa-door-open"></i></div>
            <div class="step-info">
              <div class="step-label">Account Active — Login</div>
              <div class="step-desc">You will receive an email once your account is fully active.</div>
              <span class="step-badge badge-waiting"><i class="fas fa-lock"></i> Waiting</span>
            </div>
          </div>
        </div>

        <div class="info-box">
          <strong>What happens next?</strong><br />
          • An admin will review your registration within <strong>1–2 business days</strong>.<br />
          • Once approved, the super admin will activate your account.<br />
          • You'll receive an <strong>email notification</strong> when you can log in.<br />
          • Questions? Email us at <strong>support&#64;dobbhypay.com</strong>
        </div>

        <div class="btn-row">
          <a routerLink="/login" class="btn btn-primary">
            <i class="fas fa-right-to-bracket"></i> Try Login
          </a>
          <a routerLink="/" class="btn btn-ghost">
            <i class="fas fa-home"></i> Go to Home
          </a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .pending-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 20px;
      background-image: radial-gradient(ellipse at 50% 30%, rgba(255, 107, 0, 0.1) 0%, transparent 60%);
    }
    .box {
      background: #111;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 20px;
      padding: 48px 40px;
      width: 100%;
      max-width: 560px;
      text-align: center;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
    }
    .icon-wrap {
      width: 76px;
      height: 76px;
      background: rgba(245, 158, 11, 0.12);
      border: 2px solid rgba(245, 158, 11, 0.3);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 34px;
      margin: 0 auto 22px;
    }
    h1 { font-size: 26px; font-weight: 800; margin-bottom: 10px; }
    h1 span { color: var(--primary); }
    .subtitle { font-size: 15px; color: var(--text2); line-height: 1.6; margin-bottom: 28px; }
    .email-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: #1a1a1a;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 20px;
      padding: 8px 16px;
      font-size: 14px;
      color: var(--primary);
      margin-bottom: 28px;
    }
    .tracker { text-align: left; margin-bottom: 30px; }
    .step { display: flex; gap: 16px; position: relative; padding-bottom: 22px; }
    .step:last-child { padding-bottom: 0; }
    .step::before {
      content: '';
      position: absolute;
      left: 19px;
      top: 40px;
      bottom: 0;
      width: 2px;
      background: rgba(255, 255, 255, 0.09);
    }
    .step:last-child::before { display: none; }
    .step-dot {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 2px solid;
    }
    .step-dot.done { background: rgba(34, 197, 94, 0.15); border-color: rgba(34, 197, 94, 0.5); color: #22c55e; }
    .step-dot.active { background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.5); color: #f59e0b; }
    .step-dot.waiting { background: #1a1a1a; border-color: rgba(255, 255, 255, 0.09); color: #555; }
    .step-label { font-size: 15px; font-weight: 600; margin-bottom: 2px; }
    .step-desc { font-size: 13px; color: var(--text2); }
    .step-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 10px;
      margin-top: 6px;
    }
    .badge-done { background: rgba(34, 197, 94, 0.1); color: #22c55e; }
    .badge-pending { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }
    .badge-waiting { background: #1a1a1a; color: #666; }
    .info-box {
      background: #1a1a1a;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 12px;
      padding: 18px 20px;
      font-size: 14px;
      color: var(--text2);
      line-height: 1.7;
      margin-bottom: 26px;
      text-align: left;
    }
    .info-box strong { color: #fff; }
    .btn-row { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  `],
})
export class PendingComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  readonly email = signal('');

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.email.set(params.get('email') || '');
    });
  }
}
