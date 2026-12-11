import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService, Invoice } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { CurrencyService } from '../../services/currency.service';

@Component({
  selector: 'app-view-invoice',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="invoice-page">
      <div class="toolbar no-print">
        <a routerLink="/dashboard" class="btn btn-ghost">
          <i class="fas fa-arrow-left"></i> Back
        </a>
        <div class="toolbar-right">
          <button type="button" class="btn btn-ghost" (click)="printInvoice()">
            <i class="fas fa-file-pdf"></i> Download / Print PDF
          </button>
          @if (auth.isLoggedIn() && invoice().status !== 'paid') {
            <button type="button" class="btn btn-ghost" (click)="markPaid()">
              <i class="fas fa-check-circle"></i> Mark Paid
            </button>
          }
          @if (invoice().status !== 'paid') {
            <a
              routerLink="/upi-checkout"
              [queryParams]="{ amount: invoice().total, note: invoice().invoice_number }"
              class="btn btn-primary"
            >
              <i class="fas fa-qrcode"></i> Pay Now via UPI
            </a>
          }
        </div>
      </div>

      @if (notice()) {
        <div class="notice no-print">{{ notice() }}</div>
      }

      <div class="invoice-sheet">
        <div class="sheet-top">
          <div>
            <div class="brand">⚡ {{ invoice().company_name || 'DobbyPay Tech Solutions' }}</div>
            <p class="muted">{{ invoice().company_address || 'Chennai, Tamil Nadu, India' }}</p>
            <p class="muted">GSTIN: {{ invoice().company_gstin || '33AAAAA0000A1Z5' }}</p>
          </div>
          <div class="inv-meta">
            <h1>TAX INVOICE</h1>
            <p><strong>{{ invoice().invoice_number }}</strong></p>
            <p class="muted">Currency: {{ invoice().currency || 'INR' }}</p>
            <span class="badge" [class.paid]="invoice().status === 'paid'">
              {{ invoice().status.toUpperCase() }}
            </span>
          </div>
        </div>

        <div class="party-grid">
          <div>
            <small class="label">BILL TO</small>
            <h3>{{ invoice().client_name || 'Acme Corporation' }}</h3>
            <p class="muted">{{ invoice().client_email }}</p>
            <p class="muted">{{ invoice().client_address }}</p>
            @if (invoice().client_gstin) {
              <p class="muted">GSTIN: {{ invoice().client_gstin }}</p>
            }
          </div>
          <div class="dates">
            <div><small class="label">INVOICE DATE</small><p>{{ invoice().created_at || 'Today' }}</p></div>
            <div><small class="label">DUE DATE</small><p>{{ invoice().due_date || 'Net 15' }}</p></div>
          </div>
        </div>

        <table class="items-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>HSN</th>
              <th>Qty</th>
              <th>Unit Price</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            @for (item of invoice().items || []; track $index) {
              <tr>
                <td>{{ item.description }}</td>
                <td>{{ item.hsn_code || '9983' }}</td>
                <td>{{ item.quantity }}</td>
                <td>{{ currencyService.formatInr(item.unit_price) }}</td>
                <td><strong>{{ currencyService.formatInr(item.quantity * item.unit_price) }}</strong></td>
              </tr>
            }
          </tbody>
        </table>

        <div class="totals-box">
          <div class="row"><span>Subtotal</span><span>{{ currencyService.formatInr(invoice().subtotal) }}</span></div>
          @if (invoice().tax_amount) {
            <div class="row"><span>Tax / GST</span><span>{{ currencyService.formatInr(invoice().tax_amount!) }}</span></div>
          }
          @if (invoice().cgst_amount) {
            <div class="row"><span>CGST (9%)</span><span>{{ currencyService.formatInr(invoice().cgst_amount!) }}</span></div>
          }
          @if (invoice().sgst_amount) {
            <div class="row"><span>SGST (9%)</span><span>{{ currencyService.formatInr(invoice().sgst_amount!) }}</span></div>
          }
          @if (invoice().igst_amount) {
            <div class="row"><span>IGST (18%)</span><span>{{ currencyService.formatInr(invoice().igst_amount!) }}</span></div>
          }
          <div class="row grand">
            <span>Grand Total</span>
            <span>{{ currencyService.formatInr(invoice().total) }}</span>
          </div>
        </div>

        <div class="notes">
          <p><strong>Terms:</strong> {{ invoice().terms || 'Payment due within 15 days of invoice date.' }}</p>
          <p><strong>Notes:</strong> {{ invoice().notes || 'Thank you for choosing DobbyPay Services.' }}</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .invoice-page {
      min-height: 100vh;
      background: #0a0a0a;
      padding: 32px 20px 64px;
    }
    .toolbar {
      max-width: 880px;
      margin: 0 auto 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .toolbar-right { display: flex; gap: 10px; flex-wrap: wrap; }
    .notice {
      max-width: 880px;
      margin: 0 auto 16px;
      background: rgba(34, 197, 94, 0.14);
      border: 1px solid rgba(34, 197, 94, 0.3);
      color: #4ade80;
      padding: 10px 16px;
      border-radius: 10px;
      font-size: 14px;
    }
    .invoice-sheet {
      max-width: 880px;
      margin: 0 auto;
      background: #141414;
      border: 1px solid #262626;
      border-radius: 18px;
      padding: 40px;
    }
    .sheet-top {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 20px;
      border-bottom: 1px solid #262626;
      padding-bottom: 24px;
    }
    .brand { font-size: 22px; font-weight: 900; color: var(--primary); margin-bottom: 6px; }
    .inv-meta { text-align: right; }
    .inv-meta h1 { font-size: 26px; letter-spacing: 1px; }
    .badge {
      display: inline-block;
      margin-top: 8px;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 800;
      background: rgba(245, 158, 11, 0.16);
      color: #f59e0b;
    }
    .badge.paid { background: rgba(34, 197, 94, 0.16); color: #22c55e; }
    .party-grid {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 20px;
      margin: 28px 0;
    }
    .label { font-size: 11px; color: #777; font-weight: 700; letter-spacing: 1px; }
    .dates { display: flex; gap: 28px; }
    .muted { color: #999; font-size: 13px; margin-top: 3px; }
    .items-table { width: 100%; border-collapse: collapse; margin: 24px 0; }
    .items-table th, .items-table td {
      padding: 13px 12px;
      text-align: left;
      border-bottom: 1px solid #262626;
      font-size: 14px;
    }
    .items-table th { color: #888; background: #1a1a1a; }
    .totals-box { max-width: 320px; margin-left: auto; }
    .totals-box .row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      font-size: 14px;
      color: #ccc;
    }
    .totals-box .row.grand {
      border-top: 1px solid #333;
      margin-top: 8px;
      padding-top: 12px;
      font-size: 18px;
      font-weight: 800;
      color: var(--primary);
    }
    .notes {
      margin-top: 32px;
      border-top: 1px solid #262626;
      padding-top: 18px;
      font-size: 13px;
      color: #999;
      line-height: 1.7;
    }
    @media print {
      .no-print { display: none !important; }
      .invoice-page { background: #fff; padding: 0; }
      .invoice-sheet { background: #fff; color: #000; border: none; padding: 16px; }
      .items-table th { background: #f3f4f6; color: #111; }
      .items-table td, .totals-box .row, .muted, .notes { color: #222; }
    }
  `],
})
export class ViewInvoiceComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly currencyService = inject(CurrencyService);

  readonly notice = signal('');
  readonly invoice = signal<Invoice>({
    id: 1,
    invoice_number: 'INV-2026-00101',
    company_name: 'DobbyPay Tech Solutions',
    company_email: 'billing@dobbhypay.com',
    company_address: '100 Cyber City, Technology Park, Chennai, Tamil Nadu',
    company_gstin: '33AAAAA0000A1Z5',
    client_name: 'Acme Corporation',
    client_email: 'accounts@acme.com',
    client_address: '45 Tech Avenue, Bangalore, Karnataka',
    client_gstin: '29BBBBB1111B1Z2',
    subtotal: 20000,
    cgst_amount: 1800,
    sgst_amount: 1800,
    igst_amount: 0,
    total: 23600,
    currency: 'INR',
    status: 'pending',
    due_date: '2026-12-25',
    terms: 'Payment due within 15 days of invoice date.',
    notes: 'Thank you for choosing DobbyPay Services.',
    items: [
      {
        description: 'Custom Web Application & GST Billing Engine',
        quantity: 1,
        unit_price: 20000,
        hsn_code: '9983',
      },
    ],
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id') || 1);
    this.api.getInvoice(id).subscribe({
      next: (data) => {
        if (data && data.id) {
          this.invoice.set(data);
        }
      },
      error: () => {
        // Keep fallback sample invoice when unauthenticated or invoice does not exist yet
      },
    });
  }

  markPaid(): void {
    const id = this.invoice().id;
    this.api.updateInvoiceStatus(id, 'paid').subscribe({
      next: () => {
        this.invoice.update((inv) => ({ ...inv, status: 'paid' }));
        this.notice.set(`Invoice ${this.invoice().invoice_number} marked as PAID.`);
      },
      error: () => this.notice.set('Could not update invoice status.'),
    });
  }

  printInvoice(): void {
    window.print();
  }
}
