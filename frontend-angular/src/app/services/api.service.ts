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
  status: string;
  due_date?: string;
  notes?: string;
  terms?: string;
  created_at?: string;
  items?: InvoiceItem[];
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
  getInvoices(page = 1, status?: string): Observable<{ invoices: Invoice[]; total: number; page: number; pages: number }> {
    let params = new HttpParams().set('page', page);
    if (status) params = params.set('status', status);
    return this.http.get<{ invoices: Invoice[]; total: number; page: number; pages: number }>('/api/invoices', {
      params,
    });
  }

  getInvoice(id: number): Observable<Invoice> {
    return this.http.get<Invoice>(`/api/invoices/${id}`);
  }

  createInvoice(payload: Record<string, unknown>): Observable<{ id: number; invoice_number?: string }> {
    return this.http.post<{ id: number; invoice_number?: string }>('/api/invoices', payload);
  }

  updateInvoice(id: number, payload: Record<string, unknown>): Observable<unknown> {
    return this.http.put(`/api/invoices/${id}`, payload);
  }

  deleteInvoice(id: number): Observable<unknown> {
    return this.http.delete(`/api/invoices/${id}`);
  }

  sendInvoice(invoiceId: number): Observable<unknown> {
    return this.http.post(`/api/invoices/${invoiceId}/send`, {});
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
  }): Observable<{ success: boolean; message: string; txn_ref?: string; new_balance?: number }> {
    return this.http.post<{ success: boolean; message: string; txn_ref?: string; new_balance?: number }>(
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

  loadChatHistory(): Observable<{ success: boolean; messages: ChatMessage[] }> {
    return this.http.post<{ success: boolean; messages: ChatMessage[] }>('/api/chat', {
      action: 'load_history',
    });
  }

  sendChatMessage(message: string): Observable<{ success: boolean; reply?: string; message?: string }> {
    return this.http.post<{ success: boolean; reply?: string; message?: string }>('/api/chat', {
      action: 'send_message',
      message,
    });
  }
}
