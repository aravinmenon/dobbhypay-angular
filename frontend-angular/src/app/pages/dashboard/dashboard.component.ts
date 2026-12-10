import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ApiService, Client, Invoice, Offer } from '../../services/api.service';
import { CurrencyService } from '../../services/currency.service';

type DashboardTab = 'overview' | 'invoices' | 'clients' | 'offers' | 'settings';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="dash-layout">
      <!-- Sidebar -->
      <aside class="sidebar">
        <a routerLink="/" class="sidebar-logo">
          <div class="logo-icon">⚡</div>
          <span>Dobby<em>Pay</em></span>
        </a>

        <nav class="sidebar-nav">
          <div class="nav-label">MAIN</div>
          <button type="button" class="nav-item" [class.active]="tab() === 'overview'" (click)="tab.set('overview')">
            <i class="fas fa-chart-pie"></i> Overview
          </button>
          <button type="button" class="nav-item" [class.active]="tab() === 'invoices'" (click)="tab.set('invoices')">
            <i class="fas fa-file-invoice-dollar"></i> Invoices
          </button>
          <button type="button" class="nav-item" [class.active]="tab() === 'clients'" (click)="tab.set('clients')">
            <i class="fas fa-users"></i> Clients
          </button>
          <button type="button" class="nav-item" [class.active]="tab() === 'offers'" (click)="tab.set('offers')">
            <i class="fas fa-tags"></i> Offers &amp; Coupons
          </button>

          <div class="nav-label">PAYMENTS</div>
          <a routerLink="/upi-pay" class="nav-item">
            <i class="fas fa-qrcode"></i> DobbyPay UPI
          </a>
          <a routerLink="/upi-checkout" class="nav-item">
            <i class="fas fa-bolt"></i> UPI Checkout
          </a>

          <div class="nav-label">ACCOUNT</div>
          <button type="button" class="nav-item" [class.active]="tab() === 'settings'" (click)="tab.set('settings')">
            <i class="fas fa-gear"></i> Settings
          </button>
          <button type="button" class="nav-item danger" (click)="logout()">
            <i class="fas fa-sign-out-alt"></i> Logout
          </button>
        </nav>
      </aside>

      <!-- Main Area -->
      <main class="dash-main">
        <header class="dash-topbar">
          <div>
            <h1>Welcome, {{ auth.user()?.name || 'User' }}</h1>
            <p class="muted">{{ auth.user()?.email }} • Role: {{ auth.user()?.role || 'company' }}</p>
          </div>
          <div class="topbar-actions">
            <button type="button" class="btn btn-primary" (click)="showInvoiceModal.set(true)">
              <i class="fas fa-plus"></i> New Invoice
            </button>
          </div>
        </header>

        @if (notice()) {
          <div class="notice">{{ notice() }}</div>
        }

        <!-- OVERVIEW TAB -->
        @if (tab() === 'overview') {
          <div class="kpi-grid">
            <div class="kpi-card">
              <small>Total Invoices</small>
              <strong>{{ invoices().length }}</strong>
            </div>
            <div class="kpi-card">
              <small>Paid Revenue</small>
              <strong class="green">{{ currencyService.formatInr(paidTotal()) }}</strong>
            </div>
            <div class="kpi-card">
              <small>Pending Amount</small>
              <strong class="orange">{{ currencyService.formatInr(pendingTotal()) }}</strong>
            </div>
            <div class="kpi-card">
              <small>Active Clients</small>
              <strong>{{ clients().length }}</strong>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2>Recent Invoices</h2>
              <button type="button" class="btn btn-ghost" (click)="tab.set('invoices')">View All</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Client</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (inv of invoices().slice(0, 6); track inv.id) {
                    <tr>
                      <td><strong>{{ inv.invoice_number }}</strong></td>
                      <td>{{ inv.client_name || 'Client' }}</td>
                      <td>{{ currencyService.formatInr(inv.total) }}</td>
                      <td><span class="status-pill" [class]="inv.status">{{ inv.status }}</span></td>
                      <td><a [routerLink]="['/invoice', inv.id]" class="link-orange">View</a></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="muted">No invoices yet. Click "New Invoice" to create one.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- INVOICES TAB -->
        @if (tab() === 'invoices') {
          <div class="card">
            <div class="card-head">
              <h2>All Invoices ({{ invoices().length }})</h2>
              <button type="button" class="btn btn-primary" (click)="showInvoiceModal.set(true)">+ Create Invoice</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Client</th>
                    <th>Due Date</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (inv of invoices(); track inv.id) {
                    <tr>
                      <td><strong>{{ inv.invoice_number }}</strong></td>
                      <td>{{ inv.client_name || '-' }}</td>
                      <td>{{ inv.due_date || '-' }}</td>
                      <td>{{ currencyService.formatInr(inv.total) }}</td>
                      <td><span class="status-pill" [class]="inv.status">{{ inv.status }}</span></td>
                      <td class="row-actions">
                        <a [routerLink]="['/invoice', inv.id]" class="link-orange">Open</a>
                        <button type="button" class="link-btn" (click)="sendInvoiceEmail(inv.id)">Send</button>
                        <button type="button" class="link-btn danger" (click)="deleteInvoice(inv.id)">Delete</button>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="muted">No invoices found.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- CLIENTS TAB -->
        @if (tab() === 'clients') {
          <div class="card">
            <div class="card-head">
              <h2>Clients ({{ clients().length }})</h2>
              <button type="button" class="btn btn-primary" (click)="showClientModal.set(true)">+ Add Client</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>City / Country</th>
                    <th>GSTIN</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of clients(); track c.id) {
                    <tr>
                      <td><strong>{{ c.name }}</strong></td>
                      <td>{{ c.email }}</td>
                      <td>{{ c.phone || '-' }}</td>
                      <td>{{ c.city || '' }} {{ c.country || '' }}</td>
                      <td>{{ c.gst_number || '-' }}</td>
                      <td>
                        <button type="button" class="link-btn danger" (click)="deleteClient(c.id)">Remove</button>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="muted">No clients added yet.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- OFFERS TAB -->
        @if (tab() === 'offers') {
          <div class="card">
            <div class="card-head">
              <h2>Active Offers &amp; Promo Codes</h2>
            </div>
            <div class="offers-grid">
              @for (o of offers(); track o.id) {
                <div class="offer-tile">
                  <span class="offer-code">{{ o.code }}</span>
                  <h3>{{ o.title }}</h3>
                  <p class="muted">{{ o.description || 'Active promotional code' }}</p>
                  <strong>
                    {{ o.discount_type === 'percentage' ? o.discount_value + '% OFF' : 'Flat ' + o.discount_value + ' OFF' }}
                  </strong>
                </div>
              } @empty {
                <p class="muted">No active offers available.</p>
              }
            </div>
          </div>
        }

        <!-- SETTINGS TAB -->
        @if (tab() === 'settings') {
          <div class="card">
            <h2>Account Profile</h2>
            <div class="profile-grid">
              <div><small class="muted">Name</small><p>{{ auth.user()?.name }}</p></div>
              <div><small class="muted">Email</small><p>{{ auth.user()?.email }}</p></div>
              <div><small class="muted">Role</small><p>{{ auth.user()?.role }}</p></div>
              <div><small class="muted">Status</small><p>{{ auth.user()?.status || 'active' }}</p></div>
            </div>
          </div>
        }
      </main>
    </div>

    <!-- Create Client Modal -->
    @if (showClientModal()) {
      <div class="modal-overlay" (click)="showClientModal.set(false)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h2>Add New Client</h2>
          <form (ngSubmit)="createClient()">
            <label>Client Name *</label>
            <input type="text" name="cname" [(ngModel)]="newClient.name" required />
            <label>Email *</label>
            <input type="email" name="cemail" [(ngModel)]="newClient.email" required />
            <label>Phone</label>
            <input type="tel" name="cphone" [(ngModel)]="newClient.phone" />
            <label>GST Number</label>
            <input type="text" name="cgst" [(ngModel)]="newClient.gst_number" />
            <label>City</label>
            <input type="text" name="ccity" [(ngModel)]="newClient.city" />
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" (click)="showClientModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Client</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Create Invoice Modal -->
    @if (showInvoiceModal()) {
      <div class="modal-overlay" (click)="showInvoiceModal.set(false)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h2>Create Invoice</h2>
          <form (ngSubmit)="createInvoice()">
            <label>Client *</label>
            <select name="client_id" [(ngModel)]="newInvoice.client_id" required>
              @for (c of clients(); track c.id) {
                <option [value]="c.id">{{ c.name }} ({{ c.email }})</option>
              }
            </select>
            <label>Item Description *</label>
            <input type="text" name="desc" [(ngModel)]="newInvoice.description" placeholder="SaaS Subscription / Consulting" required />
            <label>Amount (INR) *</label>
            <input type="number" name="amount" [(ngModel)]="newInvoice.unit_price" min="1" required />
            <label>Tax Rate (%)</label>
            <input type="number" name="tax" [(ngModel)]="newInvoice.tax_rate" min="0" max="28" />
            <label>Due Date</label>
            <input type="date" name="due" [(ngModel)]="newInvoice.due_date" />
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" (click)="showInvoiceModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Create Invoice</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .dash-layout { display: flex; min-height: 100vh; background: #0a0a0a; }
    .sidebar {
      width: 250px;
      background: #111;
      border-right: 1px solid rgba(255, 255, 255, 0.06);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    @media (max-width: 820px) {
      .dash-layout { flex-direction: column; }
      .sidebar { width: 100%; border-right: none; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
    }
    .sidebar-logo {
      padding: 22px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 20px;
      font-weight: 900;
    }
    .sidebar-logo .logo-icon {
      width: 34px;
      height: 34px;
      background: var(--primary);
      color: #000;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sidebar-logo em { color: var(--primary); font-style: normal; }
    .sidebar-nav { padding: 14px 12px; display: flex; flex-direction: column; gap: 4px; }
    .nav-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.5px;
      color: #666;
      padding: 12px 10px 4px;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 14px;
      color: #b0b0b0;
      background: none;
      border: none;
      cursor: pointer;
      text-align: left;
      font-family: inherit;
    }
    .nav-item:hover, .nav-item.active {
      background: rgba(255, 107, 0, 0.14);
      color: var(--primary);
      font-weight: 600;
    }
    .nav-item.danger:hover { background: rgba(239, 68, 68, 0.14); color: #f87171; }
    .dash-main { flex: 1; padding: 28px 32px; overflow-x: hidden; }
    .dash-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
      margin-bottom: 28px;
    }
    .dash-topbar h1 { font-size: 26px; }
    .muted { color: #888; font-size: 13px; }
    .notice {
      background: rgba(34, 197, 94, 0.14);
      border: 1px solid rgba(34, 197, 94, 0.3);
      color: #4ade80;
      padding: 12px 16px;
      border-radius: 10px;
      margin-bottom: 20px;
      font-size: 14px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 18px;
      margin-bottom: 28px;
    }
    .kpi-card {
      background: #141414;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 14px;
      padding: 20px;
    }
    .kpi-card small { display: block; color: #888; font-size: 12px; margin-bottom: 6px; }
    .kpi-card strong { font-size: 26px; }
    .kpi-card strong.green { color: #22c55e; }
    .kpi-card strong.orange { color: var(--primary); }
    .card {
      background: #141414;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 16px;
      padding: 24px;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
      gap: 12px;
      flex-wrap: wrap;
    }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td {
      padding: 12px 14px;
      text-align: left;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 14px;
    }
    th { color: #888; font-weight: 600; }
    .status-pill {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      background: rgba(255, 255, 255, 0.08);
    }
    .status-pill.paid { background: rgba(34, 197, 94, 0.15); color: #22c55e; }
    .status-pill.sent, .status-pill.pending { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
    .status-pill.overdue { background: rgba(239, 68, 68, 0.15); color: #ef4444; }
    .row-actions { display: flex; gap: 12px; align-items: center; }
    .link-orange { color: var(--primary); font-weight: 600; }
    .link-btn { background: none; border: none; color: #aaa; cursor: pointer; font-size: 13px; font-weight: 600; }
    .link-btn:hover { color: #fff; }
    .link-btn.danger:hover { color: #f87171; }
    .offers-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
    .offer-tile {
      background: #1a1a1a;
      border: 1px dashed rgba(255, 107, 0, 0.4);
      border-radius: 14px;
      padding: 18px;
    }
    .offer-code {
      display: inline-block;
      background: rgba(255, 107, 0, 0.15);
      color: var(--primary);
      padding: 3px 10px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 800;
      margin-bottom: 8px;
    }
    .profile-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-top: 18px;
    }
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.85);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
      padding: 20px;
    }
    .modal-box {
      background: #141414;
      border: 1px solid #2a2a2a;
      border-radius: 18px;
      width: 100%;
      max-width: 460px;
      padding: 28px;
    }
    .modal-box h2 { margin-bottom: 16px; }
    .modal-box label { display: block; font-size: 13px; color: #aaa; margin-bottom: 5px; }
    .modal-box input, .modal-box select {
      width: 100%;
      background: #0a0a0a;
      border: 1px solid #2a2a2a;
      border-radius: 10px;
      padding: 10px 12px;
      color: #fff;
      margin-bottom: 14px;
      font-family: inherit;
    }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; }
  `],
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly currencyService = inject(CurrencyService);

  readonly tab = signal<DashboardTab>('overview');
  readonly invoices = signal<Invoice[]>([]);
  readonly clients = signal<Client[]>([]);
  readonly offers = signal<Offer[]>([]);
  readonly notice = signal('');
  readonly showClientModal = signal(false);
  readonly showInvoiceModal = signal(false);

  newClient = { name: '', email: '', phone: '', gst_number: '', city: '' };
  newInvoice = {
    client_id: 0,
    description: '',
    unit_price: 5000,
    tax_rate: 18,
    due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  };

  readonly paidTotal = computed(() =>
    this.invoices()
      .filter((i) => i.status === 'paid')
      .reduce((sum, i) => sum + Number(i.total || 0), 0)
  );

  readonly pendingTotal = computed(() =>
    this.invoices()
      .filter((i) => i.status !== 'paid')
      .reduce((sum, i) => sum + Number(i.total || 0), 0)
  );

  ngOnInit(): void {
    this.auth.fetchMe().subscribe({ error: () => {} });
    this.refreshData();
  }

  refreshData(): void {
    this.api.getInvoices().subscribe({
      next: (res) => this.invoices.set(res?.invoices ?? []),
      error: () => {},
    });
    this.api.getClients().subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : [];
        this.clients.set(list);
        if (list.length > 0 && !this.newInvoice.client_id) {
          this.newInvoice.client_id = list[0].id;
        }
      },
      error: () => {},
    });
    this.api.getOffers().subscribe({
      next: (res) => this.offers.set(Array.isArray(res) ? res : []),
      error: () => {},
    });
  }

  createClient(): void {
    this.api.createClient(this.newClient).subscribe({
      next: () => {
        this.showClientModal.set(false);
        this.newClient = { name: '', email: '', phone: '', gst_number: '', city: '' };
        this.flash('Client added successfully!');
        this.refreshData();
      },
      error: () => this.flash('Could not create client.'),
    });
  }

  deleteClient(id: number): void {
    this.api.deleteClient(id).subscribe({
      next: () => {
        this.flash('Client removed.');
        this.refreshData();
      },
    });
  }

  createInvoice(): void {
    const subtotal = Number(this.newInvoice.unit_price) || 0;
    const taxRate = Number(this.newInvoice.tax_rate) || 0;
    const payload = {
      client_id: Number(this.newInvoice.client_id),
      due_date: this.newInvoice.due_date,
      tax_rate: taxRate,
      items: [
        {
          description: this.newInvoice.description || 'Service Charge',
          quantity: 1,
          unit_price: subtotal,
        },
      ],
    };

    this.api.createInvoice(payload).subscribe({
      next: () => {
        this.showInvoiceModal.set(false);
        this.newInvoice.description = '';
        this.flash('Invoice created successfully!');
        this.refreshData();
      },
      error: () => this.flash('Could not create invoice. Make sure a client is selected.'),
    });
  }

  sendInvoiceEmail(id: number): void {
    this.api.sendInvoice(id).subscribe({
      next: () => this.flash(`Invoice #${id} sent to client via email.`),
      error: () => this.flash('Failed to send invoice email.'),
    });
  }

  deleteInvoice(id: number): void {
    this.api.deleteInvoice(id).subscribe({
      next: () => {
        this.flash(`Invoice #${id} deleted.`);
        this.refreshData();
      },
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  private flash(msg: string): void {
    this.notice.set(msg);
    setTimeout(() => this.notice.set(''), 4000);
  }
}
