"use client";

import { Search } from "lucide-react";
import { BorderBeam } from "@/components/ui/border-beam-search";

function SearchBar() {
  return (
    <div className="relative h-[42px] w-[366px] max-w-full overflow-hidden rounded-[64px]">
      <div className="absolute inset-0 flex items-center gap-2.5 rounded-[20px] bg-white/[0.03] px-3.5 text-white/60 shadow-[inset_0_0_0_1px_rgba(44,47,54,0.6),inset_0_0_40px_0_rgba(52,98,255,0.04)]">
        <Search className="h-4 w-4 shrink-0 text-[#6B97FF] opacity-80" strokeWidth={2} />
        <span className="text-[14px] leading-[18px] text-white/60">Search</span>
      </div>
    </div>
  );
}

export default function BorderBeamSearchDemo() {
  return (
    <div className="mx-auto flex min-h-[360px] w-[600px] max-w-full items-center justify-center rounded-3xl bg-[#000000]">
      <BorderBeam size="line" duration={3.1} borderRadius={20}>
        <SearchBar />
      </BorderBeam>
    </div>
  );
}
