import { Injectable, signal } from '@angular/core';

export interface CurrencyOption {
  code: string;
  symbol: string;
  label: string;
  rateFromUsd: number;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: 'INR', symbol: '₹', label: '🇮🇳 INR (₹)', rateFromUsd: 83.5 },
  { code: 'USD', symbol: '$', label: '🇺🇸 USD ($)', rateFromUsd: 1 },
  { code: 'EUR', symbol: '€', label: '🇪🇺 EUR (€)', rateFromUsd: 0.92 },
  { code: 'GBP', symbol: '£', label: '🇬🇧 GBP (£)', rateFromUsd: 0.79 },
  { code: 'AUD', symbol: 'A$', label: '🇦🇺 AUD (A$)', rateFromUsd: 1.53 },
  { code: 'CAD', symbol: 'C$', label: '🇨🇦 CAD (C$)', rateFromUsd: 1.36 },
  { code: 'AED', symbol: 'AED ', label: '🇦🇪 AED', rateFromUsd: 3.67 },
  { code: 'SGD', symbol: 'S$', label: '🇸🇬 SGD (S$)', rateFromUsd: 1.34 },
  { code: 'JPY', symbol: '¥', label: '🇯🇵 JPY (¥)', rateFromUsd: 155 },
];

@Injectable({ providedIn: 'root' })
export class CurrencyService {
  readonly currencies = CURRENCIES;
  readonly selectedCode = signal<string>(localStorage.getItem('dobbhypay_currency') || 'INR');

  setCurrency(code: string): void {
    this.selectedCode.set(code);
    localStorage.setItem('dobbhypay_currency', code);
  }

  current(): CurrencyOption {
    return this.currencies.find((c) => c.code === this.selectedCode()) ?? this.currencies[0];
  }

  formatFromUsd(usdAmount: number): string {
    const cur = this.current();
    const converted = usdAmount * cur.rateFromUsd;
    const rounded = cur.code === 'JPY' || cur.code === 'INR' ? Math.round(converted) : Number(converted.toFixed(2));
    return `${cur.symbol}${rounded.toLocaleString('en-IN')}`;
  }

  formatInr(inrAmount: number): string {
    return `₹${Number(inrAmount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}
