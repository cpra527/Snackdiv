import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { TechIcon } from './TechIcon';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  category?: string;
  iconKey?: string;
  description?: string;
  previewStyle?: React.CSSProperties;
}

interface CustomDropdownProps<T extends string = string> {
  label?: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  ariaLabel?: string;
  renderSelected?: (option: DropdownOption<T> | undefined) => ReactNode;
}

export function CustomDropdown<T extends string = string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option…',
  searchable = false,
  searchPlaceholder = 'Search…',
  disabled = false,
  compact = false,
  className = '',
  ariaLabel,
  renderSelected,
}: CustomDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuPortalRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.category ?? '').toLowerCase().includes(q) ||
        (opt.description ?? '').toLowerCase().includes(q)
    );
  }, [options, query]);

  const grouped = useMemo(() => {
    const groups: Array<{ category: string | null; items: Array<{ opt: DropdownOption<T>; flatIndex: number }> }> = [];
    const indexMap = new Map<string, number>();
    filtered.forEach((opt, flatIndex) => {
      const cat = opt.category ?? null;
      const key = cat ?? '__default__';
      if (!indexMap.has(key)) {
        indexMap.set(key, groups.length);
        groups.push({ category: cat, items: [] });
      }
      groups[indexMap.get(key)!].items.push({ opt, flatIndex });
    });
    return groups;
  }, [filtered]);

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const minW = compact ? Math.max(148, rect.width) : rect.width;
    const width = Math.min(minW, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const estimatedNeed = Math.min(280, Math.max(120, filtered.length * 42 + (searchable ? 48 : 16)));
    const placeAbove = spaceBelow < Math.min(180, estimatedNeed) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(272, placeAbove ? spaceAbove : spaceBelow));
    const top = placeAbove ? Math.max(12, rect.top - Math.min(estimatedNeed, maxHeight) - 6) : rect.bottom + 6;
    setMenuStyle({ left, top, width, maxHeight });
  }, [compact, filtered.length, searchable]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target);
      const inPortal = menuPortalRef.current?.contains(target);
      if (!inTrigger && !inPortal) {
        setOpen(false);
        setQuery('');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const idx = filtered.findIndex((o) => o.value === value);
      setActiveIndex(idx >= 0 ? idx : 0);
      if (searchable) {
        window.setTimeout(() => searchRef.current?.focus(), 20);
      }
    }
  }, [open, searchable]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-option-index="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const handleSelect = (val: T) => {
    onChange(val);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) handleSelect(target.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && <label className="mb-1.5 block text-[12px] font-medium text-white/60">{label}</label>}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || label || placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border text-left transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          compact ? 'h-8 px-2.5 text-[12px]' : 'min-h-[40px] px-3.5 py-2 text-[14px]'
        } ${
          open
            ? 'border-[#BDBDBD] bg-[#000000] text-white'
            : 'border-white/[0.14] bg-[#000000] text-white hover:border-white/[0.28]'
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
          {renderSelected ? (
            renderSelected(selectedOption)
          ) : selectedOption ? (
            <>
              {selectedOption.iconKey && <TechIcon iconKey={selectedOption.iconKey} className="h-4 w-4" />}
              <span className="truncate" style={selectedOption.previewStyle}>
                {selectedOption.label}
              </span>
            </>
          ) : (
            <span className="text-white/40">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-white/45 transition-transform ${open ? 'rotate-180 text-[#BDBDBD]' : ''}`}
        />
      </button>

      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuPortalRef}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[120] overflow-hidden rounded-xl border border-white/[0.14] bg-[#000000] shadow-2xl"
            style={{
              left: `${menuStyle.left}px`,
              top: `${menuStyle.top}px`,
              width: `${menuStyle.width}px`,
            }}
          >
            {searchable && (
              <div className="border-b border-white/[0.1] bg-[#000000] p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActiveIndex(0);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={searchPlaceholder}
                    className="h-8 w-full rounded-lg border border-white/[0.14] bg-[#000000] pl-8 pr-7 text-[12.5px] text-white placeholder:text-white/40 focus:border-[#BDBDBD] focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setQuery('');
                        setActiveIndex(0);
                        searchRef.current?.focus();
                      }}
                      className="no-btn-shadow absolute right-2 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              ref={listRef}
              role="listbox"
              className="overflow-y-auto overscroll-contain p-1.5"
              style={{ maxHeight: `${menuStyle.maxHeight}px` }}
            >
              {filtered.length === 0 ? (
                <div className="px-3 py-5 text-center text-[12.5px] text-white/45">
                  No matches found
                </div>
              ) : (
                grouped.map((group) => (
                  <div key={group.category ?? 'default'} className="mb-1 last:mb-0">
                    {group.category && (
                      <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-white/45">
                        {group.category}
                      </div>
                    )}
                    {group.items.map(({ opt, flatIndex }) => {
                      const isSelected = opt.value === value;
                      const isActive = flatIndex === activeIndex;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          data-option-index={flatIndex}
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => handleSelect(opt.value)}
                          className={`no-btn-shadow flex min-h-[38px] w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors ${
                            isSelected
                              ? 'bg-[#FFFFFF]/20 text-[#000000]'
                              : isActive
                              ? 'bg-white/[0.08] text-white'
                              : 'text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <span className="flex min-w-0 flex-1 items-center gap-2.5">
                            {opt.iconKey && <TechIcon iconKey={opt.iconKey} className="h-4 w-4" />}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate" style={opt.previewStyle}>
                                {opt.label}
                              </span>
                              {opt.description && (
                                <span className="block truncate text-[11px] text-white/45">
                                  {opt.description}
                                </span>
                              )}
                            </span>
                          </span>
                          {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#BDBDBD]" />}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

interface CustomMultiSelectProps {
  label?: string;
  values: string[];
  options: DropdownOption<string>[];
  onChange: (nextValues: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  maxItems?: number;
  className?: string;
}

export function CustomMultiSelect({
  label,
  values,
  options,
  onChange,
  placeholder = 'Select items…',
  searchPlaceholder = 'Search…',
  maxItems,
  className = '',
}: CustomMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuPortalRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedSet = useMemo(() => new Set(values), [values]);
  const optionMap = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.category ?? '').toLowerCase().includes(q)
    );
  }, [options, query]);

  const grouped = useMemo(() => {
    const groups: Array<{ category: string | null; items: Array<{ opt: DropdownOption<string>; flatIndex: number }> }> = [];
    const indexMap = new Map<string, number>();
    filtered.forEach((opt, flatIndex) => {
      const cat = opt.category ?? null;
      const key = cat ?? '__default__';
      if (!indexMap.has(key)) {
        indexMap.set(key, groups.length);
        groups.push({ category: cat, items: [] });
      }
      groups[indexMap.get(key)!].items.push({ opt, flatIndex });
    });
    return groups;
  }, [filtered]);

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(rect.width, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const estimatedNeed = 290;
    const placeAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(150, Math.min(248, (placeAbove ? spaceAbove : spaceBelow) - 48));
    const top = placeAbove
      ? Math.max(12, rect.top - Math.min(estimatedNeed, maxHeight + 48) - 6)
      : rect.bottom + 6;
    setMenuStyle({ left, top, width, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target);
      const inPortal = menuPortalRef.current?.contains(target);
      if (!inTrigger && !inPortal) {
        setOpen(false);
        setQuery('');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      window.setTimeout(() => searchRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-option-index="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const toggleValue = (val: string) => {
    if (selectedSet.has(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      if (maxItems && values.length >= maxItems) return;
      onChange([...values, val]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) toggleValue(target.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label className="text-[12px] font-medium text-white/60">{label}</label>
          {values.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="no-btn-shadow text-[11px] text-white/50 transition-colors hover:text-white"
            >
              Clear ({values.length})
            </button>
          )}
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-[14px] transition-colors focus:outline-none ${
          open
            ? 'border-[#BDBDBD] bg-[#000000] text-white'
            : 'border-white/[0.14] bg-[#000000] text-white hover:border-white/[0.28]'
        }`}
      >
        <span className={values.length > 0 ? 'text-white' : 'text-white/40'}>
          {values.length > 0 ? `${values.length} selected` : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-white/45 transition-transform ${open ? 'rotate-180 text-[#BDBDBD]' : ''}`}
        />
      </button>

      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((val) => {
            const meta = optionMap.get(val);
            return (
              <span
                key={val}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#000000] px-2.5 py-1 text-[12px] text-white"
              >
                {meta?.iconKey && <TechIcon iconKey={meta.iconKey} className="h-3.5 w-3.5" />}
                <span>{meta?.label ?? val}</span>
                <button
                  type="button"
                  aria-label={`Remove ${meta?.label ?? val}`}
                  onClick={() => onChange(values.filter((v) => v !== val))}
                  className="no-btn-shadow ml-0.5 text-white/45 transition-colors hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuPortalRef}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[120] overflow-hidden rounded-xl border border-white/[0.14] bg-[#000000] shadow-2xl"
            style={{
              left: `${menuStyle.left}px`,
              top: `${menuStyle.top}px`,
              width: `${menuStyle.width}px`,
            }}
          >
            <div className="border-b border-white/[0.1] bg-[#000000] p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={searchPlaceholder}
                  className="h-8 w-full rounded-lg border border-white/[0.14] bg-[#000000] pl-8 pr-7 text-[12.5px] text-white placeholder:text-white/40 focus:border-[#BDBDBD] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery('');
                      setActiveIndex(0);
                      searchRef.current?.focus();
                    }}
                    className="no-btn-shadow absolute right-2 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div
              ref={listRef}
              role="listbox"
              aria-multiselectable="true"
              className="overflow-y-auto overscroll-contain p-1.5"
              style={{ maxHeight: `${menuStyle.maxHeight}px` }}
            >
              {filtered.length === 0 ? (
                <div className="px-3 py-5 text-center text-[12.5px] text-white/45">
                  No matches found
                </div>
              ) : (
                grouped.map((group) => (
                  <div key={group.category ?? 'default'} className="mb-1 last:mb-0">
                    {group.category && (
                      <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-white/45">
                        {group.category}
                      </div>
                    )}
                    {group.items.map(({ opt, flatIndex }) => {
                      const isSelected = selectedSet.has(opt.value);
                      const isActive = flatIndex === activeIndex;
                      const limitReached = Boolean(maxItems && values.length >= maxItems && !isSelected);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          data-option-index={flatIndex}
                          aria-selected={isSelected}
                          disabled={limitReached}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => toggleValue(opt.value)}
                          className={`no-btn-shadow flex min-h-[38px] w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors disabled:opacity-40 ${
                            isSelected
                              ? 'bg-[#BDBDBD]/20 text-[#000000]'
                              : isActive
                              ? 'bg-white/[0.08] text-white'
                              : 'text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <span className="flex min-w-0 flex-1 items-center gap-2.5">
                            {opt.iconKey && <TechIcon iconKey={opt.iconKey} className="h-4 w-4" />}
                            <span className="truncate">{opt.label}</span>
                          </span>
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isSelected
                                ? 'border-[#BDBDBD] bg-[#BDBDBD] text-[#000000]'
                                : 'border-white/25 bg-[#000000]'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
