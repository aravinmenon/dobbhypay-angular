import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { FooterComponent } from '../../components/footer/footer.component';
import { ApiService, UpiAccount, UpiTransaction } from '../../services/api.service';
import { CurrencyService } from '../../services/currency.service';

@Component({
  selector: 'app-upi-pay',
  standalone: true,
  imports: [FormsModule, RouterLink, NavbarComponent, FooterComponent],
  template: `
    <app-navbar />

    <section class="upi-header">
      <div class="container">
        <span class="section-tag">DOBBYPAY UPI</span>
        <h1>Own UPI App &amp; <span class="gradient-text">Account-to-Account</span> Transfers</h1>
        <p class="hero-sub">
          Link bank accounts, set your 4-digit UPI PIN, and transfer money instantly with real-time passbook history.
        </p>
      </div>
    </section>

    <div class="container">
      @if (toastMsg()) {
        <div class="toast" [class.ok]="toastOk()" [class.err]="!toastOk()">
          {{ toastMsg() }}
        </div>
      }

      <!-- Quick Actions -->
      <div class="action-grid">
        <div class="action-card" (click)="openAddModal()">
          <div class="action-icon"><i class="fas fa-university"></i></div>
          <h3>Link Bank Account</h3>
          <p>Create your &#64;dobbypay UPI ID</p>
        </div>

        <div class="action-card" (click)="openTransferModal()">
          <div class="action-icon"><i class="fas fa-paper-plane"></i></div>
          <h3>Send Money</h3>
          <p>Instant account-to-account transfer</p>
        </div>

        <a routerLink="/upi-checkout" class="action-card">
          <div class="action-icon"><i class="fas fa-qrcode"></i></div>
          <h3>QR Checkout Portal</h3>
          <p>Scan &amp; pay with GPay / PhonePe</p>
        </a>

        <div class="action-card" (click)="loadAll()">
          <div class="action-icon"><i class="fas fa-rotate"></i></div>
          <h3>Refresh Passbook</h3>
          <p>Sync balances &amp; transactions</p>
        </div>
      </div>

      <!-- Linked Bank Accounts -->
      <div class="panel">
        <div class="panel-head">
          <h2><i class="fas fa-building-columns"></i> Linked Bank Accounts</h2>
          <button type="button" class="btn btn-primary" (click)="openAddModal()">+ Link Account</button>
        </div>

        @for (acc of accounts(); track acc.id) {
          <div class="bank-card">
            <div>
              <h3>{{ acc.bank_name }} <span class="badge-upi">{{ acc.upi_id }}</span></h3>
              <p class="muted">{{ acc.account_holder }} • A/C: {{ acc.account_number }} • IFSC: {{ acc.ifsc_code }}</p>
            </div>
            <div class="balance-box">
              <small>Available Balance</small>
              <strong>{{ currencyService.formatInr(acc.balance) }}</strong>
            </div>
          </div>
        } @empty {
          <p class="muted">No bank accounts linked yet. Click "Link Account" to get started.</p>
        }
      </div>

      <!-- Transaction Passbook -->
      <div class="panel">
        <div class="panel-head">
          <h2><i class="fas fa-receipt"></i> Recent UPI Transactions</h2>
        </div>

        <div class="table-wrap">
          <table class="txn-table">
            <thead>
              <tr>
                <th>Ref (RRN)</th>
                <th>From</th>
                <th>To</th>
                <th>Amount</th>
                <th>Note</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (t of transactions(); track t.id) {
                <tr>
                  <td><code>{{ t.txn_ref }}</code></td>
                  <td>{{ t.sender_name }}<br /><small class="muted">{{ t.sender_upi_id }}</small></td>
                  <td>{{ t.receiver_name }}<br /><small class="muted">{{ t.receiver_upi_id }}</small></td>
                  <td><strong>{{ currencyService.formatInr(t.amount) }}</strong></td>
                  <td>{{ t.note }}</td>
                  <td><span class="badge-upi">{{ t.status }}</span></td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="muted" style="text-align:center; padding:24px;">No UPI transactions yet.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Add Account Modal -->
    @if (showAddModal()) {
      <div class="modal-overlay" (click)="showAddModal.set(false)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h2>Link Bank Account</h2>
          <form (ngSubmit)="submitAddAccount()">
            <label>Bank Name</label>
            <input type="text" name="bank_name" [(ngModel)]="newAcc.bank_name" placeholder="HDFC Bank" required />
            <label>Account Holder Name</label>
            <input type="text" name="account_holder" [(ngModel)]="newAcc.account_holder" placeholder="Full Name" required />
            <label>Account Number</label>
            <input type="text" name="account_number" [(ngModel)]="newAcc.account_number" placeholder="123456789012" required />
            <label>IFSC Code</label>
            <input type="text" name="ifsc_code" [(ngModel)]="newAcc.ifsc_code" placeholder="HDFC0001234" required />
            <label>Desired UPI ID</label>
            <input type="text" name="upi_id" [(ngModel)]="newAcc.upi_id" placeholder="yourname&#64;dobbypay" required />
            <label>Set 4-Digit UPI PIN</label>
            <input type="password" name="upi_pin" [(ngModel)]="newAcc.upi_pin" maxlength="6" placeholder="****" required />
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" (click)="showAddModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary" [disabled]="busy()">Link Account</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Transfer Modal -->
    @if (showTransferModal()) {
      <div class="modal-overlay" (click)="showTransferModal.set(false)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h2>Send Money via UPI</h2>
          <form (ngSubmit)="submitTransfer()">
            <label>From Account (Sender UPI ID)</label>
            <select name="sender_upi_id" [(ngModel)]="transfer.sender_upi_id" required>
              @for (acc of accounts(); track acc.id) {
                <option [value]="acc.upi_id">{{ acc.bank_name }} — {{ acc.upi_id }} ({{ currencyService.formatInr(acc.balance) }})</option>
              }
            </select>
            <label>Receiver UPI ID</label>
            <input type="text" name="receiver_upi_id" [(ngModel)]="transfer.receiver_upi_id" placeholder="merchant&#64;dobbypay" required />
            <label>Amount (INR)</label>
            <input type="number" name="amount" [(ngModel)]="transfer.amount" min="1" required />
            <label>Note</label>
            <input type="text" name="note" [(ngModel)]="transfer.note" placeholder="Invoice payment" />
            <label>4-Digit UPI PIN</label>
            <input type="password" name="upi_pin" [(ngModel)]="transfer.upi_pin" maxlength="6" placeholder="****" required />
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" (click)="showTransferModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary" [disabled]="busy()">Pay Now</button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-footer />
  `,
  styles: [`
    .upi-header {
      padding: 130px 0 40px;
      text-align: center;
      background: radial-gradient(circle at top, rgba(255, 107, 0, 0.15), transparent 70%);
    }
    .section-tag { color: var(--primary); font-size: 12px; font-weight: 800; letter-spacing: 2px; }
    .hero-sub { color: var(--text2); max-width: 620px; margin: 12px auto 0; }
    .toast {
      padding: 14px 18px;
      border-radius: 12px;
      margin-bottom: 24px;
      font-weight: 600;
      font-size: 14px;
    }
    .toast.ok { background: rgba(34, 197, 94, 0.14); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3); }
    .toast.err { background: rgba(239, 68, 68, 0.14); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
    .action-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 18px;
      margin-bottom: 36px;
    }
    .action-card {
      background: var(--bg2);
      border: 1px solid var(--border2);
      border-radius: 16px;
      padding: 24px;
      text-align: center;
      cursor: pointer;
      transition: var(--transition);
    }
    .action-card:hover {
      border-color: var(--primary);
      transform: translateY(-4px);
    }
    .action-card p { color: var(--text2); font-size: 13px; margin-top: 6px; }
    .action-icon {
      width: 54px;
      height: 54px;
      border-radius: 14px;
      background: rgba(255, 107, 0, 0.15);
      color: var(--primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      margin: 0 auto 14px;
    }
    .panel {
      background: var(--bg2);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 28px;
      margin-bottom: 28px;
    }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      gap: 12px;
      flex-wrap: wrap;
    }
    .bank-card {
      background: linear-gradient(135deg, #1e1e1e, #141414);
      border: 1px solid var(--border2);
      border-left: 4px solid var(--primary);
      border-radius: 14px;
      padding: 20px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
    }
    .badge-upi {
      background: rgba(34, 197, 94, 0.15);
      color: #22c55e;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 700;
      margin-left: 8px;
    }
    .balance-box { text-align: right; }
    .balance-box small { display: block; color: var(--text2); font-size: 12px; }
    .balance-box strong { font-size: 22px; color: var(--primary); }
    .muted { color: var(--text2); font-size: 13px; }
    .table-wrap { overflow-x: auto; }
    .txn-table { width: 100%; border-collapse: collapse; }
    .txn-table th, .txn-table td {
      padding: 13px 14px;
      text-align: left;
      border-bottom: 1px solid var(--border2);
      font-size: 14px;
    }
    .txn-table th { color: var(--text2); font-weight: 600; }
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.85);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
      padding: 20px;
    }
    .modal-box {
      background: #141414;
      border: 1px solid #2a2a2a;
      border-radius: 20px;
      width: 100%;
      max-width: 460px;
      padding: 28px;
    }
    .modal-box h2 { margin-bottom: 18px; }
    .modal-box label { display: block; font-size: 13px; color: var(--text2); margin-bottom: 5px; }
    .modal-box input, .modal-box select {
      width: 100%;
      background: #0a0a0a;
      border: 1px solid #2a2a2a;
      border-radius: 10px;
      padding: 11px 13px;
      color: #fff;
      margin-bottom: 14px;
      font-family: inherit;
    }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
  `],
})
export class UpiPayComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly currencyService = inject(CurrencyService);

  readonly accounts = signal<UpiAccount[]>([]);
  readonly transactions = signal<UpiTransaction[]>([]);
  readonly showAddModal = signal(false);
  readonly showTransferModal = signal(false);
  readonly busy = signal(false);
  readonly toastMsg = signal('');
  readonly toastOk = signal(true);

  newAcc = {
    bank_name: '',
    account_holder: '',
    account_number: '',
    ifsc_code: '',
    upi_id: '',
    upi_pin: '',
  };

  transfer = {
    sender_upi_id: '',
    receiver_upi_id: '',
    amount: 500,
    note: 'UPI Account Transfer',
    upi_pin: '',
  };

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.api.listUpiAccounts().subscribe({
      next: (res) => {
        if (res?.success && Array.isArray(res.accounts)) {
          this.accounts.set(res.accounts);
          if (!this.transfer.sender_upi_id && res.accounts.length > 0) {
            this.transfer.sender_upi_id = res.accounts[0].upi_id;
          }
        }
      },
      error: () => {},
    });

    this.api.getUpiHistory().subscribe({
      next: (res) => {
        if (res?.success && Array.isArray(res.transactions)) {
          this.transactions.set(res.transactions);
        }
      },
      error: () => {},
    });
  }

  openAddModal(): void {
    this.showAddModal.set(true);
  }

  openTransferModal(): void {
    if (this.accounts().length > 0 && !this.transfer.sender_upi_id) {
      this.transfer.sender_upi_id = this.accounts()[0].upi_id;
    }
    this.showTransferModal.set(true);
  }

  submitAddAccount(): void {
    this.busy.set(true);
    this.api.addUpiAccount(this.newAcc).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.toastOk.set(!!res.success);
        this.toastMsg.set(res.message);
        if (res.success) {
          this.showAddModal.set(false);
          this.newAcc = { bank_name: '', account_holder: '', account_number: '', ifsc_code: '', upi_id: '', upi_pin: '' };
          this.loadAll();
        }
      },
      error: () => {
        this.busy.set(false);
        this.toastOk.set(false);
        this.toastMsg.set('Failed to link bank account.');
      },
    });
  }

  submitTransfer(): void {
    this.busy.set(true);
    this.api.transferUpi(this.transfer).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.toastOk.set(!!res.success);
        this.toastMsg.set(res.message);
        if (res.success) {
          this.showTransferModal.set(false);
          this.transfer.upi_pin = '';
          this.loadAll();
        }
      },
      error: () => {
        this.busy.set(false);
        this.toastOk.set(false);
        this.toastMsg.set('Transfer failed. Please check details.');
      },
    });
  }
}
