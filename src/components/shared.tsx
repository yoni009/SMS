import React, { useEffect } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Inbox,
  X,
} from 'lucide-react';

export function StatusLabel({ status }: { status: string }) {
  const s = (status || '').toUpperCase();
  let cls = 'text-slate-700 bg-slate-100/80 border-slate-200';
  if (['PAID', 'VERIFIED', 'ACTIVE', 'PRESENT', 'APPROVED', 'IN_STOCK', 'COMPLETED', 'ACCEPTED', 'ENROLLED', 'RETURNED', 'RECEIVED', 'MERIT', 'RETURNED_TO_CLASS', 'GRADED', 'PUBLISHED'].includes(s)) {
    cls = 'text-[#0052CC] bg-[#EEF5FF] border-[#BFDBFE]';
  } else if (['PARTIALLY_PAID', 'PARTIAL', 'LATE', 'PENDING', 'LOW_STOCK', 'REVIEWED', 'DRAFT', 'HALF_DAY', 'ON_LEAVE', 'EXCUSED', 'TEST_SCHEDULED', 'INQUIRY', 'WAITLISTED', 'ISSUED', 'RESTING_IN_CLINIC', 'WARNING', 'SUBMITTED', 'PAYABLE', 'PARENT_CONFERENCE'].includes(s)) {
    cls = 'text-amber-800 bg-amber-50 border-amber-200/80';
  } else if (['OVERDUE', 'UNPAID', 'FAILED', 'ABSENT', 'OUT_OF_STOCK', 'SUSPENDED', 'REJECTED', 'WITHDRAWN', 'TERMINATED', 'REFUNDED', 'DETENTION', 'SENT_HOME', 'REFERRED', 'CANCELLED'].includes(s)) {
    cls = 'text-rose-700 bg-rose-50 border-rose-200/80';
  } else if (['WAIVED', 'TRANSFERRED', 'GRADUATED'].includes(s)) {
    cls = 'text-sky-700 bg-sky-50 border-sky-200/80';
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold tracking-tight border rounded-md whitespace-nowrap ${cls}`}>
      {s.replace(/_/g, ' ')}
    </span>
  );
}

export function NoticeBanner({
  notice,
  error,
  onDismissNotice,
}: {
  notice?: string;
  error?: string;
  onDismissNotice?: () => void;
}) {
  return (
    <>
      {notice && (
        <div className="erp-view-enter px-4 py-3 bg-[#EEF5FF] border border-[#BFDBFE] rounded-xl text-[13px] text-[#003D99] flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(0,102,255,0.06)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#0066FF] shrink-0" />
            <span className="truncate font-medium">{notice}</span>
          </div>
          {onDismissNotice && (
            <button
              type="button"
              onClick={onDismissNotice}
              className="text-xs font-semibold text-[#0052CC] hover:underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
      {error && (
        <div className="erp-view-enter px-4 py-3 bg-rose-50 border border-rose-200 rounded-xl text-[13px] text-rose-800 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}
    </>
  );
}

export function exportToCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          const escaped = String(val).replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[3px] p-4 overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`erp-modal-enter bg-white border border-slate-200 rounded-xl shadow-[0_24px_60px_rgba(15,23,42,0.2)] w-full ${
          wide ? 'max-w-4xl' : 'max-w-xl'
        } max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 bg-[#FAFCFF] border-b border-slate-200/80">
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function SortableTh({
  label,
  active,
  direction,
  align = 'left',
  onClick,
}: {
  label: string;
  active: boolean;
  direction: 'asc' | 'desc';
  align?: 'left' | 'right';
  onClick: () => void;
}) {
  return (
    <th className={`erp-th ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-[11px] transition-colors cursor-pointer ${
          active ? 'text-[#0052CC]' : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        <span>{label}</span>
        {active ? (
          direction === 'asc' ? (
            <ArrowUp className="w-3 h-3 text-[#0066FF]" />
          ) : (
            <ArrowDown className="w-3 h-3 text-[#0066FF]" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 text-slate-400" />
        )}
      </button>
    </th>
  );
}

export function CsvExportButton({ onClick, label = 'Export CSV' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="erp-btn-secondary"
    >
      <Download className="w-3.5 h-3.5 text-slate-500" />
      <span>{label}</span>
    </button>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-slate-200/80">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h2>
        {description && <p className="text-[13px] text-slate-500 leading-relaxed max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center gap-2">
      <div className="w-10 h-10 rounded-xl bg-[#EEF5FF] border border-[#BFDBFE] flex items-center justify-center text-[#0066FF] mb-1">
        <Inbox className="w-5 h-5" />
      </div>
      <div className="text-sm font-semibold text-slate-900">{title}</div>
      <p className="text-xs text-slate-500 max-w-sm">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="erp-card overflow-hidden">
      <div className="h-10 bg-[#F8FAFF] border-b border-slate-200/80 px-4 flex items-center gap-4">
        <div className="h-3 w-24 rounded erp-skeleton" />
        <div className="h-3 w-36 rounded erp-skeleton" />
        <div className="h-3 w-20 rounded erp-skeleton ml-auto" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-12 px-4 flex items-center gap-4">
            <div className="h-3.5 w-20 rounded erp-skeleton" />
            <div className="h-3.5 w-44 rounded erp-skeleton" />
            <div className="h-3.5 w-28 rounded erp-skeleton hidden sm:block" />
            <div className="h-3.5 w-20 rounded erp-skeleton ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
