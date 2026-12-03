import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bus,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatETB } from '../lib/i18n';
import {
  CsvExportButton,
  EmptyState,
  exportToCsv,
  LoadingRows,
  Modal,
  NoticeBanner,
  SectionHeader,
  StatusLabel,
} from './shared';

interface AdmissionItem {
  id: number;
  applicationNumber: string;
  applicantName: string;
  applicantNameAmharic: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE';
  appliedGradeId: number;
  appliedGradeName: string;
  previousSchool: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  entranceScore: number | null;
  documentsVerified: boolean;
  status: 'INQUIRY' | 'TEST_SCHEDULED' | 'ACCEPTED' | 'WAITLISTED' | 'REJECTED' | 'ENROLLED';
  interviewDate: string;
  notes: string;
  enrolledStudentId: number | null;
  createdAt: string;
}

interface ClassroomOption {
  id: number;
  gradeId: number;
  displayName: string;
  availableCapacity: number;
}

interface StudentOption {
  id: number;
  studentCode: string;
  fullName: string;
  gradeName: string;
  status: string;
}

interface LibraryBookItem {
  id: number;
  isbn: string;
  accessionCode: string;
  title: string;
  author: string;
  category: string;
  shelfLocation: string;
  totalCopies: number;
  availableCopies: number;
}

interface LibraryLoanItem {
  id: number;
  bookId: number;
  studentId: number;
  issuedDate: string;
  dueDate: string;
  returnedDate: string | null;
  fineCents: number;
  status: string;
  bookTitle: string;
  accessionCode: string;
  studentCode: string;
  studentName: string;
  isOverdue: boolean;
}

interface LibrarySummary {
  totalTitles: number;
  totalCopies: number;
  availableCopies: number;
  activeLoans: number;
  overdueLoans: number;
}

interface TransportRouteItem {
  id: number;
  routeCode: string;
  routeName: string;
  vehiclePlate: string;
  driverName: string;
  driverPhone: string;
  stopsSummary: string;
  capacity: number;
  monthlyFeeCents: number;
  status: string;
  enrolledCount: number;
  availableSeats: number;
}

interface TransportAssignmentItem {
  id: number;
  routeId: number;
  studentId: number;
  pickupStop: string;
  tripType: 'ROUND_TRIP' | 'MORNING_ONLY' | 'AFTERNOON_ONLY';
  status: string;
  studentCode: string;
  studentName: string;
  gradeName: string;
  routeCode: string;
  routeName: string;
  vehiclePlate: string;
  monthlyFeeCents: number;
}

interface ClinicVisitItem {
  id: number;
  studentId: number;
  studentCode: string;
  studentName: string;
  visitDate: string;
  symptoms: string;
  temperatureC: string;
  treatmentGiven: string;
  disposition: 'RETURNED_TO_CLASS' | 'RESTING_IN_CLINIC' | 'SENT_HOME' | 'REFERRED';
  parentNotified: boolean;
}

interface BehaviorRecordItem {
  id: number;
  studentId: number;
  studentCode: string;
  studentName: string;
  recordDate: string;
  recordType: 'MERIT' | 'WARNING' | 'DETENTION' | 'PARENT_CONFERENCE';
  category: string;
  points: number;
  description: string;
  actionTaken: string;
  parentNotified: boolean;
}

export function CampusServicesModule({
  view,
  grades,
  userRole = 'OWNER',
}: {
  view: 'admissions' | 'library' | 'transport' | 'studentCare';
  grades: Array<{ id: number; name: string }>;
  userRole?: string;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Permissions
  const canManageAdmissions = ['SUPER_ADMIN', 'OWNER', 'ADMIN'].includes(userRole);
  const canManageLibrary = ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'TEACHER'].includes(userRole);
  const canManageTransport = ['SUPER_ADMIN', 'OWNER', 'ADMIN'].includes(userRole);
  const canManageCare = ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'TEACHER'].includes(userRole);

  // Auxiliary Options
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [classes, setClasses] = useState<ClassroomOption[]>([]);

  // Admissions State
  const [admissions, setAdmissions] = useState<AdmissionItem[]>([]);
  const [admissionFilter, setAdmissionFilter] = useState<string>('ALL');
  const [showNewAppModal, setShowNewAppModal] = useState(false);
  const [reviewApp, setReviewApp] = useState<AdmissionItem | null>(null);
  const [enrollApp, setEnrollApp] = useState<AdmissionItem | null>(null);
  const [appForm, setAppForm] = useState({
    applicantName: '',
    applicantNameAmharic: '',
    dateOfBirth: '2012-05-15',
    gender: 'FEMALE' as 'MALE' | 'FEMALE',
    appliedGradeId: grades[0]?.id || 1,
    previousSchool: '',
    guardianName: '',
    guardianPhone: '+251 91 ',
    guardianEmail: '',
    interviewDate: '',
    notes: '',
  });
  const [reviewForm, setReviewForm] = useState({
    status: 'ACCEPTED' as 'INQUIRY' | 'TEST_SCHEDULED' | 'ACCEPTED' | 'WAITLISTED' | 'REJECTED',
    entranceScore: '',
    documentsVerified: false,
    interviewDate: '',
    notes: '',
  });
  const [enrollForm, setEnrollForm] = useState({
    sectionId: 0,
    scholarshipPercent: '0',
  });

  // Library State
  const [librarySummary, setLibrarySummary] = useState<LibrarySummary>({
    totalTitles: 0,
    totalCopies: 0,
    availableCopies: 0,
    activeLoans: 0,
    overdueLoans: 0,
  });
  const [books, setBooks] = useState<LibraryBookItem[]>([]);
  const [loans, setLoans] = useState<LibraryLoanItem[]>([]);
  const [libraryTab, setLibraryTab] = useState<'catalog' | 'loans'>('catalog');
  const [showAddBookModal, setShowAddBookModal] = useState(false);
  const [showIssueBookModal, setShowIssueBookModal] = useState(false);
  const [returningLoan, setReturningLoan] = useState<LibraryLoanItem | null>(null);
  const [billFineToInvoice, setBillFineToInvoice] = useState(true);
  const [bookForm, setBookForm] = useState({
    isbn: '',
    title: '',
    author: '',
    category: 'TEXTBOOK',
    shelfLocation: 'Shelf A1',
    totalCopies: '5',
  });
  const [loanForm, setLoanForm] = useState({
    bookId: 0,
    studentId: 0,
    dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  });

  // Transport State
  const [routes, setRoutes] = useState<TransportRouteItem[]>([]);
  const [assignments, setAssignments] = useState<TransportAssignmentItem[]>([]);
  const [routeFilterId, setRouteFilterId] = useState<number>(0);
  const [showAddRouteModal, setShowAddRouteModal] = useState(false);
  const [showAssignRiderModal, setShowAssignRiderModal] = useState(false);
  const [routeForm, setRouteForm] = useState({
    routeName: '',
    vehiclePlate: '',
    driverName: '',
    driverPhone: '+251 91 ',
    stopsSummary: '',
    capacity: '32',
    monthlyFeeEtb: '1800',
  });
  const [riderForm, setRiderForm] = useState({
    routeId: 0,
    studentId: 0,
    pickupStop: '',
    tripType: 'ROUND_TRIP' as 'ROUND_TRIP' | 'MORNING_ONLY' | 'AFTERNOON_ONLY',
  });

  // Student Care State
  const [careTab, setCareTab] = useState<'clinic' | 'behavior'>('clinic');
  const [clinicVisits, setClinicVisits] = useState<ClinicVisitItem[]>([]);
  const [behaviorRecords, setBehaviorRecords] = useState<BehaviorRecordItem[]>([]);
  const [showClinicModal, setShowClinicModal] = useState(false);
  const [showBehaviorModal, setShowBehaviorModal] = useState(false);
  const [clinicForm, setClinicForm] = useState({
    studentId: 0,
    visitDate: new Date().toISOString().slice(0, 10),
    symptoms: '',
    temperatureC: '36.8',
    treatmentGiven: '',
    disposition: 'RETURNED_TO_CLASS' as 'RETURNED_TO_CLASS' | 'RESTING_IN_CLINIC' | 'SENT_HOME' | 'REFERRED',
    parentNotified: false,
  });
  const [behaviorForm, setBehaviorForm] = useState({
    studentId: 0,
    recordDate: new Date().toISOString().slice(0, 10),
    recordType: 'MERIT' as 'MERIT' | 'WARNING' | 'DETENTION' | 'PARENT_CONFERENCE',
    category: 'Academic Excellence',
    points: '5',
    description: '',
    actionTaken: '',
    parentNotified: false,
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      if (view === 'admissions') {
        const [admRes, clsRes] = await Promise.all([
          apiFetch<{ admissions: AdmissionItem[] }>('/api/admissions'),
          apiFetch<{ classes: ClassroomOption[] }>('/api/classes').catch(() => ({ classes: [] })),
        ]);
        setAdmissions(admRes.admissions || []);
        setClasses(clsRes.classes || []);
      } else if (view === 'library') {
        const [libRes, stuRes] = await Promise.all([
          apiFetch<{ summary: LibrarySummary; books: LibraryBookItem[]; loans: LibraryLoanItem[] }>('/api/library'),
          apiFetch<{ students: StudentOption[] }>('/api/students?status=ACTIVE').catch(() => ({ students: [] })),
        ]);
        setLibrarySummary(libRes.summary);
        setBooks(libRes.books || []);
        setLoans(libRes.loans || []);
        setStudents(stuRes.students || []);
      } else if (view === 'transport') {
        const [trRes, stuRes] = await Promise.all([
          apiFetch<{ routes: TransportRouteItem[]; assignments: TransportAssignmentItem[] }>('/api/transport'),
          apiFetch<{ students: StudentOption[] }>('/api/students?status=ACTIVE').catch(() => ({ students: [] })),
        ]);
        setRoutes(trRes.routes || []);
        setAssignments(trRes.assignments || []);
        setStudents(stuRes.students || []);
      } else if (view === 'studentCare') {
        const [careRes, stuRes] = await Promise.all([
          apiFetch<{ clinicVisits: ClinicVisitItem[]; behaviorRecords: BehaviorRecordItem[] }>('/api/student-care'),
          apiFetch<{ students: StudentOption[] }>('/api/students?status=ACTIVE').catch(() => ({ students: [] })),
        ]);
        setClinicVisits(careRes.clinicVisits || []);
        setBehaviorRecords(careRes.behaviorRecords || []);
        setStudents(stuRes.students || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campus services data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSearch('');
    setNotice('');
    loadData();
  }, [view]);

  // ==========================
  // ADMISSIONS HANDLERS
  // ==========================
  const handleCreateApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/admissions', {
        method: 'POST',
        body: JSON.stringify({
          ...appForm,
          appliedGradeId: Number(appForm.appliedGradeId),
        }),
      });
      setNotice('New admission application registered.');
      setShowNewAppModal(false);
      setAppForm({
        applicantName: '',
        applicantNameAmharic: '',
        dateOfBirth: '2012-05-15',
        gender: 'FEMALE',
        appliedGradeId: grades[0]?.id || 1,
        previousSchool: '',
        guardianName: '',
        guardianPhone: '+251 91 ',
        guardianEmail: '',
        interviewDate: '',
        notes: '',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register application.');
    } finally {
      setSaving(false);
    }
  };

  const openReviewModal = (item: AdmissionItem) => {
    setReviewApp(item);
    setReviewForm({
      status: item.status === 'ENROLLED' ? 'ACCEPTED' : item.status,
      entranceScore: item.entranceScore !== null ? String(item.entranceScore) : '',
      documentsVerified: item.documentsVerified,
      interviewDate: item.interviewDate || '',
      notes: item.notes || '',
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApp) return;
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/api/admissions/${reviewApp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: reviewForm.status,
          entranceScore: reviewForm.entranceScore.trim() === '' ? null : Number(reviewForm.entranceScore),
          documentsVerified: reviewForm.documentsVerified,
          interviewDate: reviewForm.interviewDate,
          notes: reviewForm.notes,
        }),
      });
      setNotice(`Application ${reviewApp.applicationNumber} updated.`);
      setReviewApp(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update application.');
    } finally {
      setSaving(false);
    }
  };

  const openEnrollModal = (item: AdmissionItem) => {
    const matchingSection = classes.find((c) => c.gradeId === item.appliedGradeId) || classes[0];
    setEnrollApp(item);
    setEnrollForm({
      sectionId: matchingSection?.id || 0,
      scholarshipPercent: '0',
    });
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollApp) return;
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<{ student: { studentCode: string } }>(`/api/admissions/${enrollApp.id}/enroll`, {
        method: 'POST',
        body: JSON.stringify({
          sectionId: Number(enrollForm.sectionId),
          scholarshipPercent: Number(enrollForm.scholarshipPercent) || 0,
        }),
      });
      setNotice(
        `Applicant ${enrollApp.applicantName} enrolled as student ${res.student?.studentCode || ''} with admission fee invoice generated.`
      );
      setEnrollApp(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to convert applicant to enrolled student.');
    } finally {
      setSaving(false);
    }
  };

  // ==========================
  // LIBRARY HANDLERS
  // ==========================
  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/library/books', {
        method: 'POST',
        body: JSON.stringify({
          ...bookForm,
          totalCopies: Number(bookForm.totalCopies) || 1,
        }),
      });
      setNotice('Book title added to library catalog.');
      setShowAddBookModal(false);
      setBookForm({
        isbn: '',
        title: '',
        author: '',
        category: 'TEXTBOOK',
        shelfLocation: 'Shelf A1',
        totalCopies: '5',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add book.');
    } finally {
      setSaving(false);
    }
  };

  const handleIssueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/library/loans', {
        method: 'POST',
        body: JSON.stringify({
          bookId: Number(loanForm.bookId),
          studentId: Number(loanForm.studentId),
          dueDate: loanForm.dueDate,
        }),
      });
      setNotice('Book issued to student and circulation counter updated.');
      setShowIssueBookModal(false);
      setLibraryTab('loans');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue library book.');
    } finally {
      setSaving(false);
    }
  };

  const getOverduePreview = (dueDate: string) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const diffMs = new Date(todayStr).getTime() - new Date(dueDate).getTime();
    const days = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
    return { days, fineCents: days * 1000 };
  };

  const handleReturnBook = async () => {
    if (!returningLoan) return;
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<{ overdueDays: number; fineCents: number }>(
        `/api/library/loans/${returningLoan.id}/return`,
        {
          method: 'POST',
          body: JSON.stringify({ billFineToInvoice }),
        }
      );
      setNotice(
        res.fineCents > 0
          ? `Book returned (${res.overdueDays} days overdue · fine ${formatETB(res.fineCents)}${billFineToInvoice ? ' billed to student ledger' : ''}).`
          : `Book "${returningLoan.bookTitle}" checked back into catalog.`
      );
      setReturningLoan(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process book return.');
    } finally {
      setSaving(false);
    }
  };

  // ==========================
  // TRANSPORT HANDLERS
  // ==========================
  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/transport/routes', {
        method: 'POST',
        body: JSON.stringify({
          ...routeForm,
          capacity: Number(routeForm.capacity) || 32,
          monthlyFeeEtb: Number(routeForm.monthlyFeeEtb) || 0,
        }),
      });
      setNotice('Transport bus route commissioned.');
      setShowAddRouteModal(false);
      setRouteForm({
        routeName: '',
        vehiclePlate: '',
        driverName: '',
        driverPhone: '+251 91 ',
        stopsSummary: '',
        capacity: '32',
        monthlyFeeEtb: '1800',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create transport route.');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignRider = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/transport/assignments', {
        method: 'POST',
        body: JSON.stringify({
          routeId: Number(riderForm.routeId),
          studentId: Number(riderForm.studentId),
          pickupStop: riderForm.pickupStop,
          tripType: riderForm.tripType,
        }),
      });
      setNotice('Student assigned to school bus route.');
      setShowAssignRiderModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign rider.');
    } finally {
      setSaving(false);
    }
  };

  const handleUnassignRider = async (assignment: TransportAssignmentItem) => {
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/api/transport/assignments/${assignment.id}`, { method: 'DELETE' });
      setNotice(`Removed ${assignment.studentName} from ${assignment.routeCode}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove rider.');
    } finally {
      setSaving(false);
    }
  };

  // ==========================
  // STUDENT CARE HANDLERS
  // ==========================
  const handleLogClinicVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/clinic-visits', {
        method: 'POST',
        body: JSON.stringify({
          ...clinicForm,
          studentId: Number(clinicForm.studentId),
        }),
      });
      setNotice('Infirmary clinic visit logged.');
      setShowClinicModal(false);
      setCareTab('clinic');
      setClinicForm({
        studentId: students[0]?.id || 0,
        visitDate: new Date().toISOString().slice(0, 10),
        symptoms: '',
        temperatureC: '36.8',
        treatmentGiven: '',
        disposition: 'RETURNED_TO_CLASS',
        parentNotified: false,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record clinic visit.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogBehaviorRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/behavior-records', {
        method: 'POST',
        body: JSON.stringify({
          ...behaviorForm,
          studentId: Number(behaviorForm.studentId),
          points: Number(behaviorForm.points) || 0,
        }),
      });
      setNotice('Student conduct record logged.');
      setShowBehaviorModal(false);
      setCareTab('behavior');
      setBehaviorForm({
        studentId: students[0]?.id || 0,
        recordDate: new Date().toISOString().slice(0, 10),
        recordType: 'MERIT',
        category: 'Academic Excellence',
        points: '5',
        description: '',
        actionTaken: '',
        parentNotified: false,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record conduct log.');
    } finally {
      setSaving(false);
    }
  };

  // ==========================
  // VIEW 1: ADMISSIONS PIPELINE
  // ==========================
  if (view === 'admissions') {
    const filtered = admissions.filter((a) => {
      if (admissionFilter !== 'ALL' && a.status !== admissionFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${a.applicationNumber} ${a.applicantName} ${a.guardianName} ${a.guardianPhone} ${a.appliedGradeName}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });

    const totalApps = admissions.length;
    const inquiryOrTest = admissions.filter((a) => a.status === 'INQUIRY' || a.status === 'TEST_SCHEDULED').length;
    const acceptedCount = admissions.filter((a) => a.status === 'ACCEPTED').length;
    const enrolledCount = admissions.filter((a) => a.status === 'ENROLLED').length;

    return (
      <div className="space-y-6">
        <SectionHeader
          title="Admissions & Inquiry Pipeline"
          description="Track prospective applicants from inquiry and entrance assessment through verified enrollment and automatic tuition invoice creation."
          actions={
            <>
              <CsvExportButton
                onClick={() =>
                  exportToCsv(
                    'admissions-pipeline.csv',
                    filtered.map((a) => ({
                      ApplicationNo: a.applicationNumber,
                      Applicant: a.applicantName,
                      Grade: a.appliedGradeName,
                      Guardian: a.guardianName,
                      Phone: a.guardianPhone,
                      Score: a.entranceScore ?? '',
                      VerifiedDocs: a.documentsVerified ? 'Yes' : 'No',
                      Status: a.status,
                    }))
                  )
                }
              />
              {canManageAdmissions && (
                <button
                  type="button"
                  onClick={() => {
                    setAppForm((prev) => ({ ...prev, appliedGradeId: grades[0]?.id || prev.appliedGradeId }));
                    setShowNewAppModal(true);
                  }}
                  className="erp-btn-primary"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>New Application</span>
                </button>
              )}
            </>
          }
        />

        <NoticeBanner notice={notice} error={error} onDismissNotice={() => setNotice('')} />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="erp-card p-5 border-t-[3px] border-t-[#0066FF]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Applications</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{totalApps}</div>
          </div>
          <div className="erp-card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Inquiry / Assessment</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{inquiryOrTest}</div>
          </div>
          <div className="erp-card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Accepted (Ready)</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0052CC] mt-1">{acceptedCount}</div>
          </div>
          <div className="erp-card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Enrolled Students</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">{enrolledCount}</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
            {(['ALL', 'INQUIRY', 'TEST_SCHEDULED', 'ACCEPTED', 'WAITLISTED', 'ENROLLED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setAdmissionFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  admissionFilter === st
                    ? 'bg-[#0066FF] text-white'
                    : 'text-slate-600 hover:text-[#0052CC] hover:bg-[#F4F8FF]'
                }`}
              >
                {st.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search applicant, code, guardian..."
              className="erp-input pl-8"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows rows={5} />
        ) : filtered.length === 0 ? (
          <div className="erp-card">
            <EmptyState
              title="No matching admission applications"
              description="Register a new applicant or adjust your status filter."
            />
          </div>
        ) : (
          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFF] border-b border-slate-200">
                  <th className="erp-th">Application #</th>
                  <th className="erp-th">Applicant</th>
                  <th className="erp-th">Grade</th>
                  <th className="erp-th">Guardian & Phone</th>
                  <th className="erp-th">Assessment & Docs</th>
                  <th className="erp-th">Status</th>
                  <th className="erp-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filtered.map((app) => (
                  <tr key={app.id} className="hover:bg-[#F8FAFF]/80 transition-colors">
                    <td className="erp-td font-mono font-semibold text-[#0052CC] whitespace-nowrap">
                      {app.applicationNumber}
                    </td>
                    <td className="erp-td">
                      <div className="font-semibold text-slate-900">{app.applicantName}</div>
                      <div className="text-[11px] text-slate-500">
                        {app.previousSchool ? `From: ${app.previousSchool}` : `DOB: ${app.dateOfBirth}`}
                      </div>
                    </td>
                    <td className="erp-td font-medium text-slate-700 whitespace-nowrap">{app.appliedGradeName}</td>
                    <td className="erp-td">
                      <div className="font-medium text-slate-800">{app.guardianName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{app.guardianPhone}</div>
                    </td>
                    <td className="erp-td text-xs">
                      <div className="font-mono text-slate-800">
                        {app.entranceScore !== null ? `Score: ${app.entranceScore}/100` : app.interviewDate ? `Test: ${app.interviewDate}` : 'Pending Test'}
                      </div>
                      <div className={`text-[11px] mt-0.5 ${app.documentsVerified ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                        {app.documentsVerified ? 'Docs Verified' : 'Docs Unverified'}
                      </div>
                    </td>
                    <td className="erp-td">
                      <StatusLabel status={app.status} />
                    </td>
                    <td className="erp-td text-right">
                      <div className="inline-flex items-center gap-2">
                        {canManageAdmissions && app.status !== 'ENROLLED' && (
                          <button
                            type="button"
                            onClick={() => openReviewModal(app)}
                            className="erp-btn-secondary py-1 px-2.5 text-xs"
                          >
                            Review
                          </button>
                        )}
                        {canManageAdmissions &&
                          ['INQUIRY', 'TEST_SCHEDULED', 'ACCEPTED'].includes(app.status) && (
                            <button
                              type="button"
                              onClick={() => openEnrollModal(app)}
                              className="erp-btn-primary py-1 px-2.5 text-xs"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Enroll</span>
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* New Application Modal */}
        <Modal
          open={showNewAppModal}
          onClose={() => setShowNewAppModal(false)}
          title="Register Admission Application"
          subtitle="Record applicant inquiry, target grade, and parent contact details."
        >
          <form onSubmit={handleCreateApplication} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Applicant Full Name *</label>
                <input
                  required
                  value={appForm.applicantName}
                  onChange={(e) => setAppForm({ ...appForm, applicantName: e.target.value })}
                  className="erp-input"
                  placeholder="e.g. Lidya Girma"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amharic Name (Optional)</label>
                <input
                  value={appForm.applicantNameAmharic}
                  onChange={(e) => setAppForm({ ...appForm, applicantNameAmharic: e.target.value })}
                  className="erp-input"
                  placeholder="ሊዲያ ግርማ"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date of Birth *</label>
                <input
                  type="date"
                  required
                  value={appForm.dateOfBirth}
                  onChange={(e) => setAppForm({ ...appForm, dateOfBirth: e.target.value })}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Gender *</label>
                <select
                  value={appForm.gender}
                  onChange={(e) => setAppForm({ ...appForm, gender: e.target.value as 'MALE' | 'FEMALE' })}
                  className="erp-select w-full"
                >
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Applied Grade *</label>
                <select
                  value={appForm.appliedGradeId}
                  onChange={(e) => setAppForm({ ...appForm, appliedGradeId: Number(e.target.value) })}
                  className="erp-select w-full"
                >
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Previous School</label>
                <input
                  value={appForm.previousSchool}
                  onChange={(e) => setAppForm({ ...appForm, previousSchool: e.target.value })}
                  className="erp-input"
                  placeholder="Previous academy name"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Guardian Name *</label>
                <input
                  required
                  value={appForm.guardianName}
                  onChange={(e) => setAppForm({ ...appForm, guardianName: e.target.value })}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Guardian Phone *</label>
                <input
                  required
                  value={appForm.guardianPhone}
                  onChange={(e) => setAppForm({ ...appForm, guardianPhone: e.target.value })}
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Guardian Email</label>
                <input
                  type="email"
                  value={appForm.guardianEmail}
                  onChange={(e) => setAppForm({ ...appForm, guardianEmail: e.target.value })}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assessment / Interview Date</label>
                <input
                  type="date"
                  value={appForm.interviewDate}
                  onChange={(e) => setAppForm({ ...appForm, interviewDate: e.target.value })}
                  className="erp-input"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes</label>
              <textarea
                rows={2}
                value={appForm.notes}
                onChange={(e) => setAppForm({ ...appForm, notes: e.target.value })}
                className="erp-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewAppModal(false)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="erp-btn-primary">
                {saving ? 'Saving...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Review Admission Modal */}
        <Modal
          open={!!reviewApp}
          onClose={() => setReviewApp(null)}
          title={`Review ${reviewApp?.applicationNumber || ''}`}
          subtitle={reviewApp ? `${reviewApp.applicantName} · ${reviewApp.appliedGradeName}` : ''}
        >
          <form onSubmit={handleReviewSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pipeline Stage</label>
                <select
                  value={reviewForm.status}
                  onChange={(e) =>
                    setReviewForm({
                      ...reviewForm,
                      status: e.target.value as 'INQUIRY' | 'TEST_SCHEDULED' | 'ACCEPTED' | 'WAITLISTED' | 'REJECTED',
                    })
                  }
                  className="erp-select w-full"
                >
                  <option value="INQUIRY">INQUIRY</option>
                  <option value="TEST_SCHEDULED">TEST SCHEDULED</option>
                  <option value="ACCEPTED">ACCEPTED</option>
                  <option value="WAITLISTED">WAITLISTED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Entrance Exam Score (/100)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={reviewForm.entranceScore}
                  onChange={(e) => setReviewForm({ ...reviewForm, entranceScore: e.target.value })}
                  className="erp-input font-mono"
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Interview / Test Date</label>
                <input
                  type="date"
                  value={reviewForm.interviewDate}
                  onChange={(e) => setReviewForm({ ...reviewForm, interviewDate: e.target.value })}
                  className="erp-input"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reviewForm.documentsVerified}
                    onChange={(e) => setReviewForm({ ...reviewForm, documentsVerified: e.target.checked })}
                    className="rounded border-slate-300 text-[#0066FF] focus:ring-[#0066FF]"
                  />
                  <span>Transcript & Birth Certificate Verified</span>
                </label>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admissions Committee Notes</label>
              <textarea
                rows={3}
                value={reviewForm.notes}
                onChange={(e) => setReviewForm({ ...reviewForm, notes: e.target.value })}
                className="erp-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReviewApp(null)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="erp-btn-primary">
                {saving ? 'Updating...' : 'Save Review'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Enroll Applicant Modal */}
        <Modal
          open={!!enrollApp}
          onClose={() => setEnrollApp(null)}
          title="Convert Applicant to Active Student"
          subtitle="Creates an active student code, guardian link, and initial tuition invoice."
        >
          <form onSubmit={handleEnrollSubmit} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F4F8FF] border border-[#DCEBFF] space-y-1">
              <div className="font-bold text-slate-900">{enrollApp?.applicantName}</div>
              <div className="text-slate-600">
                Application <span className="font-mono font-semibold">{enrollApp?.applicationNumber}</span> · Applied for{' '}
                <span className="font-semibold">{enrollApp?.appliedGradeName}</span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Classroom Section *</label>
              <select
                required
                value={enrollForm.sectionId}
                onChange={(e) => setEnrollForm({ ...enrollForm, sectionId: Number(e.target.value) })}
                className="erp-select w-full"
              >
                <option value={0} disabled>
                  Select classroom section...
                </option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.displayName} ({cls.availableCapacity} seats open)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tuition Scholarship Discount (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={enrollForm.scholarshipPercent}
                onChange={(e) => setEnrollForm({ ...enrollForm, scholarshipPercent: e.target.value })}
                className="erp-input font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEnrollApp(null)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving || !enrollForm.sectionId} className="erp-btn-primary">
                {saving ? 'Enrolling...' : 'Confirm & Enroll Student'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // ==========================
  // VIEW 2: LIBRARY MANAGEMENT
  // ==========================
  if (view === 'library') {
    const filteredBooks = books.filter((b) => {
      if (!search.trim()) return true;
      return `${b.accessionCode} ${b.title} ${b.author} ${b.category} ${b.isbn}`.toLowerCase().includes(search.toLowerCase());
    });
    const filteredLoans = loans.filter((l) => {
      if (!search.trim()) return true;
      return `${l.accessionCode} ${l.bookTitle} ${l.studentCode} ${l.studentName} ${l.status}`
        .toLowerCase()
        .includes(search.toLowerCase());
    });

    const overdueInfo = returningLoan ? getOverduePreview(returningLoan.dueDate) : { days: 0, fineCents: 0 };

    return (
      <div className="space-y-6">
        <SectionHeader
          title="Library Catalog & Circulation"
          description="Manage textbooks and reference titles, track student book issues, and calculate overdue return fines automatically."
          actions={
            <>
              <CsvExportButton
                onClick={() =>
                  libraryTab === 'catalog'
                    ? exportToCsv(
                        'library-catalog.csv',
                        filteredBooks.map((b) => ({
                          AccessionCode: b.accessionCode,
                          Title: b.title,
                          Author: b.author,
                          Category: b.category,
                          Shelf: b.shelfLocation,
                          TotalCopies: b.totalCopies,
                          Available: b.availableCopies,
                        }))
                      )
                    : exportToCsv(
                        'library-circulation.csv',
                        filteredLoans.map((l) => ({
                          Book: l.bookTitle,
                          AccessionCode: l.accessionCode,
                          StudentCode: l.studentCode,
                          StudentName: l.studentName,
                          IssuedDate: l.issuedDate,
                          DueDate: l.dueDate,
                          Status: l.isOverdue ? 'OVERDUE' : l.status,
                          FineETB: (l.fineCents / 100).toFixed(2),
                        }))
                      )
                }
              />
              {canManageLibrary && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const availableBook = books.find((b) => b.availableCopies > 0);
                      setLoanForm((prev) => ({
                        ...prev,
                        bookId: availableBook?.id || 0,
                        studentId: students[0]?.id || 0,
                      }));
                      setShowIssueBookModal(true);
                    }}
                    className="erp-btn-secondary"
                  >
                    <BookOpen className="w-4 h-4 text-[#0066FF]" />
                    <span>Issue Book</span>
                  </button>
                  <button type="button" onClick={() => setShowAddBookModal(true)} className="erp-btn-primary">
                    <Plus className="w-4 h-4" />
                    <span>Add Book Title</span>
                  </button>
                </>
              )}
            </>
          }
        />

        <NoticeBanner notice={notice} error={error} onDismissNotice={() => setNotice('')} />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="erp-card p-5 border-t-[3px] border-t-[#0066FF]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Catalog Titles</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{librarySummary.totalTitles}</div>
          </div>
          <div className="erp-card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Available / Total Copies</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0052CC] mt-1">
              {librarySummary.availableCopies} <span className="text-sm font-normal text-slate-400">/ {librarySummary.totalCopies}</span>
            </div>
          </div>
          <div className="erp-card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Checkouts</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{librarySummary.activeLoans}</div>
          </div>
          <div className="erp-card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Overdue Books</div>
            <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${librarySummary.overdueLoans > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {librarySummary.overdueLoans}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={() => setLibraryTab('catalog')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                libraryTab === 'catalog' ? 'bg-[#0066FF] text-white' : 'text-slate-600 hover:text-[#0052CC]'
              }`}
            >
              Book Catalog ({books.length})
            </button>
            <button
              type="button"
              onClick={() => setLibraryTab('loans')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                libraryTab === 'loans' ? 'bg-[#0066FF] text-white' : 'text-slate-600 hover:text-[#0052CC]'
              }`}
            >
              Circulation Loans ({loans.length})
            </button>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={libraryTab === 'catalog' ? 'Search title, author, shelf...' : 'Search student, book, code...'}
              className="erp-input pl-8"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows rows={5} />
        ) : libraryTab === 'catalog' ? (
          filteredBooks.length === 0 ? (
            <div className="erp-card">
              <EmptyState title="No books match your search" description="Add a textbook or reference resource to the catalog." />
            </div>
          ) : (
            <div className="erp-table-wrap">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFF] border-b border-slate-200">
                    <th className="erp-th">Code</th>
                    <th className="erp-th">Title & Author</th>
                    <th className="erp-th">Category</th>
                    <th className="erp-th">Shelf</th>
                    <th className="erp-th text-right">Available</th>
                    <th className="erp-th text-right">Total</th>
                    {canManageLibrary && <th className="erp-th text-right">Quick Issue</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filteredBooks.map((book) => (
                    <tr key={book.id} className="hover:bg-[#F8FAFF]/80 transition-colors">
                      <td className="erp-td font-mono font-semibold text-[#0052CC] whitespace-nowrap">{book.accessionCode}</td>
                      <td className="erp-td">
                        <div className="font-semibold text-slate-900">{book.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {book.author} {book.isbn ? `· ISBN ${book.isbn}` : ''}
                        </div>
                      </td>
                      <td className="erp-td text-xs font-medium text-slate-600">{book.category}</td>
                      <td className="erp-td font-mono text-xs text-slate-600">{book.shelfLocation}</td>
                      <td className="erp-td text-right font-mono font-bold tabular-nums">
                        <span className={book.availableCopies === 0 ? 'text-rose-600' : 'text-[#0052CC]'}>
                          {book.availableCopies}
                        </span>
                      </td>
                      <td className="erp-td text-right font-mono tabular-nums text-slate-700">{book.totalCopies}</td>
                      {canManageLibrary && (
                        <td className="erp-td text-right">
                          <button
                            type="button"
                            disabled={book.availableCopies <= 0}
                            onClick={() => {
                              setLoanForm((prev) => ({
                                ...prev,
                                bookId: book.id,
                                studentId: students[0]?.id || 0,
                              }));
                              setShowIssueBookModal(true);
                            }}
                            className="erp-btn-secondary py-1 px-2.5 text-xs disabled:opacity-40"
                          >
                            Issue
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredLoans.length === 0 ? (
          <div className="erp-card">
            <EmptyState title="No circulation records found" description="Issue a book from the catalog to start tracking loans." />
          </div>
        ) : (
          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFF] border-b border-slate-200">
                  <th className="erp-th">Book</th>
                  <th className="erp-th">Student</th>
                  <th className="erp-th">Issued</th>
                  <th className="erp-th">Due Date</th>
                  <th className="erp-th text-right">Fine</th>
                  <th className="erp-th">Status</th>
                  {canManageLibrary && <th className="erp-th text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredLoans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-[#F8FAFF]/80 transition-colors">
                    <td className="erp-td">
                      <div className="font-semibold text-slate-900">{loan.bookTitle}</div>
                      <div className="text-[11px] font-mono text-slate-500">{loan.accessionCode}</div>
                    </td>
                    <td className="erp-td">
                      <div className="font-medium text-slate-900">{loan.studentName}</div>
                      <div className="text-[11px] font-mono text-[#0052CC]">{loan.studentCode}</div>
                    </td>
                    <td className="erp-td font-mono text-xs text-slate-600">{loan.issuedDate}</td>
                    <td className="erp-td font-mono text-xs text-slate-700">{loan.dueDate}</td>
                    <td className="erp-td text-right font-mono tabular-nums text-slate-800">
                      {loan.fineCents > 0 ? formatETB(loan.fineCents) : '—'}
                    </td>
                    <td className="erp-td">
                      <StatusLabel status={loan.isOverdue ? 'OVERDUE' : loan.status} />
                    </td>
                    {canManageLibrary && (
                      <td className="erp-td text-right">
                        {loan.status !== 'RETURNED' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setBillFineToInvoice(true);
                              setReturningLoan(loan);
                            }}
                            className="erp-btn-primary py-1 px-2.5 text-xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Check In</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 font-mono">{loan.returnedDate || 'Returned'}</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Add Book Modal */}
        <Modal open={showAddBookModal} onClose={() => setShowAddBookModal(false)} title="Add Book to Library Catalog">
          <form onSubmit={handleAddBook} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Book Title *</label>
                <input
                  required
                  value={bookForm.title}
                  onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                  className="erp-input"
                  placeholder="e.g. Ethiopian Civics & Ethics Grade 10"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Author *</label>
                <input
                  required
                  value={bookForm.author}
                  onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ISBN</label>
                <input
                  value={bookForm.isbn}
                  onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={bookForm.category}
                  onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })}
                  className="erp-select w-full"
                >
                  <option value="TEXTBOOK">TEXTBOOK</option>
                  <option value="SCIENCE">SCIENCE</option>
                  <option value="LITERATURE">LITERATURE</option>
                  <option value="REFERENCE">REFERENCE</option>
                  <option value="HISTORY">HISTORY</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Shelf Location</label>
                <input
                  required
                  value={bookForm.shelfLocation}
                  onChange={(e) => setBookForm({ ...bookForm, shelfLocation: e.target.value })}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Total Copies *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={bookForm.totalCopies}
                  onChange={(e) => setBookForm({ ...bookForm, totalCopies: e.target.value })}
                  className="erp-input font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddBookModal(false)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="erp-btn-primary">
                {saving ? 'Adding...' : 'Save Book Title'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Issue Book Modal */}
        <Modal open={showIssueBookModal} onClose={() => setShowIssueBookModal(false)} title="Issue Book to Student">
          <form onSubmit={handleIssueBook} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Select Book Title *</label>
              <select
                required
                value={loanForm.bookId}
                onChange={(e) => setLoanForm({ ...loanForm, bookId: Number(e.target.value) })}
                className="erp-select w-full"
              >
                <option value={0} disabled>
                  Select available title...
                </option>
                {books
                  .filter((b) => b.availableCopies > 0)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.accessionCode} — {b.title} ({b.availableCopies} avail.)
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Borrower Student *</label>
              <select
                required
                value={loanForm.studentId}
                onChange={(e) => setLoanForm({ ...loanForm, studentId: Number(e.target.value) })}
                className="erp-select w-full"
              >
                <option value={0} disabled>
                  Select student...
                </option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.studentCode} — {st.fullName} ({st.gradeName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Return Due Date *</label>
              <input
                type="date"
                required
                value={loanForm.dueDate}
                onChange={(e) => setLoanForm({ ...loanForm, dueDate: e.target.value })}
                className="erp-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowIssueBookModal(false)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving || !loanForm.bookId || !loanForm.studentId} className="erp-btn-primary">
                {saving ? 'Issuing...' : 'Issue Book'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Return Book Modal */}
        <Modal
          open={!!returningLoan}
          onClose={() => setReturningLoan(null)}
          title="Check In Library Book"
          subtitle={returningLoan ? `${returningLoan.bookTitle} · ${returningLoan.studentName}` : ''}
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DCEBFF] space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Borrower:</span>
                <span className="font-semibold text-slate-900">
                  {returningLoan?.studentName} ({returningLoan?.studentCode})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Due Date:</span>
                <span className="font-mono font-semibold text-slate-900">{returningLoan?.dueDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Overdue Fine (10 ETB / day):</span>
                <span className={`font-mono font-bold ${overdueInfo.fineCents > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {overdueInfo.days > 0 ? `${overdueInfo.days} days · ${formatETB(overdueInfo.fineCents)}` : 'On Time (0.00 ETB)'}
                </span>
              </div>
            </div>

            {overdueInfo.fineCents > 0 && (
              <label className="flex items-center gap-2.5 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={billFineToInvoice}
                  onChange={(e) => setBillFineToInvoice(e.target.checked)}
                  className="rounded border-amber-300 text-[#0066FF]"
                />
                <span className="font-medium">
                  Automatically generate student invoice for overdue fine ({formatETB(overdueInfo.fineCents)})
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReturningLoan(null)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={handleReturnBook} className="erp-btn-primary">
                {saving ? 'Processing...' : 'Confirm Return'}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // ==========================
  // VIEW 3: TRANSPORT FLEET
  // ==========================
  if (view === 'transport') {
    const filteredAssignments = assignments.filter((a) => {
      if (routeFilterId && a.routeId !== routeFilterId) return false;
      if (search.trim()) {
        return `${a.studentCode} ${a.studentName} ${a.routeCode} ${a.routeName} ${a.pickupStop}`
          .toLowerCase()
          .includes(search.toLowerCase());
      }
      return true;
    });

    return (
      <div className="space-y-6">
        <SectionHeader
          title="Transport Fleet & Bus Routes"
          description="Monitor school bus capacity across Addis Ababa corridors, manage driver assignments, and track student pickup manifests."
          actions={
            <>
              <CsvExportButton
                onClick={() =>
                  exportToCsv(
                    'transport-manifest.csv',
                    filteredAssignments.map((a) => ({
                      RouteCode: a.routeCode,
                      RouteName: a.routeName,
                      Plate: a.vehiclePlate,
                      StudentCode: a.studentCode,
                      StudentName: a.studentName,
                      Grade: a.gradeName,
                      PickupStop: a.pickupStop,
                      TripType: a.tripType,
                      MonthlyFeeETB: (a.monthlyFeeCents / 100).toFixed(2),
                    }))
                  )
                }
              />
              {canManageTransport && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRiderForm((prev) => ({
                        ...prev,
                        routeId: routes[0]?.id || 0,
                        studentId: students[0]?.id || 0,
                      }));
                      setShowAssignRiderModal(true);
                    }}
                    className="erp-btn-secondary"
                  >
                    <UserPlus className="w-4 h-4 text-[#0066FF]" />
                    <span>Assign Student Rider</span>
                  </button>
                  <button type="button" onClick={() => setShowAddRouteModal(true)} className="erp-btn-primary">
                    <Bus className="w-4 h-4" />
                    <span>Add Bus Route</span>
                  </button>
                </>
              )}
            </>
          }
        />

        <NoticeBanner notice={notice} error={error} onDismissNotice={() => setNotice('')} />

        {/* Route Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {routes.map((rt) => {
            const pct = rt.capacity > 0 ? Math.min(100, Math.round((rt.enrolledCount / rt.capacity) * 100)) : 0;
            const selected = routeFilterId === rt.id;
            return (
              <div
                key={rt.id}
                onClick={() => setRouteFilterId(selected ? 0 : rt.id)}
                className={`erp-card p-5 space-y-3 cursor-pointer transition-all ${
                  selected ? 'border-[#0066FF] ring-2 ring-[#0066FF]/15 bg-[#FAFCFF]' : 'hover:border-[#BFDBFE]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#EEF5FF] text-[#0052CC] border border-[#BFDBFE]">
                        {rt.routeCode}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">{rt.vehiclePlate}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-1.5">{rt.routeName}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-mono font-bold text-[#0052CC]">{formatETB(rt.monthlyFeeCents)}</div>
                    <div className="text-[10px] text-slate-400">per month</div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2">{rt.stopsSummary}</p>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">
                      Driver: <span className="font-semibold text-slate-700">{rt.driverName}</span> ({rt.driverPhone})
                    </span>
                    <span className="font-mono font-semibold text-slate-800">
                      {rt.enrolledCount}/{rt.capacity}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#0066FF] rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 font-medium">
            {routeFilterId
              ? `Showing riders for ${routes.find((r) => r.id === routeFilterId)?.routeName || 'selected route'} `
              : `All Assigned Bus Riders (${filteredAssignments.length})`}
            {routeFilterId > 0 && (
              <button
                type="button"
                onClick={() => setRouteFilterId(0)}
                className="ml-2 text-[#0066FF] font-semibold hover:underline cursor-pointer"
              >
                Show all routes
              </button>
            )}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, route, stop..."
              className="erp-input pl-8"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows rows={5} />
        ) : filteredAssignments.length === 0 ? (
          <div className="erp-card">
            <EmptyState title="No riders on manifest" description="Assign students to an active bus route above." />
          </div>
        ) : (
          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFF] border-b border-slate-200">
                  <th className="erp-th">Student</th>
                  <th className="erp-th">Grade</th>
                  <th className="erp-th">Bus Route</th>
                  <th className="erp-th">Pickup Stop</th>
                  <th className="erp-th">Trip Schedule</th>
                  <th className="erp-th text-right">Monthly Fee</th>
                  <th className="erp-th">Status</th>
                  {canManageTransport && <th className="erp-th text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredAssignments.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFF]/80 transition-colors">
                    <td className="erp-td">
                      <div className="font-semibold text-slate-900">{a.studentName}</div>
                      <div className="text-[11px] font-mono text-[#0052CC]">{a.studentCode}</div>
                    </td>
                    <td className="erp-td text-slate-600">{a.gradeName}</td>
                    <td className="erp-td">
                      <div className="font-medium text-slate-800">{a.routeName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {a.routeCode} · {a.vehiclePlate}
                      </div>
                    </td>
                    <td className="erp-td font-medium text-slate-800">{a.pickupStop}</td>
                    <td className="erp-td text-xs font-mono text-slate-600">{a.tripType.replace(/_/g, ' ')}</td>
                    <td className="erp-td text-right font-mono tabular-nums text-slate-900">{formatETB(a.monthlyFeeCents)}</td>
                    <td className="erp-td">
                      <StatusLabel status={a.status} />
                    </td>
                    {canManageTransport && (
                      <td className="erp-td text-right">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleUnassignRider(a)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Add Route Modal */}
        <Modal open={showAddRouteModal} onClose={() => setShowAddRouteModal(false)} title="Add School Bus Route">
          <form onSubmit={handleAddRoute} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Route Name *</label>
                <input
                  required
                  value={routeForm.routeName}
                  onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })}
                  className="erp-input"
                  placeholder="e.g. Summit — CMC Express"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vehicle Plate *</label>
                <input
                  required
                  value={routeForm.vehiclePlate}
                  onChange={(e) => setRouteForm({ ...routeForm, vehiclePlate: e.target.value })}
                  className="erp-input font-mono uppercase"
                  placeholder="ET-3-B45120"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Driver Full Name *</label>
                <input
                  required
                  value={routeForm.driverName}
                  onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Driver Phone *</label>
                <input
                  required
                  value={routeForm.driverPhone}
                  onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })}
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Seat Capacity</label>
                <input
                  type="number"
                  min={5}
                  value={routeForm.capacity}
                  onChange={(e) => setRouteForm({ ...routeForm, capacity: e.target.value })}
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Monthly Fee (ETB)</label>
                <input
                  type="number"
                  min={0}
                  step="50"
                  value={routeForm.monthlyFeeEtb}
                  onChange={(e) => setRouteForm({ ...routeForm, monthlyFeeEtb: e.target.value })}
                  className="erp-input font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Pickup Stops Summary *</label>
                <input
                  required
                  value={routeForm.stopsSummary}
                  onChange={(e) => setRouteForm({ ...routeForm, stopsSummary: e.target.value })}
                  className="erp-input"
                  placeholder="Summit Fiyel Bet → Ayat → CMC Michael → Campus"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddRouteModal(false)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="erp-btn-primary">
                {saving ? 'Saving...' : 'Create Bus Route'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Assign Rider Modal */}
        <Modal open={showAssignRiderModal} onClose={() => setShowAssignRiderModal(false)} title="Assign Student to Bus Route">
          <form onSubmit={handleAssignRider} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Bus Route *</label>
              <select
                required
                value={riderForm.routeId}
                onChange={(e) => setRiderForm({ ...riderForm, routeId: Number(e.target.value) })}
                className="erp-select w-full"
              >
                <option value={0} disabled>
                  Select bus route...
                </option>
                {routes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.routeCode} — {rt.routeName} ({rt.availableSeats} seats left)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student *</label>
              <select
                required
                value={riderForm.studentId}
                onChange={(e) => setRiderForm({ ...riderForm, studentId: Number(e.target.value) })}
                className="erp-select w-full"
              >
                <option value={0} disabled>
                  Select student...
                </option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.studentCode} — {st.fullName} ({st.gradeName})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pickup Stop *</label>
                <input
                  required
                  value={riderForm.pickupStop}
                  onChange={(e) => setRiderForm({ ...riderForm, pickupStop: e.target.value })}
                  className="erp-input"
                  placeholder="e.g. Atlas Junction"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Trip Schedule</label>
                <select
                  value={riderForm.tripType}
                  onChange={(e) =>
                    setRiderForm({
                      ...riderForm,
                      tripType: e.target.value as 'ROUND_TRIP' | 'MORNING_ONLY' | 'AFTERNOON_ONLY',
                    })
                  }
                  className="erp-select w-full"
                >
                  <option value="ROUND_TRIP">Round Trip (AM & PM)</option>
                  <option value="MORNING_ONLY">Morning Pickup Only</option>
                  <option value="AFTERNOON_ONLY">Afternoon Drop-off Only</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAssignRiderModal(false)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving || !riderForm.routeId || !riderForm.studentId} className="erp-btn-primary">
                {saving ? 'Assigning...' : 'Assign Rider'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // ==========================
  // VIEW 4: STUDENT CARE (CLINIC & BEHAVIOR)
  // ==========================
  const filteredVisits = clinicVisits.filter((v) => {
    if (!search.trim()) return true;
    return `${v.studentCode} ${v.studentName} ${v.symptoms} ${v.treatmentGiven}`.toLowerCase().includes(search.toLowerCase());
  });
  const filteredBehavior = behaviorRecords.filter((b) => {
    if (!search.trim()) return true;
    return `${b.studentCode} ${b.studentName} ${b.category} ${b.description} ${b.recordType}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  const meritTotal = behaviorRecords.filter((b) => b.recordType === 'MERIT').reduce((acc, b) => acc + b.points, 0);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="School Infirmary & Student Conduct"
        description="Maintain campus nurse visit logs with vital temperatures and automatic parent alerts alongside student merit and discipline records."
        actions={
          <>
            <CsvExportButton
              onClick={() =>
                careTab === 'clinic'
                  ? exportToCsv(
                      'clinic-visits.csv',
                      filteredVisits.map((v) => ({
                        Date: v.visitDate,
                        StudentCode: v.studentCode,
                        StudentName: v.studentName,
                        TempC: v.temperatureC,
                        Symptoms: v.symptoms,
                        Treatment: v.treatmentGiven,
                        Disposition: v.disposition,
                        ParentNotified: v.parentNotified ? 'Yes' : 'No',
                      }))
                    )
                  : exportToCsv(
                      'behavior-conduct.csv',
                      filteredBehavior.map((b) => ({
                        Date: b.recordDate,
                        StudentCode: b.studentCode,
                        StudentName: b.studentName,
                        Type: b.recordType,
                        Category: b.category,
                        Points: b.points,
                        Description: b.description,
                        ActionTaken: b.actionTaken,
                      }))
                    )
              }
            />
            {canManageCare && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setBehaviorForm((prev) => ({ ...prev, studentId: students[0]?.id || 0 }));
                    setShowBehaviorModal(true);
                  }}
                  className="erp-btn-secondary"
                >
                  <ClipboardCheck className="w-4 h-4 text-[#0066FF]" />
                  <span>Log Conduct</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClinicForm((prev) => ({ ...prev, studentId: students[0]?.id || 0 }));
                    setShowClinicModal(true);
                  }}
                  className="erp-btn-primary"
                >
                  <HeartPulse className="w-4 h-4" />
                  <span>Log Clinic Visit</span>
                </button>
              </>
            )}
          </>
        }
      />

      <NoticeBanner notice={notice} error={error} onDismissNotice={() => setNotice('')} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="erp-card p-5 border-t-[3px] border-t-[#0066FF]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Infirmary Visits</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{clinicVisits.length}</div>
        </div>
        <div className="erp-card p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sent Home / Referred</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-600 mt-1">
            {clinicVisits.filter((v) => v.disposition === 'SENT_HOME' || v.disposition === 'REFERRED').length}
          </div>
        </div>
        <div className="erp-card p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Conduct Logs</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{behaviorRecords.length}</div>
        </div>
        <div className="erp-card p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Merit Points Awarded</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0052CC] mt-1">+{meritTotal}</div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
          <button
            type="button"
            onClick={() => setCareTab('clinic')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              careTab === 'clinic' ? 'bg-[#0066FF] text-white' : 'text-slate-600 hover:text-[#0052CC]'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span>School Infirmary ({clinicVisits.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setCareTab('behavior')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              careTab === 'behavior' ? 'bg-[#0066FF] text-white' : 'text-slate-600 hover:text-[#0052CC]'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Behavior & Merits ({behaviorRecords.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, symptoms, conduct..."
            className="erp-input pl-8"
          />
        </div>
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : careTab === 'clinic' ? (
        filteredVisits.length === 0 ? (
          <div className="erp-card">
            <EmptyState title="No infirmary visits logged" description="Record a student nurse visit when needed." />
          </div>
        ) : (
          <div className="erp-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFF] border-b border-slate-200">
                  <th className="erp-th">Date</th>
                  <th className="erp-th">Student</th>
                  <th className="erp-th">Temp</th>
                  <th className="erp-th">Symptoms & Treatment</th>
                  <th className="erp-th">Disposition</th>
                  <th className="erp-th">Parent Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredVisits.map((v) => (
                  <tr key={v.id} className="hover:bg-[#F8FAFF]/80 transition-colors">
                    <td className="erp-td font-mono text-xs text-slate-600 whitespace-nowrap">{v.visitDate}</td>
                    <td className="erp-td">
                      <div className="font-semibold text-slate-900">{v.studentName}</div>
                      <div className="text-[11px] font-mono text-[#0052CC]">{v.studentCode}</div>
                    </td>
                    <td className="erp-td font-mono font-semibold text-slate-800 whitespace-nowrap">{v.temperatureC} °C</td>
                    <td className="erp-td">
                      <div className="font-medium text-slate-900">{v.symptoms}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{v.treatmentGiven}</div>
                    </td>
                    <td className="erp-td">
                      <StatusLabel status={v.disposition} />
                    </td>
                    <td className="erp-td text-xs">
                      {v.parentNotified ? (
                        <span className="inline-flex items-center gap-1 text-[#0052CC] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Notified
                        </span>
                      ) : (
                        <span className="text-slate-400">Routine</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : filteredBehavior.length === 0 ? (
        <div className="erp-card">
          <EmptyState title="No conduct records found" description="Log a student merit commendation or disciplinary notice." />
        </div>
      ) : (
        <div className="erp-table-wrap">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFF] border-b border-slate-200">
                <th className="erp-th">Date</th>
                <th className="erp-th">Student</th>
                <th className="erp-th">Type</th>
                <th className="erp-th">Category & Notes</th>
                <th className="erp-th text-right">Points</th>
                <th className="erp-th">Action Taken</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filteredBehavior.map((b) => (
                <tr key={b.id} className="hover:bg-[#F8FAFF]/80 transition-colors">
                  <td className="erp-td font-mono text-xs text-slate-600 whitespace-nowrap">{b.recordDate}</td>
                  <td className="erp-td">
                    <div className="font-semibold text-slate-900">{b.studentName}</div>
                    <div className="text-[11px] font-mono text-[#0052CC]">{b.studentCode}</div>
                  </td>
                  <td className="erp-td">
                    <StatusLabel status={b.recordType} />
                  </td>
                  <td className="erp-td">
                    <div className="font-semibold text-slate-900">{b.category}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{b.description}</div>
                  </td>
                  <td
                    className={`erp-td text-right font-mono font-bold tabular-nums ${
                      b.points >= 0 ? 'text-[#0052CC]' : 'text-rose-600'
                    }`}
                  >
                    {b.points > 0 ? `+${b.points}` : b.points}
                  </td>
                  <td className="erp-td text-xs text-slate-700">{b.actionTaken}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Clinic Visit Modal */}
      <Modal
        open={showClinicModal}
        onClose={() => setShowClinicModal(false)}
        title="Log Infirmary Clinic Visit"
        subtitle="Visits marked Sent Home or Referred automatically alert parents."
      >
        <form onSubmit={handleLogClinicVisit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Student *</label>
              <select
                required
                value={clinicForm.studentId}
                onChange={(e) => setClinicForm({ ...clinicForm, studentId: Number(e.target.value) })}
                className="erp-select w-full"
              >
                <option value={0} disabled>
                  Select student...
                </option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.studentCode} — {st.fullName} ({st.gradeName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Visit Date *</label>
              <input
                type="date"
                required
                value={clinicForm.visitDate}
                onChange={(e) => setClinicForm({ ...clinicForm, visitDate: e.target.value })}
                className="erp-input"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Temperature (°C)</label>
              <input
                required
                value={clinicForm.temperatureC}
                onChange={(e) => setClinicForm({ ...clinicForm, temperatureC: e.target.value })}
                className="erp-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Symptoms / Reason *</label>
              <input
                required
                value={clinicForm.symptoms}
                onChange={(e) => setClinicForm({ ...clinicForm, symptoms: e.target.value })}
                className="erp-input"
                placeholder="e.g. Mild headache and dehydration"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Treatment Provided *</label>
              <input
                required
                value={clinicForm.treatmentGiven}
                onChange={(e) => setClinicForm({ ...clinicForm, treatmentGiven: e.target.value })}
                className="erp-input"
                placeholder="e.g. Oral hydration & 20 min rest"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Disposition</label>
              <select
                value={clinicForm.disposition}
                onChange={(e) =>
                  setClinicForm({
                    ...clinicForm,
                    disposition: e.target.value as 'RETURNED_TO_CLASS' | 'RESTING_IN_CLINIC' | 'SENT_HOME' | 'REFERRED',
                  })
                }
                className="erp-select w-full"
              >
                <option value="RETURNED_TO_CLASS">Returned to Class</option>
                <option value="RESTING_IN_CLINIC">Resting in Clinic</option>
                <option value="SENT_HOME">Sent Home</option>
                <option value="REFERRED">Referred to Hospital</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={clinicForm.parentNotified}
                  onChange={(e) => setClinicForm({ ...clinicForm, parentNotified: e.target.checked })}
                  className="rounded border-slate-300 text-[#0066FF]"
                />
                <span>Notify Parent Immediately</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowClinicModal(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !clinicForm.studentId} className="erp-btn-primary">
              {saving ? 'Saving...' : 'Record Clinic Visit'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Behavior Record Modal */}
      <Modal
        open={showBehaviorModal}
        onClose={() => setShowBehaviorModal(false)}
        title="Log Student Conduct / Merit"
        subtitle="Record positive achievements or behavioral interventions."
      >
        <form onSubmit={handleLogBehaviorRecord} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Student *</label>
              <select
                required
                value={behaviorForm.studentId}
                onChange={(e) => setBehaviorForm({ ...behaviorForm, studentId: Number(e.target.value) })}
                className="erp-select w-full"
              >
                <option value={0} disabled>
                  Select student...
                </option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.studentCode} — {st.fullName} ({st.gradeName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Record Type</label>
              <select
                value={behaviorForm.recordType}
                onChange={(e) => {
                  const nextType = e.target.value as 'MERIT' | 'WARNING' | 'DETENTION' | 'PARENT_CONFERENCE';
                  setBehaviorForm({
                    ...behaviorForm,
                    recordType: nextType,
                    points: nextType === 'MERIT' ? '5' : nextType === 'WARNING' ? '-2' : '-5',
                  });
                }}
                className="erp-select w-full"
              >
                <option value="MERIT">MERIT</option>
                <option value="WARNING">WARNING</option>
                <option value="DETENTION">DETENTION</option>
                <option value="PARENT_CONFERENCE">PARENT CONFERENCE</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Points (+ / -)</label>
              <input
                type="number"
                required
                value={behaviorForm.points}
                onChange={(e) => setBehaviorForm({ ...behaviorForm, points: e.target.value })}
                className="erp-input font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={behaviorForm.recordDate}
                onChange={(e) => setBehaviorForm({ ...behaviorForm, recordDate: e.target.value })}
                className="erp-input"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category *</label>
              <input
                required
                value={behaviorForm.category}
                onChange={(e) => setBehaviorForm({ ...behaviorForm, category: e.target.value })}
                className="erp-input"
                placeholder="e.g. Science Olympiad, Tardiness"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Observation / Description *</label>
              <textarea
                rows={2}
                required
                value={behaviorForm.description}
                onChange={(e) => setBehaviorForm({ ...behaviorForm, description: e.target.value })}
                className="erp-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Action Taken *</label>
              <input
                required
                value={behaviorForm.actionTaken}
                onChange={(e) => setBehaviorForm({ ...behaviorForm, actionTaken: e.target.value })}
                className="erp-input"
                placeholder="e.g. Dean commendation / Counselor meeting"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={behaviorForm.parentNotified}
                  onChange={(e) => setBehaviorForm({ ...behaviorForm, parentNotified: e.target.checked })}
                  className="rounded border-slate-300 text-[#0066FF]"
                />
                <span>Notify Guardian</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowBehaviorModal(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !behaviorForm.studentId} className="erp-btn-primary">
              {saving ? 'Saving...' : 'Record Conduct'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
