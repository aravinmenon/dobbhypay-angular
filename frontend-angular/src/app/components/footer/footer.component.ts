import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  template: `
    <footer class="footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            <a routerLink="/" class="nav-logo">
              <div class="logo-icon">⚡</div>
              <span>Dobby<em>Pay</em></span>
            </a>
            <p class="footer-desc">
              Fast, secure, and smart billing &amp; UPI payment platform built for modern SaaS and software companies.
            </p>
          </div>

          <div class="footer-col">
            <h4>Product</h4>
            <ul>
              <li><a routerLink="/" fragment="features">Features</a></li>
              <li><a routerLink="/" fragment="pricing">Pricing</a></li>
              <li><a routerLink="/" fragment="offers">Offers &amp; Coupons</a></li>
              <li><a routerLink="/services">Services</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>Payments</h4>
            <ul>
              <li><a routerLink="/upi-pay">DobbyPay UPI App</a></li>
              <li><a routerLink="/upi-checkout">UPI Checkout</a></li>
              <li><a routerLink="/invoice/1">Sample GST Invoice</a></li>
              <li><a routerLink="/dashboard">User Dashboard</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>Company</h4>
            <ul>
              <li><a routerLink="/contact">Contact Support</a></li>
              <li><a routerLink="/login">Sign In</a></li>
              <li><a routerLink="/register">Create Account</a></li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <p>&copy; {{ year }} DobbyPay. All rights reserved.</p>
          <p>Powered by Angular + Express API + MySQL</p>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    .footer {
      border-top: 1px solid var(--border);
      background: #060606;
      padding: 64px 0 32px;
      margin-top: 80px;
    }
    .footer-grid {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr 1fr;
      gap: 40px;
      margin-bottom: 40px;
    }
    @media (max-width: 768px) {
      .footer-grid {
        grid-template-columns: 1fr 1fr;
      }
    }
    @media (max-width: 520px) {
      .footer-grid {
        grid-template-columns: 1fr;
      }
    }
    .footer-desc {
      color: var(--text2);
      font-size: 14px;
      margin-top: 14px;
      max-width: 300px;
    }
    .footer-col h4 {
      font-size: 14px;
      font-weight: 700;
      margin-bottom: 14px;
      color: #fff;
    }
    .footer-col ul li {
      margin-bottom: 10px;
      font-size: 14px;
      color: var(--text2);
    }
    .footer-col ul li a:hover {
      color: var(--primary);
    }
    .footer-bottom {
      border-top: 1px solid var(--border);
      padding-top: 24px;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 13px;
      color: var(--text3);
    }
  `],
})
export class FooterComponent {
  readonly year = new Date().getFullYear();
}
