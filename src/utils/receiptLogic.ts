import type {
  ReceiptFilterTab,
  ReceiptKind,
  ReceiptRecord,
} from '../types/library';

export interface PurchasePricingResult {
  originalPrice: number;
  discountAmount: number;
  taxAmount: number;
  feeAmount: number;
  totalPaid: number;
}

const KNOWN_DISCOUNT_RATES: Record<string, number> = {
  INTEC10: 0.1,
  PENDIV20: 0.2,
  SNACKDIV20: 0.2,
};

/**
 * Computes deterministic, non-negative server-style pricing totals for a purchase.
 */
export function calculatePurchasePricing(
  unitPrice: number,
  quantity: number,
  discountCode?: string,
  taxRate = 0.08,
  feeFlat = 0
): PurchasePricingResult {
  const safePrice = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0;
  const safeQty = Math.max(1, Math.min(100, Math.floor(quantity || 1)));
  const originalPrice = roundMoney(safePrice * safeQty);

  const normalizedCode = discountCode?.trim().toUpperCase() ?? '';
  const rate = KNOWN_DISCOUNT_RATES[normalizedCode] ?? 0;
  const discountAmount = roundMoney(originalPrice * rate);

  const taxable = Math.max(0, originalPrice - discountAmount);
  const taxAmount = roundMoney(taxable * Math.max(0, taxRate));
  const feeAmount = roundMoney(Math.max(0, feeFlat));
  const totalPaid = roundMoney(taxable + taxAmount + feeAmount);

  return {
    originalPrice,
    discountAmount,
    taxAmount,
    feeAmount,
    totalPaid,
  };
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function formatReceiptTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

/**
 * Formats a masked payment method string strictly using brand + last 4 digits.
 * Never allows raw PANs or strings longer than 4 digits through.
 */
export function formatMaskedPayment(brand?: string, last4?: string): string {
  const safeBrand = (brand ?? 'Card').trim().slice(0, 24) || 'Card';
  const digitsOnly = (last4 ?? '').replace(/\D/g, '').slice(-4);
  if (digitsOnly.length < 4) return `${safeBrand} ••••`;
  return `${safeBrand} •••• ${digitsOnly}`;
}

/**
 * Generates deterministic receipt numbers shaped like SDV-DL-20261227-A1B2C3.
 */
export function generateReceiptNumber(kind: ReceiptKind, suffixHex: string, now = new Date()): string {
  const y = now.getUTCFullYear().toString();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const prefix = kind === 'purchase' ? 'TX' : 'DL';
  const cleanSuffix = suffixHex.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6).padEnd(6, '0');
  return `SDV-${prefix}-${y}${m}${d}-${cleanSuffix}`;
}

/**
 * Rejects receipt creation for any payment status other than confirmed success.
 */
export function isEligibleForPurchaseReceipt(paymentStatus: string | undefined): boolean {
  return paymentStatus === 'succeeded';
}

/**
 * Filters receipts by tab (all / downloads / purchases / refunds) and search query.
 */
export function filterReceipts(
  receipts: ReceiptRecord[],
  tab: ReceiptFilterTab,
  query: string
): ReceiptRecord[] {
  const q = query.trim().toLowerCase();
  return receipts
    .filter((r) => {
      if (tab === 'downloads' && r.kind !== 'download') return false;
      if (tab === 'purchases' && r.kind !== 'purchase') return false;
      if (tab === 'refunds' && r.status !== 'refunded') return false;
      if (!q) return true;
      const haystack = [
        r.receiptNumber,
        r.transactionId,
        r.resourceName,
        r.resourceCategory,
        r.resourceLicense,
        r.customerName,
        r.customerEmail,
        r.status,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
}

/**
 * Safely sanitizes card input so full card numbers or CVV can never be persisted.
 */
export function extractLastFourDigits(raw: string | undefined): string {
  if (!raw) return '0000';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0) return '0000';
  return digits.slice(-4).padStart(4, '0');
}
