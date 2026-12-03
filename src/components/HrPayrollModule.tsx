import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Plus,
  Printer,
  QrCode,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatETB } from '../lib/i18n';
import {
  CsvExportButton,
  EmptyState,
  LoadingRows,
  Modal,
  NoticeBanner,
  SectionHeader,
  StatusLabel,
  exportToCsv,
} from './shared';

interface Employee {
  id: number;
  employeeCode: string;
  fullName: string;
  department: string;
  position: string;
  employmentType: string;
  isTeacher: boolean;
  baseSalaryCents: number;
  transportAllowanceCents: number;
  housingAllowanceCents: number;
  phone: string;
  email: string;
  hireDate: string;
  bankName: string;
  bankAccount: string;
  status: string;
}

interface Payslip {
  id: number;
  employeeCode: string;
  employeeName: string;
  department: string;
  bankAccount: string;
  baseSalaryCents: number;
  allowancesCents: number;
  unpaidLeaveDeductionCents: number;
  grossSalaryCents: number;
  incomeTaxCents: number;
  employeePensionCents: number;
  employerPensionCents: number;
  netSalaryCents: number;
  paymentStatus: string;
  paymentReference: string;
}

interface PayrollRun {
  id: number;
  periodMonth: string;
  ethiopianMonth: string;
  status: string;
  totalGrossCents: number;
  totalTaxCents: number;
  totalPensionCents: number;
  totalNetCents: number;
  payslips: Payslip[];
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

const PAYROLL_STAGES: Array<{ key: string; label: string }> = [
  { key: 'DRAFT', label: '1. Draft' },
  { key: 'REVIEWED', label: '2. HR Reviewed' },
  { key: 'APPROVED', label: '3. Owner Approved' },
  { key: 'PAID', label: '4. Disbursed' },
];

export function HrPayrollModule({
  view,
  schoolName,
}: {
  view: 'employees' | 'attendance' | 'payroll';
  schoolName: string;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attData, setAttData] = useState<{
    date: string;
    summary: { total: number; present: number; absent: number; late: number; onLeave: number };
    records: Array<{
      employeeId: number;
      employeeCode: string;
      fullName: string;
      department: string;
      position: string;
      status: string;
      checkInTime: string;
      method: string;
    }>;
    leaveRequests: Array<{
      id: number;
      employeeCode: string;
      employeeName: string;
      leaveType: string;
      startDate: string;
      endDate: string;
      daysCount: number;
      reason: string;
      status: string;
    }>;
  } | null>(null);

  const [payrollData, setPayrollData] = useState<{
    config: { employeePensionPercent: number; employerPensionPercent: number; overtimeMultiplier: number };
    runs: PayrollRun[];
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showGenPayroll, setShowGenPayroll] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [selectedSlip, setSelectedSlip] = useState<Payslip | null>(null);
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [leaveForm, setLeaveForm] = useState({
    employeeId: '',
    leaveType: 'ANNUAL' as 'ANNUAL' | 'SICK' | 'MATERNITY' | 'UNPAID' | 'EMERGENCY',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    daysCount: 2,
    reason: '',
  });

  const [empForm, setEmpForm] = useState({
    fullName: '',
    department: 'Academics',
    position: 'Teacher',
    employmentType: 'FULL_TIME',
    isTeacher: true,
    baseSalaryEtb: 16000,
    transportAllowanceEtb: 1200,
    housingAllowanceEtb: 1500,
    phone: '+251 9',
    email: '',
    bankName: 'Commercial Bank of Ethiopia',
    bankAccount: '',
  });

  const [payrollMonth, setPayrollMonth] = useState('2026-12');
  const [ethiopianMonth, setEthiopianMonth] = useState('Tahsas 2019');

  const load = async () => {
    setLoading(true);
    try {
      const [empRes, attRes, payRes] = await Promise.all([
        apiFetch<{ employees: Employee[] }>('/api/employees'),
        apiFetch<NonNullable<typeof attData>>(`/api/employee-attendance?date=${attDate}`),
        apiFetch<NonNullable<typeof payrollData>>('/api/payroll'),
      ]);
      setEmployees(empRes.employees);
      setAttData(attRes);
      setPayrollData(payRes);
      if (empRes.employees.length > 0 && !leaveForm.employeeId) {
        setLeaveForm((f) => ({ ...f, employeeId: String(empRes.employees[0].id) }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load HR & Payroll data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [view, attDate]);

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...empForm,
          baseSalaryEtb: Number(empForm.baseSalaryEtb),
          transportAllowanceEtb: Number(empForm.transportAllowanceEtb),
          housingAllowanceEtb: Number(empForm.housingAllowanceEtb),
        }),
      });
      setShowAddEmp(false);
      setNotice('Employee onboarded to institutional directory.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create employee.');
    }
  };

  const handleMarkAttendance = async (
    employeeId: number,
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'ON_LEAVE',
    method: 'MANUAL' | 'QR_CHECKIN' = 'MANUAL'
  ) => {
    try {
      await apiFetch('/api/employee-attendance', {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          attendanceDate: attDate,
          status,
          method,
        }),
      });
      setNotice(`Recorded ${status} attendance via ${method === 'QR_CHECKIN' ? 'QR Check-In' : 'HR Console'}.`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Attendance update failed.');
    }
  };

  const handleLeaveDecision = async (id: number, status: 'APPROVED' | 'REJECTED') => {
    try {
      await apiFetch(`/api/leave-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(`Leave request ${status.toLowerCase()}.`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update leave request.');
    }
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/leave-requests', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: Number(leaveForm.employeeId),
          leaveType: leaveForm.leaveType,
          startDate: leaveForm.startDate,
          endDate: leaveForm.endDate,
          daysCount: Number(leaveForm.daysCount),
          reason: leaveForm.reason,
        }),
      });
      setShowLeaveModal(false);
      setLeaveForm((f) => ({ ...f, reason: '' }));
      setNotice('Employee leave request submitted.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit leave request.');
    }
  };

  const handleGeneratePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/payroll/generate', {
        method: 'POST',
        body: JSON.stringify({ periodMonth: payrollMonth, ethiopianMonth }),
      });
      setShowGenPayroll(false);
      setNotice(`Generated payroll draft for ${payrollMonth}.`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate payroll.');
    }
  };

  const handlePayrollTransition = async (runId: number, status: 'REVIEWED' | 'APPROVED' | 'PAID') => {
    try {
      await apiFetch(`/api/payroll/${runId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(`Payroll workflow updated to ${status}.`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <NoticeBanner notice={notice} error={errorMsg} onDismissNotice={() => setNotice('')} />

      {view === 'employees' && (
        <>
          <SectionHeader
            title="Human Resources & Staff Directory"
            description="Teachers, administrative officers, salary packages, CBE bank settlement accounts, and TIN records"
            actions={
              <>
                <CsvExportButton
                  onClick={() =>
                    exportToCsv(
                      'employees.csv',
                      employees.map((e) => ({
                        Code: e.employeeCode,
                        Name: e.fullName,
                        Department: e.department,
                        Position: e.position,
                        BaseSalaryETB: (e.baseSalaryCents / 100).toFixed(2),
                        Bank: e.bankName,
                        Account: e.bankAccount,
                        Status: e.status,
                      }))
                    )
                  }
                />
                <button type="button" onClick={() => setShowAddEmp(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Employee</span>
                </button>
              </>
            }
          />
          {loading ? (
            <LoadingRows />
          ) : employees.length === 0 ? (
            <div className="erp-card">
              <EmptyState
                title="No employees registered yet"
                description="Onboard teachers and staff to enable attendance tracking and Ethiopian payroll processing."
                action={
                  <button type="button" onClick={() => setShowAddEmp(true)} className="erp-btn-primary">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Employee</span>
                  </button>
                }
              />
            </div>
          ) : (
            <div className="erp-table-wrap">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className="erp-th">Employee ID</th>
                    <th className="erp-th">Staff Member</th>
                    <th className="erp-th">Department & Role</th>
                    <th className="erp-th">Bank Settlement</th>
                    <th className="erp-th text-right">Base Salary</th>
                    <th className="erp-th">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employees.map((e) => (
                    <tr key={e.id} className="hover:bg-[#F8FAFF] transition-colors">
                      <td className="erp-td font-mono font-semibold text-[#0052CC] whitespace-nowrap">{e.employeeCode}</td>
                      <td className="erp-td">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-[#0052CC] font-bold text-[11px] flex items-center justify-center shrink-0">
                            {getInitials(e.fullName)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{e.fullName}</div>
                            <div className="text-[11px] text-slate-500">{e.email} · {e.phone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="erp-td">
                        <div className="font-medium text-slate-800">{e.department}</div>
                        <div className="text-[11px] text-slate-500">{e.position}</div>
                      </td>
                      <td className="erp-td text-slate-600">
                        <div>{e.bankName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{e.bankAccount || 'Not set'}</div>
                      </td>
                      <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatETB(e.baseSalaryCents)}
                      </td>
                      <td className="erp-td"><StatusLabel status={e.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {view === 'attendance' && attData && (
        <>
          <SectionHeader
            title="Employee Attendance & Leave Tracking"
            description="Daily check-in/check-out, QR verification, audit trail, and leave request approvals"
            actions={
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="erp-input w-auto font-mono"
              />
            }
          />

          <div className="erp-card overflow-hidden">
            <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              {[
                { label: 'Total Staff', val: attData.summary.total, cls: 'text-slate-900' },
                { label: 'Present', val: attData.summary.present, cls: 'text-[#0066FF]' },
                { label: 'Absent', val: attData.summary.absent, cls: 'text-rose-600' },
                { label: 'Late Arrival', val: attData.summary.late, cls: 'text-amber-700' },
                { label: 'On Leave', val: attData.summary.onLeave, cls: 'text-sky-700' },
              ].map((s) => (
                <div key={s.label} className="p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{s.label}</div>
                  <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${s.cls}`}>{s.val}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="erp-th">Employee</th>
                  <th className="erp-th">Department</th>
                  <th className="erp-th">Check-In & Method</th>
                  <th className="erp-th">Status</th>
                  <th className="erp-th text-right">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attData.records.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-[#F8FAFF] transition-colors">
                    <td className="erp-td">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-[#0052CC] font-bold text-[10px] flex items-center justify-center shrink-0">
                          {getInitials(r.fullName)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{r.fullName}</div>
                          <div className="font-mono text-[11px] text-[#0052CC]">{r.employeeCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="erp-td text-slate-600">
                      <div className="font-medium text-slate-800">{r.department}</div>
                      <div className="text-[11px] text-slate-500">{r.position}</div>
                    </td>
                    <td className="erp-td font-mono text-slate-600">
                      {r.checkInTime || '—'} {r.method ? `· ${r.method}` : ''}
                    </td>
                    <td className="erp-td"><StatusLabel status={r.status} /></td>
                    <td className="erp-td text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleMarkAttendance(r.employeeId, 'PRESENT', 'QR_CHECKIN')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-[#BFDBFE] bg-[#EEF5FF] text-[#0052CC] rounded-md hover:bg-[#DCEBFF] cursor-pointer"
                      >
                        <QrCode className="w-3 h-3" /> QR Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkAttendance(r.employeeId, 'LATE')}
                        className="px-2.5 py-1 text-xs font-medium border border-amber-200 text-amber-800 bg-amber-50/50 rounded-md hover:bg-amber-50 cursor-pointer"
                      >
                        Late
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkAttendance(r.employeeId, 'ABSENT')}
                        className="px-2.5 py-1 text-xs font-medium border border-rose-200 text-rose-700 bg-rose-50/50 rounded-md hover:bg-rose-50 cursor-pointer"
                      >
                        Absent
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0066FF]" />
                <h3 className="text-sm font-bold text-slate-900">Employee Leave Requests</h3>
                <span className="text-xs font-mono text-slate-500 ml-1">({attData.leaveRequests.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaveModal(true)}
                className="erp-btn-secondary py-1.5 px-3 text-xs"
              >
                <Plus className="w-3.5 h-3.5 text-[#0066FF]" />
                <span>Submit Leave Request</span>
              </button>
            </div>
            {attData.leaveRequests.length === 0 ? (
              <EmptyState title="No leave requests" description="Pending and approved staff leave records will appear here." />
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {attData.leaveRequests.map((l) => (
                  <div key={l.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F8FAFF] transition-colors">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {l.employeeName}{' '}
                        <span className="font-mono text-[#0052CC] font-medium">({l.employeeCode})</span> ·{' '}
                        <span className="text-slate-700">{l.leaveType}</span> ({l.daysCount} days)
                      </div>
                      <div className="text-slate-500 mt-0.5">{l.startDate} to {l.endDate} — {l.reason}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusLabel status={l.status} />
                      {l.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l.id, 'APPROVED')}
                            className="p-1.5 text-[#0066FF] bg-[#EEF5FF] border border-[#BFDBFE] rounded-md hover:bg-[#DCEBFF] cursor-pointer"
                            title="Approve"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l.id, 'REJECTED')}
                            className="p-1.5 text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
                            title="Reject"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {view === 'payroll' && payrollData && (
        <>
          <SectionHeader
            title="Ethiopian Payroll Processing & Payslips"
            description={`Automated progressive income tax brackets + ${payrollData.config.employeePensionPercent}% employee / ${payrollData.config.employerPensionPercent}% employer pension`}
            actions={
              <button type="button" onClick={() => setShowGenPayroll(true)} className="erp-btn-primary">
                <Plus className="w-3.5 h-3.5" />
                <span>Generate Monthly Payroll</span>
              </button>
            }
          />

          <div className="space-y-5">
            {payrollData.runs.map((run) => {
              const stageIdx = PAYROLL_STAGES.findIndex((st) => st.key === run.status);
              return (
                <div key={run.id} className="erp-card overflow-hidden">
                  <div className="px-6 py-4 bg-[#FAFCFF] border-b border-slate-200/80 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-base font-bold text-slate-900">
                            Payroll Period: {run.periodMonth} {run.ethiopianMonth ? `(${run.ethiopianMonth})` : ''}
                          </h3>
                          <StatusLabel status={run.status} />
                        </div>
                        <div className="text-xs text-slate-600 font-mono tabular-nums mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                          <span>Gross: <strong className="text-slate-900">{formatETB(run.totalGrossCents)}</strong></span>
                          <span>Income Tax: <strong className="text-rose-700">{formatETB(run.totalTaxCents)}</strong></span>
                          <span>Pension: <strong className="text-amber-700">{formatETB(run.totalPensionCents)}</strong></span>
                          <span>Net Payable: <strong className="text-[#0052CC]">{formatETB(run.totalNetCents)}</strong></span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {run.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => handlePayrollTransition(run.id, 'REVIEWED')}
                            className="erp-btn-secondary"
                          >
                            HR Mark Reviewed
                          </button>
                        )}
                        {(run.status === 'DRAFT' || run.status === 'REVIEWED') && (
                          <button
                            type="button"
                            onClick={() => handlePayrollTransition(run.id, 'APPROVED')}
                            className="erp-btn-primary"
                          >
                            Owner Approve
                          </button>
                        )}
                        {run.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handlePayrollTransition(run.id, 'PAID')}
                            className="erp-btn-primary"
                          >
                            Accountant Disburse Salaries
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 4-Stage Approval Lifecycle Stepper */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {PAYROLL_STAGES.map((stage, idx) => {
                        const completed = stageIdx >= idx;
                        const isCurrent = stageIdx === idx;
                        return (
                          <div
                            key={stage.key}
                            className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between transition-colors ${
                              isCurrent
                                ? 'bg-[#EEF5FF] border-[#0066FF] text-[#003D99] font-bold'
                                : completed
                                  ? 'bg-white border-[#BFDBFE] text-[#0052CC] font-semibold'
                                  : 'bg-white border-slate-200/80 text-slate-400'
                            }`}
                          >
                            <span>{stage.label}</span>
                            {completed && <CheckCircle2 className="w-3.5 h-3.5 text-[#0066FF] shrink-0" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr>
                          <th className="erp-th">Employee</th>
                          <th className="erp-th text-right">Base + Allow.</th>
                          <th className="erp-th text-right">Gross</th>
                          <th className="erp-th text-right">Income Tax</th>
                          <th className="erp-th text-right">Emp. Pension (7%)</th>
                          <th className="erp-th text-right">Net Pay</th>
                          <th className="erp-th text-right">Payslip</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {run.payslips.map((s) => (
                          <tr key={s.id} className="hover:bg-[#F8FAFF] transition-colors">
                            <td className="erp-td">
                              <span className="font-mono font-semibold text-[#0052CC] mr-2">{s.employeeCode}</span>
                              <span className="font-semibold text-slate-900">{s.employeeName}</span>
                            </td>
                            <td className="erp-td text-right font-mono tabular-nums text-slate-700">
                              {formatETB(s.baseSalaryCents + s.allowancesCents)}
                            </td>
                            <td className="erp-td text-right font-mono tabular-nums font-medium text-slate-900">
                              {formatETB(s.grossSalaryCents)}
                            </td>
                            <td className="erp-td text-right font-mono tabular-nums text-rose-700">
                              {formatETB(s.incomeTaxCents)}
                            </td>
                            <td className="erp-td text-right font-mono tabular-nums text-amber-700">
                              {formatETB(s.employeePensionCents)}
                            </td>
                            <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">
                              {formatETB(s.netSalaryCents)}
                            </td>
                            <td className="erp-td text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedSlip(s)}
                                className="text-[#0066FF] hover:underline font-semibold cursor-pointer"
                              >
                                Digital Payslip
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Official Digital Payslip Modal */}
      <Modal
        open={Boolean(selectedSlip)}
        onClose={() => setSelectedSlip(null)}
        title="Official Employee Digital Payslip"
        subtitle={schoolName}
      >
        {selectedSlip && (
          <div className="space-y-4 text-xs">
            <div className="border border-[#BFDBFE] rounded-xl overflow-hidden bg-white">
              <div className="px-5 py-3.5 bg-[#0066FF] text-white flex justify-between items-center">
                <div>
                  <div className="font-bold text-sm">{selectedSlip.employeeName}</div>
                  <div className="font-mono text-[11px] text-white/85">{selectedSlip.employeeCode} · {selectedSlip.department}</div>
                </div>
                <StatusLabel status={selectedSlip.paymentStatus} />
              </div>
              <div className="p-5 space-y-2.5 bg-[#F8FAFF] font-mono tabular-nums">
                <div className="flex justify-between text-slate-700">
                  <span>Base Salary</span>
                  <span>{formatETB(selectedSlip.baseSalaryCents)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Allowances (Transport + Housing)</span>
                  <span>{formatETB(selectedSlip.allowancesCents)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-2">
                  <span>Gross Earnings</span>
                  <span>{formatETB(selectedSlip.grossSalaryCents)}</span>
                </div>
                <div className="flex justify-between text-rose-700">
                  <span>Ethiopian Income Tax</span>
                  <span>-{formatETB(selectedSlip.incomeTaxCents)}</span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>Employee Pension (7%)</span>
                  <span>-{formatETB(selectedSlip.employeePensionCents)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Employer Pension (11% Contribution)</span>
                  <span>{formatETB(selectedSlip.employerPensionCents)}</span>
                </div>
                <div className="flex justify-between items-center text-base font-bold text-[#0052CC] border-t border-[#DCEBFF] pt-3">
                  <span>Net Salary Disbursed</span>
                  <span>{formatETB(selectedSlip.netSalaryCents)}</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
                <Printer className="w-3.5 h-3.5" />
                <span>Print Payslip</span>
              </button>
              <button type="button" onClick={() => setSelectedSlip(null)} className="erp-btn-primary">
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Employee Modal */}
      <Modal open={showAddEmp} onClose={() => setShowAddEmp(false)} title="Onboard New Staff Member">
        <form onSubmit={handleAddEmployee} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
              <input required value={empForm.fullName} onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input type="email" required value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department</label>
              <input required value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Position</label>
              <input required value={empForm.position} onChange={(e) => setEmpForm({ ...empForm, position: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Base Salary (ETB)</label>
              <input type="number" required value={empForm.baseSalaryEtb} onChange={(e) => setEmpForm({ ...empForm, baseSalaryEtb: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Transport (ETB)</label>
              <input type="number" value={empForm.transportAllowanceEtb} onChange={(e) => setEmpForm({ ...empForm, transportAllowanceEtb: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Housing (ETB)</label>
              <input type="number" value={empForm.housingAllowanceEtb} onChange={(e) => setEmpForm({ ...empForm, housingAllowanceEtb: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input required value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">CBE / Bank Account</label>
              <input value={empForm.bankAccount} onChange={(e) => setEmpForm({ ...empForm, bankAccount: e.target.value })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddEmp(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Employee</button>
          </div>
        </form>
      </Modal>

      {/* Generate Payroll Modal */}
      <Modal open={showGenPayroll} onClose={() => setShowGenPayroll(false)} title="Generate Monthly Payroll Run">
        <form onSubmit={handleGeneratePayroll} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Period Month (YYYY-MM)</label>
            <input required value={payrollMonth} onChange={(e) => setPayrollMonth(e.target.value)} className="erp-input font-mono" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Ethiopian Calendar Month Label</label>
            <input value={ethiopianMonth} onChange={(e) => setEthiopianMonth(e.target.value)} className="erp-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowGenPayroll(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Calculate & Draft Payroll</button>
          </div>
        </form>
      </Modal>

      {/* Submit Leave Request Modal */}
      <Modal open={showLeaveModal} onClose={() => setShowLeaveModal(false)} title="Submit Employee Leave Request">
        <form onSubmit={handleSubmitLeave} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Staff Member</label>
              <select
                required
                value={leaveForm.employeeId}
                onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
                className="erp-select w-full"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={String(emp.id)}>
                    {emp.employeeCode} · {emp.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Leave Type</label>
              <select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value as typeof leaveForm.leaveType })}
                className="erp-select w-full"
              >
                <option value="ANNUAL">Annual Leave</option>
                <option value="SICK">Sick Leave</option>
                <option value="MATERNITY">Maternity Leave</option>
                <option value="UNPAID">Unpaid Leave</option>
                <option value="EMERGENCY">Emergency Leave</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                required
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                className="erp-input font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                required
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                className="erp-input font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Days Count</label>
              <input
                type="number"
                min={1}
                required
                value={leaveForm.daysCount}
                onChange={(e) => setLeaveForm({ ...leaveForm, daysCount: Number(e.target.value) })}
                className="erp-input font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason / Coverage Notes</label>
            <textarea
              required
              rows={2}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              className="erp-input"
              placeholder="Explain leave purpose or substitute coverage..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowLeaveModal(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
