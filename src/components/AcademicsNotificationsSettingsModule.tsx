import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  MapPin,
  Plus,
  Printer,
  Shield,
  Trash2,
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

type AcadTab = 'curriculum' | 'exams' | 'reportCards' | 'homework' | 'calendar';

interface AcademicOverview {
  subjects: Array<{ id: number; gradeId: number | null; code: string; name: string; nameAmharic: string; gradeName: string; weeklyHours: number }>;
  grades?: Array<{ id: number; name: string; levelOrder: number }>;
  sections?: Array<{ id: number; gradeId: number; name: string; displayName: string }>;
  teachers?: Array<{ id: number; fullName: string; department: string }>;
  students?: Array<{ id: number; studentCode: string; fullName: string; gradeId: number; sectionId: number; gradeName: string; sectionName: string }>;
  timetables: Array<{ id: number; className: string; subjectName: string; teacherName: string; dayOfWeek: string; startTime: string; endTime: string; room: string }>;
  examinations: Array<{ id: number; name: string; examType: string; gradeId: number; gradeName: string; maxScore: number; examDate: string }>;
  results: Array<{ id: number; examinationId: number; studentId: number; subjectId: number; studentCode: string; studentName: string; gradeName: string; sectionName: string; subjectName: string; examName: string; score: number; maxScore: number; letterGrade: string; remarks?: string }>;
  attendanceSummaryByCode?: Record<string, { present: number; absent: number; late: number; total: number }>;
}

interface HomeworkAssignment {
  id: number;
  sectionId: number;
  subjectId: number;
  className: string;
  subjectName: string;
  teacherName: string;
  title: string;
  instructions: string;
  dueDate: string;
  maxPoints: number;
  status: string;
  totalStudents: number;
  submittedCount: number;
  gradedCount: number;
  submissions: Array<{
    id: number;
    studentId: number;
    studentCode: string;
    studentName: string;
    status: string;
    score: number | null;
    feedback: string;
  }>;
}

interface SchoolEvent {
  id: number;
  title: string;
  category: string;
  eventDate: string;
  endDate: string;
  location: string;
  audience: string;
  description: string;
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
  const [acadTab, setAcadTab] = useState<AcadTab>('curriculum');
  const [acadData, setAcadData] = useState<AcademicOverview | null>(null);
  const [homeworkList, setHomeworkList] = useState<HomeworkAssignment[]>([]);
  const [eventsList, setEventsList] = useState<SchoolEvent[]>([]);
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attSectionFilter, setAttSectionFilter] = useState('');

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
  const [selectedReportStudent, setSelectedReportStudent] = useState<string>('');
  const [selectedReportExam, setSelectedReportExam] = useState<string>('');

  // Modals
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [showNewSchool, setShowNewSchool] = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [showAddTimetable, setShowAddTimetable] = useState(false);
  const [showAddExam, setShowAddExam] = useState(false);
  const [showAddResult, setShowAddResult] = useState(false);
  const [showAddHomework, setShowAddHomework] = useState(false);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [expandedHwId, setExpandedHwId] = useState<number | null>(null);
  const [gradeSubTarget, setGradeSubTarget] = useState<{ id: number; studentName: string; maxPoints: number; score: number; feedback: string; status: string } | null>(null);

  // Forms
  const [branchForm, setBranchForm] = useState({ name: '', code: '', address: '', phone: '+251 11' });
  const [schoolForm, setSchoolForm] = useState({ name: '', code: '', email: '', phone: '+251 11', address: '', city: 'Addis Ababa' });
  const [broadcastForm, setBroadcastForm] = useState({ title: '', message: '', recipientRole: 'ALL', channel: 'IN_APP' });
  const [subjectForm, setSubjectForm] = useState({ code: '', name: '', nameAmharic: '', gradeId: '', weeklyHours: 4 });
  const [ttForm, setTtForm] = useState({ sectionId: '', subjectId: '', employeeId: '', dayOfWeek: 'MON', startTime: '08:00', endTime: '08:50', room: 'B-201' });
  const [examForm, setExamForm] = useState({ name: '', examType: 'FINAL', gradeId: '', maxScore: 100, examDate: new Date().toISOString().slice(0, 10) });
  const [resultForm, setResultForm] = useState({ examinationId: '', studentId: '', subjectId: '', score: 88, remarks: '' });
  const [hwForm, setHwForm] = useState({ sectionId: '', subjectId: '', teacherEmployeeId: '', title: '', instructions: '', dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10), maxPoints: 20 });
  const [eventForm, setEventForm] = useState({ title: '', category: 'ACADEMIC', eventDate: new Date().toISOString().slice(0, 10), endDate: '', location: 'Main Campus', audience: 'ALL', description: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [ac, stAtt, nf, logs, us, hwRes, evRes] = await Promise.all([
        apiFetch<AcademicOverview>('/api/academics/overview'),
        apiFetch<{ records: typeof studentAtt }>(`/api/student-attendance?date=${attDate}`),
        apiFetch<NonNullable<typeof notifData>>('/api/notifications'),
        apiFetch<{ logs: typeof auditLogs }>('/api/audit-logs').catch(() => ({ logs: [] })),
        apiFetch<{ users: typeof staffUsers }>('/api/users').catch(() => ({ users: [] })),
        apiFetch<{ assignments: HomeworkAssignment[] }>('/api/homework').catch(() => ({ assignments: [] })),
        apiFetch<{ events: SchoolEvent[] }>('/api/events').catch(() => ({ events: [] })),
      ]);
      setAcadData(ac);
      setStudentAtt(stAtt.records);
      setNotifData(nf);
      setAuditLogs(logs.logs);
      setStaffUsers(us.users);
      setHomeworkList(hwRes.assignments);
      setEventsList(evRes.events);

      const firstSec = ac.sections?.[0]?.id ? String(ac.sections[0].id) : '';
      const firstSub = ac.subjects?.[0]?.id ? String(ac.subjects[0].id) : '';
      const firstEmp = ac.teachers?.[0]?.id ? String(ac.teachers[0].id) : '';
      const firstGrade = ac.grades?.[0]?.id ? String(ac.grades[0].id) : '';
      const firstExam = ac.examinations?.[0]?.id ? String(ac.examinations[0].id) : '';
      const firstStud = ac.students?.[0]?.id ? String(ac.students[0].id) : '';

      setTtForm((p) => ({ ...p, sectionId: p.sectionId || firstSec, subjectId: p.subjectId || firstSub, employeeId: p.employeeId || firstEmp }));
      setExamForm((p) => ({ ...p, gradeId: p.gradeId || firstGrade }));
      setResultForm((p) => ({ ...p, examinationId: p.examinationId || firstExam, studentId: p.studentId || firstStud, subjectId: p.subjectId || firstSub }));
      setHwForm((p) => ({ ...p, sectionId: p.sectionId || firstSec, subjectId: p.subjectId || firstSub, teacherEmployeeId: p.teacherEmployeeId || firstEmp }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workspace module.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [view, attDate]);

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
          attendanceDate: attDate,
          status,
        }),
      });
      setNotice(status === 'ABSENT' ? 'Student marked ABSENT and automatic parent alert queued.' : `Attendance marked ${status} for ${attDate}.`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save attendance.');
    }
  };

  const handleMarkAllPresent = async () => {
    const visible = attSectionFilter
      ? studentAtt.filter((s) => String(s.sectionId) === attSectionFilter)
      : studentAtt;
    if (visible.length === 0) return;
    try {
      await Promise.all(
        visible.map((s) =>
          apiFetch('/api/student-attendance', {
            method: 'POST',
            body: JSON.stringify({
              studentId: s.studentId,
              sectionId: s.sectionId,
              attendanceDate: attDate,
              status: 'PRESENT',
            }),
          })
        )
      );
      setNotice(`Marked all ${visible.length} visible student(s) PRESENT for ${attDate}.`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bulk attendance update failed.');
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/subjects', {
        method: 'POST',
        body: JSON.stringify({
          code: subjectForm.code,
          name: subjectForm.name,
          nameAmharic: subjectForm.nameAmharic,
          gradeId: subjectForm.gradeId ? Number(subjectForm.gradeId) : null,
          weeklyHours: Number(subjectForm.weeklyHours),
        }),
      });
      setShowAddSubject(false);
      setSubjectForm({ code: '', name: '', nameAmharic: '', gradeId: '', weeklyHours: 4 });
      setNotice('Subject added to curriculum.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add subject.');
    }
  };

  const handleAddTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/timetables', {
        method: 'POST',
        body: JSON.stringify({
          ...ttForm,
          sectionId: Number(ttForm.sectionId),
          subjectId: Number(ttForm.subjectId),
          employeeId: Number(ttForm.employeeId),
        }),
      });
      setShowAddTimetable(false);
      setNotice('Timetable period scheduled.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to schedule timetable slot.');
    }
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/examinations', {
        method: 'POST',
        body: JSON.stringify({
          name: examForm.name,
          examType: examForm.examType,
          gradeId: Number(examForm.gradeId),
          maxScore: Number(examForm.maxScore),
          examDate: examForm.examDate,
        }),
      });
      setShowAddExam(false);
      setExamForm((p) => ({ ...p, name: '' }));
      setNotice('Examination created.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create examination.');
    }
  };

  const handleAddResult = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/results', {
        method: 'POST',
        body: JSON.stringify({
          examinationId: Number(resultForm.examinationId),
          studentId: Number(resultForm.studentId),
          subjectId: Number(resultForm.subjectId),
          score: Number(resultForm.score),
          remarks: resultForm.remarks,
        }),
      });
      setShowAddResult(false);
      setResultForm((p) => ({ ...p, remarks: '' }));
      setNotice('Student exam score recorded and letter grade computed.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record exam mark.');
    }
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/homework', {
        method: 'POST',
        body: JSON.stringify({
          sectionId: Number(hwForm.sectionId),
          subjectId: Number(hwForm.subjectId),
          teacherEmployeeId: hwForm.teacherEmployeeId ? Number(hwForm.teacherEmployeeId) : null,
          title: hwForm.title,
          instructions: hwForm.instructions,
          dueDate: hwForm.dueDate,
          maxPoints: Number(hwForm.maxPoints),
        }),
      });
      setShowAddHomework(false);
      setHwForm((p) => ({ ...p, title: '', instructions: '' }));
      setNotice('Homework assignment published to classroom roster.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish homework.');
    }
  };

  const handleGradeSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeSubTarget) return;
    try {
      await apiFetch(`/api/homework/submissions/${gradeSubTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'GRADED',
          score: Number(gradeSubTarget.score),
          feedback: gradeSubTarget.feedback,
        }),
      });
      setGradeSubTarget(null);
      setNotice('Submission graded.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save grade.');
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/events', { method: 'POST', body: JSON.stringify(eventForm) });
      setShowAddEvent(false);
      setEventForm((p) => ({ ...p, title: '', description: '' }));
      setNotice('Calendar event published.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create event.');
    }
  };

  const handleDeleteEvent = async (id: number) => {
    try {
      await apiFetch(`/api/events/${id}`, { method: 'DELETE' });
      setNotice('Calendar event removed.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete event.');
    }
  };

  const handleMarkNotifRead = async (id: number) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update notification.');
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

  const uniqueResultStudents = useMemo(() => {
    if (!acadData) return [];
    const map = new Map<string, string>();
    for (const r of acadData.results) {
      map.set(r.studentCode, r.studentName);
    }
    return Array.from(map.entries());
  }, [acadData]);

  const reportResults = useMemo(() => {
    if (!acadData || !selectedReportStudent) return [];
    return acadData.results.filter(
      (r) => r.studentCode === selectedReportStudent && (!selectedReportExam || r.examName === selectedReportExam)
    );
  }, [acadData, selectedReportStudent, selectedReportExam]);

  const reportAvgPct = useMemo(() => {
    if (reportResults.length === 0) return 0;
    const totalScore = reportResults.reduce((a, b) => a + b.score, 0);
    const totalMax = reportResults.reduce((a, b) => a + b.maxScore, 0);
    return totalMax > 0 ? Math.round((totalScore / totalMax) * 1000) / 10 : 0;
  }, [reportResults]);

  const filteredStudentAtt = useMemo(() => {
    return attSectionFilter
      ? studentAtt.filter((s) => String(s.sectionId) === attSectionFilter)
      : studentAtt;
  }, [studentAtt, attSectionFilter]);

  return (
    <div className="space-y-6">
      <NoticeBanner notice={notice} error={errorMsg} onDismissNotice={() => setNotice('')} />

      {view === 'academics' && acadData && (
        <>
          <SectionHeader
            title="Academic Management, LMS, Grading & Attendance"
            description="Curriculum subjects, weekly timetables, exams & gradebook, printable report cards, homework assignments, academic calendar, and student roll call"
            actions={
              <div className="inline-flex items-center gap-1 p-1 bg-[#F1F6FF] border border-[#DCEBFF] rounded-lg flex-wrap">
                {[
                  { id: 'curriculum' as AcadTab, label: 'Curriculum & Timetable' },
                  { id: 'exams' as AcadTab, label: 'Exams & Gradebook' },
                  { id: 'reportCards' as AcadTab, label: 'Report Cards & Roll Call' },
                  { id: 'homework' as AcadTab, label: `Homework (${homeworkList.length})` },
                  { id: 'calendar' as AcadTab, label: `Calendar (${eventsList.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAcadTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                      acadTab === tab.id
                        ? 'bg-[#0066FF] text-white shadow-[0_1px_6px_rgba(0,102,255,0.28)]'
                        : 'text-slate-600 hover:text-[#0052CC]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            }
          />

          {/* Sub-tab 1: Curriculum & Timetable */}
          {acadTab === 'curriculum' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="erp-card overflow-hidden">
                <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#0066FF]" />
                    <h3 className="text-sm font-bold text-slate-900">Subjects Catalog ({acadData.subjects.length})</h3>
                  </div>
                  <button type="button" onClick={() => setShowAddSubject(true)} className="erp-btn-secondary py-1 px-2.5 text-xs">
                    <Plus className="w-3.5 h-3.5 text-[#0066FF]" />
                    <span>Add Subject</span>
                  </button>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {acadData.subjects.map((sub) => (
                    <div key={sub.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFF] transition-colors">
                      <div>
                        <span className="font-mono font-bold text-[#0052CC] mr-2">{sub.code}</span>
                        <span className="font-semibold text-slate-900">{sub.name}</span>
                        {sub.nameAmharic && <span className="text-slate-500 ml-2">({sub.nameAmharic})</span>}
                      </div>
                      <span className="text-slate-500 font-mono whitespace-nowrap">
                        {sub.gradeName} · {sub.weeklyHours} hrs/wk
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="erp-card overflow-hidden">
                <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#0066FF]" />
                    <h3 className="text-sm font-bold text-slate-900">Class Timetable ({acadData.timetables.length})</h3>
                  </div>
                  <button type="button" onClick={() => setShowAddTimetable(true)} className="erp-btn-secondary py-1 px-2.5 text-xs">
                    <Plus className="w-3.5 h-3.5 text-[#0066FF]" />
                    <span>Add Slot</span>
                  </button>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {acadData.timetables.map((tt) => (
                    <div key={tt.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFF] transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="px-2 py-1 font-mono font-semibold text-[#0052CC] bg-[#EEF5FF] border border-[#BFDBFE] rounded shrink-0">
                          {tt.dayOfWeek} {tt.startTime}-{tt.endTime}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{tt.subjectName}</div>
                          <div className="text-[11px] text-slate-500 truncate">{tt.className}</div>
                        </div>
                      </div>
                      <span className="text-slate-500 whitespace-nowrap">{tt.teacherName} · {tt.room}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Sub-tab 2: Exams & Gradebook */}
          {acadTab === 'exams' && (
            <div className="space-y-5">
              <div className="erp-card overflow-hidden">
                <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#0066FF]" />
                    <h3 className="text-sm font-bold text-slate-900">Scheduled Examinations ({acadData.examinations.length})</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setShowAddExam(true)} className="erp-btn-secondary py-1.5 px-3 text-xs">
                      <Plus className="w-3.5 h-3.5 text-[#0066FF]" />
                      <span>Create Exam</span>
                    </button>
                    <button type="button" onClick={() => setShowAddResult(true)} className="erp-btn-primary py-1.5 px-3 text-xs">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Record Student Marks</span>
                    </button>
                  </div>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {acadData.examinations.map((ex) => (
                    <div key={ex.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-semibold text-slate-900">{ex.name}</span>
                        <span className="text-slate-500 ml-2">· {ex.gradeName}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-slate-600">
                        <StatusLabel status={ex.examType} />
                        <span>Max: {ex.maxScore}</span>
                        <span>{ex.examDate}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="erp-table-wrap">
                <div className="px-5 py-3.5 border-b border-slate-200/80 bg-[#FAFCFF] flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Recorded Gradebook Marks</span>
                  <span className="text-xs font-mono text-slate-500">{acadData.results.length} entries</span>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="erp-th">Student</th>
                      <th className="erp-th">Examination</th>
                      <th className="erp-th">Subject</th>
                      <th className="erp-th text-right">Score</th>
                      <th className="erp-th text-right">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {acadData.results.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F8FAFF]">
                        <td className="erp-td">
                          <span className="font-mono font-semibold text-[#0052CC] mr-2">{r.studentCode}</span>
                          <span className="font-medium text-slate-900">{r.studentName}</span>
                        </td>
                        <td className="erp-td text-slate-600">{r.examName}</td>
                        <td className="erp-td font-medium text-slate-800">{r.subjectName}</td>
                        <td className="erp-td text-right font-mono tabular-nums font-bold">{r.score} / {r.maxScore}</td>
                        <td className="erp-td text-right font-mono font-bold text-[#0052CC]">{r.letterGrade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-tab 3: Printable Report Cards & Roll Call */}
          {acadTab === 'reportCards' && (
            <div className="space-y-5">
              <div className="erp-card overflow-hidden flex flex-col">
                <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-[#0066FF]" />
                    <h3 className="text-sm font-bold text-slate-900">Printable Student Report Card</h3>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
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
                    <select
                      value={selectedReportExam}
                      onChange={(e) => setSelectedReportExam(e.target.value)}
                      className="erp-select text-xs py-1.5"
                    >
                      <option value="">All Exams</option>
                      {acadData.examinations.map((ex) => (
                        <option key={ex.id} value={ex.name}>{ex.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="p-5 flex-1">
                  {reportResults.length === 0 ? (
                    <EmptyState
                      title="Select a student record"
                      description="Choose a student above to preview and print their official academic transcript."
                    />
                  ) : (
                    <div className="border border-[#BFDBFE] rounded-xl overflow-hidden bg-white text-xs">
                      <div className="px-4 py-3.5 bg-[#0066FF] text-white flex justify-between items-center">
                        <div>
                          <div className="font-bold text-sm">{schoolName} · Official Transcript</div>
                          <div className="text-[11px] text-white/85">
                            {reportResults[0].studentName} · <span className="font-mono">{reportResults[0].studentCode}</span>
                            {reportResults[0].gradeName ? ` · ${reportResults[0].gradeName} ${reportResults[0].sectionName}` : ''}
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
                            <div>
                              <span className="font-medium text-slate-900">{r.subjectName}</span>
                              <span className="text-[11px] text-slate-500 ml-2">({r.examName})</span>
                            </div>
                            <span className="font-mono tabular-nums">
                              <strong className="text-slate-900">{r.score}/{r.maxScore}</strong>{' '}
                              <span className="text-[#0052CC] font-bold">({r.letterGrade})</span>
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="px-4 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 font-mono">
                        <div>
                          <span className="text-slate-500">Average: </span>
                          <strong className="text-[#0052CC]">{reportAvgPct}%</strong>
                          <span className="ml-3 text-slate-500">Standing: </span>
                          <strong className="text-slate-900">{reportAvgPct >= 50 ? 'PROMOTED / GOOD STANDING' : 'ACADEMIC REVIEW'}</strong>
                        </div>
                        {acadData.attendanceSummaryByCode?.[reportResults[0].studentCode] && (
                          <div className="text-[11px] text-slate-600">
                            Attendance: {acadData.attendanceSummaryByCode[reportResults[0].studentCode].present} Present ·{' '}
                            {acadData.attendanceSummaryByCode[reportResults[0].studentCode].late} Late ·{' '}
                            {acadData.attendanceSummaryByCode[reportResults[0].studentCode].absent} Absent
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="erp-table-wrap">
                <div className="px-5 py-3.5 border-b border-slate-200/80 bg-[#FAFCFF] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Daily Student Attendance Roll Call</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="date"
                      value={attDate}
                      onChange={(e) => setAttDate(e.target.value)}
                      className="erp-input py-1.5 text-xs font-mono w-auto"
                    />
                    <select
                      value={attSectionFilter}
                      onChange={(e) => setAttSectionFilter(e.target.value)}
                      className="erp-select py-1.5 text-xs"
                    >
                      <option value="">All Classes</option>
                      {(acadData.sections || []).map((sec) => (
                        <option key={sec.id} value={String(sec.id)}>{sec.displayName}</option>
                      ))}
                    </select>
                    <button type="button" onClick={handleMarkAllPresent} className="erp-btn-secondary py-1.5 px-3 text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0066FF]" />
                      <span>Mark All Present</span>
                    </button>
                  </div>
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
                    {filteredStudentAtt.map((s) => (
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
            </div>
          )}

          {/* Sub-tab 4: Homework & LMS */}
          {acadTab === 'homework' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => setShowAddHomework(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Assign Homework</span>
                </button>
              </div>
              {homeworkList.length === 0 ? (
                <div className="erp-card">
                  <EmptyState title="No homework assignments posted" description="Assign classwork or projects to track student submissions and grades." />
                </div>
              ) : (
                <div className="space-y-4">
                  {homeworkList.map((hw) => {
                    const isOpen = expandedHwId === hw.id;
                    return (
                      <div key={hw.id} className="erp-card overflow-hidden">
                        <div className="p-5 flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-slate-900">{hw.title}</span>
                              <StatusLabel status={hw.status} />
                            </div>
                            <div className="text-xs text-slate-500">
                              {hw.subjectName} · {hw.className} · Faculty: {hw.teacherName || 'Assigned'} · Due <span className="font-mono font-semibold">{hw.dueDate}</span> · Max {hw.maxPoints} pts
                            </div>
                            {hw.instructions && <p className="text-xs text-slate-600 pt-1">{hw.instructions}</p>}
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right font-mono text-xs">
                              <div className="font-bold text-[#0052CC]">{hw.submittedCount} / {hw.totalStudents} submitted</div>
                              <div className="text-[11px] text-slate-500">{hw.gradedCount} graded</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedHwId(isOpen ? null : hw.id)}
                              className="erp-btn-secondary py-1.5 px-3 text-xs"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5 text-[#0066FF]" />
                              <span>{isOpen ? 'Hide Submissions' : 'Grade Submissions'}</span>
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="border-t border-slate-200/80 bg-[#FAFCFF]">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr>
                                  <th className="erp-th">Student</th>
                                  <th className="erp-th">Status</th>
                                  <th className="erp-th text-right">Score</th>
                                  <th className="erp-th">Feedback</th>
                                  <th className="erp-th text-right">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 bg-white">
                                {hw.submissions.map((sub) => (
                                  <tr key={sub.id} className="hover:bg-[#F8FAFF]">
                                    <td className="erp-td">
                                      <span className="font-mono font-semibold text-[#0052CC] mr-2">{sub.studentCode}</span>
                                      {sub.studentName}
                                    </td>
                                    <td className="erp-td"><StatusLabel status={sub.status} /></td>
                                    <td className="erp-td text-right font-mono font-bold">
                                      {sub.score !== null ? `${sub.score} / ${hw.maxPoints}` : '—'}
                                    </td>
                                    <td className="erp-td text-slate-500">{sub.feedback || '—'}</td>
                                    <td className="erp-td text-right">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setGradeSubTarget({
                                            id: sub.id,
                                            studentName: sub.studentName,
                                            maxPoints: hw.maxPoints,
                                            score: sub.score ?? hw.maxPoints,
                                            feedback: sub.feedback || '',
                                            status: sub.status,
                                          })
                                        }
                                        className="text-[#0066FF] hover:underline font-semibold cursor-pointer"
                                      >
                                        Grade
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Sub-tab 5: Academic Calendar */}
          {acadTab === 'calendar' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => setShowAddEvent(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Calendar Event</span>
                </button>
              </div>
              {eventsList.length === 0 ? (
                <div className="erp-card">
                  <EmptyState title="No upcoming events scheduled" description="Publish academic holidays, exam dates, and parent-teacher conferences." />
                </div>
              ) : (
                <div className="erp-card divide-y divide-slate-100 overflow-hidden">
                  {eventsList.map((ev) => (
                    <div key={ev.id} className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#F8FAFF] transition-colors">
                      <div className="flex items-start gap-3">
                        <div className="px-3 py-2 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-center shrink-0">
                          <div className="text-[11px] font-mono font-bold text-[#0052CC]">{ev.eventDate}</div>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{ev.title}</span>
                            <StatusLabel status={ev.category} />
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {ev.location} · Audience: {ev.audience}
                          </div>
                          {ev.description && <p className="text-xs text-slate-600 mt-1">{ev.description}</p>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                        title="Remove event"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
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
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusLabel status={n.isRead ? 'COMPLETED' : 'ACTIVE'} />
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkNotifRead(n.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0052CC] bg-[#EEF5FF] border border-[#BFDBFE] rounded-md hover:bg-[#DCEBFF] cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Mark Read</span>
                      </button>
                    )}
                  </div>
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

      {/* Modals */}
      <Modal open={showAddSubject} onClose={() => setShowAddSubject(false)} title="Add Curriculum Subject">
        <form onSubmit={handleAddSubject} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subject Code</label>
              <input required placeholder="e.g. BIO-10" value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Weekly Hours</label>
              <input type="number" min={1} max={20} required value={subjectForm.weeklyHours} onChange={(e) => setSubjectForm({ ...subjectForm, weeklyHours: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subject Name (English)</label>
              <input required value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Name (Amharic)</label>
              <input value={subjectForm.nameAmharic} onChange={(e) => setSubjectForm({ ...subjectForm, nameAmharic: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Grade Level Scope</label>
            <select value={subjectForm.gradeId} onChange={(e) => setSubjectForm({ ...subjectForm, gradeId: e.target.value })} className="erp-select w-full">
              <option value="">All Grades</option>
              {(acadData?.grades || []).map((g) => (
                <option key={g.id} value={String(g.id)}>{g.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddSubject(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Subject</button>
          </div>
        </form>
      </Modal>

      <Modal open={showAddTimetable} onClose={() => setShowAddTimetable(false)} title="Schedule Timetable Slot">
        <form onSubmit={handleAddTimetable} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Classroom Section</label>
              <select required value={ttForm.sectionId} onChange={(e) => setTtForm({ ...ttForm, sectionId: e.target.value })} className="erp-select w-full">
                {(acadData?.sections || []).map((sec) => <option key={sec.id} value={String(sec.id)}>{sec.displayName}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subject</label>
              <select required value={ttForm.subjectId} onChange={(e) => setTtForm({ ...ttForm, subjectId: e.target.value })} className="erp-select w-full">
                {(acadData?.subjects || []).map((sub) => <option key={sub.id} value={String(sub.id)}>{sub.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Instructor</label>
              <select required value={ttForm.employeeId} onChange={(e) => setTtForm({ ...ttForm, employeeId: e.target.value })} className="erp-select w-full">
                {(acadData?.teachers || []).map((emp) => <option key={emp.id} value={String(emp.id)}>{emp.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Day of Week</label>
              <select value={ttForm.dayOfWeek} onChange={(e) => setTtForm({ ...ttForm, dayOfWeek: e.target.value })} className="erp-select w-full">
                {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
              <input required value={ttForm.startTime} onChange={(e) => setTtForm({ ...ttForm, startTime: e.target.value })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">End Time</label>
              <input required value={ttForm.endTime} onChange={(e) => setTtForm({ ...ttForm, endTime: e.target.value })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Room</label>
              <input value={ttForm.room} onChange={(e) => setTtForm({ ...ttForm, room: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddTimetable(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Period</button>
          </div>
        </form>
      </Modal>

      <Modal open={showAddExam} onClose={() => setShowAddExam(false)} title="Create Examination">
        <form onSubmit={handleAddExam} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Examination Title</label>
            <input required placeholder="e.g. Semester 1 Final Examination" value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Exam Type</label>
              <select value={examForm.examType} onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })} className="erp-select w-full">
                <option value="MIDTERM">MIDTERM</option>
                <option value="FINAL">FINAL</option>
                <option value="QUIZ">QUIZ</option>
                <option value="NATIONAL_MOCK">NATIONAL MOCK</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Grade</label>
              <select required value={examForm.gradeId} onChange={(e) => setExamForm({ ...examForm, gradeId: e.target.value })} className="erp-select w-full">
                {(acadData?.grades || []).map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Score</label>
              <input type="number" min={10} required value={examForm.maxScore} onChange={(e) => setExamForm({ ...examForm, maxScore: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Exam Date</label>
              <input type="date" required value={examForm.examDate} onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddExam(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Create Exam</button>
          </div>
        </form>
      </Modal>

      <Modal open={showAddResult} onClose={() => setShowAddResult(false)} title="Record Student Exam Marks">
        <form onSubmit={handleAddResult} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Examination</label>
              <select required value={resultForm.examinationId} onChange={(e) => setResultForm({ ...resultForm, examinationId: e.target.value })} className="erp-select w-full">
                {(acadData?.examinations || []).map((ex) => <option key={ex.id} value={String(ex.id)}>{ex.name} ({ex.gradeName})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subject</label>
              <select required value={resultForm.subjectId} onChange={(e) => setResultForm({ ...resultForm, subjectId: e.target.value })} className="erp-select w-full">
                {(acadData?.subjects || []).map((sub) => <option key={sub.id} value={String(sub.id)}>{sub.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Student</label>
              <select required value={resultForm.studentId} onChange={(e) => setResultForm({ ...resultForm, studentId: e.target.value })} className="erp-select w-full">
                {(acadData?.students || []).map((st) => <option key={st.id} value={String(st.id)}>{st.studentCode} · {st.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Score (0–100)</label>
              <input type="number" min={0} max={100} required value={resultForm.score} onChange={(e) => setResultForm({ ...resultForm, score: Number(e.target.value) })} className="erp-input font-mono font-bold" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Teacher Remarks</label>
            <input value={resultForm.remarks} onChange={(e) => setResultForm({ ...resultForm, remarks: e.target.value })} className="erp-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddResult(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Score</button>
          </div>
        </form>
      </Modal>

      <Modal open={showAddHomework} onClose={() => setShowAddHomework(false)} title="Assign Classroom Homework">
        <form onSubmit={handleCreateHomework} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assignment Title</label>
            <input required value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} placeholder="e.g. Quadratic Equations Problem Set" className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Classroom Section</label>
              <select required value={hwForm.sectionId} onChange={(e) => setHwForm({ ...hwForm, sectionId: e.target.value })} className="erp-select w-full">
                {(acadData?.sections || []).map((sec) => <option key={sec.id} value={String(sec.id)}>{sec.displayName}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subject</label>
              <select required value={hwForm.subjectId} onChange={(e) => setHwForm({ ...hwForm, subjectId: e.target.value })} className="erp-select w-full">
                {(acadData?.subjects || []).map((sub) => <option key={sub.id} value={String(sub.id)}>{sub.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
              <input type="date" required value={hwForm.dueDate} onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Points</label>
              <input type="number" min={1} required value={hwForm.maxPoints} onChange={(e) => setHwForm({ ...hwForm, maxPoints: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Instructions</label>
            <textarea rows={3} value={hwForm.instructions} onChange={(e) => setHwForm({ ...hwForm, instructions: e.target.value })} className="erp-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddHomework(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Publish Assignment</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(gradeSubTarget)} onClose={() => setGradeSubTarget(null)} title="Grade Homework Submission" subtitle={gradeSubTarget?.studentName}>
        {gradeSubTarget && (
          <form onSubmit={handleGradeSubmission} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Score (Max {gradeSubTarget.maxPoints})</label>
              <input
                type="number"
                min={0}
                max={gradeSubTarget.maxPoints}
                required
                value={gradeSubTarget.score}
                onChange={(e) => setGradeSubTarget({ ...gradeSubTarget, score: Number(e.target.value) })}
                className="erp-input font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Teacher Feedback</label>
              <textarea
                rows={2}
                value={gradeSubTarget.feedback}
                onChange={(e) => setGradeSubTarget({ ...gradeSubTarget, feedback: e.target.value })}
                className="erp-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setGradeSubTarget(null)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" className="erp-btn-primary">Save Grade</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={showAddEvent} onClose={() => setShowAddEvent(false)} title="Add Academic Calendar Event">
        <form onSubmit={handleAddEvent} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Event Title</label>
            <input required value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select value={eventForm.category} onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })} className="erp-select w-full">
                {['ACADEMIC', 'EXAM', 'HOLIDAY', 'MEETING', 'FINANCE'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Audience</label>
              <select value={eventForm.audience} onChange={(e) => setEventForm({ ...eventForm, audience: e.target.value })} className="erp-select w-full">
                {['ALL', 'PARENTS', 'TEACHERS', 'STUDENTS'].map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Event Date</label>
              <input type="date" required value={eventForm.eventDate} onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Location</label>
              <input value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <textarea rows={2} value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} className="erp-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddEvent(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Event</button>
          </div>
        </form>
      </Modal>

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
