import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import {
  ActivityLog,
  AdminTransactionsResult,
  AiBuilderResult,
  ApiService,
  BankCheckResult,
  Client,
  Invoice,
  InvoiceStats,
  ManagedUser,
  Offer,
  UpiAccount,
} from '../../services/api.service';
import { CurrencyService } from '../../services/currency.service';

type DashboardTab = 'overview' | 'invoices' | 'clients' | 'offers' | 'admin' | 'audit' | 'settings';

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
          @if (isAdminUser()) {
            <button type="button" class="nav-item" [class.active]="tab() === 'admin'" (click)="openAdminTab()">
              <i class="fas fa-qrcode"></i> DobbyPay UPI
            </button>
          }
          <a routerLink="/upi-checkout" class="nav-item">
            <i class="fas fa-bolt"></i> UPI Checkout
          </a>

          <div class="nav-label">SECURITY &amp; ACCOUNT</div>
          @if (isAdminUser()) {
            <button type="button" class="nav-item" [class.active]="tab() === 'admin'" (click)="openAdminTab()">
              <i class="fas fa-user-shield"></i> Admin Panel
            </button>
          }
          <button type="button" class="nav-item" [class.active]="tab() === 'audit'" (click)="openAuditTab()">
            <i class="fas fa-shield-halved"></i> Audit Log
          </button>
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
            <button type="button" class="btn btn-ghost" (click)="exportInvoices()">
              <i class="fas fa-download"></i> Export CSV
            </button>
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
              <strong>{{ stats().total_invoices || invoices().length }}</strong>
            </div>
            <div class="kpi-card">
              <small>Paid Revenue</small>
              <strong class="green">{{ currencyService.formatInr(stats().paid_revenue || paidTotal()) }}</strong>
            </div>
            <div class="kpi-card">
              <small>Pending Amount</small>
              <strong class="orange">{{ currencyService.formatInr(stats().pending_amount || pendingTotal()) }}</strong>
            </div>
            <div class="kpi-card">
              <small>Overdue Invoices</small>
              <strong class="red">{{ stats().overdue_count }}</strong>
            </div>
            <div class="kpi-card">
              <small>Active Clients</small>
              <strong>{{ clients().length }}</strong>
            </div>
          </div>

          <!-- Monthly Revenue Chart -->
          @if (stats().monthly.length > 0) {
            <div class="card chart-card">
              <div class="card-head">
                <h2>Monthly Revenue (Last 6 Months)</h2>
                <span class="muted">Paid vs Pending</span>
              </div>
              <div class="bar-chart">
                @for (m of stats().monthly; track m.month) {
                  <div class="bar-col">
                    <div class="bar-track">
                      <div class="bar-fill paid" [style.height.%]="barHeight(m.paid)" [title]="'Paid: ' + m.paid"></div>
                      <div class="bar-fill pending" [style.height.%]="barHeight(m.pending)" [title]="'Pending: ' + m.pending"></div>
                    </div>
                    <small>{{ m.month }}</small>
                  </div>
                }
              </div>
            </div>
          }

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
                      <td><button type="button" class="link-btn" (click)="openInvoice(inv.id)">View</button></td>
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
              <div class="filter-bar">
                <input
                  type="search"
                  class="filter-input"
                  placeholder="Search invoice # or client..."
                  [(ngModel)]="invoiceSearch"
                  (ngModelChange)="loadInvoices()"
                />
                <select class="filter-select" [(ngModel)]="invoiceStatus" (ngModelChange)="loadInvoices()">
                  <option value="">All Statuses</option>
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
                <button type="button" class="btn btn-ghost" (click)="exportInvoices()">CSV</button>
                <button type="button" class="btn btn-primary" (click)="showInvoiceModal.set(true)">+ Create</button>
              </div>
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
                      <td>
                        <strong>{{ inv.invoice_number }}</strong>
                        @if (inv.doc_type === 'quote') {
                          <small class="muted"> · Quote</small>
                        }
                        @if (inv.recurrence && inv.recurrence !== 'none') {
                          <small class="muted"> · {{ inv.recurrence }}</small>
                        }
                      </td>
                      <td>{{ inv.client_name || '-' }}</td>
                      <td>{{ inv.due_date || '-' }}</td>
                      <td>{{ currencyService.formatInr(inv.total) }} <small class="muted">{{ inv.currency || 'INR' }}</small></td>
                      <td><span class="status-pill" [class]="inv.status">{{ inv.status }}</span></td>
                      <td class="row-actions">
                        <button type="button" class="link-btn" (click)="openInvoice(inv.id)">Open</button>
                        @if (inv.status !== 'paid') {
                          <button type="button" class="link-btn" (click)="sendInvoiceEmail(inv.id)">Send</button>
                          <button type="button" class="link-btn" (click)="remindInvoice(inv.id)">Remind</button>
                          <button type="button" class="link-btn green" (click)="markInvoicePaid(inv.id)">Mark Paid</button>
                        }
                        <button type="button" class="link-btn danger" (click)="deleteInvoice(inv.id)">Delete</button>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="muted">No invoices match your filter.</td></tr>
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
              <div class="filter-bar">
                <input
                  type="search"
                  class="filter-input"
                  placeholder="Search clients..."
                  [(ngModel)]="clientSearch"
                  (ngModelChange)="loadClients()"
                />
                <button type="button" class="btn btn-ghost" (click)="exportClients()">CSV</button>
                <button type="button" class="btn btn-primary" (click)="showClientModal.set(true)">+ Add Client</button>
              </div>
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
                    <tr><td colspan="6" class="muted">No clients found.</td></tr>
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

        <!-- ADMIN & SUPER ADMIN TAB -->
        @if (tab() === 'admin' && isAdminUser()) {
          <!-- AI CODE, WEBSITE & APK BUILDER -->
          <div class="card" style="margin-bottom: 16px;">
            <div class="card-head">
              <h2>AI Code, Website &amp; APK Builder</h2>
            </div>
            <form (ngSubmit)="runAiBuilder()" class="two-col" style="margin-bottom: 14px;">
              <div>
                <label>Target</label>
                <select name="bTarget" [(ngModel)]="builderTarget">
                  <option value="website">Website (HTML)</option>
                  <option value="function">Backend Function (Node.js)</option>
                  <option value="apk">Android APK (Capacitor)</option>
                </select>
              </div>
              <div style="grid-column: 1 / -1;">
                <label>Requirement</label>
                <textarea name="bPrompt" rows="4" [(ngModel)]="builderPrompt" placeholder="Describe what to build, e.g. a landing page for a salon with booking form"></textarea>
              </div>
              <div style="grid-column: 1 / -1;">
                <button type="submit" class="btn btn-primary" [disabled]="builderBusy()">
                  {{ builderBusy() ? 'Generating...' : 'Generate Code' }}
                </button>
              </div>
            </form>

            @if (builderResult(); as b) {
              <p class="muted" style="font-size: 13px; margin-bottom: 10px;">
                {{ b.summary }} <small>(source: {{ b.source }})</small>
              </p>
              @if (b.files.length > 1) {
                <div class="filter-bar" style="margin-bottom: 10px;">
                  @for (f of b.files; track f.path; let i = $index) {
                    <button type="button" class="btn btn-ghost" (click)="builderFileIndex.set(i)">{{ f.path }}</button>
                  }
                </div>
              }
              @if (b.files[builderFileIndex()]; as f) {
                <pre style="background:#0c0c0f;border:1px solid #2a2a2e;border-radius:10px;padding:14px;max-height:360px;overflow:auto;font-size:12px;color:#e5e5e5;white-space:pre-wrap;">{{ f.content }}</pre>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
                  <span class="muted" style="font-size:12px;">{{ f.path }}</span>
                  <button type="button" class="btn btn-primary" (click)="downloadBuilderFile(f)">Download File</button>
                </div>
              }
              @if (b.build_steps.length > 0) {
                <ol class="muted" style="margin-top: 12px; padding-left: 20px; font-size: 13px;">
                  @for (step of b.build_steps; track $index) {
                    <li>{{ step }}</li>
                  }
                </ol>
              }
            }
          </div>

          <!-- TRANSACTIONS & AMOUNTS (where admin checks money movement) -->
          <div class="card" style="margin-bottom: 16px;">
            <div class="card-head">
              <h2>Transactions &amp; Amounts</h2>
              <button type="button" class="btn btn-ghost" (click)="loadAdminTransactions()">Refresh</button>
            </div>

            @if (adminTxn(); as t) {
              <div class="profile-grid">
                <div><small class="muted">Total Volume</small><p>{{ currencyService.formatInr(t.summary.total_volume) }}</p></div>
                <div><small class="muted">Total Transactions</small><p>{{ t.summary.total_count }}</p></div>
                <div><small class="muted">Today's Volume</small><p>{{ currencyService.formatInr(t.summary.today_volume) }} <small class="muted">({{ t.summary.today_count }})</small></p></div>
                <div><small class="muted">Total Balance (all accounts)</small><p>{{ currencyService.formatInr(t.summary.total_balance) }} <small class="muted">({{ t.summary.accounts }} accounts)</small></p></div>
              </div>
            }

            <div class="table-wrap" style="margin-top: 14px;">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Ref</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of adminTxn()?.transactions ?? []; track t.id) {
                    <tr>
                      <td class="muted">{{ t.created_at }}</td>
                      <td><code>{{ t.txn_ref }}</code></td>
                      <td>{{ t.sender_name }}<br /><small class="muted">{{ t.sender_upi_id }}</small></td>
                      <td>{{ t.receiver_name }}<br /><small class="muted">{{ t.receiver_upi_id }}</small></td>
                      <td><strong>{{ currencyService.formatInr(t.amount) }}</strong></td>
                      <td><span class="status-pill" [class]="t.status === 'SUCCESS' ? 'paid' : 'draft'">{{ t.status }}</span></td>
                      <td class="muted">{{ t.note }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="7" class="muted">No transactions yet.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2>User Approvals &amp; Roles ({{ managedUsers().length }})</h2>
              <button type="button" class="btn btn-ghost" (click)="loadManagedUsers()">Refresh</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Admin / Super Admin</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (u of managedUsers(); track u.id) {
                    <tr>
                      <td>
                        <strong>{{ u.name }}</strong>
                        <div class="muted">{{ u.email }}</div>
                      </td>
                      <td>
                        @if (isSuperAdmin()) {
                          <select class="filter-select" [ngModel]="u.role" (ngModelChange)="changeUserRole(u.id, $event)">
                            <option value="client">client</option>
                            <option value="company">company</option>
                            <option value="admin">admin</option>
                            <option value="super_admin">super_admin</option>
                          </select>
                        } @else {
                          <span>{{ u.role }}</span>
                        }
                      </td>
                      <td><span class="status-pill" [class]="u.status === 'active' ? 'paid' : u.status === 'suspended' ? 'overdue' : 'pending'">{{ u.status }}</span></td>
                      <td class="muted">
                        Admin: {{ u.admin_approved === 1 ? '✓' : u.admin_approved === -1 ? '✗' : 'Pending' }} ·
                        Super: {{ u.superadmin_approved === 1 ? '✓' : 'Pending' }}
                      </td>
                      <td class="row-actions">
                        @if (u.admin_approved !== 1) {
                          <button type="button" class="link-btn" (click)="approveAsAdmin(u.id)">Admin Approve</button>
                        }
                        @if (isSuperAdmin() && u.status !== 'active') {
                          <button type="button" class="link-btn green" (click)="activateAsSuperAdmin(u.id)">Activate</button>
                        }
                        @if (isSuperAdmin()) {
                          <button type="button" class="link-btn" (click)="resetUserPassword(u)">Reset PW</button>
                        }
                        @if (u.status !== 'suspended' && u.id !== auth.user()?.id) {
                          <button type="button" class="link-btn danger" (click)="suspendUser(u.id)">Suspend</button>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="muted">No users found.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <!-- MERCHANT UPI CHECKOUT SETTINGS (Admin editable) -->
          <div class="card" style="margin-top: 16px;">
            <div class="card-head">
              <h2>Merchant UPI Checkout ID</h2>
            </div>
            <form (ngSubmit)="saveMerchantConfig()" class="two-col">
              <div>
                <label>Merchant UPI ID *</label>
                <input type="text" name="mUpi" [(ngModel)]="merchantConfig.merchant_upi_id" placeholder="yourname&#64;okhdfc" required />
              </div>
              <div>
                <label>Payee Display Name *</label>
                <input type="text" name="mName" [(ngModel)]="merchantConfig.merchant_payee_name" placeholder="DobbyPay" required />
              </div>
              <div style="grid-column: 1 / -1;">
                <button type="submit" class="btn btn-primary">Save Merchant UPI</button>
              </div>
            </form>
          </div>

          <!-- BANK ACCOUNT CHECK (IFSC verify + DobbyPay ledger balance) -->
          <div class="card" style="margin-top: 16px;">
            <div class="card-head">
              <h2>Bank Account Check</h2>
            </div>
            <form (ngSubmit)="runBankCheck()" class="two-col" style="margin-bottom: 14px;">
              <input type="text" name="bcAcc" [(ngModel)]="bankCheck.account_number" placeholder="Account Number *" required />
              <input type="text" name="bcIfsc" [(ngModel)]="bankCheck.ifsc_code" placeholder="IFSC (e.g. HDFC0001234) *" required />
              <div style="grid-column: 1 / -1;">
                <button type="submit" class="btn btn-primary" [disabled]="bankCheckLoading()">
                  {{ bankCheckLoading() ? 'Checking...' : 'Check Account' }}
                </button>
              </div>
            </form>

            @if (bankCheckResult(); as r) {
              <div class="profile-grid">
                <div>
                  <small class="muted">IFSC Verified</small>
                  <p>{{ r.ifsc_verified ? 'Yes' : 'No (IFSC not found)' }}</p>
                </div>
                <div>
                  <small class="muted">Bank</small>
                  <p>{{ r.bank?.name || '-' }}</p>
                </div>
                <div>
                  <small class="muted">Branch / City</small>
                  <p>{{ r.bank?.branch || '-' }}{{ r.bank?.city ? ', ' + r.bank?.city : '' }}</p>
                </div>
                <div>
                  <small class="muted">Account</small>
                  <p>{{ r.account_masked }}</p>
                </div>
                <div>
                  <small class="muted">DobbyPay Ledger Balance</small>
                  <p>
                    @if (r.dobbypay_ledger) {
                      {{ currencyService.formatInr(r.dobbypay_ledger.balance_inr) }}
                      <small class="muted">({{ r.dobbypay_ledger.upi_id }})</small>
                    } @else {
                      -
                    }
                  </p>
                </div>
              </div>
              <p class="muted" style="font-size: 12px; margin-top: 10px;">{{ r.note }}</p>
            }
          </div>

          <!-- BANK & UPI REGISTRY (CRUD + VALIDATOR) -->
          <div class="card" style="margin-top: 16px;">
            <div class="card-head">
              <h2>Bank &amp; UPI Registry ({{ upiAccounts().length }})</h2>
              <button type="button" class="btn btn-ghost" (click)="loadUpiAccounts()">Refresh</button>
            </div>

            <!-- Live UPI Validator -->
            <div class="filter-bar" style="margin-bottom: 14px;">
              <input
                type="text"
                class="filter-input"
                placeholder="Validate UPI ID (e.g. name@dobbypay)..."
                [(ngModel)]="upiValidateQuery"
              />
              <button type="button" class="btn btn-primary" (click)="validateUpi()">Validate UPI</button>
              @if (upiValidateResult()) {
                <span class="muted" style="font-size: 13px;">{{ upiValidateResult() }}</span>
              }
            </div>

            <!-- Bank-side Generate & Register New UPI -->
            <form (ngSubmit)="registerBankUpi()" class="two-col" style="margin-bottom: 16px;">
              <input type="text" name="ubank" [(ngModel)]="newUpi.bank_name" placeholder="Bank Name (e.g. HDFC Bank) *" required />
              <input type="text" name="uholder" [(ngModel)]="newUpi.account_holder" placeholder="Account Holder Name *" required />
              <input type="text" name="uacc" [(ngModel)]="newUpi.account_number" placeholder="Account Number *" required />
              <input type="text" name="uifsc" [(ngModel)]="newUpi.ifsc_code" placeholder="IFSC (e.g. HDFC0001234) *" required />
              <input type="text" name="uupi" [(ngModel)]="newUpi.upi_id" placeholder="Custom UPI ID (blank = auto-generate)" />
              <input type="password" name="upin" [(ngModel)]="newUpi.upi_pin" placeholder="4-Digit UPI PIN *" maxlength="4" required />
              <div style="grid-column: 1 / -1;">
                <button type="submit" class="btn btn-primary">+ Generate &amp; Register Bank UPI</button>
              </div>
            </form>

            <!-- Registered UPI Accounts Table -->
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>UPI ID</th>
                    <th>Holder</th>
                    <th>Bank / IFSC</th>
                    <th>Account</th>
                    <th>Balance</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (acc of upiAccounts(); track acc.id) {
                    <tr>
                      <td><strong>{{ acc.upi_id }}</strong></td>
                      <td>{{ acc.account_holder }}</td>
                      <td>{{ acc.bank_name }} <small class="muted">({{ acc.ifsc_code }})</small></td>
                      <td class="muted">{{ acc.account_number }}</td>
                      <td>{{ currencyService.formatInr(acc.balance) }}</td>
                      <td>
                        <button type="button" class="link-btn" (click)="editUpiBalance(acc)">Edit Balance</button>
                        <button type="button" class="link-btn danger" (click)="removeUpiAccount(acc.id)">Delete</button>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="muted">No UPI bank accounts registered yet.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- AUDIT LOG TAB -->
        @if (tab() === 'audit') {
          <div class="card">
            <div class="card-head">
              <h2>Security Audit Log</h2>
              <button type="button" class="btn btn-ghost" (click)="loadAuditLogs()">Refresh</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>IP Address</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  @for (log of auditLogs(); track log.id) {
                    <tr>
                      <td><strong>{{ log.action }}</strong></td>
                      <td>{{ log.entity_type || '-' }} {{ log.entity_id ? '#' + log.entity_id : '' }}</td>
                      <td class="muted">{{ log.ip_address || '-' }}</td>
                      <td class="muted">{{ log.created_at }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="muted">No activity recorded yet.</td></tr>
                  }
                </tbody>
              </table>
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

          <div class="card" style="margin-top: 16px;">
            <h2>Change Password</h2>
            <form (ngSubmit)="submitChangePassword()" class="two-col" style="max-width: 640px;">
              <div>
                <label>Current Password</label>
                <input type="password" name="curPw" [(ngModel)]="passwordForm.current" required />
              </div>
              <div>
                <label>New Password (min 8 chars)</label>
                <input type="password" name="newPw" [(ngModel)]="passwordForm.next" minlength="8" required />
              </div>
              <div style="grid-column: 1 / -1;">
                <button type="submit" class="btn btn-primary">Update Password</button>
              </div>
            </form>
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

    <!-- Invoice Detail Modal (opens in place, no page redirect) -->
    @if (invoiceDetail(); as inv) {
      <div class="modal-overlay" (click)="closeInvoice()">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h2>Invoice {{ inv.invoice_number }}</h2>
          <div class="profile-grid">
            <div><small class="muted">Client</small><p>{{ inv.client_name || '-' }}</p></div>
            <div><small class="muted">Client Email</small><p>{{ inv.client_email || '-' }}</p></div>
            <div><small class="muted">Status</small><p><span class="status-pill" [class]="inv.status">{{ inv.status }}</span></p></div>
            <div><small class="muted">Due Date</small><p>{{ inv.due_date || '-' }}</p></div>
            <div><small class="muted">Subtotal</small><p>{{ currencyService.formatInr(inv.subtotal) }}</p></div>
            <div><small class="muted">Tax</small><p>{{ currencyService.formatInr(inv.tax_amount || 0) }}</p></div>
            <div><small class="muted">Total</small><p><strong>{{ currencyService.formatInr(inv.total) }}</strong> <small class="muted">{{ inv.currency || 'INR' }}</small></p></div>
          </div>
          <div class="table-wrap" style="margin-top: 14px;">
            <table>
              <thead>
                <tr><th>Item</th><th>Qty</th><th>Unit Price</th><th>Amount</th></tr>
              </thead>
              <tbody>
                @for (it of inv.items ?? []; track $index) {
                  <tr>
                    <td>{{ it.description }}</td>
                    <td>{{ it.quantity }}</td>
                    <td>{{ currencyService.formatInr(it.unit_price) }}</td>
                    <td>{{ currencyService.formatInr(it.quantity * it.unit_price) }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="muted">No line items.</td></tr>
                }
              </tbody>
            </table>
          </div>
          @if (inv.notes) {
            <p class="muted" style="margin-top: 12px;">Notes: {{ inv.notes }}</p>
          }
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" (click)="closeInvoice()">Close</button>
          </div>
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
            <div class="two-col">
              <div>
                <label>Amount *</label>
                <input type="number" name="amount" [(ngModel)]="newInvoice.unit_price" min="1" required />
              </div>
              <div>
                <label>Currency</label>
                <select name="currency" [(ngModel)]="newInvoice.currency">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED</option>
                  <option value="SGD">SGD</option>
                </select>
              </div>
            </div>
            <div class="two-col">
              <div>
                <label>Document Type</label>
                <select name="doc_type" [(ngModel)]="newInvoice.doc_type">
                  <option value="invoice">Invoice</option>
                  <option value="quote">Quote / Estimate</option>
                </select>
              </div>
              <div>
                <label>Recurrence</label>
                <select name="recurrence" [(ngModel)]="newInvoice.recurrence">
                  <option value="none">One-time</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            </div>
            <div class="two-col">
              <div>
                <label>Tax Rate (%)</label>
                <input type="number" name="tax" [(ngModel)]="newInvoice.tax_rate" min="0" max="28" />
              </div>
              <div>
                <label>Due Date</label>
                <input type="date" name="due" [(ngModel)]="newInvoice.due_date" />
              </div>
            </div>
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
      margin-bottom: 24px;
    }
    .topbar-actions { display: flex; gap: 10px; flex-wrap: wrap; }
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
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .kpi-card {
      background: #141414;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 14px;
      padding: 18px;
    }
    .kpi-card small { display: block; color: #888; font-size: 12px; margin-bottom: 6px; }
    .kpi-card strong { font-size: 24px; }
    .kpi-card strong.green { color: #22c55e; }
    .kpi-card strong.orange { color: var(--primary); }
    .kpi-card strong.red { color: #ef4444; }
    .card {
      background: #141414;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 20px;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
      gap: 12px;
      flex-wrap: wrap;
    }
    .filter-bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .filter-input, .filter-select {
      background: #0a0a0a;
      border: 1px solid #2a2a2a;
      border-radius: 9px;
      padding: 8px 12px;
      color: #fff;
      font-size: 13px;
      font-family: inherit;
    }
    .bar-chart {
      display: flex;
      align-items: flex-end;
      gap: 16px;
      height: 150px;
      padding-top: 10px;
    }
    .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; }
    .bar-track {
      flex: 1;
      width: 100%;
      max-width: 44px;
      display: flex;
      align-items: flex-end;
      gap: 4px;
    }
    .bar-fill { flex: 1; border-radius: 5px 5px 0 0; min-height: 4px; }
    .bar-fill.paid { background: #22c55e; }
    .bar-fill.pending { background: var(--primary); opacity: 0.75; }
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
    .row-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .link-orange { color: var(--primary); font-weight: 600; }
    .link-btn { background: none; border: none; color: #aaa; cursor: pointer; font-size: 13px; font-weight: 600; }
    .link-btn:hover { color: #fff; }
    .link-btn.green { color: #4ade80; }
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
    .two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
    .card label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: #a3a3a3;
      margin-bottom: 6px;
      letter-spacing: 0.3px;
    }
    .card input:not([type="checkbox"]):not([type="radio"]),
    .card select,
    .card textarea {
      width: 100%;
      background: #0c0c0f;
      border: 1px solid #2a2a2e;
      border-radius: 10px;
      padding: 11px 14px;
      color: #fff;
      font-size: 14px;
      font-family: inherit;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .card input::placeholder { color: #666; }
    .card input:focus, .card select:focus {
      outline: none;
      border-color: #FF6B00;
      box-shadow: 0 0 0 3px rgba(255, 107, 0, 0.18);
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
  readonly auditLogs = signal<ActivityLog[]>([]);
  readonly managedUsers = signal<ManagedUser[]>([]);
  readonly isAdminUser = computed(() => {
    const r = this.auth.user()?.role;
    return r === 'admin' || r === 'super_admin';
  });
  readonly isSuperAdmin = computed(() => this.auth.user()?.role === 'super_admin');
  readonly stats = signal<InvoiceStats>({
    total_invoices: 0,
    paid_revenue: 0,
    pending_amount: 0,
    overdue_count: 0,
    monthly: [],
  });
  readonly notice = signal('');
  readonly showClientModal = signal(false);
  readonly showInvoiceModal = signal(false);

  invoiceSearch = '';
  invoiceStatus = '';
  clientSearch = '';

  newClient = { name: '', email: '', phone: '', gst_number: '', city: '' };
  newInvoice = {
    client_id: 0,
    description: '',
    unit_price: 5000,
    currency: 'INR',
    doc_type: 'invoice' as 'invoice' | 'quote',
    recurrence: 'none' as 'none' | 'monthly' | 'quarterly' | 'yearly',
    tax_rate: 18,
    due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  };

  passwordForm = { current: '', next: '' };

  readonly upiAccounts = signal<UpiAccount[]>([]);
  readonly upiValidateResult = signal('');
  upiValidateQuery = '';

  bankCheck = { account_number: '', ifsc_code: '' };
  merchantConfig = { merchant_upi_id: '', merchant_payee_name: 'DobbyPay' };
  readonly bankCheckLoading = signal(false);
  readonly bankCheckResult = signal<BankCheckResult | null>(null);
  readonly adminTxn = signal<AdminTransactionsResult | null>(null);

  builderPrompt = '';
  builderTarget: 'website' | 'function' | 'apk' = 'website';
  readonly builderBusy = signal(false);
  readonly builderResult = signal<AiBuilderResult | null>(null);
  readonly builderFileIndex = signal(0);
  readonly invoiceDetail = signal<Invoice | null>(null);
  newUpi = {
    bank_name: '',
    account_holder: '',
    account_number: '',
    ifsc_code: '',
    upi_id: '',
    upi_pin: '',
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
    this.loadInvoices();
    this.loadClients();
    this.api.getInvoiceStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => {},
    });
    this.api.getOffers().subscribe({
      next: (res) => this.offers.set(Array.isArray(res) ? res : []),
      error: () => {},
    });
  }

  loadInvoices(): void {
    this.api
      .getInvoices(1, {
        status: this.invoiceStatus || undefined,
        q: this.invoiceSearch.trim() || undefined,
      })
      .subscribe({
        next: (res) => this.invoices.set(res?.invoices ?? []),
        error: () => {},
      });
  }

  loadClients(): void {
    this.api.getClients(this.clientSearch.trim()).subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : [];
        this.clients.set(list);
        if (list.length > 0 && !this.newInvoice.client_id) {
          this.newInvoice.client_id = list[0].id;
        }
      },
      error: () => {},
    });
  }

  openAdminTab(): void {
    this.tab.set('admin');
    this.loadManagedUsers();
  }

  loadManagedUsers(): void {
    this.api.getAdminUsers().subscribe({
      next: (res) => this.managedUsers.set(res?.users ?? []),
      error: () => this.flash('Failed to load users.'),
    });
    this.loadUpiAccounts();
    this.loadAdminTransactions();
    this.loadMerchantConfig();
  }

  loadMerchantConfig(): void {
    this.api.getPaymentGatewayConfig().subscribe({
      next: (res) => {
        if (res?.merchant_upi_id) this.merchantConfig.merchant_upi_id = res.merchant_upi_id;
        if (res?.merchant_payee_name) this.merchantConfig.merchant_payee_name = res.merchant_payee_name;
      },
      error: () => {},
    });
  }

  saveMerchantConfig(): void {
    this.api.updateAdminGatewayConfig(this.merchantConfig).subscribe({
      next: (res) => this.flash(res?.message || 'Merchant UPI updated.'),
      error: (err) => this.flash(err?.error?.error || 'Failed to update Merchant UPI.'),
    });
  }

  loadUpiAccounts(): void {
    this.api.getAdminUpiAccounts().subscribe({
      next: (res) => this.upiAccounts.set(res?.accounts ?? []),
      error: () => {},
    });
  }

  loadAdminTransactions(): void {
    this.api.getAdminTransactions().subscribe({
      next: (res) => this.adminTxn.set(res),
      error: () => this.flash('Failed to load transactions.'),
    });
  }

  editUpiBalance(acc: UpiAccount): void {
    const raw = window.prompt(`New balance (INR) for ${acc.upi_id}:`, String(acc.balance));
    if (raw === null) return;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      this.flash('Enter a valid amount (0 or more).');
      return;
    }
    this.api.updateUpiAccount(acc.id, { balance: value }).subscribe({
      next: (res) => {
        this.flash(res?.message || 'Balance updated.');
        this.loadUpiAccounts();
        this.loadAdminTransactions();
      },
      error: (err) => this.flash(err?.error?.message || 'Failed to update balance.'),
    });
  }

  openInvoice(id: number): void {
    this.api.getInvoice(id).subscribe({
      next: (inv) => this.invoiceDetail.set(inv),
      error: () => this.flash('Could not open invoice.'),
    });
  }

  closeInvoice(): void {
    this.invoiceDetail.set(null);
  }

  runAiBuilder(): void {
    const prompt = this.builderPrompt.trim();
    if (!prompt) {
      this.flash('Describe what you want to build first.');
      return;
    }
    this.builderBusy.set(true);
    this.api.aiBuilder(prompt, this.builderTarget).subscribe({
      next: (res) => {
        this.builderResult.set(res);
        this.builderFileIndex.set(0);
        this.builderBusy.set(false);
      },
      error: (err) => {
        this.builderBusy.set(false);
        this.flash(err?.error?.error || 'Code generation failed.');
      },
    });
  }

  downloadBuilderFile(file: { path: string; content: string }): void {
    const name = file.path.split('/').pop() || 'file.txt';
    this.downloadBlob(new Blob([file.content], { type: 'text/plain;charset=utf-8' }), name);
  }

  runBankCheck(): void {
    const acc = this.bankCheck.account_number.trim();
    const ifsc = this.bankCheck.ifsc_code.trim().toUpperCase();
    if (!acc || !ifsc) {
      this.flash('Enter an account number and IFSC code.');
      return;
    }
    this.bankCheckLoading.set(true);
    this.api.checkBankAccount({ account_number: acc, ifsc_code: ifsc }).subscribe({
      next: (res) => {
        this.bankCheckResult.set(res);
        this.bankCheckLoading.set(false);
      },
      error: (err) => {
        this.bankCheckLoading.set(false);
        this.flash(err?.error?.error || 'Bank check failed.');
      },
    });
  }

  validateUpi(): void {
    const q = this.upiValidateQuery.trim();
    if (!q) {
      this.upiValidateResult.set('Enter a UPI ID to validate.');
      return;
    }
    this.api.validateUpiId(q).subscribe({
      next: (res) => this.upiValidateResult.set(res?.message || (res?.valid ? 'Valid UPI ID' : 'Invalid UPI ID')),
      error: () => this.upiValidateResult.set('Validation failed.'),
    });
  }

  registerBankUpi(): void {
    this.api.addUpiAccount(this.newUpi).subscribe({
      next: (res) => {
        this.flash(res?.message || 'Bank UPI account registered!');
        this.newUpi = { bank_name: '', account_holder: '', account_number: '', ifsc_code: '', upi_id: '', upi_pin: '' };
        this.loadUpiAccounts();
      },
      error: (err) => this.flash(err?.error?.message || 'Failed to register UPI account.'),
    });
  }

  removeUpiAccount(id: number): void {
    this.api.deleteUpiAccount(id).subscribe({
      next: (res) => {
        this.flash(res?.message || `UPI account #${id} deleted.`);
        this.loadUpiAccounts();
      },
      error: (err) => this.flash(err?.error?.message || 'Failed to delete UPI account.'),
    });
  }

  approveAsAdmin(id: number): void {
    this.api.adminApproveUser(id).subscribe({
      next: (res) => {
        this.flash(res?.message || 'Approved by Admin.');
        this.loadManagedUsers();
      },
      error: () => this.flash('Failed to approve user.'),
    });
  }

  activateAsSuperAdmin(id: number): void {
    this.api.superAdminApproveUser(id).subscribe({
      next: (res) => {
        this.flash(res?.message || 'Activated by Super Admin.');
        this.loadManagedUsers();
      },
      error: () => this.flash('Failed to activate user.'),
    });
  }

  suspendUser(id: number): void {
    this.api.rejectUser(id).subscribe({
      next: (res) => {
        this.flash(res?.message || 'User suspended.');
        this.loadManagedUsers();
      },
      error: () => this.flash('Failed to suspend user.'),
    });
  }

  changeUserRole(id: number, role: string): void {
    this.api.updateUserRole(id, role).subscribe({
      next: () => {
        this.flash(`Updated user #${id} role to ${role}.`);
        this.loadManagedUsers();
      },
      error: () => this.flash('Failed to update role.'),
    });
  }

  openAuditTab(): void {
    this.tab.set('audit');
    this.loadAuditLogs();
  }

  loadAuditLogs(): void {
    this.api.getActivityLogs().subscribe({
      next: (res) => this.auditLogs.set(res?.logs ?? []),
      error: () => {},
    });
  }

  barHeight(val: number): number {
    const max = Math.max(
      1,
      ...this.stats().monthly.flatMap((m) => [m.paid, m.pending])
    );
    return Math.max(5, Math.round((val / max) * 100));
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
      currency: this.newInvoice.currency,
      doc_type: this.newInvoice.doc_type,
      recurrence: this.newInvoice.recurrence,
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
      next: (res) => {
        this.flash(res?.message || `Invoice #${id} marked as sent.`);
        this.refreshData();
      },
      error: () => this.flash('Failed to send invoice.'),
    });
  }

  remindInvoice(id: number): void {
    this.api.remindInvoice(id).subscribe({
      next: (res) => this.flash(res?.message || `Payment reminder sent for invoice #${id}.`),
      error: () => this.flash('Failed to send reminder.'),
    });
  }

  markInvoicePaid(id: number): void {
    this.api.updateInvoiceStatus(id, 'paid').subscribe({
      next: () => {
        this.flash(`Invoice #${id} marked as PAID.`);
        this.refreshData();
      },
      error: () => this.flash('Failed to update invoice status.'),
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

  convertQuote(id: number): void {
    this.api.convertQuoteToInvoice(id).subscribe({
      next: (res) => {
        this.flash(res?.message || 'Converted quote to invoice.');
        this.refreshData();
      },
      error: (err) => this.flash(err?.error?.error || 'Failed to convert quote.'),
    });
  }

  generateRecurring(id: number): void {
    this.api.generateRecurringInvoice(id).subscribe({
      next: (res) => {
        this.flash(res?.message || 'Generated next recurring invoice.');
        this.refreshData();
      },
      error: (err) => this.flash(err?.error?.error || 'Failed to generate recurring invoice.'),
    });
  }

  resetUserPassword(u: ManagedUser): void {
    const nextPw = window.prompt(`Enter a new password (min 8 chars) for ${u.email}:`);
    if (!nextPw) return;
    if (nextPw.length < 8) {
      this.flash('Password must be at least 8 characters.');
      return;
    }
    this.api.adminResetPassword(u.id, nextPw).subscribe({
      next: (res) => this.flash(res?.message || `Password reset for ${u.email}.`),
      error: (err) => this.flash(err?.error?.error || 'Password reset failed.'),
    });
  }

  submitChangePassword(): void {
    if (!this.passwordForm.current || this.passwordForm.next.length < 8) {
      this.flash('Enter your current password and a new password (8+ chars).');
      return;
    }
    this.api.changePassword(this.passwordForm.current, this.passwordForm.next).subscribe({
      next: (res) => {
        this.passwordForm = { current: '', next: '' };
        this.flash(res?.message || 'Password updated successfully.');
      },
      error: (err) => this.flash(err?.error?.error || 'Could not update password.'),
    });
  }

  exportInvoices(): void {
    this.api.exportInvoicesCsv().subscribe({
      next: (blob) => this.downloadBlob(blob, 'dobbypay-invoices.csv'),
      error: () => this.flash('Failed to export invoices CSV.'),
    });
  }

  exportClients(): void {
    this.api.exportClientsCsv().subscribe({
      next: (blob) => this.downloadBlob(blob, 'dobbypay-clients.csv'),
      error: () => this.flash('Failed to export clients CSV.'),
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private flash(msg: string): void {
    this.notice.set(msg);
    setTimeout(() => this.notice.set(''), 4000);
  }
}
