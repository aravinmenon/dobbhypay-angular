import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { CurrencyService } from '../../services/currency.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, FormsModule],
  template: `
    <nav class="navbar" [class.scrolled]="true">
      <div class="container navbar-inner">
        <a routerLink="/" class="nav-logo" (click)="menuOpen.set(false)">
          <div class="logo-icon">⚡</div>
          <span>Dobby<em>Pay</em></span>
        </a>

        <ul class="nav-links" [class.open]="menuOpen()">
          <li><a routerLink="/" fragment="features" (click)="menuOpen.set(false)">Features</a></li>
          <li><a routerLink="/services" routerLinkActive="active-nav" (click)="menuOpen.set(false)">Services</a></li>
          <li><a routerLink="/" fragment="pricing" (click)="menuOpen.set(false)">Pricing</a></li>
          <li><a routerLink="/" fragment="offers" (click)="menuOpen.set(false)">Offers</a></li>
          <li><a routerLink="/upi-pay" routerLinkActive="active-nav" (click)="menuOpen.set(false)">UPI Pay</a></li>
          <li><a routerLink="/contact" routerLinkActive="active-nav" (click)="menuOpen.set(false)">Contact Us</a></li>
        </ul>

        <div class="nav-actions">
          <select
            class="currency-select"
            [ngModel]="currencyService.selectedCode()"
            (ngModelChange)="currencyService.setCurrency($event)"
            aria-label="Select Currency"
          >
            @for (c of currencyService.currencies; track c.code) {
              <option [value]="c.code">{{ c.label }}</option>
            }
          </select>

          @if (auth.isLoggedIn()) {
            <a routerLink="/dashboard" class="btn btn-ghost">
              <i class="fas fa-chart-line"></i> Dashboard
            </a>
            <button type="button" class="btn btn-primary" (click)="logout()">
              <i class="fas fa-sign-out-alt"></i> Logout
            </button>
          } @else {
            <a routerLink="/login" class="btn btn-ghost">Login</a>
            <a routerLink="/register" class="btn btn-primary">Start Free Trial</a>
          }
        </div>

        <button
          type="button"
          class="hamburger"
          aria-label="Toggle Menu"
          (click)="menuOpen.set(!menuOpen())"
        >
          <span></span><span></span><span></span>
        </button>
      </div>
    </nav>
  `,
  styles: [`
    .currency-select {
      background: #161616;
      color: #fff;
      border: 1px solid #2a2a2a;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
    }
    .active-nav {
      color: var(--primary) !important;
      font-weight: 700;
    }
    @media (max-width: 900px) {
      .nav-links.open {
        display: flex !important;
        flex-direction: column;
        position: absolute;
        top: 70px;
        left: 0;
        right: 0;
        background: #0f0f0f;
        border-bottom: 1px solid #222;
        padding: 20px 24px;
        gap: 14px;
      }
    }
  `],
})
export class NavbarComponent {
  readonly auth = inject(AuthService);
  readonly currencyService = inject(CurrencyService);
  private readonly router = inject(Router);
  readonly menuOpen = signal(false);

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
