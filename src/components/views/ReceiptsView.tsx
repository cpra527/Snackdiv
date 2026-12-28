import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  Receipt,
  Search,
} from 'lucide-react';
import type { ReceiptFilterTab, ReceiptRecord } from '../../types/library';
import {
  filterReceipts,
  formatCurrency,
  formatMaskedPayment,
  formatReceiptTimestamp,
} from '../../utils/receiptLogic';
import { downloadReceiptPdf } from '../../utils/receiptPdf';

interface ReceiptsViewProps {
  receipts: ReceiptRecord[];
  onViewReceipt: (receipt: ReceiptRecord) => void;
  onCopyText: (text: string, label: string) => void;
}

export function ReceiptsView({
  receipts,
  onViewReceipt,
  onCopyText,
}: ReceiptsViewProps) {
  const [tab, setTab] = useState<ReceiptFilterTab>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(
    () => ({
      all: receipts.length,
      downloads: receipts.filter((r) => r.kind === 'download').length,
      purchases: receipts.filter((r) => r.kind === 'purchase').length,
      refunds: receipts.filter((r) => r.status === 'refunded').length,
    }),
    [receipts]
  );

  const visible = useMemo(
    () => filterReceipts(receipts, tab, query),
    [receipts, tab, query]
  );

  const tabs: { id: ReceiptFilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All Receipts', count: counts.all },
    { id: 'downloads', label: 'Downloads', count: counts.downloads },
    { id: 'purchases', label: 'Purchases', count: counts.purchases },
    { id: 'refunds', label: 'Refunds', count: counts.refunds },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
            Receipts &amp; Transactions
          </h1>
          <p className="mt-1 text-[13.5px] text-white/60">
            Verified records for free resource downloads, Premium purchases, and refunds.
          </p>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Receipts', value: counts.all },
          { label: 'Downloads', value: counts.downloads },
          { label: 'Purchases', value: counts.purchases },
          { label: 'Refunds', value: counts.refunds },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[14px] border border-white/[0.14] bg-[#000000] p-4"
          >
            <div className="text-[12px] text-white/60">{kpi.label}</div>
            <div className="mt-1.5 text-[26px] font-semibold leading-none text-white tabular-nums">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Receipt categories"
          className="inline-flex flex-wrap rounded-xl border border-white/[0.18] bg-[#000000] p-1"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-white/[0.09] text-white'
                  : 'text-white/60 hover:text-white/90'
              }`}
            >
              <span>{t.label}</span>
              <span className="font-mono text-[11px] text-white/60 tabular-nums">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search receipt #, resource, ID…"
            aria-label="Search receipts"
            className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] pl-8.5 pr-3 text-[12.5px] text-white placeholder-white/40 focus:border-[#3462FF]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.18] bg-[#000000] px-6 py-12 text-center">
          <Receipt className="h-6 w-6 text-white/45" strokeWidth={1.5} />
          <h2 className="mt-3 text-[14.5px] font-medium text-white/90">
            No matching receipts
          </h2>
          <p className="mt-1 text-[12.5px] text-white/60">
            Try switching filter tabs or clearing your search query.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.14] bg-[#000000]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.14] text-[12px] text-white/60">
                <th className="px-4 py-3 font-medium">Receipt</th>
                <th className="px-3 py-3 font-medium">Resource</th>
                <th className="px-3 py-3 text-right font-medium">Amount</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.12]">
              {visible.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-white/[0.025]">
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono text-[12px] font-medium whitespace-nowrap text-white">
                      {r.receiptNumber}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] whitespace-nowrap text-white/45">
                      {r.transactionId} · {formatReceiptTimestamp(r.issuedAt)}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 align-top">
                    <div className="font-medium text-white/95">{r.resourceName}</div>
                    <div className="mt-0.5 text-[11.5px] text-white/60">
                      <span className="capitalize">{r.resourceCategory}</span> · {r.resourceVersion} · {r.resourceLicense}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right align-top whitespace-nowrap">
                    <div className="font-mono text-[12.5px] font-medium text-white tabular-nums">
                      {r.isPaymentReceipt
                        ? formatCurrency(r.totalPaid, r.currency)
                        : 'Free'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/45">
                      {r.isPaymentReceipt
                        ? formatMaskedPayment(r.paymentMethodBrand, r.paymentLast4)
                        : 'Download'}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 align-top whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                        r.status === 'refunded'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-top whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewReceipt(r)}
                        aria-label={`View receipt ${r.receiptNumber}`}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.18] bg-white/[0.03] px-2.5 text-[11.5px] font-medium text-white/90 hover:border-white/[0.36] hover:text-white"
                      >
                        <Eye className="h-3 w-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadReceiptPdf(r)}
                        aria-label={`Download PDF for ${r.receiptNumber}`}
                        title="Download PDF"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.18] bg-white/[0.03] text-white/75 hover:border-white/[0.36] hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyText(r.receiptNumber, r.receiptNumber)}
                        aria-label={`Copy ${r.receiptNumber}`}
                        title="Copy receipt number"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.18] bg-white/[0.03] text-white/75 hover:border-white/[0.36] hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
