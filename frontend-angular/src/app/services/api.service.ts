import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit_price: number;
  hsn_code?: string;
  tax_rate?: number;
  cgst_rate?: number;
  sgst_rate?: number;
  cgst_amount?: number;
  sgst_amount?: number;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  client_id?: number;
  client_name?: string;
  client_email?: string;
  client_phone?: string;
  client_address?: string;
  client_gstin?: string;
  company_name?: string;
  company_email?: string;
  company_address?: string;
  company_gstin?: string;
  company_logo?: string;
  subtotal: number;
  tax_amount?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  igst_amount?: number;
  discount_amount?: number;
  total: number;
  currency?: string;
  doc_type?: 'invoice' | 'quote';
  recurrence?: 'none' | 'monthly' | 'quarterly' | 'yearly';
  status: string;
  due_date?: string;
  notes?: string;
  terms?: string;
  created_at?: string;
  items?: InvoiceItem[];
}

export interface InvoiceStats {
  total_invoices: number;
  paid_revenue: number;
  pending_amount: number;
  overdue_count: number;
  monthly: Array<{ month: string; paid: number; pending: number; count: number }>;
}

export interface ActivityLog {
  id: number;
  user_id?: number;
  action: string;
  entity_type?: string;
  entity_id?: number;
  ip_address?: string;
  created_at: string;
}

export interface AdminTransactionsResult {
  success: boolean;
  summary: {
    total_count: number;
    total_volume: number;
    today_count: number;
    today_volume: number;
    total_balance: number;
    accounts: number;
  };
  transactions: Array<{
    id: number;
    txn_ref: string;
    sender_upi_id: string;
    sender_name: string;
    receiver_upi_id: string;
    receiver_name: string;
    amount: number;
    status: string;
    note: string;
    created_at: string;
  }>;
}

export interface AiBuilderResult {
  success: boolean;
  source: 'ai' | 'template';
  summary: string;
  files: Array<{ path: string; content: string }>;
  build_steps: string[];
}

export interface BankCheckResult {
  success: boolean;
  ifsc_verified: boolean;
  bank: { name: string; branch: string; city: string; state: string } | null;
  account_masked: string;
  dobbypay_ledger: { upi_id: string; account_holder: string; bank_name: string; balance_inr: number } | null;
  note: string;
}

export interface ManagedUser {
  id: number;
  name: string;
  email: string;
  role: 'client' | 'company' | 'admin' | 'super_admin';
  status: string;
  phone?: string;
  admin_approved: number;
  superadmin_approved: number;
  created_at: string;
}

export interface Client {
  id: number;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  gst_number?: string;
  notes?: string;
}

export interface Offer {
  id: number;
  title: string;
  code: string;
  description?: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_amount?: number;
  valid_until?: string;
  is_active?: number;
}

export interface UpiAccount {
  id: number;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  account_holder: string;
  upi_id: string;
  balance: number;
  is_primary?: number;
  created_at?: string;
}

export interface UpiTransaction {
  id: number;
  sender_upi_id: string;
  receiver_upi_id: string;
  sender_name: string;
  receiver_name: string;
  amount: number;
  txn_ref: string;
  status: string;
  note: string;
  created_at: string;
}

export interface ChatMessage {
  id?: number;
  sender: 'customer' | 'bot' | 'admin';
  message: string;
  created_at?: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // ── Invoices ──
  getInvoices(
    page = 1,
    filters?: { status?: string; q?: string; from?: string; to?: string }
  ): Observable<{ invoices: Invoice[]; total: number; page: number; pages: number }> {
    let params = new HttpParams().set('page', page);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.q) params = params.set('q', filters.q);
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    return this.http.get<{ invoices: Invoice[]; total: number; page: number; pages: number }>('/api/invoices', {
      params,
    });
  }

  getInvoiceStats(): Observable<InvoiceStats> {
    return this.http.get<InvoiceStats>('/api/invoices/stats');
  }

  getInvoice(id: number): Observable<Invoice> {
    return this.http.get<Invoice>(`/api/invoices/${id}`);
  }

  createInvoice(payload: Record<string, unknown>): Observable<{ id: number; invoice_number?: string }> {
    return this.http.post<{ id: number; invoice_number?: string }>('/api/invoices', payload);
  }

  updateInvoiceStatus(id: number, status: string): Observable<{ success: boolean; status: string }> {
    return this.http.patch<{ success: boolean; status: string }>(`/api/invoices/${id}/status`, { status });
  }

  deleteInvoice(id: number): Observable<unknown> {
    return this.http.delete(`/api/invoices/${id}`);
  }

  sendInvoice(invoiceId: number): Observable<{ success: boolean; message: string; pay_link?: string }> {
    return this.http.post<{ success: boolean; message: string; pay_link?: string }>(`/api/invoices/${invoiceId}/send`, {});
  }

  remindInvoice(invoiceId: number): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`/api/invoices/${invoiceId}/remind`, {});
  }

  exportInvoicesCsv(): Observable<Blob> {
    return this.http.get('/api/invoices/export/csv', { responseType: 'blob' });
  }

  // ── Clients ──
  getClients(query = ''): Observable<Client[]> {
    const params = query ? new HttpParams().set('q', query) : undefined;
    return this.http.get<Client[]>('/api/clients', { params });
  }

  createClient(payload: Partial<Client>): Observable<{ id: number }> {
    return this.http.post<{ id: number }>('/api/clients', payload);
  }

  deleteClient(id: number): Observable<unknown> {
    return this.http.delete(`/api/clients/${id}`);
  }

  exportClientsCsv(): Observable<Blob> {
    return this.http.get('/api/clients/export/csv', { responseType: 'blob' });
  }

  // ── Activity / Audit Log ──
  getActivityLogs(): Observable<{ success: boolean; logs: ActivityLog[] }> {
    return this.http.get<{ success: boolean; logs: ActivityLog[] }>('/api/activity');
  }

  // ── Admin & Super Admin ──
  getAdminUsers(): Observable<{ success: boolean; users: ManagedUser[] }> {
    return this.http.get<{ success: boolean; users: ManagedUser[] }>('/api/admin/users');
  }

  adminApproveUser(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`/api/admin/users/${id}/admin-approve`, {});
  }

  superAdminApproveUser(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`/api/admin/users/${id}/superadmin-approve`, {});
  }

  rejectUser(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`/api/admin/users/${id}/reject`, {});
  }

  updateUserRole(id: number, role: string): Observable<{ success: boolean; role: string }> {
    return this.http.patch<{ success: boolean; role: string }>(`/api/admin/users/${id}/role`, { role });
  }

  // ── Offers ──
  getOffers(): Observable<Offer[]> {
    return this.http.get<Offer[]>('/api/offers');
  }

  validateCoupon(code: string, amount: number): Observable<any> {
    return this.http.post('/api/offers/validate', { code, amount });
  }

  // ── Payments / Gateway ──
  getPaymentGatewayConfig(): Observable<any> {
    return this.http.get('/api/upi/gateway-config');
  }

  // ── UPI ──
  listUpiAccounts(): Observable<{ success: boolean; accounts: UpiAccount[]; error?: string }> {
    return this.http.get<{ success: boolean; accounts: UpiAccount[]; error?: string }>('/api/upi/accounts');
  }

  addUpiAccount(payload: {
    bank_name: string;
    account_number: string;
    ifsc_code: string;
    account_holder: string;
    upi_id: string;
    upi_pin: string;
  }): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>('/api/upi/accounts', payload);
  }

  transferUpi(payload: {
    sender_upi_id: string;
    receiver_upi_id: string;
    amount: number;
    upi_pin: string;
    note?: string;
  }): Observable<{ success: boolean; message: string; txn_ref?: string; new_balance?: number; matched_invoice?: string | null }> {
    return this.http.post<{ success: boolean; message: string; txn_ref?: string; new_balance?: number; matched_invoice?: string | null }>(
      '/api/upi/transfer',
      payload
    );
  }

  getUpiHistory(upiId = ''): Observable<{ success: boolean; transactions: UpiTransaction[] }> {
    const params = upiId ? new HttpParams().set('upi_id', upiId) : undefined;
    return this.http.get<{ success: boolean; transactions: UpiTransaction[] }>('/api/upi/history', { params });
  }

  // ── Contact & Quotes ──
  submitContact(payload: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>('/api/contact', payload);
  }

  submitQuote(payload: {
    name: string;
    email: string;
    phone?: string;
    service_type: string;
    budget?: string;
    currency: string;
    details: string;
  }): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>('/api/quotes', payload);
  }

  // ── Chat Widget ──
  getChatStatus(): Observable<{ success: boolean; enabled: boolean; greeting: string }> {
    return this.http.post<{ success: boolean; enabled: boolean; greeting: string }>('/api/chat', {
      action: 'get_status',
    });
  }

  loadChatHistory(sessionId: string): Observable<{ success: boolean; messages: ChatMessage[] }> {
    return this.http.post<{ success: boolean; messages: ChatMessage[] }>('/api/chat', {
      action: 'load_history',
      session_id: sessionId,
    });
  }

  sendChatMessage(message: string, sessionId: string): Observable<{ success: boolean; reply?: string; message?: string; handoff?: boolean }> {
    return this.http.post<{ success: boolean; reply?: string; message?: string; handoff?: boolean }>('/api/chat', {
      action: 'send_message',
      message,
      session_id: sessionId,
    });
  }

  // ── Quotes, Recurring & Password Management ──
  convertQuoteToInvoice(id: number): Observable<{ success: boolean; invoice_number: string; message: string }> {
    return this.http.post<{ success: boolean; invoice_number: string; message: string }>(
      `/api/invoices/${id}/convert-to-invoice`,
      {}
    );
  }

  generateRecurringInvoice(id: number): Observable<{ success: boolean; id: number; invoice_number: string; message: string }> {
    return this.http.post<{ success: boolean; id: number; invoice_number: string; message: string }>(
      `/api/invoices/${id}/generate-recurring`,
      {}
    );
  }

  changePassword(current_password: string, new_password: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/auth/change-password', {
      current_password,
      new_password,
    });
  }

  adminResetPassword(userId: number, password: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`/api/admin/users/${userId}/reset-password`, {
      password,
    });
  }

  // ── UPI Validation & CRUD ──
  validateUpiId(upiId: string): Observable<{
    success: boolean;
    valid: boolean;
    registered: boolean;
    message: string;
    account?: { id: number; bank_name: string; ifsc_code: string; account_holder: string; upi_id: string };
  }> {
    const params = new HttpParams().set('upi_id', upiId);
    return this.http.get<{
      success: boolean;
      valid: boolean;
      registered: boolean;
      message: string;
      account?: { id: number; bank_name: string; ifsc_code: string; account_holder: string; upi_id: string };
    }>('/api/upi/validate', { params });
  }

  updateUpiAccount(id: number, payload: Partial<UpiAccount>): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(`/api/upi/accounts/${id}`, payload);
  }

  deleteUpiAccount(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`/api/upi/accounts/${id}`);
  }

  // ── Admin: UPI registry with balances & transaction totals (admin-only) ──
  getAdminUpiAccounts(): Observable<{ success: boolean; accounts: UpiAccount[] }> {
    return this.http.get<{ success: boolean; accounts: UpiAccount[] }>('/api/admin/upi-accounts');
  }

  getAdminTransactions(limit = 100): Observable<AdminTransactionsResult> {
    return this.http.get<AdminTransactionsResult>('/api/admin/transactions', { params: { limit } });
  }

  aiBuilder(prompt: string, target: 'website' | 'function' | 'apk'): Observable<AiBuilderResult> {
    return this.http.post<AiBuilderResult>('/api/admin/ai-builder', { prompt, target });
  }

  updateAdminGatewayConfig(payload: {
    merchant_upi_id: string;
    merchant_payee_name: string;
  }): Observable<{ success: boolean; merchant_upi_id: string; merchant_payee_name: string; message: string }> {
    return this.http.put<{ success: boolean; merchant_upi_id: string; merchant_payee_name: string; message: string }>(
      '/api/admin/gateway-config',
      payload
    );
  }

  // ── Admin Bank Account Check (IFSC + ledger balance) ──
  checkBankAccount(payload: { account_number: string; ifsc_code: string }): Observable<BankCheckResult> {
    return this.http.post<BankCheckResult>('/api/admin/check-bank-account', payload);
  }

  // ── Subscriptions & Self-Service Billing ──
  getSubscriptions(): Observable<{ success: boolean; plans: any[]; subscriptions: any[] }> {
    return this.http.get<{ success: boolean; plans: any[]; subscriptions: any[] }>('/api/subscriptions');
  }

  createSubscription(payload: {
    plan_slug: string;
    billing_cycle: 'monthly' | 'yearly';
    payment_method: 'upi_autopay' | 'paypal' | 'card';
  }): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>('/api/subscriptions', payload);
  }

  updateSubscriptionStatus(id: number, status: 'active' | 'cancelled' | 'past_due'): Observable<{ success: boolean; message: string }> {
    return this.http.patch<{ success: boolean; message: string }>(`/api/subscriptions/${id}`, { status });
  }

  // ── Developer API Keys & Webhooks ──
  getApiKeys(): Observable<{ success: boolean; keys: any[] }> {
    return this.http.get<{ success: boolean; keys: any[] }>('/api/developer/keys');
  }

  createApiKey(name: string): Observable<{ success: boolean; api_key: string; message: string }> {
    return this.http.post<{ success: boolean; api_key: string; message: string }>('/api/developer/keys', { name });
  }

  deleteApiKey(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`/api/developer/keys/${id}`);
  }

  getWebhooks(): Observable<{ success: boolean; webhooks: any[] }> {
    return this.http.get<{ success: boolean; webhooks: any[] }>('/api/developer/webhooks');
  }

  createWebhook(url: string, events: string): Observable<{ success: boolean; secret: string; message: string }> {
    return this.http.post<{ success: boolean; secret: string; message: string }>('/api/developer/webhooks', { url, events });
  }

  testWebhook(id: number): Observable<{ success: boolean; delivered: boolean; message: string }> {
    return this.http.post<{ success: boolean; delivered: boolean; message: string }>(`/api/developer/webhooks/${id}/test`, {});
  }

  deleteWebhook(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`/api/developer/webhooks/${id}`);
  }
}
