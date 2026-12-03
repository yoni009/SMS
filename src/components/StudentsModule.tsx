import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Upload, CreditCard, Printer, ArrowRightLeft, GraduationCap } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatETB } from '../lib/i18n';
import {
  CsvExportButton,
  EmptyState,
  LoadingRows,
  Modal,
  NoticeBanner,
  SectionHeader,
  SortableTh,
  StatusLabel,
  exportToCsv,
} from './shared';

interface StudentRow {
  id: number;
  studentCode: string;
  fullName: string;
  fullNameAmharic: string;
  dateOfBirth: string;
  gender: string;
  gradeId: number;
  sectionId: number;
  gradeName: string;
  sectionName: string;
  parentName: string;
  parentPhone: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalNotes: string;
  enrollmentDate: string;
  status: string;
  scholarshipPercent: number;
  totalFeeCents: number;
  paidFeeCents: number;
  balanceCents: number;
  paymentStatus: string;
}

interface ClassSummary {
  id: number;
  gradeId: number;
  name: string;
  displayName: string;
  roomNumber: string;
  capacity: number;
  teacherName: string;
  enrolledCount: number;
  availableCapacity: number;
  maleCount: number;
  femaleCount: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  expectedCents: number;
  collectedCents: number;
  collectionRate: number;
}

interface StudentProfileData {
  student: StudentRow;
  parents: Array<{ id: number; fullName: string; phone: string; email: string; occupation: string; relationshipType: string }>;
  invoices: Array<{
    id: number;
    invoiceNumber: string;
    title: string;
    dueDate: string;
    totalCents: number;
    paidCents: number;
    balanceCents: number;
    status: string;
    items: Array<{ id: number; description: string; category: string; amountCents: number }>;
  }>;
  payments: Array<{
    id: number;
    receiptNumber: string;
    providerCode: string;
    amountCents: number;
    status: string;
    providerReference: string;
    createdAt: string;
  }>;
  results: Array<{ id: number; examName: string; subjectName: string; score: number; maxScore: number; letterGrade: string }>;
  attendance?: Array<{ id: number; attendanceDate: string; status: string; notes: string }>;
}

function initials(name: string) {
  return (name || 'ST')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export function StudentsModule({
  view,
  schoolName,
  grades,
  onPayForStudent,
}: {
  view: 'students' | 'parents' | 'classes';
  schoolName: string;
  grades: Array<{ id: number; name: string }>;
  onPayForStudent: (studentCode: string) => void;
}) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [parentsList, setParentsList] = useState<Array<{
    id: number;
    fullName: string;
    phone: string;
    email: string;
    occupation: string;
    relationshipType: string;
    childrenCount: number;
    children: Array<{ id: number; studentCode: string; fullName: string }>;
    totalBalanceCents: number;
  }>>([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [sortKey, setSortKey] = useState<'studentCode' | 'fullName' | 'totalFeeCents' | 'paidFeeCents' | 'balanceCents'>('studentCode');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [showRegister, setShowRegister] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [showAddClass, setShowAddClass] = useState(false);
  const [showAddParent, setShowAddParent] = useState(false);
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [promoteForm, setPromoteForm] = useState({
    targetAction: 'PROMOTE' as 'PROMOTE' | 'GRADUATE',
    targetGradeId: '',
    targetSectionId: '',
  });
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [showIdCard, setShowIdCard] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    fullNameAmharic: '',
    dateOfBirth: '2010-05-15',
    gender: 'MALE' as 'MALE' | 'FEMALE',
    gradeId: '',
    sectionId: '',
    emergencyContactName: '',
    emergencyContactPhone: '+251 9',
    parentFullName: '',
    parentPhone: '+251 9',
    parentEmail: '',
    medicalNotes: 'None',
    scholarshipPercent: 0,
  });

  const [csvText, setCsvText] = useState(
    'Dawit Bekele,2010-04-12,MALE,Ato Bekele Tadesse,+251911223344\nMeron Haile,2010-08-21,FEMALE,W/ro Tigist Haile,+251911223355'
  );
  const [bulkGradeId, setBulkGradeId] = useState('');
  const [bulkSectionId, setBulkSectionId] = useState('');

  const [classForm, setClassForm] = useState({
    gradeId: '',
    name: 'Section C',
    roomNumber: 'B-205',
    capacity: 45,
  });

  const [parentForm, setParentForm] = useState({
    fullName: '',
    phone: '+251 9',
    email: '',
    occupation: '',
    relationshipType: 'GUARDIAN',
  });

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [stRes, clRes, paRes] = await Promise.all([
        apiFetch<{ students: StudentRow[] }>('/api/students'),
        apiFetch<{ classes: ClassSummary[] }>('/api/classes'),
        apiFetch<{ parents: typeof parentsList }>('/api/parents'),
      ]);
      setStudents(stRes.students);
      setClasses(clRes.classes);
      setParentsList(paRes.parents);
      if (grades.length > 0 && !form.gradeId) {
        const firstG = String(grades[0].id);
        const firstSec = clRes.classes.find((c) => String(c.gradeId) === firstG);
        setForm((f) => ({ ...f, gradeId: firstG, sectionId: firstSec ? String(firstSec.id) : '' }));
        setBulkGradeId(firstG);
        setBulkSectionId(firstSec ? String(firstSec.id) : '');
        setClassForm((c) => ({ ...c, gradeId: firstG }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load student data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [view]);

  useEffect(() => {
    if (grades.length === 0) return;
    const firstG = String(grades[0].id);
    const firstSec = classes.find((c) => String(c.gradeId) === firstG);
    const secVal = firstSec ? String(firstSec.id) : '';
    setForm((f) =>
      f.gradeId ? f : { ...f, gradeId: firstG, sectionId: f.sectionId || secVal }
    );
    setBulkGradeId((prev) => prev || firstG);
    setBulkSectionId((prev) => prev || secVal);
    setClassForm((c) => (c.gradeId ? c : { ...c, gradeId: firstG }));
    setPromoteForm((p) => (p.targetGradeId ? p : { ...p, targetGradeId: firstG, targetSectionId: p.targetSectionId || secVal }));
  }, [grades, classes]);

  const openProfile = async (id: number) => {
    try {
      const data = await apiFetch<StudentProfileData>(`/api/students/${id}`);
      setProfile(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open student profile.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          gradeId: Number(form.gradeId),
          sectionId: Number(form.sectionId),
          scholarshipPercent: Number(form.scholarshipPercent),
        }),
      });
      setShowRegister(false);
      setNotice('Student registered and initial invoice generated.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const rows = csvText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const [fullName, dateOfBirth, gender, emergencyContactName, emergencyContactPhone] = line
            .split(',')
            .map((c) => c.trim());
          return {
            fullName,
            dateOfBirth: dateOfBirth || '2010-01-01',
            gender: gender === 'FEMALE' ? ('FEMALE' as const) : ('MALE' as const),
            gradeId: Number(bulkGradeId),
            sectionId: Number(bulkSectionId),
            emergencyContactName: emergencyContactName || 'Parent',
            emergencyContactPhone: emergencyContactPhone || '+251911000000',
          };
        });
      const res = await apiFetch<{ importedCount: number; skipped: Array<{ fullName: string; reason: string }> }>(
        '/api/students/bulk',
        { method: 'POST', body: JSON.stringify({ rows }) }
      );
      setShowBulk(false);
      setNotice(`Imported ${res.importedCount} students. Skipped duplicates: ${res.skipped.length}.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bulk CSV import failed.');
    }
  };

  const handleStudentAction = async (id: number, patch: Record<string, unknown>, msg: string) => {
    try {
      await apiFetch(`/api/students/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      setNotice(msg);
      await openProfile(id);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/classes', {
        method: 'POST',
        body: JSON.stringify({ ...classForm, gradeId: Number(classForm.gradeId), capacity: Number(classForm.capacity) }),
      });
      setShowAddClass(false);
      setNotice('Classroom section created.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create classroom.');
    }
  };

  const handleCreateParent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/parents', { method: 'POST', body: JSON.stringify(parentForm) });
      setShowAddParent(false);
      setNotice('Parent profile registered.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to register parent.');
    }
  };

  const toggleSelectStudent = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkPromote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    setErrorMsg('');
    try {
      const payload =
        promoteForm.targetAction === 'GRADUATE'
          ? { studentIds: selectedIds, targetAction: 'GRADUATE' }
          : {
              studentIds: selectedIds,
              targetAction: 'PROMOTE',
              targetGradeId: Number(promoteForm.targetGradeId),
              targetSectionId: Number(promoteForm.targetSectionId),
            };
      const res = await apiFetch<{ updatedCount: number }>('/api/students/promote', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setShowPromoteModal(false);
      setSelectedIds([]);
      setNotice(
        promoteForm.targetAction === 'GRADUATE'
          ? `Graduated ${res.updatedCount} selected student(s).`
          : `Promoted ${res.updatedCount} selected student(s) to the target grade & section.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bulk promotion failed.');
    }
  };

  const paymentCounts = useMemo(() => {
    const counts = { ALL: students.length, PAID: 0, PARTIALLY_PAID: 0, UNPAID: 0, OVERDUE: 0 };
    for (const s of students) {
      if (s.paymentStatus === 'PAID') counts.PAID += 1;
      else if (s.paymentStatus === 'PARTIALLY_PAID') counts.PARTIALLY_PAID += 1;
      else if (s.paymentStatus === 'UNPAID') counts.UNPAID += 1;
      else if (s.paymentStatus === 'OVERDUE') counts.OVERDUE += 1;
    }
    return counts;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const filtered = students.filter((s) => {
      if (gradeFilter && String(s.gradeId) !== gradeFilter) return false;
      if (sectionFilter && String(s.sectionId) !== sectionFilter) return false;
      if (paymentFilter && s.paymentStatus !== paymentFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!`${s.studentCode} ${s.fullName} ${s.parentName} ${s.parentPhone}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [students, gradeFilter, sectionFilter, paymentFilter, search, sortKey, sortDir]);

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const pagedStudents = filteredStudents.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <NoticeBanner notice={notice} error={errorMsg} onDismissNotice={() => setNotice('')} />

      {view === 'classes' && (
        <>
          <SectionHeader
            title="Classroom & Section Management"
            description="Seat capacity utilization, gender ratios, and real-time tuition collection rate per classroom"
            actions={
              <button type="button" onClick={() => setShowAddClass(true)} className="erp-btn-primary">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Classroom</span>
              </button>
            }
          />
          {loading ? (
            <LoadingRows />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {classes.map((c) => {
                const totalStudents = Math.max(1, c.paidCount + c.partialCount + c.unpaidCount);
                const paidW = Math.round((c.paidCount / totalStudents) * 100);
                const partW = Math.round((c.partialCount / totalStudents) * 100);
                return (
                  <div key={c.id} className="erp-card-interactive p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">{c.displayName}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Room {c.roomNumber || 'TBD'} · Homeroom: {c.teacherName}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#0052CC] bg-[#EEF5FF] border border-[#BFDBFE] px-2.5 py-1 rounded-md tabular-nums">
                        {c.collectionRate}% Paid
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-xs">
                      <div>
                        <div className="text-slate-500">Enrolled</div>
                        <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                          {c.enrolledCount} / {c.capacity}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Gender Split</div>
                        <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                          {c.maleCount}M / {c.femaleCount}F
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Seats Open</div>
                        <div className="font-mono font-bold text-[#0066FF] tabular-nums mt-0.5">
                          {c.availableCapacity}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="w-full h-2 bg-rose-100 rounded-full overflow-hidden flex">
                        <div className="h-full bg-[#0066FF]" style={{ width: `${paidW}%` }} />
                        <div className="h-full bg-amber-400" style={{ width: `${partW}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>Paid: <strong className="text-[#0052CC] font-mono">{c.paidCount}</strong></span>
                        <span>Partial: <strong className="text-amber-700 font-mono">{c.partialCount}</strong></span>
                        <span>Unpaid: <strong className="text-rose-600 font-mono">{c.unpaidCount}</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-500">Collected / Expected</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatETB(c.collectedCents)} / {formatETB(c.expectedCents)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSectionFilter(String(c.id));
                          setGradeFilter('');
                          const el = document.getElementById('class-student-ledger');
                          el?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="erp-btn-secondary py-1.5 px-3 text-xs text-[#0052CC] border-[#BFDBFE]"
                      >
                        Filter Roster
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {view === 'parents' && (
        <>
          <SectionHeader
            title="Parent & Guardian Directory"
            description="Linked families, contact records, and aggregate household tuition balances"
            actions={
              <div className="flex items-center gap-2">
                <CsvExportButton
                  onClick={() =>
                    exportToCsv(
                      'parents-directory.csv',
                      parentsList.map((p) => ({
                        Name: p.fullName,
                        Phone: p.phone,
                        Email: p.email,
                        Relationship: p.relationshipType,
                        Children: p.children.map((c) => c.studentCode).join('; '),
                        OutstandingETB: (p.totalBalanceCents / 100).toFixed(2),
                      }))
                    )
                  }
                />
                <button type="button" onClick={() => setShowAddParent(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Parent</span>
                </button>
              </div>
            }
          />
          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="erp-th">Parent / Guardian</th>
                  <th className="erp-th">Phone</th>
                  <th className="erp-th">Occupation</th>
                  <th className="erp-th">Linked Children</th>
                  <th className="erp-th text-right">Household Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parentsList.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFF] transition-colors">
                    <td className="erp-td font-medium text-slate-900">
                      {p.fullName}
                      <div className="text-xs text-slate-500 mt-0.5">{p.relationshipType} · {p.email || 'No email'}</div>
                    </td>
                    <td className="erp-td font-mono tabular-nums text-slate-700">{p.phone}</td>
                    <td className="erp-td text-slate-600">{p.occupation || '—'}</td>
                    <td className="erp-td">
                      {p.children.length === 0 ? (
                        <span className="text-slate-400">None linked</span>
                      ) : (
                        <div className="space-y-0.5">
                          {p.children.map((c) => (
                            <div key={c.id} className="text-slate-700">
                              <span className="font-mono font-semibold text-[#0052CC]">{c.studentCode}</span> · {c.fullName}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">
                      {formatETB(p.totalBalanceCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {(view === 'students' || view === 'classes') && (
        <div id="class-student-ledger" className="space-y-4">
          <SectionHeader
            title={view === 'classes' ? 'Class Fee & Student Ledger' : 'Student Registry & Financial Status'}
            description="Select any student row to inspect their complete academic and financial profile, manage promotion, or print an ID card"
            actions={
              <div className="flex items-center gap-2 flex-wrap">
                <CsvExportButton
                  onClick={() =>
                    exportToCsv(
                      'students-ledger.csv',
                      filteredStudents.map((s) => ({
                        StudentID: s.studentCode,
                        Name: s.fullName,
                        Grade: s.gradeName,
                        Section: s.sectionName,
                        Parent: s.parentName,
                        TotalFeeETB: (s.totalFeeCents / 100).toFixed(2),
                        PaidETB: (s.paidFeeCents / 100).toFixed(2),
                        BalanceETB: (s.balanceCents / 100).toFixed(2),
                        PaymentStatus: s.paymentStatus,
                      }))
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => {
                    if (selectedIds.length === 0) {
                      setSelectedIds(pagedStudents.map((s) => s.id));
                    }
                    setShowPromoteModal(true);
                  }}
                  className="erp-btn-secondary"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-[#0066FF]" />
                  <span>{selectedIds.length > 0 ? `Promote / Graduate (${selectedIds.length})` : 'Promote / Graduate'}</span>
                </button>
                <button type="button" onClick={() => setShowBulk(true)} className="erp-btn-secondary">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Bulk CSV</span>
                </button>
                <button type="button" onClick={() => setShowRegister(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Register Student</span>
                </button>
              </div>
            }
          />

          {/* Segmented 1-Click Status Tabs + Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[#F1F6FF] border border-[#DCEBFF] rounded-lg flex-wrap">
              {[
                { key: '', label: `All (${paymentCounts.ALL})` },
                { key: 'PAID', label: `Paid (${paymentCounts.PAID})` },
                { key: 'PARTIALLY_PAID', label: `Partial (${paymentCounts.PARTIALLY_PAID})` },
                { key: 'UNPAID', label: `Unpaid (${paymentCounts.UNPAID})` },
                { key: 'OVERDUE', label: `Overdue (${paymentCounts.OVERDUE})` },
              ].map((tab) => (
                <button
                  key={tab.key || 'ALL'}
                  type="button"
                  onClick={() => {
                    setPaymentFilter(tab.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                    paymentFilter === tab.key
                      ? 'bg-[#0066FF] text-white shadow-[0_1px_6px_rgba(0,102,255,0.28)]'
                      : 'text-slate-600 hover:text-[#0052CC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="erp-card p-3 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search Student ID (STU-2026-001), full name, or parent..."
                className="erp-input pl-9"
              />
            </div>
            <select
              value={gradeFilter}
              onChange={(e) => { setGradeFilter(e.target.value); setPage(1); }}
              className="erp-select"
            >
              <option value="">All Grades</option>
              {grades.map((g) => (
                <option key={g.id} value={String(g.id)}>{g.name}</option>
              ))}
            </select>
            <select
              value={sectionFilter}
              onChange={(e) => { setSectionFilter(e.target.value); setPage(1); }}
              className="erp-select"
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.displayName}</option>
              ))}
            </select>
            <select
              value={paymentFilter}
              onChange={(e) => { setPaymentFilter(e.target.value); setPage(1); }}
              className="erp-select"
            >
              <option value="">All Payment Statuses</option>
              <option value="PAID">PAID</option>
              <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
              <option value="UNPAID">UNPAID</option>
              <option value="OVERDUE">OVERDUE</option>
              <option value="WAIVED">WAIVED</option>
            </select>
          </div>

          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="erp-th w-9">
                    <input
                      type="checkbox"
                      aria-label="Select all visible students"
                      checked={pagedStudents.length > 0 && pagedStudents.every((s) => selectedIds.includes(s.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds((prev) => Array.from(new Set([...prev, ...pagedStudents.map((s) => s.id)])));
                        } else {
                          const pageIds = new Set(pagedStudents.map((s) => s.id));
                          setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
                        }
                      }}
                      className="rounded border-slate-300 text-[#0066FF] cursor-pointer"
                    />
                  </th>
                  <SortableTh label="Student ID" active={sortKey === 'studentCode'} direction={sortDir} onClick={() => toggleSort('studentCode')} />
                  <SortableTh label="Student Name" active={sortKey === 'fullName'} direction={sortDir} onClick={() => toggleSort('fullName')} />
                  <th className="erp-th">Parent / Guardian</th>
                  <SortableTh label="Total Fee" align="right" active={sortKey === 'totalFeeCents'} direction={sortDir} onClick={() => toggleSort('totalFeeCents')} />
                  <SortableTh label="Paid" align="right" active={sortKey === 'paidFeeCents'} direction={sortDir} onClick={() => toggleSort('paidFeeCents')} />
                  <SortableTh label="Balance" align="right" active={sortKey === 'balanceCents'} direction={sortDir} onClick={() => toggleSort('balanceCents')} />
                  <th className="erp-th">Status</th>
                  <th className="erp-th text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <EmptyState
                        title="No matching students"
                        description="Adjust your search query or grade/status filters to locate a student record."
                      />
                    </td>
                  </tr>
                ) : (
                  pagedStudents.map((st) => (
                    <tr
                      key={st.id}
                      onClick={() => openProfile(st.id)}
                      className="hover:bg-[#F4F8FF] cursor-pointer transition-colors"
                    >
                      <td className="erp-td" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${st.fullName}`}
                          checked={selectedIds.includes(st.id)}
                          onChange={() => toggleSelectStudent(st.id)}
                          className="rounded border-slate-300 text-[#0066FF] cursor-pointer"
                        />
                      </td>
                      <td className="erp-td font-mono font-semibold text-[#0052CC] whitespace-nowrap">
                        {st.studentCode}
                      </td>
                      <td className="erp-td">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#EEF5FF] border border-[#DCEBFF] text-[#0052CC] text-[11px] font-bold flex items-center justify-center shrink-0">
                            {initials(st.fullName)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{st.fullName}</div>
                            <div className="text-xs text-slate-500">
                              {st.gradeName} · {st.sectionName} · {st.status}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="erp-td">
                        <div className="text-slate-800 font-medium">{st.parentName}</div>
                        <div className="text-xs font-mono text-slate-500">{st.parentPhone}</div>
                      </td>
                      <td className="erp-td text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatETB(st.totalFeeCents)}
                      </td>
                      <td className="erp-td text-right font-mono tabular-nums font-medium text-[#0066FF] whitespace-nowrap">
                        {formatETB(st.paidFeeCents)}
                      </td>
                      <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatETB(st.balanceCents)}
                      </td>
                      <td className="erp-td">
                        <StatusLabel status={st.paymentStatus} />
                      </td>
                      <td className="erp-td text-right whitespace-nowrap">
                        {st.balanceCents > 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPayForStudent(st.studentCode);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0052CC] bg-[#EEF5FF] border border-[#BFDBFE] rounded-md hover:bg-[#DCEBFF] cursor-pointer"
                          >
                            <CreditCard className="w-3 h-3" />
                            <span>Pay</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Dossier</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-800">{pagedStudents.length}</strong> of <strong className="text-slate-800">{filteredStudents.length}</strong> students
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="erp-btn-secondary py-1.5 px-3 text-xs"
              >
                Previous
              </button>
              <span className="font-mono px-2">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="erp-btn-secondary py-1.5 px-3 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Financial & Academic Profile Dossier Modal */}
      <Modal
        open={Boolean(profile)}
        onClose={() => { setProfile(null); setShowIdCard(false); }}
        title={profile ? `${profile.student.fullName} · ${profile.student.studentCode}` : ''}
        subtitle={profile ? `${profile.student.gradeName} · ${profile.student.sectionName} · Enrolled ${profile.student.enrollmentDate}` : ''}
        wide
      >
        {profile && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <StatusLabel status={profile.student.status} />
                <StatusLabel status={profile.student.paymentStatus} />
                <span className="text-xs text-slate-500">
                  DOB: {profile.student.dateOfBirth} · {profile.student.gender}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowIdCard((v) => !v)}
                  className="erp-btn-secondary py-1.5 px-3 text-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{showIdCard ? 'Hide ID Card' : 'Student ID Card'}</span>
                </button>
                {profile.student.balanceCents > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const code = profile.student.studentCode;
                      setProfile(null);
                      onPayForStudent(code);
                    }}
                    className="erp-btn-primary py-1.5 px-3 text-xs"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Pay Outstanding Balance</span>
                  </button>
                )}
              </div>
            </div>

            {showIdCard && (
              <div className="border border-[#BFDBFE] rounded-xl overflow-hidden max-w-sm bg-white shadow-[0_10px_30px_rgba(0,102,255,0.1)]">
                <div className="px-4 py-3 bg-[#0066FF] text-white flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold tracking-tight">{schoolName}</div>
                    <div className="text-[10px] text-blue-100">Official Student Identity Credential</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="no-print text-[11px] px-2.5 py-1 bg-white text-[#0052CC] font-semibold rounded cursor-pointer"
                  >
                    Print
                  </button>
                </div>
                <div className="p-4 flex items-center gap-4 text-xs">
                  <div className="w-12 h-12 rounded-xl bg-[#EEF5FF] border border-[#BFDBFE] text-[#0052CC] font-bold text-base flex items-center justify-center shrink-0">
                    {initials(profile.student.fullName)}
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-mono font-bold text-sm text-[#0052CC]">{profile.student.studentCode}</div>
                    <div className="font-bold text-slate-900 truncate">{profile.student.fullName}</div>
                    {profile.student.fullNameAmharic && (
                      <div className="text-slate-600">{profile.student.fullNameAmharic}</div>
                    )}
                    <div className="text-slate-500">
                      {profile.student.gradeName} · {profile.student.sectionName}
                    </div>
                  </div>
                </div>
                <div className="px-4 py-2 bg-[#F8FAFF] border-t border-slate-100 text-[11px] text-slate-500">
                  Emergency: {profile.student.emergencyContactName} ({profile.student.emergencyContactPhone})
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 divide-x divide-[#DCEBFF] bg-[#F8FAFF] border border-[#DCEBFF] rounded-xl py-4 px-2">
              <div className="px-4">
                <div className="text-xs text-slate-500">Total Billed</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {formatETB(profile.student.totalFeeCents)}
                </div>
              </div>
              <div className="px-4">
                <div className="text-xs text-slate-500">Total Paid</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#0066FF] mt-0.5">
                  {formatETB(profile.student.paidFeeCents)}
                </div>
              </div>
              <div className="px-4">
                <div className="text-xs text-slate-500">Outstanding Balance</div>
                <div className="text-lg font-bold font-mono tabular-nums text-rose-600 mt-0.5">
                  {formatETB(profile.student.balanceCents)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">Invoices & Fee Breakdown</h4>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs overflow-hidden">
                {profile.invoices.map((inv) => (
                  <div key={inv.id} className="p-4 space-y-1.5 bg-white">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</span>
                        <span className="text-slate-500 ml-2">{inv.title} · Due {inv.dueDate}</span>
                      </div>
                      <StatusLabel status={inv.status} />
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                      {inv.items.map((it) => (
                        <span key={it.id}>
                          {it.description}: <strong className="font-mono">{formatETB(it.amountCents)}</strong>
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-700 pt-1">
                      Total: {formatETB(inv.totalCents)} · Paid: <span className="text-[#0066FF]">{formatETB(inv.paidCents)}</span> · Balance: <strong>{formatETB(inv.balanceCents)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Academic Exam Results</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white text-xs">
                  {profile.results.length === 0 ? (
                    <div className="p-4 text-slate-400">No exam grades recorded yet.</div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FAFCFF] border-b border-slate-200/80">
                          <th className="px-3 py-2 font-semibold text-slate-500">Subject</th>
                          <th className="px-3 py-2 font-semibold text-slate-500">Exam</th>
                          <th className="px-3 py-2 font-semibold text-slate-500 text-right">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {profile.results.map((r) => (
                          <tr key={r.id}>
                            <td className="px-3 py-2 font-medium text-slate-900">{r.subjectName}</td>
                            <td className="px-3 py-2 text-slate-500">{r.examName}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">
                              <strong>{r.score}/{r.maxScore}</strong>{' '}
                              <span className="text-[#0052CC] font-bold">({r.letterGrade})</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Recent Attendance Log</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white text-xs">
                  {!profile.attendance || profile.attendance.length === 0 ? (
                    <div className="p-4 text-slate-400">No recent attendance logs recorded.</div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FAFCFF] border-b border-slate-200/80">
                          <th className="px-3 py-2 font-semibold text-slate-500">Date</th>
                          <th className="px-3 py-2 font-semibold text-slate-500">Status</th>
                          <th className="px-3 py-2 font-semibold text-slate-500">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {profile.attendance.slice(0, 8).map((att) => (
                          <tr key={att.id}>
                            <td className="px-3 py-2 font-mono text-slate-700">{att.attendanceDate}</td>
                            <td className="px-3 py-2"><StatusLabel status={att.status} /></td>
                            <td className="px-3 py-2 text-slate-500 truncate max-w-[140px]">{att.notes || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">Lifecycle Actions</h4>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleStudentAction(profile.student.id, { status: 'TRANSFERRED' }, 'Student marked as Transferred.')}
                  className="erp-btn-secondary py-1.5 px-3 text-xs"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                  <span>Mark Transferred</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStudentAction(profile.student.id, { status: 'GRADUATED' }, 'Student promoted/graduated.')}
                  className="erp-btn-secondary py-1.5 px-3 text-xs text-[#0052CC] border-[#BFDBFE]"
                >
                  Mark Graduated
                </button>
                <button
                  type="button"
                  onClick={() => handleStudentAction(profile.student.id, { status: 'WITHDRAWN' }, 'Student marked as Withdrawn.')}
                  className="px-3 py-1.5 text-xs font-medium border border-rose-200 text-rose-700 rounded-lg hover:bg-rose-50 cursor-pointer"
                >
                  Withdraw Student
                </button>
                {profile.student.status !== 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => handleStudentAction(profile.student.id, { status: 'ACTIVE' }, 'Student reactivated.')}
                    className="erp-btn-secondary py-1.5 px-3 text-xs"
                  >
                    Reactivate
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Register Student Modal */}
      <Modal open={showRegister} onClose={() => setShowRegister(false)} title="Register New Student" subtitle="Prevents duplicate registrations and auto-issues mandatory fee invoice">
        <form onSubmit={handleRegister} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name (English)</label>
              <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name (Amharic)</label>
              <input value={form.fullNameAmharic} onChange={(e) => setForm({ ...form, fullNameAmharic: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
              <input type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Gender</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'MALE' | 'FEMALE' })} className="erp-select w-full">
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Scholarship %</label>
              <input type="number" min={0} max={100} value={form.scholarshipPercent} onChange={(e) => setForm({ ...form, scholarshipPercent: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Grade</label>
              <select
                required
                value={form.gradeId}
                onChange={(e) => {
                  const gId = e.target.value;
                  const match = classes.find((c) => String(c.gradeId) === gId);
                  setForm({ ...form, gradeId: gId, sectionId: match ? String(match.id) : '' });
                }}
                className="erp-select w-full"
              >
                {grades.map((g) => (
                  <option key={g.id} value={String(g.id)}>{g.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Classroom Section</label>
              <select required value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} className="erp-select w-full">
                {classes.filter((c) => !form.gradeId || String(c.gradeId) === form.gradeId).map((c) => (
                  <option key={c.id} value={String(c.id)}>{c.displayName} ({c.availableCapacity} open)</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parent / Guardian Name</label>
              <input required value={form.parentFullName} onChange={(e) => setForm({ ...form, parentFullName: e.target.value, emergencyContactName: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parent Phone</label>
              <input required value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value, emergencyContactPhone: e.target.value })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setShowRegister(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Complete Registration</button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal open={showBulk} onClose={() => setShowBulk(false)} title="Bulk CSV Student Import" subtitle="Format: FullName, YYYY-MM-DD, MALE/FEMALE, EmergencyContact, Phone">
        <form onSubmit={handleBulkImport} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Grade</label>
              <select value={bulkGradeId} onChange={(e) => setBulkGradeId(e.target.value)} className="erp-select w-full">
                {grades.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Section</label>
              <select value={bulkSectionId} onChange={(e) => setBulkSectionId(e.target.value)} className="erp-select w-full">
                {classes.map((c) => <option key={c.id} value={String(c.id)}>{c.displayName}</option>)}
              </select>
            </div>
          </div>
          <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="erp-input font-mono" />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowBulk(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Import Students</button>
          </div>
        </form>
      </Modal>

      {/* Add Classroom Modal */}
      <Modal open={showAddClass} onClose={() => setShowAddClass(false)} title="Create Classroom Section">
        <form onSubmit={handleCreateClass} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Grade</label>
            <select value={classForm.gradeId} onChange={(e) => setClassForm({ ...classForm, gradeId: e.target.value })} className="erp-select w-full">
              {grades.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Section Name</label>
              <input required value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Room</label>
              <input value={classForm.roomNumber} onChange={(e) => setClassForm({ ...classForm, roomNumber: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Capacity</label>
              <input type="number" min={5} value={classForm.capacity} onChange={(e) => setClassForm({ ...classForm, capacity: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddClass(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Create Class</button>
          </div>
        </form>
      </Modal>

      {/* Add Parent Modal */}
      <Modal open={showAddParent} onClose={() => setShowAddParent(false)} title="Register Parent / Guardian">
        <form onSubmit={handleCreateParent} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
            <input required value={parentForm.fullName} onChange={(e) => setParentForm({ ...parentForm, fullName: e.target.value })} className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input required value={parentForm.phone} onChange={(e) => setParentForm({ ...parentForm, phone: e.target.value })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input type="email" value={parentForm.email} onChange={(e) => setParentForm({ ...parentForm, email: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddParent(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Parent</button>
          </div>
        </form>
      </Modal>

      {/* Bulk Grade Promotion / Graduation Modal */}
      <Modal
        open={showPromoteModal}
        onClose={() => setShowPromoteModal(false)}
        title="Bulk Student Grade Promotion & Graduation"
        subtitle={`${selectedIds.length} student(s) currently selected`}
      >
        <form onSubmit={handleBulkPromote} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Batch Action</label>
            <select
              value={promoteForm.targetAction}
              onChange={(e) => setPromoteForm({ ...promoteForm, targetAction: e.target.value as 'PROMOTE' | 'GRADUATE' })}
              className="erp-select w-full"
            >
              <option value="PROMOTE">Promote to Next Grade & Section</option>
              <option value="GRADUATE">Mark Selected Students as Graduated</option>
            </select>
          </div>

          {promoteForm.targetAction === 'PROMOTE' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Grade</label>
                <select
                  required
                  value={promoteForm.targetGradeId}
                  onChange={(e) => {
                    const gId = e.target.value;
                    const sec = classes.find((c) => String(c.gradeId) === gId);
                    setPromoteForm({ ...promoteForm, targetGradeId: gId, targetSectionId: sec ? String(sec.id) : '' });
                  }}
                  className="erp-select w-full"
                >
                  {grades.map((g) => (
                    <option key={g.id} value={String(g.id)}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Classroom Section</label>
                <select
                  required
                  value={promoteForm.targetSectionId}
                  onChange={(e) => setPromoteForm({ ...promoteForm, targetSectionId: e.target.value })}
                  className="erp-select w-full"
                >
                  {classes
                    .filter((c) => !promoteForm.targetGradeId || String(c.gradeId) === promoteForm.targetGradeId)
                    .map((c) => (
                      <option key={c.id} value={String(c.id)}>{c.displayName}</option>
                    ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowPromoteModal(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={selectedIds.length === 0} className="erp-btn-primary">
              {promoteForm.targetAction === 'GRADUATE' ? `Graduate ${selectedIds.length} Student(s)` : `Promote ${selectedIds.length} Student(s)`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
