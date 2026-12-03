import React, { useEffect, useState } from 'react';
import { CreditCard, Printer, RotateCcw, Search, CheckCircle2, Plus, ShieldCheck, FilePlus2, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatETB, formatAddisTime } from '../lib/i18n';
import {
  CsvExportButton,
  LoadingRows,
  Modal,
  NoticeBanner,
  SectionHeader,
  StatusLabel,
  exportToCsv,
} from './shared';

interface PaymentRecord {
  id: number;
  studentCode: string;
  studentName: string;
  invoiceNumber: string;
  receiptNumber: string;
  providerCode: string;
  amountCents: number;
  status: string;
  providerReference: string;
  paidByPhone: string;
  paidByName: string;
  isSandbox: boolean;
  notes: string;
  createdAt: string;
}

interface ProviderInfo {
  id: number;
  code: string;
  displayName: string;
  mode: string;
  isEnabled: boolean;
  liveConfigured: boolean;
  spec?: { description: string; envKeys: string[] };
}

interface LookupResult {
  student: {
    id: number;
    studentCode: string;
    fullName: string;
    gradeName: string;
    sectionName: string;
    outstandingCents: number;
  };
  invoices: Array<{
    id: number;
    invoiceNumber: string;
    title: string;
    dueDate: string;
    totalCents: number;
    paidCents: number;
    balanceCents: number;
    status: string;
  }>;
  providers: ProviderInfo[];
}

const PROVIDER_MONOGRAM: Record<string, string> = {
  TELEBIRR: 'TB',
  CBE_BIRR: 'CB',
  CHAPA: 'CH',
  ARIFPAY: 'AP',
  SANTIMPAY: 'SP',
};

export function FinanceModule({
  view,
  schoolName,
  initialStudentCode,
  grades,
}: {
  view: 'payments' | 'invoices' | 'parentPortal';
  schoolName: string;
  initialStudentCode?: string;
  grades: Array<{ id: number; name: string }>;
}) {
  const [summary, setSummary] = useState<{
    totalExpectedCents: number;
    totalCollectedCents: number;
    totalOutstandingCents: number;
    totalOverdueCents: number;
    verifiedCount: number;
    failedCount: number;
    refundedCount: number;
  } | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [invoices, setInvoices] = useState<Array<{
    id: number;
    invoiceNumber: string;
    studentCode: string;
    studentName: string;
    gradeName: string;
    title: string;
    dueDate: string;
    totalCents: number;
    paidCents: number;
    balanceCents: number;
    status: string;
  }>>([]);
  const [feeStructures, setFeeStructures] = useState<Array<{
    id: number;
    name: string;
    category: string;
    gradeName: string;
    amountCents: number;
    billingCycle: string;
    latePenaltyPercent: number;
    isMandatory: boolean;
  }>>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');

  // Parent Student-ID Payment Workflow state
  const [lookupCode, setLookupCode] = useState(initialStudentCode || 'STU-2026-004');
  const [lookupData, setLookupData] = useState<LookupResult | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [payAmountEtb, setPayAmountEtb] = useState('');
  const [selectedProvider, setSelectedProvider] = useState('TELEBIRR');
  const [payerPhone, setPayerPhone] = useState('+251 911 550 101');
  const [paying, setPaying] = useState(false);
  const [receiptModal, setReceiptModal] = useState<PaymentRecord | null>(null);

  // Filters
  const [providerFilter, setProviderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showNewFee, setShowNewFee] = useState(false);
  const [showIssueInvoice, setShowIssueInvoice] = useState(false);
  const [studentsList, setStudentsList] = useState<Array<{ id: number; studentCode: string; fullName: string; gradeName: string; status: string }>>([]);
  const [invoiceForm, setInvoiceForm] = useState({
    studentId: '',
    title: 'Term Tuition & Activity Fee',
    dueDate: '2026-12-30',
    discountEtb: 0,
    items: [{ description: 'Tuition Installment', category: 'TUITION', amountEtb: 5000 }],
  });
  const [feeForm, setFeeForm] = useState({
    name: '',
    category: 'TUITION',
    amountEtb: 2500,
    gradeId: '',
    billingCycle: 'ANNUAL',
    latePenaltyPercent: 0,
    isMandatory: true,
  });

  const loadFinance = async () => {
    setLoading(true);
    try {
      const [pmtRes, invRes, feeRes, stRes] = await Promise.all([
        apiFetch<{ summary: typeof summary; payments: PaymentRecord[]; providers: ProviderInfo[] }>('/api/payments'),
        apiFetch<{ invoices: typeof invoices }>('/api/invoices'),
        apiFetch<{ feeStructures: typeof feeStructures }>('/api/fee-structures'),
        apiFetch<{ students: typeof studentsList }>('/api/students').catch(() => ({ students: [] })),
      ]);
      setSummary(pmtRes.summary);
      setPayments(pmtRes.payments);
      setProviders(pmtRes.providers);
      setInvoices(invRes.invoices);
      setFeeStructures(feeRes.feeStructures);
      const activeSt = stRes.students.filter((s) => s.status === 'ACTIVE');
      setStudentsList(activeSt);
      if (activeSt.length > 0 && !invoiceForm.studentId) {
        setInvoiceForm((f) => ({ ...f, studentId: String(activeSt[0].id) }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load financial data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFinance();
  }, [view]);

  useEffect(() => {
    if (initialStudentCode) {
      setLookupCode(initialStudentCode);
    }
  }, [initialStudentCode]);

  useEffect(() => {
    if (view === 'parentPortal' || view === 'payments') {
      const targetCode = (initialStudentCode || lookupCode).trim();
      if (targetCode && lookupData?.student.studentCode !== targetCode) {
        handleLookup(targetCode);
      }
    }
  }, [view, initialStudentCode]);

  const handleLookup = async (codeOverride?: string) => {
    const code = (codeOverride ?? lookupCode).trim();
    if (!code) return;
    setErrorMsg('');
    try {
      const res = await apiFetch<LookupResult>(`/api/payments/lookup/${encodeURIComponent(code)}`);
      setLookupData(res);
      const unpaid = res.invoices.find((i) => i.balanceCents > 0);
      if (unpaid) {
        setSelectedInvoiceId(unpaid.id);
        setPayAmountEtb((unpaid.balanceCents / 100).toFixed(2));
      } else {
        setSelectedInvoiceId(null);
        setPayAmountEtb('');
      }
    } catch (err) {
      setLookupData(null);
      setErrorMsg(err instanceof Error ? err.message : 'Student ID lookup failed.');
    }
  };

  const handlePaySubmit = async (e: React.FormEvent, simulateFailure = false) => {
    e.preventDefault();
    if (!lookupData || !selectedInvoiceId) return;
    setPaying(true);
    setErrorMsg('');
    try {
      const idempotencyKey = `pay-${lookupData.student.studentCode}-${selectedInvoiceId}-${Date.now()}`;
      const res = await apiFetch<{
        payment: PaymentRecord;
        checkoutUrl?: string;
        student: { studentCode: string; fullName: string };
      }>('/api/payments/initiate', {
        method: 'POST',
        body: JSON.stringify({
          studentCode: lookupData.student.studentCode,
          invoiceId: selectedInvoiceId,
          providerCode: selectedProvider,
          amountEtb: Number(payAmountEtb),
          paidByPhone: payerPhone,
          idempotencyKey,
          simulateFailure,
        }),
      });

      if (res.checkoutUrl) {
        setNotice(`Redirect link created by gateway. Pending signed webhook confirmation.`);
      } else if (res.payment.status === 'VERIFIED') {
        setReceiptModal({
          ...res.payment,
          studentCode: res.student.studentCode,
          studentName: res.student.fullName,
          invoiceNumber:
            lookupData.invoices.find((i) => i.id === selectedInvoiceId)?.invoiceNumber || '',
        });
        setNotice(`Payment verified server-side. Receipt ${res.payment.receiptNumber} issued.`);
      } else {
        setErrorMsg(`Payment status: ${res.payment.status}. ${res.payment.notes}`);
      }
      await handleLookup(lookupData.student.studentCode);
      await loadFinance();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setPaying(false);
    }
  };

  const handleRefund = async (paymentId: number) => {
    try {
      await apiFetch(`/api/payments/${paymentId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Accountant-approved tuition adjustment refund' }),
      });
      setNotice('Refund processed and reversing double-entry journal posted.');
      await loadFinance();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Refund failed.');
    }
  };

  const handleWaiveInvoice = async (invoiceId: number) => {
    try {
      await apiFetch(`/api/invoices/${invoiceId}/waive`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: 'Approved bursar scholarship / hardship waiver' }),
      });
      setNotice('Invoice balance waived and contra-revenue journal recorded.');
      await loadFinance();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Waiver failed.');
    }
  };

  const handleCreateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/fee-structures', {
        method: 'POST',
        body: JSON.stringify({
          ...feeForm,
          amountEtb: Number(feeForm.amountEtb),
          gradeId: feeForm.gradeId ? Number(feeForm.gradeId) : null,
          latePenaltyPercent: Number(feeForm.latePenaltyPercent),
        }),
      });
      setShowNewFee(false);
      setNotice('Fee structure saved.');
      await loadFinance();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save fee structure.');
    }
  };

  const handleIssueInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/invoices', {
        method: 'POST',
        body: JSON.stringify({
          studentId: Number(invoiceForm.studentId),
          title: invoiceForm.title,
          dueDate: invoiceForm.dueDate,
          discountEtb: Number(invoiceForm.discountEtb) || 0,
          items: invoiceForm.items.map((it) => ({
            description: it.description,
            category: it.category,
            amountEtb: Number(it.amountEtb),
          })),
        }),
      });
      setShowIssueInvoice(false);
      setNotice('Custom student invoice issued and posted to Accounts Receivable (1100).');
      await loadFinance();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to issue student invoice.');
    }
  };

  const filteredPayments = payments.filter((p) => {
    if (providerFilter && p.providerCode !== providerFilter) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <NoticeBanner notice={notice} error={errorMsg} onDismissNotice={() => setNotice('')} />

      {/* Parent Student-ID Payment Terminal */}
      {(view === 'parentPortal' || view === 'payments') && (
        <div className="erp-card overflow-hidden">
          <div className="px-6 py-4 bg-[#FAFCFF] border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Parent Fee Checkout Terminal (Pay by Student ID)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Look up any student balance by Student ID and process partial or full fee settlement
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0052CC] bg-[#EEF5FF] border border-[#BFDBFE] px-2.5 py-1 rounded-md whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0066FF]" />
              <span>Sandbox Preview · Payments Ready Later</span>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                  placeholder="Enter Student ID (e.g. STU-2026-004)"
                  className="erp-input pl-9 py-2.5 font-mono text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => handleLookup()}
                className="erp-btn-primary py-2.5 px-5"
              >
                Retrieve Balance
              </button>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span>Quick IDs:</span>
                {['STU-2026-001', 'STU-2026-004', 'STU-2026-007'].map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setLookupCode(id);
                      handleLookup(id);
                    }}
                    className={`px-2 py-1 font-mono rounded border transition-colors cursor-pointer ${
                      lookupCode === id
                        ? 'bg-[#EEF5FF] border-[#0066FF] text-[#0052CC] font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-[#BFDBFE]'
                    }`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>

            {lookupData && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 bg-[#F8FAFF] border border-[#DCEBFF] rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-[#0052CC] font-bold">{lookupData.student.studentCode}</div>
                      <div className="text-base font-bold text-slate-900 mt-0.5">{lookupData.student.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {lookupData.student.gradeName} · {lookupData.student.sectionName}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">Outstanding</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-rose-600">
                        {formatETB(lookupData.student.outstandingCents)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Select Open Invoice</div>
                    {lookupData.invoices.map((inv) => {
                      const active = selectedInvoiceId === inv.id;
                      return (
                        <button
                          key={inv.id}
                          type="button"
                          disabled={inv.balanceCents <= 0}
                          onClick={() => {
                            setSelectedInvoiceId(inv.id);
                            setPayAmountEtb((inv.balanceCents / 100).toFixed(2));
                          }}
                          className={`w-full text-left p-3.5 border rounded-xl text-xs transition-all cursor-pointer ${
                            active
                              ? 'border-[#0066FF] bg-[#EEF5FF]/70 shadow-[0_0_0_2px_rgba(0,102,255,0.12)]'
                              : 'border-slate-200 bg-white hover:border-[#BFDBFE] hover:bg-[#F8FAFF]'
                          } disabled:opacity-60 disabled:cursor-not-allowed`}
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</span>
                            <StatusLabel status={inv.status} />
                          </div>
                          <div className="text-slate-600 mt-1">{inv.title}</div>
                          <div className="flex justify-between font-mono tabular-nums mt-2 pt-2 border-t border-slate-100 text-slate-700">
                            <span>Total: {formatETB(inv.totalCents)}</span>
                            <span>Due: <strong className="text-slate-900">{formatETB(inv.balanceCents)}</strong></span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  {selectedInvoiceId ? (
                    <form onSubmit={(e) => handlePaySubmit(e, false)} className="space-y-5 p-5 border border-slate-200/90 rounded-xl bg-white">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="text-sm font-bold text-slate-900">Ethiopian Payment Gateway</div>
                        <div className="text-xs text-slate-500 font-mono">Currency: ETB</div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {lookupData.providers.map((p) => {
                          const selected = selectedProvider === p.code;
                          return (
                            <button
                              key={p.code}
                              type="button"
                              onClick={() => setSelectedProvider(p.code)}
                              className={`p-3 text-left border rounded-xl text-xs transition-all flex items-center gap-2.5 cursor-pointer ${
                                selected
                                  ? 'border-[#0066FF] bg-[#EEF5FF] text-[#003D99] shadow-[0_0_0_2px_rgba(0,102,255,0.12)]'
                                  : 'border-slate-200 text-slate-700 hover:border-[#BFDBFE] hover:bg-[#F8FAFF]'
                              }`}
                            >
                              <div
                                className={`w-7 h-7 rounded-lg font-mono font-bold text-[11px] flex items-center justify-center shrink-0 ${
                                  selected ? 'bg-[#0066FF] text-white' : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {PROVIDER_MONOGRAM[p.code] || p.code.slice(0, 2)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold truncate">{p.displayName}</div>
                                <div className="text-[10px] text-slate-500">
                                  {p.liveConfigured ? 'Live API' : 'Sandbox'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1.5">Amount to Pay (ETB)</label>
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            required
                            value={payAmountEtb}
                            onChange={(e) => setPayAmountEtb(e.target.value)}
                            className="erp-input font-mono text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1.5">Payer Mobile (Telebirr / CBE)</label>
                          <input
                            type="text"
                            value={payerPhone}
                            onChange={(e) => setPayerPhone(e.target.value)}
                            className="erp-input font-mono text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
                        <button type="submit" disabled={paying} className="erp-btn-primary flex-1 py-2.5">
                          <CreditCard className="w-4 h-4" />
                          <span>{paying ? 'Verifying on Server...' : `Confirm & Pay ${payAmountEtb || '0'} ETB`}</span>
                        </button>
                        <button
                          type="button"
                          disabled={paying}
                          onClick={(e) => handlePaySubmit(e, true)}
                          className="px-3.5 py-2.5 text-xs font-semibold text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50 cursor-pointer"
                        >
                          Simulate Failure
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="p-8 border border-[#BFDBFE] bg-[#F4F8FF] rounded-xl flex items-center gap-4 text-xs text-[#003D99]">
                      <div className="w-10 h-10 rounded-xl bg-[#0066FF] text-white flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold">All Invoices Settled</div>
                        <p className="text-[#0052CC] mt-0.5">This student currently carries a 0.00 ETB tuition balance.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {view === 'payments' && summary && (
        <>
          <SectionHeader
            title="Payment Operations & Reconciliation"
            description="Server-verified Ethiopian gateway transactions, idempotency protection, and refund controls"
            actions={
              <CsvExportButton
                onClick={() =>
                  exportToCsv(
                    'payments-report.csv',
                    filteredPayments.map((p) => ({
                      Receipt: p.receiptNumber,
                      StudentID: p.studentCode,
                      Student: p.studentName,
                      Invoice: p.invoiceNumber,
                      Provider: p.providerCode,
                      AmountETB: (p.amountCents / 100).toFixed(2),
                      Status: p.status,
                      Reference: p.providerReference,
                      Mode: p.isSandbox ? 'SANDBOX' : 'LIVE',
                    }))
                  )
                }
              />
            }
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="erp-card p-4">
              <div className="text-xs font-medium text-slate-500">Total Expected Fees</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                {formatETB(summary.totalExpectedCents)}
              </div>
            </div>
            <div className="erp-card p-4">
              <div className="text-xs font-medium text-slate-500">Collected & Verified</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#0066FF] mt-1.5">
                {formatETB(summary.totalCollectedCents)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{summary.verifiedCount} verified transactions</div>
            </div>
            <div className="erp-card p-4">
              <div className="text-xs font-medium text-slate-500">Outstanding Receivables</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1.5">
                {formatETB(summary.totalOutstandingCents)}
              </div>
            </div>
            <div className="erp-card p-4">
              <div className="text-xs font-medium text-slate-500">Overdue Balances</div>
              <div className="text-xl font-bold font-mono tabular-nums text-rose-600 mt-1.5">
                {formatETB(summary.totalOverdueCents)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {summary.failedCount} failed · {summary.refundedCount} refunded
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <select value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)} className="erp-select">
              <option value="">All Providers</option>
              {providers.map((p) => (
                <option key={p.code} value={p.code}>{p.displayName}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="erp-select">
              <option value="">All Statuses</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
              <option value="REFUNDED">REFUNDED</option>
            </select>
          </div>

          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="erp-th">Receipt #</th>
                  <th className="erp-th">Student</th>
                  <th className="erp-th">Provider</th>
                  <th className="erp-th">Gateway Ref</th>
                  <th className="erp-th text-right">Amount</th>
                  <th className="erp-th">Status</th>
                  <th className="erp-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFF] transition-colors">
                    <td className="erp-td font-mono font-semibold text-slate-900">{p.receiptNumber}</td>
                    <td className="erp-td">
                      <span className="font-mono font-semibold text-[#0052CC]">{p.studentCode}</span> · {p.studentName}
                    </td>
                    <td className="erp-td">
                      {p.providerCode}
                      {p.isSandbox && <span className="text-[11px] text-[#0066FF] ml-1.5">(Sandbox)</span>}
                    </td>
                    <td className="erp-td font-mono text-slate-600">{p.providerReference}</td>
                    <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">
                      {formatETB(p.amountCents)}
                    </td>
                    <td className="erp-td"><StatusLabel status={p.status} /></td>
                    <td className="erp-td text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setReceiptModal(p)}
                        className="text-[#0066FF] hover:underline font-semibold cursor-pointer"
                      >
                        Receipt
                      </button>
                      {p.status === 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={() => handleRefund(p.id)}
                          className="text-rose-700 hover:underline inline-flex items-center gap-1 font-medium cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Refund</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {view === 'invoices' && (
        <>
          <SectionHeader
            title="Fee Structures & Student Invoices"
            description="Configurable Ethiopian Birr fee schedules, scholarship waivers, and live invoice balances"
            actions={
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" onClick={() => setShowIssueInvoice(true)} className="erp-btn-secondary">
                  <FilePlus2 className="w-3.5 h-3.5 text-[#0066FF]" />
                  <span>Issue Student Invoice</span>
                </button>
                <button type="button" onClick={() => setShowNewFee(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Fee Structure</span>
                </button>
              </div>
            }
          />

          {loading ? (
            <LoadingRows />
          ) : (
            <div className="space-y-6">
              <div className="erp-table-wrap">
                <div className="px-4 py-3 border-b border-slate-200/80 text-xs font-bold uppercase tracking-wider text-slate-500 bg-[#FAFCFF]">
                  Configured School Fee Structures
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="erp-th">Fee Name</th>
                      <th className="erp-th">Category</th>
                      <th className="erp-th">Scope</th>
                      <th className="erp-th">Billing Cycle</th>
                      <th className="erp-th text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {feeStructures.map((f) => (
                      <tr key={f.id} className="hover:bg-[#F8FAFF] transition-colors">
                        <td className="erp-td font-semibold text-slate-900">{f.name}</td>
                        <td className="erp-td text-slate-600">{f.category}</td>
                        <td className="erp-td text-slate-600">{f.gradeName}</td>
                        <td className="erp-td text-slate-600">{f.billingCycle}</td>
                        <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">
                          {formatETB(f.amountCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="erp-table-wrap">
                <div className="px-4 py-3 border-b border-slate-200/80 flex justify-between items-center bg-[#FAFCFF]">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Generated Student Invoices</span>
                  <CsvExportButton
                    onClick={() =>
                      exportToCsv(
                        'invoices.csv',
                        invoices.map((i) => ({
                          Invoice: i.invoiceNumber,
                          StudentID: i.studentCode,
                          Student: i.studentName,
                          TotalETB: (i.totalCents / 100).toFixed(2),
                          PaidETB: (i.paidCents / 100).toFixed(2),
                          BalanceETB: (i.balanceCents / 100).toFixed(2),
                          Status: i.status,
                        }))
                      )
                    }
                  />
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="erp-th">Invoice #</th>
                      <th className="erp-th">Student</th>
                      <th className="erp-th">Due Date</th>
                      <th className="erp-th text-right">Total</th>
                      <th className="erp-th text-right">Paid</th>
                      <th className="erp-th text-right">Balance</th>
                      <th className="erp-th">Status</th>
                      <th className="erp-th text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F8FAFF] transition-colors">
                        <td className="erp-td font-mono font-semibold text-slate-900">{inv.invoiceNumber}</td>
                        <td className="erp-td">
                          <span className="font-mono font-semibold text-[#0052CC]">{inv.studentCode}</span> · {inv.studentName}
                        </td>
                        <td className="erp-td font-mono text-slate-600">{inv.dueDate}</td>
                        <td className="erp-td text-right font-mono tabular-nums">{formatETB(inv.totalCents)}</td>
                        <td className="erp-td text-right font-mono tabular-nums text-[#0066FF]">{formatETB(inv.paidCents)}</td>
                        <td className="erp-td text-right font-mono tabular-nums font-bold">{formatETB(inv.balanceCents)}</td>
                        <td className="erp-td"><StatusLabel status={inv.status} /></td>
                        <td className="erp-td text-right">
                          {inv.balanceCents > 0 && (
                            <button
                              type="button"
                              onClick={() => handleWaiveInvoice(inv.id)}
                              className="text-[#0066FF] hover:underline font-semibold cursor-pointer"
                            >
                              Waive Balance
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Official Digital Receipt Modal */}
      <Modal
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Official Digital Payment Receipt"
        subtitle={schoolName}
      >
        {receiptModal && (
          <div className="space-y-4 text-xs">
            <div className="border border-[#BFDBFE] rounded-xl overflow-hidden bg-white">
              <div className="px-5 py-3.5 bg-[#0066FF] text-white flex justify-between items-center">
                <span className="font-bold text-sm">{schoolName}</span>
                <span className="font-mono font-semibold">{receiptModal.receiptNumber}</span>
              </div>
              <div className="p-5 space-y-3 bg-[#F8FAFF]">
                <div className="grid grid-cols-2 gap-3">
                  <div><span className="text-slate-500 block">Student ID</span><strong className="font-mono text-slate-900">{receiptModal.studentCode}</strong></div>
                  <div><span className="text-slate-500 block">Student Name</span><strong className="text-slate-900">{receiptModal.studentName}</strong></div>
                  <div><span className="text-slate-500 block">Invoice Ref</span><span className="font-mono text-slate-800">{receiptModal.invoiceNumber}</span></div>
                  <div><span className="text-slate-500 block">Timestamp</span><span className="text-slate-800">{formatAddisTime(receiptModal.createdAt)}</span></div>
                  <div><span className="text-slate-500 block">Payment Channel</span><span className="font-semibold text-slate-800">{receiptModal.providerCode} {receiptModal.isSandbox ? '(Sandbox)' : ''}</span></div>
                  <div><span className="text-slate-500 block">Gateway Reference</span><span className="font-mono text-slate-800">{receiptModal.providerReference}</span></div>
                </div>
                <div className="pt-3 border-t border-[#DCEBFF] flex justify-between items-center">
                  <span className="font-bold text-slate-700">Verified Amount Settled</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-[#0052CC]">
                    {formatETB(receiptModal.amountCents)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
              <button type="button" onClick={() => setReceiptModal(null)} className="erp-btn-primary">
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Fee Structure Modal */}
      <Modal open={showNewFee} onClose={() => setShowNewFee(false)} title="Define Fee Structure">
        <form onSubmit={handleCreateFee} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Fee Name</label>
            <input required value={feeForm.name} onChange={(e) => setFeeForm({ ...feeForm, name: e.target.value })} placeholder="e.g. Science Laboratory Fee" className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select value={feeForm.category} onChange={(e) => setFeeForm({ ...feeForm, category: e.target.value })} className="erp-select w-full">
                {['TUITION', 'REGISTRATION', 'EXAMINATION', 'LABORATORY', 'TRANSPORT', 'LIBRARY', 'UNIFORM', 'OTHER'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount (ETB)</label>
              <input type="number" required min="1" value={feeForm.amountEtb} onChange={(e) => setFeeForm({ ...feeForm, amountEtb: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Grade Scope</label>
              <select value={feeForm.gradeId} onChange={(e) => setFeeForm({ ...feeForm, gradeId: e.target.value })} className="erp-select w-full">
                <option value="">All Grades</option>
                {grades.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Billing Cycle</label>
              <select value={feeForm.billingCycle} onChange={(e) => setFeeForm({ ...feeForm, billingCycle: e.target.value })} className="erp-select w-full">
                {['MONTHLY', 'QUARTERLY', 'SEMESTER', 'ANNUAL', 'ONE_TIME'].map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowNewFee(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Fee</button>
          </div>
        </form>
      </Modal>

      {/* Issue Student Invoice Modal */}
      <Modal
        open={showIssueInvoice}
        onClose={() => setShowIssueInvoice(false)}
        title="Issue Student Invoice"
        subtitle="Generates an official fee invoice and posts double-entry receivable accrual"
      >
        <form onSubmit={handleIssueInvoice} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student</label>
              <select
                required
                value={invoiceForm.studentId}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, studentId: e.target.value })}
                className="erp-select w-full"
              >
                {studentsList.map((st) => (
                  <option key={st.id} value={String(st.id)}>
                    {st.studentCode} · {st.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={invoiceForm.dueDate}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                className="erp-input font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Invoice Title</label>
              <input
                required
                value={invoiceForm.title}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, title: e.target.value })}
                className="erp-input"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Discount (ETB)</label>
              <input
                type="number"
                min={0}
                value={invoiceForm.discountEtb}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, discountEtb: Number(e.target.value) })}
                className="erp-input font-mono"
              />
            </div>
          </div>

          {feeStructures.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Quick-add from schedule:</span>
              {feeStructures.slice(0, 4).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() =>
                    setInvoiceForm((prev) => ({
                      ...prev,
                      items: [...prev.items, { description: f.name, category: f.category, amountEtb: f.amountCents / 100 }],
                    }))
                  }
                  className="px-2 py-0.5 text-[11px] font-medium bg-[#EEF5FF] text-[#0052CC] border border-[#BFDBFE] rounded hover:bg-[#DCEBFF] cursor-pointer"
                >
                  + {f.name}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setInvoiceForm((prev) => ({
                    ...prev,
                    items: [...prev.items, { description: 'Fee Item', category: 'OTHER', amountEtb: 500 }],
                  }))
                }
                className="text-[#0066FF] font-semibold hover:underline cursor-pointer"
              >
                + Add Line
              </button>
            </div>
            {invoiceForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  required
                  value={item.description}
                  onChange={(e) => {
                    const next = [...invoiceForm.items];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setInvoiceForm({ ...invoiceForm, items: next });
                  }}
                  placeholder="Description"
                  className="erp-input col-span-5"
                />
                <select
                  value={item.category}
                  onChange={(e) => {
                    const next = [...invoiceForm.items];
                    next[idx] = { ...next[idx], category: e.target.value };
                    setInvoiceForm({ ...invoiceForm, items: next });
                  }}
                  className="erp-select col-span-3"
                >
                  {['TUITION', 'REGISTRATION', 'EXAMINATION', 'LABORATORY', 'TRANSPORT', 'LIBRARY', 'UNIFORM', 'OTHER'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={item.amountEtb}
                  onChange={(e) => {
                    const next = [...invoiceForm.items];
                    next[idx] = { ...next[idx], amountEtb: Number(e.target.value) };
                    setInvoiceForm({ ...invoiceForm, items: next });
                  }}
                  className="erp-input font-mono col-span-3"
                />
                {invoiceForm.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setInvoiceForm((prev) => ({
                        ...prev,
                        items: prev.items.filter((_, i) => i !== idx),
                      }))
                    }
                    className="col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    aria-label="Remove line"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowIssueInvoice(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Issue Invoice</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
