import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { FooterComponent } from '../../components/footer/footer.component';
import { ApiService } from '../../services/api.service';
import { CurrencyService } from '../../services/currency.service';

@Component({
  selector: 'app-services',
  standalone: true,
  imports: [FormsModule, NavbarComponent, FooterComponent],
  template: `
    <app-navbar />

    <section class="service-hero">
      <div class="container">
        <span class="section-tag">CUSTOM ENGINEERING</span>
        <h1>Web, Mobile &amp; <span class="gradient-text">Fintech Services</span></h1>
        <p class="hero-sub">
          From custom SaaS web applications and Android/iOS mobile apps to UPI payment gateways and GST billing engines.
        </p>

        <div class="service-grid">
          @for (s of services; track s.title) {
            <div class="service-card">
              <div>
                <div class="service-icon"><i [class]="s.icon"></i></div>
                <h3>{{ s.title }}</h3>
                <p class="card-desc">{{ s.desc }}</p>
              </div>
              <div class="tech-wrap">
                @for (tag of s.tags; track tag) {
                  <span class="tech-pill">{{ tag }}</span>
                }
              </div>
            </div>
          }
        </div>

        <!-- Quote Form -->
        <div class="quote-box" id="quote">
          <h2>Request a Project Quote</h2>
          <p class="quote-sub">Tell us about your project and our engineering team will reply within 24 hours.</p>

          @if (statusMsg()) {
            <div class="alert" [class.ok]="statusOk()" [class.err]="!statusOk()">
              {{ statusMsg() }}
            </div>
          }

          <form (ngSubmit)="submitQuote()">
            <div class="grid2">
              <div>
                <label>Full Name *</label>
                <input type="text" name="name" [(ngModel)]="form.name" placeholder="Your name" required />
              </div>
              <div>
                <label>Email Address *</label>
                <input type="email" name="email" [(ngModel)]="form.email" placeholder="you@company.com" required />
              </div>
            </div>

            <div class="grid2">
              <div>
                <label>Phone / WhatsApp</label>
                <input type="tel" name="phone" [(ngModel)]="form.phone" placeholder="+91 98765 43210" />
              </div>
              <div>
                <label>Service Type</label>
                <select name="service_type" [(ngModel)]="form.service_type">
                  <option>Web Application Development</option>
                  <option>Android &amp; iOS Mobile App</option>
                  <option>UPI Payment App Setup</option>
                  <option>GST Billing Software</option>
                  <option>Custom SaaS Platform</option>
                </select>
              </div>
            </div>

            <div>
              <label>Estimated Budget ({{ currencyService.selectedCode() }})</label>
              <input type="text" name="budget" [(ngModel)]="form.budget" placeholder="e.g. 50,000 - 1,50,000" />
            </div>

            <div>
              <label>Project Details</label>
              <textarea name="details" rows="4" [(ngModel)]="form.details" placeholder="Describe your requirements, timeline, and features..."></textarea>
            </div>

            <button type="submit" class="btn btn-primary full-btn" [disabled]="submitting()">
              {{ submitting() ? 'Submitting Request...' : 'Submit Quote Request' }}
            </button>
          </form>
        </div>
      </div>
    </section>

    <app-footer />
  `,
  styles: [`
    .service-hero { padding: 130px 0 40px; }
    .service-hero h1 { text-align: center; margin-top: 8px; }
    .section-tag {
      display: block;
      text-align: center;
      color: var(--primary);
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 2px;
    }
    .hero-sub {
      text-align: center;
      color: var(--text2);
      max-width: 640px;
      margin: 14px auto 0;
    }
    .service-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 24px;
      margin-top: 40px;
    }
    .service-card {
      background: var(--bg2);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 30px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      transition: var(--transition);
    }
    .service-card:hover {
      transform: translateY(-5px);
      border-color: var(--primary);
      box-shadow: 0 12px 30px rgba(255, 107, 0, 0.15);
    }
    .service-icon {
      width: 54px;
      height: 54px;
      border-radius: 14px;
      background: rgba(255, 107, 0, 0.15);
      color: var(--primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      margin-bottom: 18px;
    }
    .card-desc { color: var(--text2); font-size: 14px; margin: 10px 0 18px; }
    .tech-pill {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 11px;
      font-weight: 700;
      background: #1e1e1e;
      color: #aaa;
      margin-right: 6px;
      margin-top: 6px;
    }
    .quote-box {
      background: linear-gradient(135deg, #111, #1a1a1a);
      border: 1px solid var(--border2);
      border-radius: 20px;
      padding: 40px;
      max-width: 680px;
      margin: 56px auto 0;
    }
    .quote-sub { color: var(--text2); font-size: 14px; margin: 6px 0 24px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 600px) { .grid2 { grid-template-columns: 1fr; } }
    .quote-box label { font-size: 13px; font-weight: 600; color: var(--text2); }
    .quote-box input, .quote-box select, .quote-box textarea {
      width: 100%;
      background: #0a0a0a;
      border: 1px solid #2a2a2a;
      border-radius: 10px;
      padding: 12px 14px;
      color: #fff;
      font-family: inherit;
      font-size: 14px;
      margin-top: 6px;
      margin-bottom: 16px;
    }
    .quote-box input:focus, .quote-box select:focus, .quote-box textarea:focus {
      outline: none;
      border-color: var(--primary);
    }
    .full-btn { width: 100%; justify-content: center; padding: 14px; }
    .alert {
      padding: 12px 16px;
      border-radius: 10px;
      margin-bottom: 18px;
      font-size: 14px;
      font-weight: 600;
    }
    .alert.ok { background: rgba(34, 197, 94, 0.14); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3); }
    .alert.err { background: rgba(239, 68, 68, 0.14); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
  `],
})
export class ServicesComponent {
  private readonly api = inject(ApiService);
  readonly currencyService = inject(CurrencyService);

  readonly submitting = signal(false);
  readonly statusMsg = signal('');
  readonly statusOk = signal(true);

  form = {
    name: '',
    email: '',
    phone: '',
    service_type: 'Web Application Development',
    budget: '',
    details: '',
  };

  readonly services = [
    {
      icon: 'fas fa-code',
      title: 'Web Application Development',
      desc: 'High-performance SaaS dashboards, Angular/React frontends, and scalable PHP/Node REST APIs.',
      tags: ['Angular', 'PHP 8', 'MySQL', 'REST API'],
    },
    {
      icon: 'fas fa-mobile-screen',
      title: 'Android & iOS Mobile Apps',
      desc: 'Cross-platform mobile experiences with biometric auth, push notifications, and real-time sync.',
      tags: ['Flutter', 'React Native', 'Android', 'iOS'],
    },
    {
      icon: 'fas fa-qrcode',
      title: 'UPI Payment App & Gateway',
      desc: 'Custom UPI QR checkout, GPay/PhonePe/Paytm deep links, UTR verification, and wallet ledgers.',
      tags: ['UPI Intent', 'Dynamic QR', 'PayPal', 'Webhooks'],
    },
    {
      icon: 'fas fa-file-invoice',
      title: 'GST Billing & ERP Software',
      desc: 'Automated CGST/SGST/IGST invoicing, HSN reporting, client management, and PDF receipts.',
      tags: ['GST Ready', 'PDF Engine', 'Multi-Currency', 'CRM'],
    },
  ];

  submitQuote(): void {
    if (!this.form.name.trim() || !this.form.email.trim()) {
      this.statusOk.set(false);
      this.statusMsg.set('Name and email are required.');
      return;
    }

    this.submitting.set(true);
    this.statusMsg.set('');

    this.api
      .submitQuote({
        ...this.form,
        currency: this.currencyService.selectedCode(),
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.statusOk.set(true);
          this.statusMsg.set(res?.message || 'Quote request submitted successfully!');
          this.form = {
            name: '',
            email: '',
            phone: '',
            service_type: 'Web Application Development',
            budget: '',
            details: '',
          };
        },
        error: (err) => {
          this.submitting.set(false);
          this.statusOk.set(false);
          this.statusMsg.set(err?.error?.message || 'Could not submit quote request. Please try again.');
        },
      });
  }
}
