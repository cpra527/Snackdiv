import React from 'react';

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`tressle-skeleton rounded-lg ${className}`}
    />
  );
}

export function PageSkeleton() {
  return (
    <div
      aria-label="Loading content"
      role="status"
      className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-5 py-8 md:px-10 md:py-10"
    >
      <div className="space-y-3">
        <SkeletonBlock className="h-7 w-48 rounded-md" />
        <SkeletonBlock className="h-4 w-72 max-w-full rounded-md" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SkeletonBlock className="h-44 rounded-xl" />
        <SkeletonBlock className="h-44 rounded-xl" />
        <SkeletonBlock className="h-44 rounded-xl" />
      </div>
      <SkeletonBlock className="h-52 w-full rounded-xl" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div
      aria-label="Loading profile"
      role="status"
      className="mx-auto w-full max-w-[1160px] px-5 py-8 md:px-10 md:py-10"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[310px_minmax(0,1fr)] lg:gap-10">
        <div className="space-y-5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-6">
          <SkeletonBlock className="h-[80px] w-[80px] rounded-full" />
          <div className="space-y-2.5">
            <SkeletonBlock className="h-6 w-40 rounded-md" />
            <SkeletonBlock className="h-4 w-28 rounded-md" />
            <SkeletonBlock className="h-4 w-full rounded-md" />
            <SkeletonBlock className="h-4 w-4/5 rounded-md" />
          </div>
          <div className="space-y-2 border-t border-white/[0.08] pt-4">
            <SkeletonBlock className="h-3.5 w-3/4 rounded-md" />
            <SkeletonBlock className="h-3.5 w-2/3 rounded-md" />
            <SkeletonBlock className="h-3.5 w-1/2 rounded-md" />
          </div>
        </div>
        <div className="space-y-6">
          <div className="flex items-center gap-6 border-b border-white/[0.08] pb-3">
            <SkeletonBlock className="h-4 w-20 rounded-md" />
            <SkeletonBlock className="h-4 w-20 rounded-md" />
            <SkeletonBlock className="h-4 w-16 rounded-md" />
          </div>
          <SkeletonBlock className="h-44 w-full rounded-xl" />
          <SkeletonBlock className="h-44 w-full rounded-xl" />
        </div>
      </div>
      <span className="sr-only">Loading profile…</span>
    </div>
  );
}
