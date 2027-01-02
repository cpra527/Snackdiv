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
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-[#FFFFFF]">
            Receipts &amp; Transactions
          </h1>
          <p className="mt-1 text-[13.5px] text-[#BDBDBD]">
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
            className="rounded-[14px] bg-[#151515] p-4"
          >
            <div className="text-[12px] text-[#BDBDBD]">{kpi.label}</div>
            <div className="mt-1.5 text-[26px] font-semibold leading-none text-[#FFFFFF] tabular-nums">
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
          className="inline-flex flex-wrap gap-1 rounded-xl bg-[#151515] p-1"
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
                  ? 'bg-[#242424] text-[#FFFFFF]'
                  : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
              }`}
            >
              <span>{t.label}</span>
              <span className="font-mono text-[11px] text-[#BDBDBD] tabular-nums">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#BDBDBD]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search receipt #, resource, ID…"
            aria-label="Search receipts"
            className="h-9 w-full rounded-lg bg-[#151515] pl-8.5 pr-3 text-[12.5px] text-[#FFFFFF] placeholder-[#BDBDBD] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl bg-[#151515] px-6 py-12 text-center">
          <Receipt className="h-6 w-6 text-[#BDBDBD]" strokeWidth={1.5} />
          <h2 className="mt-3 text-[14.5px] font-medium text-[#FFFFFF]">
            No matching receipts
          </h2>
          <p className="mt-1 text-[12.5px] text-[#BDBDBD]">
            Try switching filter tabs or clearing your search query.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-[#151515]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-[#242424] text-[12px] text-[#BDBDBD]">
                <th className="px-4 py-3 font-medium">Receipt</th>
                <th className="px-3 py-3 font-medium">Resource</th>
                <th className="px-3 py-3 text-right font-medium">Amount</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-[#242424]">
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono text-[12px] font-medium whitespace-nowrap text-[#FFFFFF]">
                      {r.receiptNumber}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] whitespace-nowrap text-[#BDBDBD]">
                      {r.transactionId} · {formatReceiptTimestamp(r.issuedAt)}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 align-top">
                    <div className="font-medium text-[#FFFFFF]">{r.resourceName}</div>
                    <div className="mt-0.5 text-[11.5px] text-[#BDBDBD]">
                      <span className="capitalize">{r.resourceCategory}</span> · {r.resourceVersion} · {r.resourceLicense}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right align-top whitespace-nowrap">
                    <div className="font-mono text-[12.5px] font-medium text-[#FFFFFF] tabular-nums">
                      {r.isPaymentReceipt
                        ? formatCurrency(r.totalPaid, r.currency)
                        : 'Free'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#BDBDBD]">
                      {r.isPaymentReceipt
                        ? formatMaskedPayment(r.paymentMethodBrand, r.paymentLast4)
                        : 'Download'}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 align-top whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        r.status === 'refunded'
                          ? 'bg-[#E50045] text-[#FFFFFF]'
                          : 'bg-[#79D900] text-[#000000]'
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
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-[#242424] px-2.5 text-[11.5px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#383838]"
                      >
                        <Eye className="h-3 w-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadReceiptPdf(r)}
                        aria-label={`Download PDF for ${r.receiptNumber}`}
                        title="Download PDF"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#BDBDBD] transition-colors hover:bg-[#383838] hover:text-[#FFFFFF]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyText(r.receiptNumber, r.receiptNumber)}
                        aria-label={`Copy ${r.receiptNumber}`}
                        title="Copy receipt number"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#BDBDBD] transition-colors hover:bg-[#383838] hover:text-[#FFFFFF]"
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
