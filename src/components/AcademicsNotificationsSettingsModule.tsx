import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Calendar,
  FileSpreadsheet,
  MapPin,
  Plus,
  Printer,
  Shield,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatAddisTime } from '../lib/i18n';
import {
  EmptyState,
  LoadingRows,
  Modal,
  NoticeBanner,
  SectionHeader,
  StatusLabel,
} from './shared';

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function AcademicsNotificationsSettingsModule({
  view,
  schoolName,
  schools,
  branches,
  onReloadContext,
}: {
  view: 'academics' | 'notifications' | 'settings';
  schoolName: string;
  schools: Array<{ id: number; name: string; code: string; status: string; city: string }>;
  branches: Array<{ id: number; name: string; code: string; address: string; phone: string; isMain: boolean }>;
  onReloadContext: () => Promise<void>;
}) {
  const [acadData, setAcadData] = useState<{
    subjects: Array<{ id: number; code: string; name: string; nameAmharic: string; gradeName: string; weeklyHours: number }>;
    timetables: Array<{ id: number; className: string; subjectName: string; teacherName: string; dayOfWeek: string; startTime: string; endTime: string; room: string }>;
    examinations: Array<{ id: number; name: string; examType: string; gradeName: string; maxScore: number; examDate: string }>;
    results: Array<{ id: number; studentCode: string; studentName: string; subjectName: string; examName: string; score: number; maxScore: number; letterGrade: string }>;
  } | null>(null);

  const [studentAtt, setStudentAtt] = useState<Array<{
    studentId: number;
    studentCode: string;
    fullName: string;
    className: string;
    sectionId: number;
    status: string;
  }>>([]);

  const [notifData, setNotifData] = useState<{
    notifications: Array<{ id: number; title: string; message: string; channel: string; eventType: string; recipientRole: string; isRead: boolean; createdAt: string }>;
  } | null>(null);

  const [auditLogs, setAuditLogs] = useState<Array<{
    id: number;
    userEmail: string;
    userRole: string;
    action: string;
    entityType: string;
    details: string;
    createdAt: string;
  }>>([]);

  const [staffUsers, setStaffUsers] = useState<Array<{ id: number; email: string; fullName: string; role: string; isActive: boolean }>>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [showNewSchool, setShowNewSchool] = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [selectedReportStudent, setSelectedReportStudent] = useState<string>('');

  const [branchForm, setBranchForm] = useState({ name: '', code: '', address: '', phone: '+251 11' });
  const [schoolForm, setSchoolForm] = useState({ name: '', code: '', email: '', phone: '+251 11', address: '', city: 'Addis Ababa' });
  const [broadcastForm, setBroadcastForm] = useState({ title: '', message: '', recipientRole: 'ALL', channel: 'IN_APP' });

  const load = async () => {
    setLoading(true);
    try {
      const [ac, stAtt, nf, logs, us] = await Promise.all([
        apiFetch<NonNullable<typeof acadData>>('/api/academics/overview'),
        apiFetch<{ records: typeof studentAtt }>('/api/student-attendance'),
        apiFetch<NonNullable<typeof notifData>>('/api/notifications'),
        apiFetch<{ logs: typeof auditLogs }>('/api/audit-logs').catch(() => ({ logs: [] })),
        apiFetch<{ users: typeof staffUsers }>('/api/users').catch(() => ({ users: [] })),
      ]);
      setAcadData(ac);
      setStudentAtt(stAtt.records);
      setNotifData(nf);
      setAuditLogs(logs.logs);
      setStaffUsers(us.users);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workspace module.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [view]);

  const handleMarkStudentAttendance = async (
    studentId: number,
    sectionId: number,
    status: 'PRESENT' | 'ABSENT' | 'LATE'
  ) => {
    try {
      await apiFetch('/api/student-attendance', {
        method: 'POST',
        body: JSON.stringify({
          studentId,
          sectionId,
          attendanceDate: new Date().toISOString().slice(0, 10),
          status,
        }),
      });
      if (status === 'ABSENT') {
        setNotice('Student marked ABSENT and automatic parent alert queued.');
      } else {
        setNotice(`Attendance marked ${status}.`);
      }
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save attendance.');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/notifications', { method: 'POST', body: JSON.stringify(broadcastForm) });
      setShowBroadcast(false);
      setNotice('Announcement dispatched.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send announcement.');
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/branches', { method: 'POST', body: JSON.stringify(branchForm) });
      setShowNewBranch(false);
      setNotice('New campus branch registered.');
      await onReloadContext();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create branch.');
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/schools', { method: 'POST', body: JSON.stringify(schoolForm) });
      setShowNewSchool(false);
      setNotice('New school institution provisioned and activated.');
      await onReloadContext();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create school.');
    }
  };

  const handleSwitchSchool = async (id: number) => {
    try {
      await apiFetch(`/api/schools/${id}/switch`, { method: 'POST' });
      await onReloadContext();
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Switch failed.');
    }
  };

  const handleRoleChange = async (userId: number, role: string) => {
    try {
      await apiFetch(`/api/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) });
      setNotice('User role updated.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const uniqueResultStudents = acadData
    ? Array.from(new Map(acadData.results.map((r) => [r.studentCode, r.studentName])).entries())
    : [];
  const reportResults = acadData && selectedReportStudent
    ? acadData.results.filter((r) => r.studentCode === selectedReportStudent)
    : [];

  return (
    <div className="space-y-6">
      <NoticeBanner notice={notice} error={errorMsg} onDismissNotice={() => setNotice('')} />

      {view === 'academics' && acadData && (
        <>
          <SectionHeader
            title="Academic Management, Timetables & Student Attendance"
            description="Ethiopian curriculum subjects, class schedules, exam grades, printable report cards, and daily student roll call"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="erp-card overflow-hidden">
              <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0066FF]" />
                  <h3 className="text-sm font-bold text-slate-900">Class Timetable (Grade 10 - Section A)</h3>
                </div>
                <span className="text-xs font-mono text-slate-500">{acadData.timetables.length} periods</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {acadData.timetables.map((tt) => (
                  <div key={tt.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFF] transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="px-2 py-1 font-mono font-semibold text-[#0052CC] bg-[#EEF5FF] border border-[#BFDBFE] rounded shrink-0">
                        {tt.dayOfWeek} {tt.startTime}-{tt.endTime}
                      </span>
                      <span className="font-semibold text-slate-900 truncate">{tt.subjectName}</span>
                    </div>
                    <span className="text-slate-500 whitespace-nowrap">{tt.teacherName} · {tt.room}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="erp-card overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#0066FF]" />
                  <h3 className="text-sm font-bold text-slate-900">Printable Student Report Card</h3>
                </div>
                <select
                  value={selectedReportStudent}
                  onChange={(e) => setSelectedReportStudent(e.target.value)}
                  className="erp-select text-xs py-1.5"
                >
                  <option value="">Select Student...</option>
                  {uniqueResultStudents.map(([code, name]) => (
                    <option key={code} value={code}>{code} · {name}</option>
                  ))}
                </select>
              </div>
              <div className="p-5 flex-1">
                {reportResults.length === 0 ? (
                  <EmptyState
                    title="Select a student record"
                    description="Choose a student above to preview and print their official academic transcript."
                  />
                ) : (
                  <div className="border border-[#BFDBFE] rounded-xl overflow-hidden bg-white text-xs">
                    <div className="px-4 py-3 bg-[#0066FF] text-white flex justify-between items-center">
                      <div>
                        <div className="font-bold text-sm">{schoolName}</div>
                        <div className="text-[11px] text-white/85">
                          {reportResults[0].studentName} · <span className="font-mono">{reportResults[0].studentCode}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="no-print inline-flex items-center gap-1 px-2.5 py-1 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-md font-medium cursor-pointer"
                      >
                        <Printer className="w-3 h-3" /> Print
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100 bg-[#F8FAFF] p-4 space-y-2">
                      {reportResults.map((r) => (
                        <div key={r.id} className="pt-2 first:pt-0 flex justify-between items-center">
                          <span className="font-medium text-slate-800">{r.subjectName}</span>
                          <span className="font-mono tabular-nums">
                            <strong className="text-slate-900">{r.score}/{r.maxScore}</strong>{' '}
                            <span className="text-[#0052CC] font-bold">({r.letterGrade})</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="erp-table-wrap">
            <div className="px-5 py-3.5 border-b border-slate-200/80 bg-[#FAFCFF] text-xs font-bold uppercase tracking-wider text-slate-500">
              Daily Student Attendance Roll Call
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="erp-th">Student ID</th>
                  <th className="erp-th">Student Name</th>
                  <th className="erp-th">Class</th>
                  <th className="erp-th">Status</th>
                  <th className="erp-th text-right">Mark Roll Call</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentAtt.map((s) => (
                  <tr key={s.studentId} className="hover:bg-[#F8FAFF] transition-colors">
                    <td className="erp-td font-mono font-semibold text-[#0052CC] whitespace-nowrap">{s.studentCode}</td>
                    <td className="erp-td">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-[#0052CC] font-bold text-[10px] flex items-center justify-center shrink-0">
                          {getInitials(s.fullName)}
                        </div>
                        <span className="font-semibold text-slate-900">{s.fullName}</span>
                      </div>
                    </td>
                    <td className="erp-td text-slate-600">{s.className}</td>
                    <td className="erp-td"><StatusLabel status={s.status} /></td>
                    <td className="erp-td text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleMarkStudentAttendance(s.studentId, s.sectionId, 'PRESENT')}
                        className="px-2.5 py-1 text-xs font-semibold border border-[#BFDBFE] bg-[#EEF5FF] text-[#0052CC] rounded-md hover:bg-[#DCEBFF] cursor-pointer"
                      >
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkStudentAttendance(s.studentId, s.sectionId, 'LATE')}
                        className="px-2.5 py-1 text-xs font-medium border border-amber-200 bg-amber-50/50 text-amber-800 rounded-md hover:bg-amber-50 cursor-pointer"
                      >
                        Late
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkStudentAttendance(s.studentId, s.sectionId, 'ABSENT')}
                        className="px-2.5 py-1 text-xs font-medium border border-rose-200 bg-rose-50/50 text-rose-700 rounded-md hover:bg-rose-50 cursor-pointer"
                      >
                        Absent
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {view === 'notifications' && notifData && (
        <>
          <SectionHeader
            title="Notification Center & Fee Reminders"
            description="Automated payment alerts, low-inventory triggers, absence notifications, and school-wide broadcasts"
            actions={
              <button type="button" onClick={() => setShowBroadcast(true)} className="erp-btn-primary">
                <Bell className="w-3.5 h-3.5" />
                <span>Send Announcement</span>
              </button>
            }
          />
          {notifData.notifications.length === 0 ? (
            <div className="erp-card">
              <EmptyState title="Inbox clear" description="All institutional broadcasts and automated alerts will appear here." />
            </div>
          ) : (
            <div className="erp-card divide-y divide-slate-100 overflow-hidden">
              {notifData.notifications.map((n) => (
                <div key={n.id} className="p-5 flex items-start justify-between gap-4 text-xs hover:bg-[#F8FAFF] transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-[#0066FF] flex items-center justify-center shrink-0 mt-0.5">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">{n.title}</div>
                      <p className="text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                      <div className="text-[11px] text-slate-400 font-mono mt-1.5">
                        {n.eventType} · {n.channel} · Audience: {n.recipientRole} · {formatAddisTime(n.createdAt)}
                      </div>
                    </div>
                  </div>
                  <StatusLabel status={n.isRead ? 'COMPLETED' : 'ACTIVE'} />
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {view === 'settings' && (
        <>
          <SectionHeader
            title="Institution, Multi-Branch, RBAC & Audit Governance"
            description="Manage schools, campus branches, staff permission levels, and immutable security audit logs"
            actions={
              <>
                <button type="button" onClick={() => setShowNewBranch(true)} className="erp-btn-secondary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Branch</span>
                </button>
                <button type="button" onClick={() => setShowNewSchool(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Register School</span>
                </button>
              </>
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="erp-card overflow-hidden">
              <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0066FF]" />
                <h3 className="text-sm font-bold text-slate-900">Registered Schools (Multi-Tenant Isolation)</h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {schools.map((sc) => (
                  <div key={sc.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{sc.name}</div>
                      <div className="text-slate-500 font-mono mt-0.5">{sc.code} · {sc.city}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusLabel status={sc.status} />
                      <button type="button" onClick={() => handleSwitchSchool(sc.id)} className="erp-btn-secondary py-1.5 px-3 text-xs">
                        Activate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0066FF]" />
                <h3 className="text-sm font-bold text-slate-900">Campus Branches ({branches.length})</h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {branches.map((b) => (
                  <div key={b.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{b.name} ({b.code})</div>
                      <div className="text-slate-500 mt-0.5">{b.address} · <span className="font-mono">{b.phone}</span></div>
                    </div>
                    {b.isMain && <StatusLabel status="ACTIVE" />}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#0066FF]" />
              <h3 className="text-sm font-bold text-slate-900">User Roles & Access Control (RBAC)</h3>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {staffUsers.map((u) => (
                <div key={u.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFF] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-[#0052CC] font-bold text-[11px] flex items-center justify-center shrink-0">
                      {getInitials(u.fullName || u.email)}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{u.fullName}</div>
                      <div className="text-slate-500">{u.email}</div>
                    </div>
                  </div>
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    className="erp-select font-mono"
                  >
                    {['SUPER_ADMIN', 'OWNER', 'ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'TEACHER', 'PARENT', 'STUDENT'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="erp-table-wrap">
            <div className="px-5 py-3.5 border-b border-slate-200/80 bg-[#FAFCFF] text-xs font-bold uppercase tracking-wider text-slate-500">
              Immutable Security & Financial Audit Trail
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="erp-th">Timestamp</th>
                  <th className="erp-th">Actor</th>
                  <th className="erp-th">Action</th>
                  <th className="erp-th">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.slice(0, 20).map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFF] transition-colors">
                    <td className="erp-td font-mono text-slate-500 whitespace-nowrap">{formatAddisTime(log.createdAt)}</td>
                    <td className="erp-td text-slate-800">{log.userEmail} <span className="text-slate-500">({log.userRole})</span></td>
                    <td className="erp-td font-mono font-semibold text-[#0052CC]">{log.action}</td>
                    <td className="erp-td text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {loading && <LoadingRows />}

      <Modal open={showBroadcast} onClose={() => setShowBroadcast(false)} title="Broadcast Notification">
        <form onSubmit={handleBroadcast} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Title</label>
            <input required value={broadcastForm.title} onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Message</label>
            <textarea required rows={3} value={broadcastForm.message} onChange={(e) => setBroadcastForm({ ...broadcastForm, message: e.target.value })} className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Audience</label>
              <select value={broadcastForm.recipientRole} onChange={(e) => setBroadcastForm({ ...broadcastForm, recipientRole: e.target.value })} className="erp-select w-full">
                <option value="ALL">All Stakeholders</option>
                <option value="PARENT">Parents</option>
                <option value="TEACHER">Teachers</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Channel</label>
              <select value={broadcastForm.channel} onChange={(e) => setBroadcastForm({ ...broadcastForm, channel: e.target.value })} className="erp-select w-full">
                <option value="IN_APP">In-App</option>
                <option value="EMAIL">Email</option>
                <option value="SMS">SMS</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowBroadcast(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Dispatch</button>
          </div>
        </form>
      </Modal>

      <Modal open={showNewBranch} onClose={() => setShowNewBranch(false)} title="Add Campus Branch">
        <form onSubmit={handleCreateBranch} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Branch Name</label>
              <input required value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Branch Code</label>
              <input required value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} className="erp-input font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Address</label>
            <input required value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Phone</label>
            <input required value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} className="erp-input font-mono" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowNewBranch(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Create Branch</button>
          </div>
        </form>
      </Modal>

      <Modal open={showNewSchool} onClose={() => setShowNewSchool(false)} title="Register New School Institution">
        <form onSubmit={handleCreateSchool} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">School Name</label>
              <input required value={schoolForm.name} onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Code</label>
              <input required value={schoolForm.code} onChange={(e) => setSchoolForm({ ...schoolForm, code: e.target.value })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input type="email" required value={schoolForm.email} onChange={(e) => setSchoolForm({ ...schoolForm, email: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input required value={schoolForm.phone} onChange={(e) => setSchoolForm({ ...schoolForm, phone: e.target.value })} className="erp-input font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Address</label>
            <input required value={schoolForm.address} onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })} className="erp-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowNewSchool(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Provision School</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
