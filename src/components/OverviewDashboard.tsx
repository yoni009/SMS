import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ArrowUpRight,
  TrendingUp,
  AlertCircle,
  Wallet,
  CheckCircle2,
  Building2,
  UserPlus,
  BookOpen,
  Bus,
  HeartPulse,
  ClipboardList,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatETB, formatCompactETB, Locale, t } from '../lib/i18n';
import { LoadingRows, SectionHeader } from './shared';

interface OverviewResponse {
  range: string;
  kpis: {
    totalRegisteredStudents: number;
    totalActiveStudents: number;
    totalEmployees: number;
    totalTeachers: number;
    totalClasses: number;
    totalBranches: number;
    totalIncomeCents: number;
    todayCollectionCents: number;
    totalExpectedFeesCents: number;
    totalOutstandingFeesCents: number;
    totalExpensesCents: number;
    monthlyRevenueCents: number;
    monthlyExpensesCents: number;
    netOperatingIncomeCents: number;
    inventoryValuationCents: number;
    supplierPayableCents: number;
    payrollExpenditureCents: number;
    collectionRatePercent: number;
  };
  attendanceStats: {
    totalEmployees: number;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
  };
  providerBreakdown: Array<{ provider: string; amountCents: number; count: number }>;
  gradeFinance: Array<{ grade: string; expectedEtb: number; collectedEtb: number; outstandingEtb: number }>;
  classOccupancy: Array<{ name: string; enrolled: number; capacity: number; occupancyPercent: number }>;
  cashFlowTrend: Array<{ month: string; revenueEtb: number; expenseEtb: number }>;
  lowStockCount: number;
  overdueInvoiceCount: number;
  campusMetrics?: {
    pendingAdmissions: number;
    activeLibraryLoans: number;
    transportRiders: number;
    clinicVisitsToday: number;
    openPurchaseOrders: number;
  };
}

const CHART_COLORS = ['#0066FF', '#00B4FF', '#3B82F6', '#60A5FA', '#0284C7', '#1D4ED8'];

export function OverviewDashboard({
  locale,
  branches,
  onNavigate,
}: {
  locale: Locale;
  branches: Array<{ id: number; name: string }>;
  onNavigate: (tab: string) => void;
}) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState('year');
  const [branchId, setBranchId] = useState<string>('');
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('area');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ range });
      if (branchId) qs.set('branchId', branchId);
      const res = await apiFetch<OverviewResponse>(`/api/overview?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [range, branchId]);

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <SectionHeader
          title="Executive Command Center"
          description="Loading live financial and operational indicators across your institution..."
        />
        <LoadingRows rows={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="erp-card p-6 border-rose-200 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { kpis, attendanceStats } = data;
  const totalChannelCents = data.providerBreakdown.reduce((acc, p) => acc + p.amountCents, 0);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Executive Command Center"
        description="Real-time institutional position across tuition collections, operating expenditure, payroll, enrollment, and stock valuation"
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="erp-select pr-8 font-medium text-slate-700"
                aria-label="Filter by campus branch"
              >
                <option value="">All Branches ({kpis.totalBranches})</option>
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-[#F1F6FF] border border-[#DCEBFF] rounded-lg">
              {[
                { key: 'today', label: 'Today' },
                { key: 'week', label: 'Week' },
                { key: 'month', label: 'Month' },
                { key: 'semester', label: 'Semester' },
                { key: 'year', label: 'Year' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRange(opt.key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                    range === opt.key
                      ? 'bg-[#0066FF] text-white shadow-[0_1px_6px_rgba(0,102,255,0.28)]'
                      : 'text-slate-600 hover:text-[#0052CC]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      {/* Primary Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="erp-card-interactive p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-slate-500">{t(locale, 'totalIncome')}</div>
              <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight mt-1.5">
                {formatETB(kpis.totalIncomeCents)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#EEF5FF] border border-[#DCEBFF] flex items-center justify-center text-[#0066FF] shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-mono tabular-nums">
              Today: <strong className="text-[#0052CC]">{formatETB(kpis.todayCollectionCents)}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-0.5 text-[#0066FF] font-semibold hover:underline cursor-pointer"
            >
              <span>Ledger</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="erp-card-interactive p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-slate-500">{t(locale, 'outstandingFees')}</div>
              <div className="text-2xl font-bold text-rose-600 font-mono tabular-nums tracking-tight mt-1.5">
                {formatETB(kpis.totalOutstandingFeesCents)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200/70 flex items-center justify-center text-rose-600 shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">{data.overdueInvoiceCount} overdue invoices</span>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-0.5 text-[#0066FF] font-semibold hover:underline cursor-pointer"
            >
              <span>Review</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="erp-card-interactive p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-slate-500">{t(locale, 'totalExpenses')}</div>
              <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight mt-1.5">
                {formatETB(kpis.totalExpensesCents)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-mono tabular-nums">
              Payroll: <strong className="text-slate-800">{formatCompactETB(kpis.payrollExpenditureCents)}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="inline-flex items-center gap-0.5 text-[#0066FF] font-semibold hover:underline cursor-pointer"
            >
              <span>Expenses</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="erp-card-interactive p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-slate-500">{t(locale, 'netOperatingIncome')}</div>
              <div
                className={`text-2xl font-bold font-mono tabular-nums tracking-tight mt-1.5 ${
                  kpis.netOperatingIncomeCents >= 0 ? 'text-[#0052CC]' : 'text-rose-600'
                }`}
              >
                {formatETB(kpis.netOperatingIncomeCents)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#EEF5FF] border border-[#DCEBFF] flex items-center justify-center text-[#0066FF] shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Collection Rate</span>
              <span className="font-mono font-bold text-[#0052CC] tabular-nums">
                {kpis.collectionRatePercent}% Collected
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0066FF] to-[#00B4FF] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, kpis.collectionRatePercent))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Unified Operational Summary Strip */}
      <div className="erp-card overflow-hidden grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
        {[
          { label: 'Students (Reg / Active)', value: `${kpis.totalRegisteredStudents} / ${kpis.totalActiveStudents}`, sub: 'View registry', tab: 'students' },
          { label: 'Staff / Teachers', value: `${kpis.totalEmployees} / ${kpis.totalTeachers}`, sub: `${attendanceStats.present} present today`, tab: 'employees' },
          { label: 'Classes & Campuses', value: `${kpis.totalClasses} / ${kpis.totalBranches}`, sub: 'Inspect capacity', tab: 'classes' },
          { label: 'Monthly Revenue', value: formatCompactETB(kpis.monthlyRevenueCents), sub: 'Current period', tab: 'payments' },
          { label: 'Inventory Valuation', value: formatCompactETB(kpis.inventoryValuationCents), sub: `${data.lowStockCount} low stock`, tab: 'inventory' },
          { label: 'Vendor Payables', value: formatCompactETB(kpis.supplierPayableCents), sub: 'Supplier ledger', tab: 'suppliers' },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.tab)}
            className="group text-left p-4 hover:bg-[#F4F8FF] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-slate-500 truncate">{item.label}</div>
            <div className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-1 truncate">
              {item.value}
            </div>
            <div className="text-[11px] font-medium text-[#0066FF] mt-1.5 flex items-center gap-1 truncate group-hover:underline">
              <span>{item.sub}</span>
              <ArrowUpRight className="w-3 h-3 shrink-0" />
            </div>
          </button>
        ))}
      </div>

      {/* Campus Operations Strip */}
      {data.campusMetrics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {[
            {
              label: 'Pending Admissions',
              value: data.campusMetrics.pendingAdmissions,
              sub: 'Review applicants',
              tab: 'admissions',
              icon: UserPlus,
            },
            {
              label: 'Active Library Loans',
              value: data.campusMetrics.activeLibraryLoans,
              sub: 'Circulation desk',
              tab: 'library',
              icon: BookOpen,
            },
            {
              label: 'Bus Route Riders',
              value: data.campusMetrics.transportRiders,
              sub: 'Fleet roster',
              tab: 'transport',
              icon: Bus,
            },
            {
              label: 'Clinic Visits Today',
              value: data.campusMetrics.clinicVisitsToday,
              sub: 'Infirmary & care',
              tab: 'studentCare',
              icon: HeartPulse,
            },
            {
              label: 'Open Purchase Orders',
              value: data.campusMetrics.openPurchaseOrders,
              sub: 'Vendor procurement',
              tab: 'suppliers',
              icon: ClipboardList,
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={() => onNavigate(tile.tab)}
                className="erp-card-interactive p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 truncate">{tile.label}</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {tile.value}
                  </div>
                  <div className="text-[11px] font-semibold text-[#0066FF] mt-1 flex items-center gap-0.5 truncate">
                    <span>{tile.sub}</span>
                    <ArrowUpRight className="w-3 h-3 shrink-0" />
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-[#EEF5FF] border border-[#DCEBFF] flex items-center justify-center text-[#0066FF] shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 erp-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">Revenue vs. Operating Expenditure</h3>
              <p className="text-xs text-slate-500 mt-0.5">Monthly cash flow trajectory in Ethiopian Birr (ETB)</p>
            </div>
            <div className="flex items-center gap-3 flex-wrap text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0066FF]" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#00B4FF]" />
                Expenses
              </span>
              <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F1F6FF] border border-[#DCEBFF] rounded-md">
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                    chartMode === 'area' ? 'bg-[#0066FF] text-white' : 'text-slate-600 hover:text-[#0052CC]'
                  }`}
                >
                  Area
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('bar')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                    chartMode === 'bar' ? 'bg-[#0066FF] text-white' : 'text-slate-600 hover:text-[#0052CC]'
                  }`}
                >
                  Bars
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('accounting')}
                className="text-xs font-semibold text-[#0066FF] hover:underline cursor-pointer"
              >
                General Ledger
              </button>
            </div>
          </div>
          <div className="h-68">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              {chartMode === 'area' ? (
                <AreaChart data={data.cashFlowTrend} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="neonRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0066FF" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0066FF" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="neonExpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00B4FF" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#00B4FF" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={58} />
                  <Tooltip
                    formatter={(value: unknown) => `${Number(value).toLocaleString()} ETB`}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '10px',
                      borderColor: '#DCEBFF',
                      boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                  <Area type="monotone" dataKey="revenueEtb" name="Revenue" stroke="#0066FF" fill="url(#neonRevGrad)" strokeWidth={2.5} />
                  <Area type="monotone" dataKey="expenseEtb" name="Expenses" stroke="#00B4FF" fill="url(#neonExpGrad)" strokeWidth={2} />
                </AreaChart>
              ) : (
                <BarChart data={data.cashFlowTrend} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={58} />
                  <Tooltip
                    formatter={(value: unknown) => `${Number(value).toLocaleString()} ETB`}
                    cursor={{ fill: '#F4F8FF' }}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '10px',
                      borderColor: '#DCEBFF',
                      boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                  <Bar dataKey="revenueEtb" name="Revenue" fill="#0066FF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenseEtb" name="Expenses" fill="#00B4FF" radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="erp-card p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between mb-3">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">Collections by Channel</h3>
              <p className="text-xs text-slate-500 mt-0.5">Ethiopian gateway distribution</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-semibold text-[#0066FF] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>

          {data.providerBreakdown.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-400">
              No payments recorded yet.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative h-44">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={data.providerBreakdown.map((p) => ({
                        name: p.provider,
                        value: Math.round(p.amountCents / 100),
                      }))}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {data.providerBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: unknown) => `${Number(v).toLocaleString()} ETB`} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Verified</div>
                  <div className="text-xs font-bold font-mono text-slate-900 tabular-nums">
                    {formatCompactETB(totalChannelCents)}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {data.providerBreakdown.map((p, idx) => (
                  <div key={p.provider} className="flex items-center justify-between py-2">
                    <span className="font-medium text-slate-700 flex items-center gap-2">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span>{p.provider}</span>
                      <span className="text-slate-400 font-mono">({p.count})</span>
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {formatETB(p.amountCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="erp-card p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">Fee Collection & Receivables by Grade</h3>
              <p className="text-xs text-slate-500 mt-0.5">Identifies grade cohorts carrying open tuition balances</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-semibold text-[#0066FF] hover:underline cursor-pointer"
            >
              Student Ledger
            </button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={data.gradeFinance} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                <XAxis dataKey="grade" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={58} />
                <Tooltip
                  formatter={(v: unknown) => `${Number(v).toLocaleString()} ETB`}
                  cursor={{ fill: '#F4F8FF' }}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '10px',
                    borderColor: '#DCEBFF',
                    boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
                  }}
                />
                <Bar dataKey="collectedEtb" name="Collected (ETB)" fill="#0066FF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outstandingEtb" name="Outstanding (ETB)" fill="#BFDBFE" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="erp-card p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">Classroom Occupancy & Staff Presence</h3>
              <p className="text-xs text-slate-500 mt-0.5">Seat utilization across active sections and today&apos;s staff roll</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-[#0066FF] hover:underline cursor-pointer"
            >
              Attendance Log
            </button>
          </div>

          <div className="grid grid-cols-4 divide-x divide-[#DCEBFF] bg-[#F8FBFF] border border-[#DCEBFF] rounded-lg mb-5 text-center py-2.5">
            <div>
              <div className="text-[11px] text-slate-500">Present</div>
              <div className="text-base font-bold text-[#0066FF] font-mono tabular-nums mt-0.5">{attendanceStats.present}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Late</div>
              <div className="text-base font-bold text-amber-700 font-mono tabular-nums mt-0.5">{attendanceStats.late}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Absent</div>
              <div className="text-base font-bold text-rose-600 font-mono tabular-nums mt-0.5">{attendanceStats.absent}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">On Leave</div>
              <div className="text-base font-bold text-slate-700 font-mono tabular-nums mt-0.5">{attendanceStats.onLeave}</div>
            </div>
          </div>

          <div className="space-y-3">
            {data.classOccupancy.map((cls) => (
              <div key={cls.name}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#0066FF]" />
                    <span>{cls.name}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    <strong className="text-slate-900">{cls.enrolled}</strong>/{cls.capacity} · {cls.occupancyPercent}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${cls.occupancyPercent >= 90 ? 'bg-[#00B4FF]' : 'bg-[#0066FF]'}`}
                    style={{ width: `${Math.min(100, cls.occupancyPercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
