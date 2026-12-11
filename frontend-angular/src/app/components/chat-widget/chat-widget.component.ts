import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, ChatMessage } from '../../services/api.service';

@Component({
  selector: 'app-chat-widget',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    @if (enabled()) {
      <div class="chat-launcher">
        @if (open()) {
          <div class="chat-window">
            <div class="chat-header">
              <div class="chat-title">
                <span class="chat-avatar">⚡</span>
                <div>
                  <strong>DobbyPay Support</strong>
                  <small>Online • Instant Replies</small>
                </div>
              </div>
              <button type="button" class="chat-close" (click)="open.set(false)" aria-label="Close chat">
                <i class="fas fa-times"></i>
              </button>
            </div>

            <div class="chat-body">
              @for (m of messages(); track $index) {
                <div class="chat-msg" [class.user]="m.sender === 'customer'" [class.bot]="m.sender !== 'customer'">
                  <div class="bubble">{{ m.message }}</div>
                </div>
              }
              @if (sending()) {
                <div class="chat-msg bot">
                  <div class="bubble typing">Typing...</div>
                </div>
              }
              @if (showHandoff()) {
                <a routerLink="/contact" class="handoff-link" (click)="open.set(false)">
                  <i class="fas fa-headset"></i> Talk to Human Support →
                </a>
              }
            </div>

            <form class="chat-input-bar" (ngSubmit)="send()">
              <input
                type="text"
                name="chatInput"
                [(ngModel)]="draft"
                placeholder="Ask about billing, UPI, pricing..."
                autocomplete="off"
              />
              <button type="submit" [disabled]="sending() || !draft.trim()" aria-label="Send message">
                <i class="fas fa-paper-plane"></i>
              </button>
            </form>
          </div>
        }

        <button type="button" class="chat-fab" (click)="toggle()" [attr.aria-label]="open() ? 'Close support chat' : 'Open support chat'">
          @if (!open()) {
            <svg class="chat-bolt" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
              <defs>
                <linearGradient id="chatBoltGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#FFC15E" />
                  <stop offset="50%" stop-color="#FF6B00" />
                  <stop offset="100%" stop-color="#E63E00" />
                </linearGradient>
              </defs>
              <path
                d="M13 2L4.5 13.5H11L9.8 22L19.5 10.5H13L13 2Z"
                fill="url(#chatBoltGrad)"
              />
            </svg>
          } @else {
            <i class="fas fa-times"></i>
          }
        </button>
      </div>
    }
  `,
  styles: [`
    .chat-launcher {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
    }
    .chat-fab {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #0e0e0e;
      color: #FF6B00;
      border: 1.5px solid rgba(255, 107, 0, 0.55);
      font-size: 22px;
      cursor: pointer;
      box-shadow: 0 10px 30px rgba(255, 107, 0, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
    }
    .chat-fab:hover {
      transform: scale(1.06);
      border-color: #FF6B00;
      box-shadow: 0 12px 34px rgba(255, 107, 0, 0.55);
    }
    .chat-bolt {
      display: block;
      filter: drop-shadow(0 0 6px rgba(255, 107, 0, 0.45));
    }
    .chat-window {
      width: 340px;
      max-width: calc(100vw - 32px);
      height: 440px;
      background: #111;
      border: 1px solid #2a2a2a;
      border-radius: 18px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.7);
    }
    .chat-header {
      background: linear-gradient(135deg, #FF6B00, #CC5500);
      color: #fff;
      padding: 14px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .chat-title { display: flex; align-items: center; gap: 10px; }
    .chat-avatar {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .chat-title strong { display: block; font-size: 14px; }
    .chat-title small { font-size: 11px; opacity: 0.9; }
    .chat-close { background: none; border: none; color: #fff; cursor: pointer; font-size: 16px; }
    .chat-body {
      flex: 1;
      padding: 14px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: #0a0a0a;
    }
    .chat-msg { display: flex; }
    .chat-msg.user { justify-content: flex-end; }
    .chat-msg.bot { justify-content: flex-start; }
    .bubble {
      max-width: 82%;
      padding: 10px 14px;
      border-radius: 14px;
      font-size: 13px;
      line-height: 1.45;
      white-space: pre-wrap;
    }
    .chat-msg.user .bubble {
      background: #FF6B00;
      color: #000;
      font-weight: 600;
      border-bottom-right-radius: 4px;
    }
    .chat-msg.bot .bubble {
      background: #1b1b1b;
      color: #eaeaea;
      border: 1px solid #2a2a2a;
      border-bottom-left-radius: 4px;
    }
    .handoff-link {
      align-self: flex-start;
      background: rgba(255, 107, 0, 0.15);
      border: 1px solid rgba(255, 107, 0, 0.4);
      color: #FF6B00;
      padding: 8px 12px;
      border-radius: 10px;
      font-size: 12px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .chat-input-bar {
      display: flex;
      gap: 8px;
      padding: 10px;
      background: #111;
      border-top: 1px solid #222;
    }
    .chat-input-bar input {
      flex: 1;
      background: #1a1a1a;
      border: 1px solid #2a2a2a;
      border-radius: 10px;
      padding: 10px 12px;
      color: #fff;
      font-size: 13px;
      font-family: inherit;
    }
    .chat-input-bar input:focus { outline: none; border-color: #FF6B00; }
    .chat-input-bar button {
      width: 40px;
      border-radius: 10px;
      border: none;
      background: #FF6B00;
      color: #000;
      cursor: pointer;
      font-size: 14px;
    }
    .chat-input-bar button:disabled { opacity: 0.5; cursor: not-allowed; }
  `],
})
export class ChatWidgetComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly sessionId = this.getOrCreateSessionId();

  readonly enabled = signal(true);
  readonly open = signal(false);
  readonly sending = signal(false);
  readonly showHandoff = signal(false);
  readonly messages = signal<ChatMessage[]>([
    { sender: 'bot', message: 'Hi there! I am the DobbyPay Support Bot. How can I help you today?' },
  ]);

  draft = '';
  private historyLoaded = false;

  ngOnInit(): void {
    this.api.getChatStatus().subscribe({
      next: (res) => {
        if (res?.success) {
          this.enabled.set(res.enabled);
          if (res.greeting) {
            this.messages.set([{ sender: 'bot', message: res.greeting }]);
          }
        }
      },
      error: () => {},
    });
  }

  toggle(): void {
    const nextState = !this.open();
    this.open.set(nextState);
    if (nextState && !this.historyLoaded) {
      this.historyLoaded = true;
      this.api.loadChatHistory(this.sessionId).subscribe({
        next: (res) => {
          if (res?.success && Array.isArray(res.messages) && res.messages.length > 0) {
            this.messages.set(res.messages);
          }
        },
        error: () => {},
      });
    }
  }

  send(): void {
    const text = this.draft.trim();
    if (!text || this.sending()) return;

    this.messages.update((list) => [...list, { sender: 'customer', message: text }]);
    this.draft = '';
    this.sending.set(true);

    this.api.sendChatMessage(text, this.sessionId).subscribe({
      next: (res) => {
        const reply = res?.reply || res?.message || this.getLocalReply(text);
        if (res?.handoff) this.showHandoff.set(true);
        this.messages.update((list) => [...list, { sender: 'bot', message: reply }]);
        this.sending.set(false);
      },
      error: () => {
        this.messages.update((list) => [
          ...list,
          { sender: 'bot', message: this.getLocalReply(text) },
        ]);
        this.sending.set(false);
      },
    });
  }

  private getOrCreateSessionId(): string {
    const key = 'dobbhypay_chat_session';
    let id = localStorage.getItem(key);
    if (!id) {
      id = 'sess_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(key, id);
    }
    return id;
  }

  private getLocalReply(msg: string): string {
    const m = msg.toLowerCase().trim();
    const rules: Array<{ kw: string[]; reply: string; handoff?: boolean }> = [
      {
        kw: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'howdy', 'hola'],
        reply:
          "Hi there! Great to hear from you. I'm the DobbyPay Support Bot. Ask me anything about invoices, UPI payments, pricing, or your account!",
      },
      {
        kw: ['price', 'pricing', 'cost', 'plan', 'plans', 'how much', 'subscription'],
        reply:
          'Our plans:\n- Starter: $19/month (up to 50 invoices)\n- Growth: $49/month (unlimited invoices & own UPI portal)\n- Enterprise: $129/month (custom API & dedicated SLA)\n\nSwitch to Annual billing to save 20%!',
      },
      {
        kw: ['upi', 'qr', 'gpay', 'phonepe', 'paytm', 'transfer', 'bank'],
        reply:
          'With DobbyPay UPI (/upi-pay), you can link bank accounts, set a 4-digit UPI PIN, send instant account-to-account transfers, and accept GPay/PhonePe/Paytm via QR Checkout (/upi-checkout).',
      },
      {
        kw: ['invoice', 'invoices', 'bill', 'billing', 'gst', 'pdf', 'csv'],
        reply:
          'You can create multi-currency GST invoices from your Dashboard (/dashboard), export to CSV, send reminders, or save any invoice as PDF.',
      },
      {
        kw: ['offer', 'offers', 'discount', 'coupon', 'promo', 'launch50'],
        reply: 'Use promo code LAUNCH50 for 50% OFF! You can test any coupon code in the Offers section on the home page.',
      },
      {
        kw: ['human', 'agent', 'support', 'contact', 'email'],
        reply: 'You can reach our human support team via the Contact Us page (/contact) or email support@dobbhypay.com.',
        handoff: true,
      },
    ];

    for (const rule of rules) {
      if (rule.kw.some((k) => m.includes(k))) {
        if (rule.handoff) this.showHandoff.set(true);
        return rule.reply;
      }
    }

    return 'I can help with invoices, UPI payments, CSV exports, pricing plans, and promo codes (LAUNCH50). What would you like to know?';
  }
}
