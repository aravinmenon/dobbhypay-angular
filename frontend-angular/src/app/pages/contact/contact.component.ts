import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { FooterComponent } from '../../components/footer/footer.component';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [FormsModule, NavbarComponent, FooterComponent],
  template: `
    <app-navbar />

    <section class="contact-hero">
      <div class="container">
        <span class="section-tag">GET IN TOUCH</span>
        <h1>Contact <span class="gradient-text">DobbyPay</span> Support</h1>
        <p class="hero-sub">
          Questions about billing, UPI setup, enterprise plans, or custom development? Reach out anytime.
        </p>

        <div class="contact-grid">
          <div class="info-col">
            <div class="info-card">
              <div class="info-icon"><i class="fas fa-envelope"></i></div>
              <div>
                <h3>Email Support</h3>
                <p>support&#64;dobbhypay.com</p>
                <small>Typical response within 2–4 hours</small>
              </div>
            </div>

            <div class="info-card">
              <div class="info-icon"><i class="fas fa-phone"></i></div>
              <div>
                <h3>Phone &amp; WhatsApp</h3>
                <p>+91 95970 72002</p>
                <small>Mon–Sat, 9:00 AM – 7:00 PM IST</small>
              </div>
            </div>

            <div class="info-card">
              <div class="info-icon"><i class="fas fa-location-dot"></i></div>
              <div>
                <h3>Headquarters</h3>
                <p>Cyber City, Technology Park, Chennai, Tamil Nadu</p>
                <small>Serving SaaS companies globally</small>
              </div>
            </div>
          </div>

          <div class="contact-form-box">
            <h2>Send Us a Message</h2>
            @if (statusMsg()) {
              <div class="alert" [class.ok]="statusOk()" [class.err]="!statusOk()">
                {{ statusMsg() }}
              </div>
            }

            <form (ngSubmit)="submit()">
              <label>Your Name *</label>
              <input type="text" name="name" [(ngModel)]="form.name" placeholder="John Doe" required />

              <label>Email Address *</label>
              <input type="email" name="email" [(ngModel)]="form.email" placeholder="you@company.com" required />

              <label>Phone</label>
              <input type="tel" name="phone" [(ngModel)]="form.phone" placeholder="+91 XXXXX XXXXX" />

              <label>Subject</label>
              <select name="subject" [(ngModel)]="form.subject">
                <option>General Inquiry</option>
                <option>Billing &amp; Invoices</option>
                <option>UPI Payment Gateway</option>
                <option>Account Approval</option>
                <option>Custom Software Quote</option>
              </select>

              <label>Message *</label>
              <textarea name="message" rows="5" [(ngModel)]="form.message" placeholder="How can we help you?" required></textarea>

              <button type="submit" class="btn btn-primary full-btn" [disabled]="sending()">
                {{ sending() ? 'Sending Message...' : 'Send Message' }}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>

    <app-footer />
  `,
  styles: [`
    .contact-hero { padding: 130px 0 40px; }
    .contact-hero h1 { text-align: center; margin-top: 8px; }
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
      max-width: 600px;
      margin: 12px auto 0;
    }
    .contact-grid {
      display: grid;
      grid-template-columns: 1fr 1.25fr;
      gap: 36px;
      margin-top: 44px;
      align-items: start;
    }
    @media (max-width: 800px) { .contact-grid { grid-template-columns: 1fr; } }
    .info-card {
      background: var(--bg2);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 24px;
      display: flex;
      gap: 16px;
      margin-bottom: 16px;
      transition: border-color 0.2s;
    }
    .info-card:hover { border-color: var(--primary); }
    .info-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: rgba(255, 107, 0, 0.15);
      color: var(--primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      flex-shrink: 0;
    }
    .info-card p { color: #fff; font-weight: 600; margin-top: 4px; }
    .info-card small { color: var(--text2); font-size: 12px; }
    .contact-form-box {
      background: var(--bg2);
      border: 1px solid var(--border2);
      border-radius: 20px;
      padding: 36px;
    }
    .contact-form-box h2 { margin-bottom: 22px; font-size: 22px; }
    .contact-form-box label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      color: var(--text2);
      margin-bottom: 6px;
    }
    .contact-form-box input,
    .contact-form-box select,
    .contact-form-box textarea {
      width: 100%;
      background: var(--bg3);
      border: 1px solid var(--border2);
      border-radius: 10px;
      padding: 12px 14px;
      color: #fff;
      font-family: inherit;
      font-size: 14px;
      margin-bottom: 16px;
    }
    .contact-form-box input:focus,
    .contact-form-box select:focus,
    .contact-form-box textarea:focus {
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
export class ContactComponent {
  private readonly api = inject(ApiService);

  readonly sending = signal(false);
  readonly statusMsg = signal('');
  readonly statusOk = signal(true);

  form = {
    name: '',
    email: '',
    phone: '',
    subject: 'General Inquiry',
    message: '',
  };

  submit(): void {
    if (!this.form.name.trim() || !this.form.email.trim() || !this.form.message.trim()) {
      this.statusOk.set(false);
      this.statusMsg.set('Name, email, and message are required.');
      return;
    }

    this.sending.set(true);
    this.statusMsg.set('');

    this.api.submitContact(this.form).subscribe({
      next: (res) => {
        this.sending.set(false);
        this.statusOk.set(true);
        this.statusMsg.set(res?.message || 'Message sent successfully!');
        this.form = { name: '', email: '', phone: '', subject: 'General Inquiry', message: '' };
      },
      error: (err) => {
        this.sending.set(false);
        this.statusOk.set(false);
        this.statusMsg.set(err?.error?.message || 'Failed to send message. Please try again.');
      },
    });
  }
}
