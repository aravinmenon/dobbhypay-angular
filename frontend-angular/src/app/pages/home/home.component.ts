import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { FooterComponent } from '../../components/footer/footer.component';
import { CurrencyService } from '../../services/currency.service';
import { ApiService, Offer } from '../../services/api.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, FormsModule, NavbarComponent, FooterComponent],
  template: `
    <app-navbar />

    <!-- HERO -->
    <section class="hero" id="hero">
      <div class="hero-bg">
        <div class="hero-orb hero-orb-1"></div>
        <div class="hero-orb hero-orb-2"></div>
        <div class="hero-grid"></div>
      </div>
      <div class="container hero-content">
        <div class="hero-badge">
          <span class="badge-dot"></span>
          🔥 Special Launch Offer — 50% OFF with code <strong>LAUNCH50</strong>
        </div>

        <h1>
          Fast. Secure. <span class="gradient-text">Smart Billing</span><br />
          for SaaS Companies
        </h1>

        <p class="hero-subtitle">
          Automate GST invoicing, accept instant UPI &amp; PayPal payments, manage clients,
          and run promotional coupon campaigns — all from one unified black-and-orange platform.
        </p>

        <div class="hero-actions">
          <a routerLink="/register" class="btn btn-primary btn-lg">
            <i class="fas fa-bolt"></i> Start Free Trial
          </a>
          <a routerLink="/upi-pay" class="btn btn-ghost btn-lg">
            <i class="fas fa-qrcode"></i> Try DobbyPay UPI
          </a>
          <a routerLink="/invoice/1" class="btn btn-ghost btn-lg">
            <i class="fas fa-file-invoice"></i> View Sample Invoice
          </a>
        </div>

        <div class="hero-stats">
          <div class="stat-item">
            <strong>99.99%</strong>
            <span>Uptime SLA</span>
          </div>
          <div class="stat-item">
            <strong>&lt; 2s</strong>
            <span>Instant UPI Settlement</span>
          </div>
          <div class="stat-item">
            <strong>GST Ready</strong>
            <span>Auto CGST / SGST / IGST</span>
          </div>
          <div class="stat-item">
            <strong>Multi-Currency</strong>
            <span>9+ Global Currencies</span>
          </div>
        </div>
      </div>
    </section>

    <!-- COSMIC ORBITAL ABOUT SECTION (Acmegrade-style) -->
    <section class="orbital-about" id="about-platform">
      <div class="orbital-stars"></div>
      <div class="orbital-glow"></div>
      <div class="orbital-ring-wrap" aria-hidden="true">
        <div class="orbital-ring">
          <span class="orbit-sphere s1"></span>
          <span class="orbit-sphere s2"></span>
          <span class="orbit-sphere s3"></span>
          <span class="orbit-sphere s4"></span>
          <span class="orbit-sphere s5"></span>
          <span class="orbit-sphere s6"></span>
          <span class="orbit-sphere s7"></span>
          <span class="orbit-sphere s8"></span>
          <span class="orbit-sphere s9"></span>
          <span class="orbit-sphere s10"></span>
          <span class="orbit-sphere s11"></span>
          <span class="orbit-sphere s12"></span>
        </div>
      </div>

      <div class="orbital-content">
        <span class="orbital-kicker">ABOUT DOBBYPAY</span>
        <div class="orbital-divider"></div>
        <h2 class="orbital-title">
          WE ARE A SMART BILLING<br />
          AND UPI PAYMENTS<br />
          PLATFORM
        </h2>
        <p class="orbital-sub">
          FOR BUSINESSES ENVISIONING TO BE<br />
          SUCCESSFUL IN THE REAL WORLD<br />
          THROUGH AUTOMATION
        </p>
      </div>
    </section>

    <!-- FEATURES -->
    <section class="section" id="features">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">CAPABILITIES</span>
          <h2>Everything You Need to <span class="gradient-text">Bill &amp; Scale</span></h2>
          <p>Purpose-built for software agencies, SaaS teams, and digital businesses.</p>
        </div>

        <div class="features-grid">
          @for (f of features; track f.title) {
            <div class="feature-card">
              <div class="feature-icon"><i [class]="f.icon"></i></div>
              <h3>{{ f.title }}</h3>
              <p>{{ f.desc }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- PRICING -->
    <section class="section" id="pricing">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">TRANSPARENT PRICING</span>
          <h2>Simple Plans That <span class="gradient-text">Grow With You</span></h2>
          <p>Switch currencies anytime from the top navbar. Save 20% with annual billing.</p>

          <div class="billing-toggle">
            <button type="button" [class.active]="!annual()" (click)="annual.set(false)">Monthly</button>
            <button type="button" [class.active]="annual()" (click)="annual.set(true)">
              Annual <span class="save-pill">Save 20%</span>
            </button>
          </div>
        </div>

        <div class="pricing-grid">
          @for (plan of plans; track plan.name) {
            <div class="pricing-card" [class.featured]="plan.featured">
              @if (plan.featured) {
                <div class="popular-badge">MOST POPULAR</div>
              }
              <h3>{{ plan.name }}</h3>
              <p class="plan-desc">{{ plan.desc }}</p>
              <div class="plan-price">
                {{ currencyService.formatFromUsd(annual() ? plan.usdYearly : plan.usdMonthly) }}
                <span>/month</span>
              </div>
              <ul class="plan-features">
                @for (item of plan.items; track item) {
                  <li><i class="fas fa-check"></i> {{ item }}</li>
                }
              </ul>
              <a routerLink="/register" class="btn" [class.btn-primary]="plan.featured" [class.btn-ghost]="!plan.featured">
                Get Started
              </a>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- OFFERS & COUPON VALIDATOR -->
    <section class="section" id="offers">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">PROMOTIONS</span>
          <h2>Active Offers &amp; <span class="gradient-text">Coupon Validator</span></h2>
          <p>Test your promo code against our live backend offers engine.</p>
        </div>

        <div class="coupon-box">
          <div class="coupon-inputs">
            <input
              type="text"
              [(ngModel)]="couponCode"
              placeholder="Enter coupon code (e.g. LAUNCH50)"
            />
            <input
              type="number"
              [(ngModel)]="couponAmount"
              placeholder="Order amount"
              min="1"
            />
            <button type="button" class="btn btn-primary" (click)="checkCoupon()" [disabled]="validatingCoupon()">
              {{ validatingCoupon() ? 'Checking...' : 'Validate Code' }}
            </button>
          </div>
          @if (couponResult()) {
            <div class="coupon-result" [class.ok]="couponResult()!.ok" [class.err]="!couponResult()!.ok">
              {{ couponResult()!.text }}
            </div>
          }
        </div>

        @if (offers().length > 0) {
          <div class="offers-grid">
            @for (offer of offers(); track offer.id) {
              <div class="offer-card">
                <div class="offer-code">{{ offer.code }}</div>
                <h3>{{ offer.title }}</h3>
                <p>{{ offer.description || 'Limited-time promotional discount.' }}</p>
                <div class="offer-meta">
                  <strong>
                    {{ offer.discount_type === 'percentage' ? offer.discount_value + '% OFF' : 'Flat ' + offer.discount_value + ' OFF' }}
                  </strong>
                  <button type="button" class="btn btn-ghost" (click)="applyCode(offer.code)">Use Code</button>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </section>

    <!-- CTA -->
    <section class="section cta-section">
      <div class="container">
        <div class="cta-card">
          <h2>Ready to modernize your billing?</h2>
          <p>Create your DobbyPay account in under 2 minutes or explore our custom software services.</p>
          <div class="hero-actions">
            <a routerLink="/register" class="btn btn-primary btn-lg">Create Free Account</a>
            <a routerLink="/services" class="btn btn-ghost btn-lg">Explore Services</a>
            <a routerLink="/contact" class="btn btn-ghost btn-lg">Talk to Sales</a>
          </div>
        </div>
      </div>
    </section>

    <app-footer />
  `,
  styles: [`
    .hero {
      position: relative;
      padding: 150px 0 90px;
      text-align: center;
      overflow: hidden;
    }
    .hero-content {
      position: relative;
      z-index: 2;
      max-width: 880px;
    }
    .hero-badge {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      background: rgba(255, 107, 0, 0.12);
      border: 1px solid rgba(255, 107, 0, 0.35);
      color: #ffb37a;
      padding: 8px 18px;
      border-radius: 999px;
      font-size: 13px;
      margin-bottom: 24px;
    }
    .badge-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--primary);
    }
    .hero-subtitle {
      color: var(--text2);
      font-size: 18px;
      max-width: 680px;
      margin: 22px auto 34px;
    }
    .hero-actions {
      display: flex;
      justify-content: center;
      gap: 14px;
      flex-wrap: wrap;
    }
    .btn-lg {
      padding: 14px 26px;
      font-size: 15px;
    }
    .hero-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 16px;
      margin-top: 56px;
    }
    .stat-item {
      background: var(--bg2);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
    }
    .stat-item strong {
      display: block;
      font-size: 22px;
      color: var(--primary);
    }
    .stat-item span {
      font-size: 13px;
      color: var(--text2);
    }
    .section {
      padding: 72px 0;
    }
    .section-header {
      text-align: center;
      max-width: 680px;
      margin: 0 auto 44px;
    }
    .section-tag {
      display: inline-block;
      color: var(--primary);
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 2px;
      margin-bottom: 10px;
    }
    .section-header p {
      color: var(--text2);
      margin-top: 12px;
    }
    .features-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 22px;
    }
    .feature-card {
      background: var(--bg2);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 28px;
      transition: var(--transition);
    }
    .feature-card:hover {
      border-color: var(--primary);
      transform: translateY(-4px);
    }
    .feature-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: rgba(255, 107, 0, 0.14);
      color: var(--primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      margin-bottom: 16px;
    }
    .feature-card p {
      color: var(--text2);
      font-size: 14px;
      margin-top: 8px;
    }
    .billing-toggle {
      display: inline-flex;
      background: var(--bg2);
      border: 1px solid var(--border2);
      border-radius: 12px;
      padding: 4px;
      margin-top: 22px;
      gap: 4px;
    }
    .billing-toggle button {
      background: transparent;
      color: var(--text2);
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
    }
    .billing-toggle button.active {
      background: var(--primary);
      color: #000;
    }
    .save-pill {
      font-size: 11px;
      background: rgba(0, 0, 0, 0.25);
      padding: 2px 6px;
      border-radius: 999px;
      margin-left: 4px;
    }
    .pricing-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 24px;
    }
    .pricing-card {
      position: relative;
      background: var(--bg2);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 32px;
      display: flex;
      flex-direction: column;
    }
    .pricing-card.featured {
      border-color: var(--primary);
      box-shadow: 0 12px 40px rgba(255, 107, 0, 0.15);
    }
    .popular-badge {
      position: absolute;
      top: -12px;
      right: 24px;
      background: var(--primary);
      color: #000;
      font-size: 11px;
      font-weight: 800;
      padding: 4px 12px;
      border-radius: 999px;
    }
    .plan-desc {
      color: var(--text2);
      font-size: 14px;
      margin-top: 6px;
    }
    .plan-price {
      font-size: 36px;
      font-weight: 900;
      margin: 22px 0;
    }
    .plan-price span {
      font-size: 14px;
      color: var(--text2);
      font-weight: 500;
    }
    .plan-features {
      flex: 1;
      margin-bottom: 24px;
    }
    .plan-features li {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 14px;
      color: var(--text2);
      margin-bottom: 10px;
    }
    .plan-features i {
      color: var(--success);
    }
    .coupon-box {
      background: var(--bg2);
      border: 1px solid var(--border2);
      border-radius: 16px;
      padding: 24px;
      max-width: 720px;
      margin: 0 auto 32px;
    }
    .coupon-inputs {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .coupon-inputs input {
      flex: 1;
      min-width: 180px;
      background: var(--bg3);
      border: 1px solid var(--border2);
      border-radius: 10px;
      padding: 12px 14px;
      color: #fff;
      font-family: inherit;
    }
    .coupon-result {
      margin-top: 14px;
      padding: 12px 16px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
    }
    .coupon-result.ok {
      background: rgba(34, 197, 94, 0.14);
      color: #4ade80;
      border: 1px solid rgba(34, 197, 94, 0.3);
    }
    .coupon-result.err {
      background: rgba(239, 68, 68, 0.14);
      color: #f87171;
      border: 1px solid rgba(239, 68, 68, 0.3);
    }
    .offers-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 20px;
    }
    .offer-card {
      background: var(--bg2);
      border: 1px dashed rgba(255, 107, 0, 0.4);
      border-radius: 16px;
      padding: 24px;
    }
    .offer-code {
      display: inline-block;
      background: rgba(255, 107, 0, 0.15);
      color: var(--primary);
      font-weight: 800;
      padding: 4px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 10px;
    }
    .offer-card p {
      color: var(--text2);
      font-size: 14px;
      margin: 8px 0 16px;
    }
    .offer-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .cta-card {
      background: linear-gradient(135deg, rgba(255, 107, 0, 0.16), rgba(20, 20, 20, 0.95));
      border: 1px solid rgba(255, 107, 0, 0.35);
      border-radius: 22px;
      padding: 56px 32px;
      text-align: center;
    }
    .cta-card p {
      color: var(--text2);
      margin: 12px auto 28px;
      max-width: 560px;
    }

    /* ── Cosmic Orbital About Section (Acmegrade-style) ── */
    .orbital-about {
      position: relative;
      min-height: 540px;
      padding: 96px 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background:
        radial-gradient(circle at 20% 80%, rgba(255, 107, 0, 0.14), transparent 45%),
        radial-gradient(circle at 82% 78%, rgba(255, 160, 40, 0.12), transparent 42%),
        radial-gradient(circle at 50% 45%, #12101a 0%, #07070c 70%, #050508 100%);
      border-top: 1px solid rgba(255, 107, 0, 0.12);
      border-bottom: 1px solid rgba(255, 107, 0, 0.12);
    }
    .orbital-stars {
      position: absolute;
      inset: 0;
      background-image:
        radial-gradient(1.5px 1.5px at 12% 24%, rgba(255, 255, 255, 0.65), transparent),
        radial-gradient(1px 1px at 28% 72%, rgba(255, 255, 255, 0.5), transparent),
        radial-gradient(1.5px 1.5px at 46% 18%, rgba(255, 200, 140, 0.6), transparent),
        radial-gradient(1px 1px at 68% 32%, rgba(255, 255, 255, 0.55), transparent),
        radial-gradient(1.5px 1.5px at 84% 20%, rgba(255, 255, 255, 0.5), transparent),
        radial-gradient(1px 1px at 78% 82%, rgba(255, 180, 100, 0.6), transparent),
        radial-gradient(1.5px 1.5px at 18% 84%, rgba(255, 255, 255, 0.45), transparent);
      pointer-events: none;
    }
    .orbital-glow {
      position: absolute;
      width: 460px;
      height: 460px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 107, 0, 0.12), transparent 68%);
      pointer-events: none;
    }
    .orbital-ring-wrap {
      position: absolute;
      width: min(560px, 92vw);
      height: min(560px, 92vw);
      pointer-events: none;
    }
    .orbital-ring {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      border: 1px solid rgba(255, 140, 66, 0.18);
      animation: orbitSpin 42s linear infinite;
    }
    @keyframes orbitSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .orbit-sphere {
      position: absolute;
      border-radius: 50%;
      background: radial-gradient(circle at 30% 30%, #ffd28a, #ff7a18 55%, #b83b00 100%);
      box-shadow: 0 0 22px rgba(255, 107, 0, 0.45);
    }
    .s1  { width: 58px; height: 58px; top: -29px; left: 38%; }
    .s2  { width: 32px; height: 32px; top: 8%;   left: 16%; }
    .s3  { width: 50px; height: 50px; top: 18%;  left: 4%; }
    .s4  { width: 54px; height: 54px; top: 44%;  left: -27px; }
    .s5  { width: 46px; height: 46px; top: 66%;  left: 2%; }
    .s6  { width: 28px; height: 28px; top: 82%;  left: 16%; }
    .s7  { width: 56px; height: 56px; bottom: -28px; left: 32%; }
    .s8  { width: 48px; height: 48px; bottom: -16px; right: 26%; }
    .s9  { width: 54px; height: 54px; top: 72%;  right: 2%; }
    .s10 { width: 34px; height: 34px; top: 54%;  right: -14px; }
    .s11 { width: 52px; height: 52px; top: 30%;  right: -24px; }
    .s12 { width: 58px; height: 58px; top: 10%;  right: 8%; }

    .orbital-content {
      position: relative;
      z-index: 2;
      text-align: center;
      max-width: 560px;
      padding: 0 16px;
    }
    .orbital-kicker {
      display: inline-block;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 2.5px;
      color: #ffffff;
    }
    .orbital-divider {
      width: 48px;
      height: 2px;
      margin: 12px auto 22px;
      background: linear-gradient(90deg, transparent, #ff6b00, transparent);
    }
    .orbital-title {
      font-size: clamp(26px, 4vw, 40px);
      font-weight: 900;
      line-height: 1.2;
      letter-spacing: 0.6px;
      background: linear-gradient(180deg, #ffd180 0%, #ff7a18 55%, #ff4500 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      margin: 0 0 20px;
    }
    .orbital-sub {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 1.2px;
      line-height: 1.75;
      color: #f2f2f2;
      margin: 0;
    }
  `],
})
export class HomeComponent implements OnInit {
  readonly currencyService = inject(CurrencyService);
  private readonly api = inject(ApiService);

  readonly annual = signal(false);
  readonly offers = signal<Offer[]>([]);
  readonly validatingCoupon = signal(false);
  readonly couponResult = signal<{ ok: boolean; text: string } | null>(null);

  couponCode = 'LAUNCH50';
  couponAmount = 1000;

  readonly features = [
    {
      icon: 'fas fa-file-invoice-dollar',
      title: 'Automated GST Invoicing',
      desc: 'Generate GST-compliant invoices with CGST, SGST, IGST, HSN codes, and one-click email delivery.',
    },
    {
      icon: 'fas fa-qrcode',
      title: 'Own UPI App & Instant QR',
      desc: 'Link bank accounts, set UPI PINs, transfer money account-to-account, and accept GPay/PhonePe/Paytm.',
    },
    {
      icon: 'fab fa-paypal',
      title: 'Global PayPal Checkout',
      desc: 'Accept international SaaS payments seamlessly in USD, EUR, GBP, AUD, and more.',
    },
    {
      icon: 'fas fa-tags',
      title: 'Smart Offers & Coupons',
      desc: 'Create percentage or flat discount campaigns with real-time validation and usage tracking.',
    },
    {
      icon: 'fas fa-users',
      title: 'Client CRM & Ledger',
      desc: 'Track client profiles, GSTINs, invoice history, and payment status from one dashboard.',
    },
    {
      icon: 'fas fa-shield-alt',
      title: 'Role-Based Security',
      desc: 'JWT authentication with multi-stage admin and super-admin approval workflows.',
    },
  ];

  readonly plans = [
    {
      name: 'Starter',
      desc: 'For freelancers and early-stage SaaS founders.',
      usdMonthly: 19,
      usdYearly: 15,
      featured: false,
      items: ['Up to 50 invoices / month', 'UPI QR & PayPal links', 'GST tax calculations', 'Email support'],
    },
    {
      name: 'Growth',
      desc: 'For scaling software companies and agencies.',
      usdMonthly: 49,
      usdYearly: 39,
      featured: true,
      items: ['Unlimited invoices & clients', 'Own UPI account-to-account portal', 'Coupon & offer engine', 'Priority 24/7 support'],
    },
    {
      name: 'Enterprise',
      desc: 'Custom billing infrastructure & dedicated SLA.',
      usdMonthly: 129,
      usdYearly: 99,
      featured: false,
      items: ['Multi-company management', 'Custom payment gateway API', 'Dedicated account manager', 'Custom web & mobile integration'],
    },
  ];

  ngOnInit(): void {
    this.api.getOffers().subscribe({
      next: (res) => {
        if (Array.isArray(res)) {
          this.offers.set(res);
        }
      },
      error: () => {},
    });
  }

  applyCode(code: string): void {
    this.couponCode = code;
    this.checkCoupon();
  }

  checkCoupon(): void {
    if (!this.couponCode.trim()) return;
    this.validatingCoupon.set(true);
    this.couponResult.set(null);

    this.api.validateCoupon(this.couponCode.trim(), Number(this.couponAmount) || 0).subscribe({
      next: (res) => {
        const discount = res?.discount ?? res?.discount_amount ?? 0;
        const finalAmt = res?.final_amount ?? Math.max(0, this.couponAmount - discount);
        this.couponResult.set({
          ok: true,
          text: `Coupon "${this.couponCode.toUpperCase()}" applied! Discount: ${discount}, Final Amount: ${finalAmt}`,
        });
        this.validatingCoupon.set(false);
      },
      error: (err) => {
        this.couponResult.set({
          ok: false,
          text: err?.error?.error || err?.error?.message || 'Invalid or expired coupon code.',
        });
        this.validatingCoupon.set(false);
      },
    });
  }
}
