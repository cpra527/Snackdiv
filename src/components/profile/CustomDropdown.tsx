import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
  const containerRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
      {label && <label className="mb-1.5 block text-[11.5px] font-medium text-[#A1A1AA]">{label}</label>}
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || label || placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border text-left transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          compact ? 'h-8 px-2.5 text-[11.5px]' : 'min-h-[38px] px-3 py-2 text-[13px]'
        } ${
          open
            ? 'border-[#2563EB] bg-[#0A0A0A] text-white'
            : 'border-[#202020] bg-[#0A0A0A] text-white hover:border-[#343434]'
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
            <span className="text-[#71717A]">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#71717A] transition-transform ${open ? 'rotate-180 text-[#2563EB]' : ''}`}
        />
      </button>

      {open && (
        <div
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-lg border border-[#202020] bg-[#0A0A0A] shadow-2xl"
          style={{ minWidth: compact ? '140px' : undefined }}
        >
          {searchable && (
            <div className="border-b border-[#202020] bg-[#000000] p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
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
                  className="h-8 w-full rounded-md border border-[#202020] bg-[#0A0A0A] pl-8 pr-7 text-[12.5px] text-white placeholder:text-[#71717A] focus:border-[#2563EB] focus:outline-none"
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white"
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
            className="max-h-64 overflow-y-auto overscroll-contain p-1.5"
          >
            {filtered.length === 0 ? (
              <div className="px-3 py-5 text-center text-[12.5px] text-[#71717A]">
                No matches found
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.category ?? 'default'} className="mb-1 last:mb-0">
                  {group.category && (
                    <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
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
                        className={`flex min-h-[38px] w-full items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors ${
                          isSelected
                            ? 'bg-[#2563EB]/15 text-white'
                            : isActive
                            ? 'bg-[#141414] text-white'
                            : 'text-[#D4D4D8] hover:bg-[#141414] hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2.5">
                          {opt.iconKey && <TechIcon iconKey={opt.iconKey} className="h-4 w-4" />}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate" style={opt.previewStyle}>
                              {opt.label}
                            </span>
                            {opt.description && (
                              <span className="block truncate text-[11px] text-[#71717A]">
                                {opt.description}
                              </span>
                            )}
                          </span>
                        </span>
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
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
  const containerRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
          <label className="text-[11.5px] font-medium text-[#A1A1AA]">{label}</label>
          {values.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] text-[#71717A] transition-colors hover:text-white"
            >
              Clear ({values.length})
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-[13px] transition-colors focus:outline-none ${
          open
            ? 'border-[#2563EB] bg-[#0A0A0A] text-white'
            : 'border-[#202020] bg-[#0A0A0A] text-white hover:border-[#343434]'
        }`}
      >
        <span className={values.length > 0 ? 'text-white' : 'text-[#71717A]'}>
          {values.length > 0 ? `${values.length} selected` : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#71717A] transition-transform ${open ? 'rotate-180 text-[#2563EB]' : ''}`}
        />
      </button>

      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((val) => {
            const meta = optionMap.get(val);
            return (
              <span
                key={val}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#202020] bg-[#0A0A0A] px-2.5 py-1 text-[12px] text-white"
              >
                {meta?.iconKey && <TechIcon iconKey={meta.iconKey} className="h-3.5 w-3.5" />}
                <span>{meta?.label ?? val}</span>
                <button
                  type="button"
                  aria-label={`Remove ${meta?.label ?? val}`}
                  onClick={() => onChange(values.filter((v) => v !== val))}
                  className="ml-0.5 text-[#71717A] transition-colors hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-lg border border-[#202020] bg-[#0A0A0A] shadow-2xl">
          <div className="border-b border-[#202020] bg-[#000000] p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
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
                className="h-8 w-full rounded-md border border-[#202020] bg-[#0A0A0A] pl-8 pr-7 text-[12.5px] text-white placeholder:text-[#71717A] focus:border-[#2563EB] focus:outline-none"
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
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white"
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
            className="max-h-64 overflow-y-auto overscroll-contain p-1.5"
          >
            {filtered.length === 0 ? (
              <div className="px-3 py-5 text-center text-[12.5px] text-[#71717A]">
                No matches found
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.category ?? 'default'} className="mb-1 last:mb-0">
                  {group.category && (
                    <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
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
                        className={`flex min-h-[38px] w-full items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors disabled:opacity-40 ${
                          isSelected
                            ? 'bg-[#2563EB]/15 text-white'
                            : isActive
                            ? 'bg-[#141414] text-white'
                            : 'text-[#D4D4D8] hover:bg-[#141414] hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2.5">
                          {opt.iconKey && <TechIcon iconKey={opt.iconKey} className="h-4 w-4" />}
                          <span className="truncate">{opt.label}</span>
                        </span>
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            isSelected
                              ? 'border-[#2563EB] bg-[#2563EB] text-white'
                              : 'border-[#343434] bg-[#000000]'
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
        </div>
      )}
    </div>
  );
}
