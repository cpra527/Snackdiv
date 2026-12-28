import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import type { ReceiptRecord } from '../types/library';
import {
  formatCurrency,
  formatMaskedPayment,
  formatReceiptTimestamp,
} from '../utils/receiptLogic';
import { downloadReceiptPdf } from '../utils/receiptPdf';
import {
  ReceiptBarcode,
  ReceiptPrinter,
  type ReceiptPrinterHandle,
} from './ReceiptPrinter';

interface ReceiptModalProps {
  receipt: ReceiptRecord | null;
  onClose: () => void;
  onRequestRefund?: (receiptId: string, reason: string) => Promise<void> | void;
  onNotify?: (message: string) => void;
}

export function ReceiptModal({
  receipt,
  onClose,
  onRequestRefund,
  onNotify,
}: ReceiptModalProps) {
  const printerRef = useRef<ReceiptPrinterHandle>(null);
  const [viewMode, setViewMode] = useState<'receipt' | 'details'>('receipt');
  const [copied, setCopied] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);

  useEffect(() => {
    setViewMode('receipt');
    setRefundOpen(false);
    setRefundReason('');
  }, [receipt?.id]);

  useEffect(() => {
    if (!receipt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt, onClose]);

  const handleCopyNumber = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.receiptNumber);
      setCopied(true);
      onNotify?.(`Copied ${receipt.receiptNumber}`);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify?.('Clipboard unavailable');
    }
  };

  const handlePrint = () => {
    setViewMode('receipt');
    window.setTimeout(() => window.print(), 80);
  };

  const handleDownloadPdf = () => {
    if (!receipt) return;
    downloadReceiptPdf(receipt);
    onNotify?.(`Downloaded ${receipt.receiptNumber}.pdf`);
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receipt || !onRequestRefund || refundBusy) return;
    setRefundBusy(true);
    try {
      await onRequestRefund(receipt.id, refundReason.trim() || 'Requested by workspace owner');
      setRefundOpen(false);
      setRefundReason('');
    } finally {
      setRefundBusy(false);
    }
  };

  const receiptRow = (label: string, value: string, strong = false) => (
    <div className="flex items-start justify-between gap-3 py-[2px]">
      <span className="shrink-0 text-[#66625B]">{label}</span>
      <span
        className={`text-right break-all ${
          strong ? 'font-bold text-[#141418]' : 'text-[#242429]'
        }`}
      >
        {value}
      </span>
    </div>
  );

  const divider = (
    <div className="my-2 border-t border-dashed border-[#B7B1A5]" aria-hidden="true" />
  );

  return (
    <AnimatePresence>
      {receipt && (
        <motion.div
          key="receipt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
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
            className="relative flex max-h-[94vh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-[#24242E] bg-[#09090B] shadow-2xl"
          >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#1C1C24] px-5 py-3">
          <div className="min-w-0">
            <h2
              id="receipt-modal-title"
              className="truncate text-[15px] font-semibold text-white"
            >
              {receipt.isPaymentReceipt ? 'Transaction Receipt' : 'Download Receipt'}
            </h2>
            <p className="mt-0.5 truncate font-mono text-[11.5px] text-[#8E8E9A]">
              {receipt.receiptNumber} ·{' '}
              <span className={receipt.status === 'refunded' ? 'text-amber-300' : 'text-emerald-400'}>
                {receipt.status.toUpperCase()}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#24242E] bg-[#000000] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('receipt')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  viewMode === 'receipt'
                    ? 'bg-[#22222C] text-white'
                    : 'text-[#848491] hover:text-zinc-200'
                }`}
              >
                <Eye className="h-3 w-3" />
                <span>View Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('details')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  viewMode === 'details'
                    ? 'bg-[#22222C] text-white'
                    : 'text-[#848491] hover:text-zinc-200'
                }`}
              >
                <FileText className="h-3 w-3" />
                <span>Transaction Details</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt modal"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7D7D8A] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto bg-[#000000] px-5 py-4">
          {viewMode === 'receipt' ? (
            <ReceiptPrinter
              ref={printerRef}
              width={308}
              speed={1.15}
              curl={0.45}
              tearable
              autoplay={false}
              theme="dark"
              paperColor="#F7F3EA"
              inkColor="#1F1F24"
              printerColor="#1A1A20"
            >
              {/* Brand Header */}
              <div className="text-center">
                <div className="text-[14px] font-bold tracking-[0.06em] text-[#141418]">
                  SNACKDIV UI LIBRARY
                </div>
                <div className="mt-0.5 text-[9.5px] tracking-[0.04em] text-[#6A665F]">
                  INTEC · Industrial Innovation &amp; Technology
                </div>
                <div className="mt-1.5 inline-block border border-[#2C2C32] px-2.5 py-0.5 text-[9px] font-bold leading-[1.35] tracking-[0.07em] uppercase text-[#1B1B1F]">
                  {receipt.isPaymentReceipt ? (
                    receipt.status === 'refunded' ? (
                      'Purchase Receipt · Refunded'
                    ) : (
                      'Payment Receipt'
                    )
                  ) : (
                    <>
                      <div>Download Receipt</div>
                      <div className="font-semibold text-[#4A4640]">Not a Payment Receipt</div>
                    </>
                  )}
                </div>
              </div>

              {divider}

              {receiptRow('RECEIPT', receipt.receiptNumber, true)}
              {receiptRow(receipt.isPaymentReceipt ? 'TXN ID' : 'DL REF', receipt.transactionId)}
              {receiptRow('DATE', formatReceiptTimestamp(receipt.issuedAt))}
              {receiptRow('STATUS', receipt.status.toUpperCase(), true)}

              {divider}

              {receiptRow('RESOURCE', receipt.resourceName, true)}
              {receiptRow(
                'CATEGORY',
                receipt.resourceCategory.charAt(0).toUpperCase() + receipt.resourceCategory.slice(1)
              )}
              {receiptRow('VERSION', receipt.resourceVersion)}
              {receiptRow('LICENSE', receipt.resourceLicense)}

              {(receipt.customerName || receipt.customerEmail) && (
                <>
                  {receiptRow('CUSTOMER', receipt.customerName || receipt.customerEmail)}
                  {receipt.customerName && receipt.customerEmail
                    ? receiptRow('EMAIL', receipt.customerEmail)
                    : null}
                </>
              )}

              {divider}

              {receipt.isPaymentReceipt ? (
                <>
                  {receiptRow('QTY', String(receipt.quantity))}
                  {receiptRow('PRICE', formatCurrency(receipt.originalPrice, receipt.currency))}
                  {receipt.discountAmount > 0 &&
                    receiptRow(
                      receipt.discountCode ? `DISC (${receipt.discountCode})` : 'DISCOUNT',
                      `-${formatCurrency(receipt.discountAmount, receipt.currency)}`
                    )}
                  {receiptRow('TAX', formatCurrency(receipt.taxAmount, receipt.currency))}
                  {receipt.feeAmount > 0 &&
                    receiptRow('FEES', formatCurrency(receipt.feeAmount, receipt.currency))}
                  {divider}
                  <div className="flex items-baseline justify-between text-[13px] font-bold text-[#111114]">
                    <span>TOTAL PAID</span>
                    <span>{formatCurrency(receipt.totalPaid, receipt.currency)}</span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-[10.5px]">
                    {receiptRow('CURRENCY', receipt.currency)}
                    {receiptRow(
                      'PAYMENT',
                      formatMaskedPayment(receipt.paymentMethodBrand, receipt.paymentLast4)
                    )}
                    {receiptRow('PAY STATUS', (receipt.paymentStatus ?? 'succeeded').toUpperCase())}
                  </div>
                  {receipt.status === 'refunded' && (
                    <>
                      {divider}
                      {receiptRow('REFUND REF', receipt.refundReference ?? 'N/A', true)}
                      {receiptRow(
                        'REFUNDED',
                        formatCurrency(receipt.refundAmount ?? receipt.totalPaid, receipt.currency),
                        true
                      )}
                      {receipt.refundedAt &&
                        receiptRow('REFUNDED ON', formatReceiptTimestamp(receipt.refundedAt))}
                      {receipt.refundReason && receiptRow('REASON', receipt.refundReason)}
                    </>
                  )}
                </>
              ) : (
                <>
                  {receiptRow('TYPE', 'Free Download')}
                  {receiptRow('DOWNLOAD', 'COMPLETED', true)}
                  {receiptRow('AMOUNT DUE', formatCurrency(0, receipt.currency), true)}
                </>
              )}

              {divider}

              <div className="text-center text-[10px] leading-snug text-[#5A564F]">
                {receipt.isPaymentReceipt
                  ? 'Verified payment record. Keep this receipt for accounting and license proof.'
                  : 'Thank you for using Snackdiv UI Library. No payment was charged for this download.'}
              </div>

              <div className="mt-2">
                <ReceiptBarcode code={receipt.receiptNumber} />
              </div>
            </ReceiptPrinter>
          ) : (
            <div className="mx-auto max-w-[540px] space-y-4">
              <div className="flex items-center gap-2 rounded-xl border border-[#1E2B24] bg-[#0B120E] px-4 py-3 text-[12.5px] text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  {receipt.verifiedByServer
                    ? 'Verified and recorded with a unique identifier and masked payment metadata.'
                    : 'Stored locally with a unique receipt identifier.'}
                </span>
              </div>

              <dl className="divide-y divide-white/[0.12] rounded-xl border border-white/[0.18] bg-[#000000] px-4 text-[13px]">
                {[
                  ['Receipt Number', receipt.receiptNumber],
                  ['Receipt Type', receipt.isPaymentReceipt ? 'Premium Purchase Receipt' : 'Download Receipt (Not a Payment Receipt)'],
                  [receipt.isPaymentReceipt ? 'Transaction ID' : 'Download Reference', receipt.transactionId],
                  ['Issued At', formatReceiptTimestamp(receipt.issuedAt)],
                  ['Status', receipt.status.toUpperCase()],
                  ['Resource', `${receipt.resourceName} (${receipt.resourceVersion})`],
                  [
                    'Category',
                    receipt.resourceCategory.charAt(0).toUpperCase() + receipt.resourceCategory.slice(1),
                  ],
                  ['License', receipt.resourceLicense],
                  ['Customer', receipt.customerName || 'Workspace Owner'],
                  ['Email', receipt.customerEmail || 'Not provided'],
                  ...(receipt.isPaymentReceipt
                    ? [
                        ['Quantity', String(receipt.quantity)],
                        ['Subtotal', formatCurrency(receipt.originalPrice, receipt.currency)],
                        ['Discount', formatCurrency(receipt.discountAmount, receipt.currency)],
                        ['Tax', formatCurrency(receipt.taxAmount, receipt.currency)],
                        ['Fees', formatCurrency(receipt.feeAmount, receipt.currency)],
                        ['Final Paid', formatCurrency(receipt.totalPaid, receipt.currency)],
                        ['Currency', receipt.currency],
                        ['Payment Method', formatMaskedPayment(receipt.paymentMethodBrand, receipt.paymentLast4)],
                        ['Payment Status', (receipt.paymentStatus ?? 'succeeded').toUpperCase()],
                      ]
                    : [['Charge', '$0.00 (Free Download)']]),
                  ...(receipt.status === 'refunded'
                    ? [
                        ['Refund Reference', receipt.refundReference ?? 'N/A'],
                        ['Refund Amount', formatCurrency(receipt.refundAmount ?? receipt.totalPaid, receipt.currency)],
                        ['Refund Date', receipt.refundedAt ? formatReceiptTimestamp(receipt.refundedAt) : 'N/A'],
                        ['Refund Reason', receipt.refundReason ?? 'Workspace refund'],
                      ]
                    : []),
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-white/60">{k}</dt>
                    <dd className="text-right font-mono text-[12px] text-white/95">{v}</dd>
                  </div>
                ))}
              </dl>

              {receipt.isPaymentReceipt && receipt.status === 'completed' && onRequestRefund && (
                <div className="rounded-xl border border-white/[0.18] bg-[#000000] p-4">
                  {!refundOpen ? (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[13px] font-medium text-white">Refund Transaction</div>
                        <div className="text-[12px] text-white/60">
                          Updates status to refunded while preserving full historical records.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRefundOpen(true)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[12px] font-medium text-amber-300 hover:bg-amber-500/20"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        <span>Issue Refund</span>
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleConfirmRefund} className="space-y-3">
                      <label className="block text-[12px] font-medium text-white/90">
                        Refund reason
                        <input
                          type="text"
                          value={refundReason}
                          onChange={(e) => setRefundReason(e.target.value)}
                          placeholder="e.g. Duplicate order or license change"
                          className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13px] text-white placeholder-white/40 focus:border-amber-500/50 focus:outline-none"
                        />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRefundOpen(false)}
                          className="rounded-lg border border-white/[0.18] px-3 py-1.5 text-[12px] text-white/75"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={refundBusy}
                          className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-[12px] font-medium text-black hover:bg-amber-400 disabled:opacity-60"
                        >
                          {refundBusy ? 'Processing…' : 'Confirm Refund'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.14] bg-[#000000] px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'receipt' && (
              <>
                <button
                  type="button"
                  onClick={() => printerRef.current?.print()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[12px] font-medium text-white/90 hover:border-white/[0.36] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reprint</span>
                </button>
                <button
                  type="button"
                  onClick={() => printerRef.current?.tear()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[12px] font-medium text-white/90 hover:border-white/[0.36] hover:text-white"
                >
                  <Scissors className="h-3.5 w-3.5" />
                  <span>Tear Off</span>
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyNumber}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[12px] font-medium text-white/90 hover:border-white/[0.36] hover:text-white"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Number'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[12px] font-medium text-white/90 hover:border-white/[0.36] hover:text-white"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="btn-intec inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-medium text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
