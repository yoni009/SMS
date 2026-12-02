import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CreditCard, Globe, Search, Shield } from 'lucide-react';

export interface CommandNavAction {
  key: string;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

const SAMPLE_STUDENT_IDS = [
  { code: 'STU-2026-001', hint: 'Open Tuition Checkout for STU-2026-001' },
  { code: 'STU-2026-004', hint: 'Open Tuition Checkout for STU-2026-004' },
  { code: 'STU-2026-007', hint: 'Open Tuition Checkout for STU-2026-007' },
];

export function CommandPalette({
  open,
  onClose,
  navItems,
  onNavigate,
  onPayStudent,
  onToggleLocale,
  localeLabel,
}: {
  open: boolean;
  onClose: () => void;
  navItems: CommandNavAction[];
  onNavigate: (key: string) => void;
  onPayStudent: (studentCode: string) => void;
  onToggleLocale: () => void;
  localeLabel: string;
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandItem[] = [];

    // Direct Student ID match / jump if user types STU- or numbers
    const upper = query.trim().toUpperCase();
    if (upper.startsWith('STU-') || /^\d{3,}$/.test(upper)) {
      const normalized = upper.startsWith('STU-') ? upper : `STU-2026-${upper}`;
      list.push({
        id: `pay-direct-${normalized}`,
        title: `Pay Tuition for ${normalized}`,
        subtitle: 'Jump directly to Parent Student-ID Checkout Terminal',
        category: 'Student Lookup',
        icon: CreditCard,
        run: () => {
          onPayStudent(normalized);
          onClose();
        },
      });
    }

    for (const nav of navItems) {
      list.push({
        id: `nav-${nav.key}`,
        title: nav.label,
        subtitle: `Go to ${nav.group}`,
        category: 'Modules',
        icon: nav.icon,
        run: () => {
          onNavigate(nav.key);
          onClose();
        },
      });
    }

    for (const s of SAMPLE_STUDENT_IDS) {
      list.push({
        id: `student-${s.code}`,
        title: s.code,
        subtitle: s.hint,
        category: 'Quick Student Pay',
        icon: CreditCard,
        run: () => {
          onPayStudent(s.code);
          onClose();
        },
      });
    }

    list.push({
      id: 'action-locale',
      title: `Switch Language (${localeLabel})`,
      subtitle: 'Toggle English / Amharic workspace labels',
      category: 'Preferences',
      icon: Globe,
      run: () => {
        onToggleLocale();
        onClose();
      },
    });

    if (!q) return list.slice(0, 10);
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [query, navItems, localeLabel, onNavigate, onPayStudent, onToggleLocale, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (items.length > 0 ? (idx + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => (items.length > 0 ? (idx - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-900/45 backdrop-blur-[3px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        className="erp-modal-enter w-full max-w-xl bg-white border border-[#BFDBFE] rounded-2xl shadow-[0_24px_70px_rgba(0,102,255,0.18)] overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-slate-200/80 flex items-center gap-3 bg-[#FAFCFF]">
          <Search className="w-4 h-4 text-[#0066FF] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, type Student ID (STU-2026-004), or switch language..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <span className="erp-kbd">ESC</span>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="py-10 px-6 text-center text-xs text-slate-500">
              No matching modules or actions. Try typing a module name or a Student ID like <span className="font-mono font-semibold text-[#0052CC]">STU-2026-004</span>.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.run}
                  className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    selected ? 'bg-[#EEF5FF]' : 'bg-white hover:bg-[#F8FAFF]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#0066FF] border-[#0066FF] text-white'
                          : 'bg-[#F8FAFF] border-slate-200 text-[#0052CC]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate ${selected ? 'text-[#003D99]' : 'text-slate-900'}`}>
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-medium text-slate-400">{item.category}</span>
                    {selected && <ArrowRight className="w-3.5 h-3.5 text-[#0066FF]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#FAFCFF] border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="erp-kbd">↑</span>
              <span className="erp-kbd">↓</span>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="erp-kbd">↵</span>
              <span>Select</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[#0052CC] font-medium">
            <Shield className="w-3 h-3" />
            <span>AddisCore Quick Command</span>
          </span>
        </div>
      </div>
    </div>
  );
}
