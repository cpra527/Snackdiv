import { useRef, useState } from 'react';
import { GripHorizontal, Smartphone, User } from 'lucide-react';
import type { MobileAvatarPosition } from '../../types/profile';
import { sanitizeMediaOrHttpUrl } from '../../utils/profileSanitizer';

interface MobileAvatarPositionerProps {
  position: MobileAvatarPosition;
  avatarUrl: string | null;
  displayName: string;
  onChange: (pos: MobileAvatarPosition) => void;
}

const POSITIONS: Array<{ id: MobileAvatarPosition; label: string; pct: number }> = [
  { id: 'left', label: 'Left', pct: 0 },
  { id: 'center', label: 'Center', pct: 50 },
  { id: 'right', label: 'Right', pct: 100 },
];

export function MobileAvatarPositioner({
  position,
  avatarUrl,
  displayName,
  onChange,
}: MobileAvatarPositionerProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [dragPct, setDragPct] = useState<number | null>(null);

  const safeAvatar = sanitizeMediaOrHttpUrl(avatarUrl || '');
  const activePct =
    dragPct !== null
      ? dragPct
      : position === 'left'
      ? 0
      : position === 'center'
      ? 50
      : 100;

  const snapFromClientX = (clientX: number): { pos: MobileAvatarPosition; pct: number } => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return { pos: position, pct: activePct };
    const raw = (clientX - rect.left - 24) / Math.max(1, rect.width - 48);
    const clamped = Math.max(0, Math.min(1, raw));
    const pct = clamped * 100;
    const pos: MobileAvatarPosition = pct < 33 ? 'left' : pct > 67 ? 'right' : 'center';
    return { pos, pct };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    const { pct } = snapFromClientX(e.clientX);
    setDragPct(pct);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const { pct } = snapFromClientX(e.clientX);
    setDragPct(pct);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const { pos } = snapFromClientX(e.clientX);
    setDragging(false);
    setDragPct(null);
    onChange(pos);
  };

  return (
    <div className="space-y-3 rounded-lg border border-[#242424] bg-[#000000] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-white">
            <Smartphone className="h-3.5 w-3.5 text-[#BDBDBD]" />
            Mobile Picture Position
          </div>
          <p className="mt-0.5 text-[11px] text-[#BDBDBD]">
            Drag your picture left, center, or right on mobile. Desktop always stays on the left.
          </p>
        </div>
      </div>

      {/* Interactive Drag Track */}
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setDragging(false);
          setDragPct(null);
        }}
        className="relative select-none touch-none rounded-lg border border-[#242424] bg-[#000000] px-3 py-4"
      >
        {/* Snap Guides */}
        <div className="pointer-events-none relative mx-3 flex items-center justify-between">
          <div className="absolute left-0 right-0 top-1/2 h-[1px] -translate-y-1/2 bg-[#242424]" />
          {POSITIONS.map((slot) => {
            const isActive = position === slot.id && !dragging;
            return (
              <span
                key={slot.id}
                className={`relative z-10 h-2 w-2 rounded-full transition-colors ${
                  isActive ? 'bg-[#BDBDBD]' : 'bg-[#383838]'
                }`}
              />
            );
          })}
        </div>

        {/* Draggable Avatar Handle */}
        <div className="relative mt-2 h-14 w-full">
          <div
            className={`absolute top-0 flex flex-col items-center ${
              dragging ? 'cursor-grabbing' : 'cursor-grab transition-all duration-150'
            }`}
            style={{
              left: `calc(${activePct}% * ((100% - 48px) / 100%))`,
              width: '48px',
            }}
          >
            <div
              className={`h-11 w-11 overflow-hidden rounded-full border-2 bg-[#151515] ${
                dragging ? 'border-[#BDBDBD] scale-105' : 'border-[#BDBDBD]'
              }`}
            >
              {safeAvatar ? (
                <img
                  src={safeAvatar}
                  alt={displayName || 'Profile picture'}
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/60">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
            <GripHorizontal className="mt-0.5 h-3 w-3 text-[#BDBDBD]" />
          </div>
        </div>
      </div>

      {/* Quick Tap Snap Buttons */}
      <div className="grid grid-cols-3 gap-1.5">
        {POSITIONS.map((slot) => {
          const active = position === slot.id;
          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => onChange(slot.id)}
              className={`h-8 rounded-md border text-[11.5px] font-medium transition-colors ${
                active
                  ? 'border-[#BDBDBD] bg-[#FFFFFF]/20 text-[#000000]'
                  : 'border-[#242424] bg-[#000000] text-[#BDBDBD] hover:border-[#383838] hover:text-white'
              }`}
            >
              {slot.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
