import { useState } from 'react';
import { ACTIVITY_SERIES } from '../data/seedData';
import type { SnackFile, TimeframeKey } from '../types/snackdiv';
import { AvatarBadge } from './AvatarBadge';

interface AnalyticsViewProps {
  files: SnackFile[];
  onSelectFile: (file: SnackFile) => void;
}

const TIMEFRAMES: { key: TimeframeKey; label: string }[] = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
];

export function AnalyticsView({ files, onSelectFile }: AnalyticsViewProps) {
  const [timeframe, setTimeframe] = useState<TimeframeKey>('7d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = ACTIVITY_SERIES[timeframe];
  const maxDownloads = Math.max(...series.map((p) => p.downloads), 1);
  const periodDownloads = series.reduce((sum, p) => sum + p.downloads, 0);
  const periodUploads = series.reduce((sum, p) => sum + p.uploads, 0);

  // Aggregate real contributor leaderboard from current files list
  const contributorMap = new Map<
    string,
    { email: string; name: string; count: number; downloads: number }
  >();
  for (const file of files) {
    const existing = contributorMap.get(file.authorEmail);
    if (existing) {
      existing.count += 1;
      existing.downloads += file.downloads;
    } else {
      contributorMap.set(file.authorEmail, {
        email: file.authorEmail,
        name: file.authorName,
        count: 1,
        downloads: file.downloads,
      });
    }
  }
  const contributors = Array.from(contributorMap.values()).sort(
    (a, b) => b.downloads - a.downloads
  );

  const topFiles = [...files].sort((a, b) => b.downloads - a.downloads).slice(0, 5);

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-10 px-6 py-8 md:px-10 md:py-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-white">
            Analytics
          </h1>
          <p className="mt-1.5 text-[14px] text-white/60">
            Downloads, uploads, and top contributors across your Snackdiv vault.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Analytics timeframe"
          className="inline-flex rounded-[10px] border border-white/[0.18] bg-[#000000] p-[3px]"
        >
          {TIMEFRAMES.map(({ key, label }) => {
            const active = timeframe === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTimeframe(key)}
                className={`rounded-[7px] px-3.5 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.09] text-white'
                    : 'text-white/60 hover:text-white/75'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {[
          { label: 'Downloads in period', value: periodDownloads.toLocaleString('en-US') },
          { label: 'Uploads in period', value: periodUploads.toLocaleString('en-US') },
          { label: 'Active files in vault', value: files.length.toString() },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-[18px] border border-white/[0.14] bg-[#000000] px-6 py-5"
          >
            <div className="text-[12.5px] text-white/60">{card.label}</div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-white tabular-nums">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* SVG Downloads Bar Chart */}
      <section className="rounded-[18px] border border-white/[0.14] bg-[#000000] p-6">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="text-[17px] font-semibold text-white">Download Activity</h2>
          <span className="font-mono text-[12.5px] text-white/60 tabular-nums">
            {hoveredIdx !== null
              ? `${series[hoveredIdx].label}: ${series[hoveredIdx].downloads} dl · ${series[hoveredIdx].uploads} up`
              : `Hover bars for breakdown`}
          </span>
        </div>

        <div className="grid h-[210px] items-end gap-4 pt-4" style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}>
          {series.map((point, idx) => {
            const heightPct = Math.max((point.downloads / maxDownloads) * 100, 8);
            const isHovered = hoveredIdx === idx;
            return (
              <button
                key={point.label}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                aria-label={`${point.label}: ${point.downloads} downloads, ${point.uploads} uploads`}
                className="flex h-full flex-col items-center justify-end gap-3 focus:outline-none"
              >
                <div className="flex w-full max-w-[54px] flex-1 items-end justify-center">
                  <div
                    className={`w-full rounded-t-[8px] transition-all duration-200 ${
                      isHovered ? 'bg-[#E53935]' : 'bg-[#2C2C32]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className={`text-[12.5px] tabular-nums ${isHovered ? 'text-white' : 'text-white/60'}`}>
                  {point.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split Tables: Top Contributors & Most Downloaded */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-[18px] border border-white/[0.14] bg-[#000000]">
          <div className="border-b border-white/[0.14] px-5 py-4 text-[15px] font-semibold text-white">
            Contributors
          </div>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.14] text-[12px] text-white/60">
                <th className="py-3 pl-5 pr-3 font-medium">Author</th>
                <th className="px-3 py-3 text-right font-medium">Files</th>
                <th className="py-3 pl-3 pr-5 text-right font-medium">Downloads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.12]">
              {contributors.map((person) => (
                <tr key={person.email} className="hover:bg-white/[0.025]">
                  <td className="py-3 pl-5 pr-3">
                    <div className="flex items-center gap-2.5 text-[13.5px] text-white/90">
                      <AvatarBadge email={person.email} name={person.name} size="sm" />
                      <span className="truncate">{person.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[13px] text-white/60 tabular-nums">
                    {person.count}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right font-mono text-[13px] text-white/90 tabular-nums">
                    {person.downloads.toLocaleString('en-US')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="overflow-hidden rounded-[18px] border border-white/[0.14] bg-[#000000]">
          <div className="border-b border-white/[0.14] px-5 py-4 text-[15px] font-semibold text-white">
            Top Files
          </div>
          <ul className="divide-y divide-white/[0.12]">
            {topFiles.map((file) => (
              <li key={file.id}>
                <button
                  type="button"
                  onClick={() => onSelectFile(file)}
                  className="flex w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-white/[0.03]"
                >
                  <span className="truncate pr-4 font-mono text-[13px] text-white/90">
                    {file.name}
                  </span>
                  <span className="shrink-0 font-mono text-[12.5px] text-white/60 tabular-nums">
                    {file.downloads.toLocaleString('en-US')} dl
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
