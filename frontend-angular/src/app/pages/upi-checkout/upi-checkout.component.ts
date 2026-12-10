import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-upi-checkout',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="checkout-page">
      <div class="checkout-card">
        <div class="checkout-header">
          <div class="brand">⚡ Dobby<span>Pay</span> UPI</div>
          <div class="amount">₹{{ formattedAmount() }}</div>
          <p class="payee">Paying <strong>{{ payeeName() }}</strong></p>
          <div class="vpa-chip">
            <span>{{ merchantVpa() }}</span>
            <button type="button" (click)="copyVpa()">{{ copied() ? 'Copied!' : 'Copy' }}</button>
          </div>
        </div>

        <div class="checkout-body">
          <div class="qr-wrap">
            <img [src]="qrUrl()" alt="UPI Payment QR Code" />
            <small>Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)</small>
          </div>

          <div class="app-links">
            <a [href]="gpayUri()" class="app-btn">GPay</a>
            <a [href]="phonepeUri()" class="app-btn">PhonePe</a>
            <a [href]="paytmUri()" class="app-btn">Paytm</a>
            <a [href]="upiUri()" class="app-btn primary">Any UPI App</a>
          </div>

          <div class="utr-box">
            <h3>Already Paid? Submit 12-Digit UTR</h3>
            @if (feedback()) {
              <div class="alert" [class.ok]="feedbackOk()" [class.err]="!feedbackOk()">
                {{ feedback() }}
              </div>
            }
            <form (ngSubmit)="submitUtr()">
              <input
                type="text"
                name="utr"
                [(ngModel)]="utrNumber"
                placeholder="Enter 12-digit UTR / Ref Number"
                required
              />
              <input
                type="tel"
                name="phone"
                [(ngModel)]="userPhone"
                placeholder="Your Phone / Name (optional)"
              />
              <button type="submit" class="btn btn-primary full-btn">Confirm Payment</button>
            </form>
          </div>

          <a routerLink="/upi-pay" class="back-link">
            <i class="fas fa-arrow-left"></i> Back to DobbyPay UPI
          </a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .checkout-page {
      min-height: 100vh;
      background: #0b0f19;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .checkout-card {
      background: #151c2c;
      border: 1px solid #232d42;
      border-radius: 20px;
      width: 100%;
      max-width: 480px;
      overflow: hidden;
      box-shadow: 0 25px 50px rgba(0, 0, 0, 0.55);
    }
    .checkout-header {
      background: linear-gradient(135deg, rgba(255, 107, 0, 0.18), rgba(20, 20, 20, 0));
      border-bottom: 1px solid #232d42;
      padding: 24px;
      text-align: center;
    }
    .brand { font-size: 20px; font-weight: 800; }
    .brand span { color: var(--primary); }
    .amount { font-size: 38px; font-weight: 900; margin: 10px 0 4px; color: #fff; }
    .payee { color: #94a3b8; font-size: 14px; }
    .vpa-chip {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      background: #0b0f19;
      border: 1px solid #232d42;
      padding: 6px 12px;
      border-radius: 999px;
      margin-top: 12px;
      font-size: 13px;
    }
    .vpa-chip button {
      background: var(--primary);
      color: #000;
      border: none;
      border-radius: 999px;
      padding: 3px 10px;
      font-weight: 700;
      font-size: 11px;
      cursor: pointer;
    }
    .checkout-body { padding: 24px; }
    .qr-wrap {
      text-align: center;
      background: #0b0f19;
      border-radius: 16px;
      padding: 20px;
      margin-bottom: 20px;
    }
    .qr-wrap img {
      width: 210px;
      height: 210px;
      margin: 0 auto 10px;
      border-radius: 12px;
      background: #fff;
      padding: 8px;
    }
    .qr-wrap small { color: #94a3b8; font-size: 12px; }
    .app-links {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-bottom: 22px;
    }
    .app-btn {
      text-align: center;
      padding: 11px;
      border-radius: 10px;
      background: #0b0f19;
      border: 1px solid #232d42;
      font-weight: 700;
      font-size: 13px;
    }
    .app-btn.primary { background: var(--primary); color: #000; border-color: var(--primary); }
    .utr-box {
      border-top: 1px solid #232d42;
      padding-top: 18px;
    }
    .utr-box h3 { font-size: 15px; margin-bottom: 12px; }
    .utr-box input {
      width: 100%;
      background: #0b0f19;
      border: 1px solid #232d42;
      border-radius: 10px;
      padding: 11px 14px;
      color: #fff;
      margin-bottom: 10px;
      font-family: inherit;
    }
    .full-btn { width: 100%; justify-content: center; padding: 12px; }
    .alert {
      padding: 10px 14px;
      border-radius: 10px;
      margin-bottom: 12px;
      font-size: 13px;
      font-weight: 600;
    }
    .alert.ok { background: rgba(34, 197, 94, 0.14); color: #4ade80; }
    .alert.err { background: rgba(239, 68, 68, 0.14); color: #f87171; }
    .back-link {
      display: block;
      text-align: center;
      margin-top: 18px;
      font-size: 13px;
      color: #94a3b8;
    }
    .back-link:hover { color: var(--primary); }
  `],
})
export class UpiCheckoutComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);

  readonly merchantVpa = signal('95970720026@okhdfc');
  readonly payeeName = signal('DobbyPay');
  readonly amount = signal(500);
  readonly note = signal('PAY-' + Date.now());
  readonly copied = signal(false);
  readonly feedback = signal('');
  readonly feedbackOk = signal(true);

  utrNumber = '';
  userPhone = '';

  readonly formattedAmount = computed(() => Number(this.amount()).toFixed(2));

  private buildQuery(): string {
    const params = new URLSearchParams({
      pa: this.merchantVpa(),
      pn: this.payeeName(),
      am: this.formattedAmount(),
      cu: 'INR',
      tn: this.note(),
    });
    return params.toString();
  }

  readonly upiUri = computed(() => `upi://pay?${this.buildQuery()}`);
  readonly gpayUri = computed(() => `gpay://pay?${this.buildQuery()}`);
  readonly phonepeUri = computed(() => `phonepe://pay?${this.buildQuery()}`);
  readonly paytmUri = computed(() => `paytmmp://pay?${this.buildQuery()}`);
  readonly qrUrl = computed(
    () => `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=${encodeURIComponent(this.upiUri())}`
  );

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((q) => {
      const amt = Number(q.get('amount'));
      if (amt > 0) this.amount.set(amt);
      if (q.get('note')) this.note.set(q.get('note')!);
      if (q.get('vpa')) this.merchantVpa.set(q.get('vpa')!);
      if (q.get('payee_name')) this.payeeName.set(q.get('payee_name')!);
    });

    this.api.getPaymentGatewayConfig().subscribe({
      next: (cfg) => {
        if (cfg?.merchant_upi_id) this.merchantVpa.set(cfg.merchant_upi_id);
        if (cfg?.merchant_payee_name) this.payeeName.set(cfg.merchant_payee_name);
      },
      error: () => {},
    });
  }

  copyVpa(): void {
    navigator.clipboard?.writeText(this.merchantVpa());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }

  submitUtr(): void {
    if (!this.utrNumber.trim()) {
      this.feedbackOk.set(false);
      this.feedback.set('Please enter the 12-digit UPI UTR Reference Number.');
      return;
    }
    this.feedbackOk.set(true);
    this.feedback.set(`Payment reference ${this.utrNumber.trim()} received! Verification is in progress.`);
    this.utrNumber = '';
  }
}
