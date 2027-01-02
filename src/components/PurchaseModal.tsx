import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import type { ResourceItem } from '../types/library';
import { calculatePurchasePricing, formatCurrency } from '../utils/receiptLogic';

export interface CheckoutSubmission {
  resource: ResourceItem;
  quantity: number;
  discountCode: string;
  customerName: string;
  customerEmail: string;
  paymentMethodBrand: string;
  last4: string;
  paymentOutcome: 'succeeded' | 'failed' | 'cancelled';
  idempotencyKey: string;
}

interface PurchaseModalProps {
  resource: ResourceItem | null;
  defaultName: string;
  defaultEmail: string;
  onClose: () => void;
  onConfirm: (payload: CheckoutSubmission) => Promise<void> | void;
}

export function PurchaseModal({
  resource,
  defaultName,
  defaultEmail,
  onClose,
  onConfirm,
}: PurchaseModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [discountCode, setDiscountCode] = useState('');
  const [customerName, setCustomerName] = useState(defaultName);
  const [customerEmail, setCustomerEmail] = useState(defaultEmail);
  const [brand, setBrand] = useState('Visa');
  const [last4, setLast4] = useState('4242');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  useEffect(() => {
    if (!resource) return;
    setQuantity(1);
    setDiscountCode('');
    setCustomerName(defaultName);
    setCustomerEmail(defaultEmail);
    setBrand('Visa');
    setLast4('4242');
    setError(null);
    setIdempotencyKey(
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    );
  }, [resource, defaultName, defaultEmail]);

  useEffect(() => {
    if (!resource) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resource, onClose]);

  const unitPrice = resource?.price && resource.price > 0 ? resource.price : 29;
  const currency = resource?.currency || 'USD';
  const pricing = calculatePurchasePricing(unitPrice, quantity, discountCode, 0.08, 0);

  const submit = async (outcome: 'succeeded' | 'failed' | 'cancelled') => {
    if (!resource) return;
    if (outcome === 'cancelled') {
      setBusy(true);
      try {
        await onConfirm({
          resource,
          quantity,
          discountCode,
          customerName: customerName.trim() || 'Workspace Owner',
          customerEmail: customerEmail.trim(),
          paymentMethodBrand: brand,
          last4,
          paymentOutcome: 'cancelled',
          idempotencyKey,
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (outcome === 'succeeded' && !customerName.trim()) {
      setError('Enter a customer name for the receipt.');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      await onConfirm({
        resource,
        quantity,
        discountCode,
        customerName: customerName.trim() || 'Workspace Owner',
        customerEmail: customerEmail.trim(),
        paymentMethodBrand: brand,
        last4,
        paymentOutcome: outcome,
        idempotencyKey,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13px] text-white placeholder-white/40 focus:border-[#FF168B]/60 focus:outline-none';

  return (
    <AnimatePresence>
      {resource && (
        <motion.div
          key="purchase-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-white/[0.18] bg-[#000000] shadow-2xl"
          >
        <div className="flex items-center justify-between border-b border-white/[0.14] px-5 py-4">
          <div>
            <h2 id="purchase-modal-title" className="text-[15.5px] font-semibold text-white">
              Purchase Premium Resource
            </h2>
            <p className="mt-0.5 text-[12px] text-white/60">{resource.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-start gap-2 rounded-xl border border-white/[0.18] bg-[#000000] px-3.5 py-2.5 text-[12px] text-white/75">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8A00]" />
            <span>
              Sandbox checkout confirmation — no full card numbers or CVV are requested or stored.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-[12px] text-white/75">
              <span>Customer Name</span>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your name"
                className={inputCls}
              />
            </label>
            <label className="space-y-1 text-[12px] text-white/75">
              <span>Receipt Email</span>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@organization.com"
                className={inputCls}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-[12px] text-white/75">
              <span>Quantity / Seats</span>
              <input
                type="number"
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className={inputCls}
              />
            </label>
            <label className="space-y-1 text-[12px] text-white/75">
              <span>Discount Code</span>
              <input
                type="text"
                value={discountCode}
                onChange={(e) => setDiscountCode(e.target.value)}
                placeholder="Optional (INTEC10)"
                className={inputCls}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-[12px] text-white/75">
              <span>Payment Method</span>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className={inputCls}
              >
                <option value="Visa">Visa</option>
                <option value="Mastercard">Mastercard</option>
                <option value="Amex">Amex</option>
                <option value="Corporate Invoice">Corporate Invoice</option>
              </select>
            </label>
            <label className="space-y-1 text-[12px] text-white/75">
              <span>Masked Last 4 Digits</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4242"
                className={inputCls}
              />
            </label>
          </div>

          {/* Summary */}
          <div className="space-y-1.5 rounded-xl border border-white/[0.18] bg-[#000000] p-3.5 text-[12.5px]">
            <div className="flex justify-between text-white/75">
              <span>
                {formatCurrency(unitPrice, currency)} × {quantity}
              </span>
              <span className="font-mono text-white/90 tabular-nums">
                {formatCurrency(pricing.originalPrice, currency)}
              </span>
            </div>
            {pricing.discountAmount > 0 && (
              <div className="flex justify-between text-[#79D900]">
                <span>Discount ({discountCode.trim().toUpperCase()})</span>
                <span className="font-mono tabular-nums">
                  -{formatCurrency(pricing.discountAmount, currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-white/75">
              <span>Estimated Tax (8%)</span>
              <span className="font-mono text-white/90 tabular-nums">
                {formatCurrency(pricing.taxAmount, currency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-white/[0.14] pt-2 text-[14px] font-semibold text-white">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(pricing.totalPaid, currency)}
              </span>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-[#E50045]/30 bg-[#E50045]/10 px-3 py-2 text-[12px] text-[#E50045]">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => submit('succeeded')}
              className="btn-intec inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-[13px] font-medium text-white disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {busy
                  ? 'Confirming…'
                  : `Confirm Payment · ${formatCurrency(pricing.totalPaid, currency)}`}
              </span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => submit('failed')}
                className="h-8 rounded-lg border border-white/[0.18] bg-transparent text-[12px] text-white/75 hover:border-[#E50045]/40 hover:text-[#E50045]"
              >
                Simulate Failed
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => submit('cancelled')}
                className="h-8 rounded-lg border border-white/[0.18] bg-transparent text-[12px] text-white/75 hover:text-white"
              >
                Cancel Checkout
              </button>
            </div>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
