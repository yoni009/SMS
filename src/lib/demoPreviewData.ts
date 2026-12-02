// Clearly labeled client-side Demo Preview dataset used ONLY when the user chooses
// "Skip Sign-In (Demo Preview)" before authenticating with Google + Cloud SQL.

export interface PreviewState {
  students: Array<{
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
  }>;
  invoices: Array<{
    id: number;
    invoiceNumber: string;
    studentId: number;
    studentCode: string;
    studentName: string;
    gradeName: string;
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
    studentId: number;
    invoiceId: number;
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
  }>;
}

const initialState: PreviewState = {
  students: [
    {
      id: 1,
      studentCode: 'STU-2026-001',
      fullName: 'Abel Abebe Bikila',
      fullNameAmharic: 'አቤል አበበ ቢቂላ',
      dateOfBirth: '2010-03-14',
      gender: 'MALE',
      gradeId: 3,
      sectionId: 1,
      gradeName: 'Grade 10',
      sectionName: 'Section A',
      parentName: 'Ato Abebe Bikila',
      parentPhone: '+251 911 550 101',
      emergencyContactName: 'Ato Abebe Bikila',
      emergencyContactPhone: '+251 911 550 101',
      medicalNotes: 'None',
      enrollmentDate: '2025-09-11',
      status: 'ACTIVE',
      scholarshipPercent: 0,
      totalFeeCents: 2650000,
      paidFeeCents: 1500000,
      balanceCents: 1150000,
      paymentStatus: 'PARTIALLY_PAID',
    },
    {
      id: 2,
      studentCode: 'STU-2026-002',
      fullName: 'Ruth Makeda Solomon',
      fullNameAmharic: 'ሩት ማክዳ ሰሎሞን',
      dateOfBirth: '2010-07-22',
      gender: 'FEMALE',
      gradeId: 3,
      sectionId: 1,
      gradeName: 'Grade 10',
      sectionName: 'Section A',
      parentName: 'W/ro Makeda Solomon',
      parentPhone: '+251 911 550 102',
      emergencyContactName: 'W/ro Makeda Solomon',
      emergencyContactPhone: '+251 911 550 102',
      medicalNotes: 'None',
      enrollmentDate: '2025-09-11',
      status: 'ACTIVE',
      scholarshipPercent: 0,
      totalFeeCents: 2650000,
      paidFeeCents: 2650000,
      balanceCents: 0,
      paymentStatus: 'PAID',
    },
    {
      id: 3,
      studentCode: 'STU-2026-003',
      fullName: 'Lydia Hanna Mesfin',
      fullNameAmharic: 'ሊዲያ ሃና መስፍን',
      dateOfBirth: '2010-11-02',
      gender: 'FEMALE',
      gradeId: 3,
      sectionId: 1,
      gradeName: 'Grade 10',
      sectionName: 'Section A',
      parentName: 'W/ro Hanna Mesfin',
      parentPhone: '+251 911 550 104',
      emergencyContactName: 'W/ro Hanna Mesfin',
      emergencyContactPhone: '+251 911 550 104',
      medicalNotes: 'None',
      enrollmentDate: '2025-09-11',
      status: 'ACTIVE',
      scholarshipPercent: 0,
      totalFeeCents: 2650000,
      paidFeeCents: 0,
      balanceCents: 2650000,
      paymentStatus: 'OVERDUE',
    },
    {
      id: 4,
      studentCode: 'STU-2026-004',
      fullName: 'Kaleab Sisay Negash',
      fullNameAmharic: 'ቃለአብ ሲሳይ ነጋሽ',
      dateOfBirth: '2011-04-12',
      gender: 'MALE',
      gradeId: 2,
      sectionId: 2,
      gradeName: 'Grade 9',
      sectionName: 'Section A',
      parentName: 'Ato Sisay Negash',
      parentPhone: '+251 911 550 107',
      emergencyContactName: 'Ato Sisay Negash',
      emergencyContactPhone: '+251 911 550 107',
      medicalNotes: 'None',
      enrollmentDate: '2025-09-11',
      status: 'ACTIVE',
      scholarshipPercent: 0,
      totalFeeCents: 2650000,
      paidFeeCents: 2650000,
      balanceCents: 0,
      paymentStatus: 'PAID',
    },
  ],
  invoices: [
    {
      id: 1,
      invoiceNumber: 'INV-2026-0001',
      studentId: 1,
      studentCode: 'STU-2026-001',
      studentName: 'Abel Abebe Bikila',
      gradeName: 'Grade 10',
      title: '2018 E.C. Annual Tuition, Registration & Exam',
      dueDate: '2026-12-30',
      totalCents: 2650000,
      paidCents: 1500000,
      balanceCents: 1150000,
      status: 'PARTIALLY_PAID',
      items: [
        { id: 1, description: 'Annual Tuition Fee', category: 'TUITION', amountCents: 2500000 },
        { id: 2, description: 'Registration Fee', category: 'REGISTRATION', amountCents: 100000 },
        { id: 3, description: 'Examination Fee', category: 'EXAMINATION', amountCents: 50000 },
      ],
    },
    {
      id: 2,
      invoiceNumber: 'INV-2026-0002',
      studentId: 2,
      studentCode: 'STU-2026-002',
      studentName: 'Ruth Makeda Solomon',
      gradeName: 'Grade 10',
      title: '2018 E.C. Annual Tuition, Registration & Exam',
      dueDate: '2026-12-30',
      totalCents: 2650000,
      paidCents: 2650000,
      balanceCents: 0,
      status: 'PAID',
      items: [
        { id: 4, description: 'Annual Tuition Fee', category: 'TUITION', amountCents: 2500000 },
        { id: 5, description: 'Registration Fee', category: 'REGISTRATION', amountCents: 100000 },
        { id: 6, description: 'Examination Fee', category: 'EXAMINATION', amountCents: 50000 },
      ],
    },
    {
      id: 3,
      invoiceNumber: 'INV-2026-0003',
      studentId: 3,
      studentCode: 'STU-2026-003',
      studentName: 'Lydia Hanna Mesfin',
      gradeName: 'Grade 10',
      title: '2018 E.C. Annual Tuition, Registration & Exam',
      dueDate: '2026-01-15',
      totalCents: 2650000,
      paidCents: 0,
      balanceCents: 2650000,
      status: 'OVERDUE',
      items: [
        { id: 7, description: 'Annual Tuition Fee', category: 'TUITION', amountCents: 2500000 },
        { id: 8, description: 'Registration Fee', category: 'REGISTRATION', amountCents: 100000 },
        { id: 9, description: 'Examination Fee', category: 'EXAMINATION', amountCents: 50000 },
      ],
    },
    {
      id: 4,
      invoiceNumber: 'INV-2026-0004',
      studentId: 4,
      studentCode: 'STU-2026-004',
      studentName: 'Kaleab Sisay Negash',
      gradeName: 'Grade 9',
      title: '2018 E.C. Annual Tuition, Registration & Exam',
      dueDate: '2026-12-30',
      totalCents: 2650000,
      paidCents: 2650000,
      balanceCents: 0,
      status: 'PAID',
      items: [
        { id: 10, description: 'Annual Tuition Fee', category: 'TUITION', amountCents: 2500000 },
        { id: 11, description: 'Registration Fee', category: 'REGISTRATION', amountCents: 100000 },
        { id: 12, description: 'Examination Fee', category: 'EXAMINATION', amountCents: 50000 },
      ],
    },
  ],
  payments: [
    {
      id: 1,
      studentId: 1,
      invoiceId: 1,
      studentCode: 'STU-2026-001',
      studentName: 'Abel Abebe Bikila',
      invoiceNumber: 'INV-2026-0001',
      receiptNumber: 'RCPT-2026-0001',
      providerCode: 'TELEBIRR',
      amountCents: 1500000,
      status: 'VERIFIED',
      providerReference: 'TELE-DEMO-10001',
      paidByPhone: '+251 911 550 101',
      paidByName: 'Ato Abebe Bikila',
      isSandbox: true,
      notes: 'Preview sandbox settlement',
      createdAt: new Date().toISOString(),
    },
    {
      id: 2,
      studentId: 2,
      invoiceId: 2,
      studentCode: 'STU-2026-002',
      studentName: 'Ruth Makeda Solomon',
      invoiceNumber: 'INV-2026-0002',
      receiptNumber: 'RCPT-2026-0002',
      providerCode: 'CHAPA',
      amountCents: 2650000,
      status: 'VERIFIED',
      providerReference: 'CHAP-DEMO-10002',
      paidByPhone: '+251 911 550 102',
      paidByName: 'W/ro Makeda Solomon',
      isSandbox: true,
      notes: 'Preview sandbox settlement',
      createdAt: new Date().toISOString(),
    },
    {
      id: 3,
      studentId: 4,
      invoiceId: 4,
      studentCode: 'STU-2026-004',
      studentName: 'Kaleab Sisay Negash',
      invoiceNumber: 'INV-2026-0004',
      receiptNumber: 'RCPT-2026-0003',
      providerCode: 'CBE_BIRR',
      amountCents: 2650000,
      status: 'VERIFIED',
      providerReference: 'CBEB-DEMO-10003',
      paidByPhone: '+251 911 550 107',
      paidByName: 'Ato Sisay Negash',
      isSandbox: true,
      notes: 'Preview sandbox settlement',
      createdAt: new Date().toISOString(),
    },
  ],
};

let state: PreviewState = structuredClone(initialState);

const PROVIDERS = [
  { id: 1, code: 'TELEBIRR', displayName: 'Telebirr (Ethio Telecom)', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 2, code: 'CBE_BIRR', displayName: 'CBE Birr', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 3, code: 'CBE', displayName: 'Commercial Bank of Ethiopia', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 4, code: 'CHAPA', displayName: 'Chapa', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 5, code: 'ARIFPAY', displayName: 'ArifPay', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 6, code: 'SANTIMPAY', displayName: 'SantimPay', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 7, code: 'CASH', displayName: 'Bursar Cash Counter', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
];

export function handleDemoPreviewApi<T>(path: string, options: RequestInit = {}): T {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const cleanPath = path.split('?')[0];

  if (cleanPath === '/api/overview') {
    const totalIncomeCents = state.payments.filter((p) => p.status === 'VERIFIED').reduce((a, b) => a + b.amountCents, 0);
    const totalExpectedFeesCents = state.invoices.reduce((a, b) => a + b.totalCents, 0);
    const totalOutstandingFeesCents = state.invoices.reduce((a, b) => a + b.balanceCents, 0);
    const payrollExpenditureCents = 14800000;
    const operatingExpCents = 7910000;
    const totalExpensesCents = payrollExpenditureCents + operatingExpCents;
    return {
      range: 'year',
      kpis: {
        totalRegisteredStudents: state.students.length,
        totalActiveStudents: state.students.filter((s) => s.status === 'ACTIVE').length,
        totalEmployees: 8,
        totalTeachers: 5,
        totalClasses: 2,
        totalBranches: 2,
        totalIncomeCents,
        todayCollectionCents: totalIncomeCents,
        totalExpectedFeesCents,
        totalOutstandingFeesCents,
        totalExpensesCents,
        monthlyRevenueCents: totalIncomeCents,
        monthlyExpensesCents: totalExpensesCents,
        netOperatingIncomeCents: totalIncomeCents - totalExpensesCents,
        inventoryValuationCents: 18789000,
        supplierPayableCents: 2500000,
        payrollExpenditureCents,
        collectionRatePercent: totalExpectedFeesCents > 0 ? Math.round((totalIncomeCents / totalExpectedFeesCents) * 100) : 0,
      },
      attendanceStats: { totalEmployees: 8, present: 6, late: 1, absent: 0, onLeave: 1 },
      providerBreakdown: ['TELEBIRR', 'CHAPA', 'CBE_BIRR'].map((code) => ({
        provider: code,
        amountCents: state.payments.filter((p) => p.providerCode === code).reduce((a, b) => a + b.amountCents, 0),
        count: state.payments.filter((p) => p.providerCode === code).length,
      })).filter((x) => x.count > 0),
      gradeFinance: [
        { grade: 'Grade 10', expectedEtb: 79500, collectedEtb: 41500, outstandingEtb: 38000 },
        { grade: 'Grade 9', expectedEtb: 26500, collectedEtb: 26500, outstandingEtb: 0 },
      ],
      classOccupancy: [
        { name: 'Grade 10 - Section A', enrolled: 3, capacity: 50, occupancyPercent: 6 },
        { name: 'Grade 9 - Section A', enrolled: 1, capacity: 45, occupancyPercent: 2 },
      ],
      cashFlowTrend: [
        { month: 'Sep', revenueEtb: 45000, expenseEtb: 32000 },
        { month: 'Oct', revenueEtb: 68000, expenseEtb: 48000 },
        { month: 'Nov', revenueEtb: Math.round(totalIncomeCents / 100), expenseEtb: Math.round(totalExpensesCents / 100) },
      ],
      lowStockCount: 2,
      overdueInvoiceCount: state.invoices.filter((i) => i.status === 'OVERDUE').length,
    } as T;
  }

  if (cleanPath === '/api/students' && method === 'GET') {
    return { students: state.students } as T;
  }

  if (cleanPath === '/api/students' && method === 'POST') {
    const nextId = state.students.length + 1;
    const code = `STU-2026-${String(nextId).padStart(3, '0')}`;
    const created = {
      id: nextId,
      studentCode: code,
      fullName: body.fullName,
      fullNameAmharic: body.fullNameAmharic || '',
      dateOfBirth: body.dateOfBirth,
      gender: body.gender,
      gradeId: body.gradeId || 3,
      sectionId: body.sectionId || 1,
      gradeName: 'Grade 10',
      sectionName: 'Section A',
      parentName: body.parentFullName || body.emergencyContactName,
      parentPhone: body.parentPhone || body.emergencyContactPhone,
      emergencyContactName: body.emergencyContactName,
      emergencyContactPhone: body.emergencyContactPhone,
      medicalNotes: 'None',
      enrollmentDate: new Date().toISOString().slice(0, 10),
      status: 'ACTIVE',
      scholarshipPercent: 0,
      totalFeeCents: 2650000,
      paidFeeCents: 0,
      balanceCents: 2650000,
      paymentStatus: 'UNPAID',
    };
    state.students.push(created);
    state.invoices.push({
      id: state.invoices.length + 1,
      invoiceNumber: `INV-2026-${String(state.invoices.length + 1).padStart(4, '0')}`,
      studentId: created.id,
      studentCode: code,
      studentName: created.fullName,
      gradeName: 'Grade 10',
      title: '2018 E.C. Mandatory Enrollment Fees',
      dueDate: '2026-12-30',
      totalCents: 2650000,
      paidCents: 0,
      balanceCents: 2650000,
      status: 'UNPAID',
      items: [{ id: Date.now(), description: 'Annual Tuition & Reg', category: 'TUITION', amountCents: 2650000 }],
    });
    return { student: created } as T;
  }

  if (cleanPath.startsWith('/api/students/') && method === 'GET') {
    const id = Number(cleanPath.split('/').pop());
    const st = state.students.find((s) => s.id === id) || state.students[0];
    return {
      student: st,
      parents: [{ id: 1, fullName: st.parentName, phone: st.parentPhone, email: '', occupation: 'Guardian', relationshipType: 'PARENT' }],
      invoices: state.invoices.filter((i) => i.studentId === st.id),
      payments: state.payments.filter((p) => p.studentId === st.id),
      results: [],
    } as T;
  }

  if (cleanPath === '/api/classes') {
    return {
      classes: [
        {
          id: 1,
          gradeId: 3,
          name: 'Section A',
          displayName: 'Grade 10 - Section A',
          roomNumber: 'B-201',
          capacity: 50,
          teacherName: 'Ato Dawit Tadesse',
          enrolledCount: state.students.filter((s) => s.sectionId === 1).length,
          availableCapacity: 50 - state.students.filter((s) => s.sectionId === 1).length,
          maleCount: 1,
          femaleCount: 2,
          paidCount: 1,
          partialCount: 1,
          unpaidCount: 1,
          expectedCents: 7950000,
          collectedCents: 4150000,
          collectionRate: 52,
        },
        {
          id: 2,
          gradeId: 2,
          name: 'Section A',
          displayName: 'Grade 9 - Section A',
          roomNumber: 'B-104',
          capacity: 45,
          teacherName: 'Ato Biruk Mekonnen',
          enrolledCount: 1,
          availableCapacity: 44,
          maleCount: 1,
          femaleCount: 0,
          paidCount: 1,
          partialCount: 0,
          unpaidCount: 0,
          expectedCents: 2650000,
          collectedCents: 2650000,
          collectionRate: 100,
        },
      ],
    } as T;
  }

  if (cleanPath === '/api/parents') {
    return {
      parents: state.students.map((s, idx) => ({
        id: idx + 1,
        fullName: s.parentName,
        phone: s.parentPhone,
        email: '',
        occupation: 'Parent',
        relationshipType: 'GUARDIAN',
        childrenCount: 1,
        children: [{ id: s.id, studentCode: s.studentCode, fullName: s.fullName }],
        totalBalanceCents: s.balanceCents,
      })),
    } as T;
  }

  if (cleanPath.startsWith('/api/payments/lookup/')) {
    const code = decodeURIComponent(cleanPath.split('/').pop() || '').toUpperCase();
    const st = state.students.find((s) => s.studentCode === code);
    if (!st) throw new Error(`No student found with ID "${code}". Try STU-2026-001 or STU-2026-003.`);
    const stInvs = state.invoices.filter((i) => i.studentId === st.id);
    return {
      student: {
        id: st.id,
        studentCode: st.studentCode,
        fullName: st.fullName,
        gradeName: st.gradeName,
        sectionName: st.sectionName,
        outstandingCents: stInvs.reduce((a, b) => a + b.balanceCents, 0),
      },
      invoices: stInvs,
      providers: PROVIDERS,
    } as T;
  }

  if (cleanPath === '/api/payments/initiate' && method === 'POST') {
    const st = state.students.find((s) => s.studentCode === body.studentCode);
    const inv = state.invoices.find((i) => i.id === body.invoiceId);
    if (!st || !inv) throw new Error('Student or invoice not found.');
    const amountCents = Math.round(Number(body.amountEtb) * 100);
    const status = body.simulateFailure ? 'FAILED' : 'VERIFIED';
    const pmt = {
      id: state.payments.length + 1,
      studentId: st.id,
      invoiceId: inv.id,
      studentCode: st.studentCode,
      studentName: st.fullName,
      invoiceNumber: inv.invoiceNumber,
      receiptNumber: `RCPT-2026-${String(state.payments.length + 1).padStart(4, '0')}`,
      providerCode: body.providerCode,
      amountCents,
      status,
      providerReference: `${String(body.providerCode).slice(0, 4)}-SBX-${Date.now().toString().slice(-6)}`,
      paidByPhone: body.paidByPhone || '',
      paidByName: st.parentName,
      isSandbox: true,
      notes: status === 'FAILED' ? 'Simulated sandbox decline' : 'Demo preview sandbox receipt',
      createdAt: new Date().toISOString(),
    };
    state.payments.unshift(pmt);
    if (status === 'VERIFIED') {
      inv.paidCents += amountCents;
      inv.balanceCents = Math.max(0, inv.totalCents - inv.paidCents);
      inv.status = inv.balanceCents === 0 ? 'PAID' : 'PARTIALLY_PAID';
      st.paidFeeCents += amountCents;
      st.balanceCents = Math.max(0, st.totalFeeCents - st.paidFeeCents);
      st.paymentStatus = st.balanceCents === 0 ? 'PAID' : 'PARTIALLY_PAID';
    }
    return { payment: pmt, invoice: inv, student: { studentCode: st.studentCode, fullName: st.fullName } } as T;
  }

  if (cleanPath === '/api/payments') {
    const totalExpectedCents = state.invoices.reduce((a, b) => a + b.totalCents, 0);
    const totalCollectedCents = state.payments.filter((p) => p.status === 'VERIFIED').reduce((a, b) => a + b.amountCents, 0);
    const totalOutstandingCents = state.invoices.reduce((a, b) => a + b.balanceCents, 0);
    const totalOverdueCents = state.invoices.filter((i) => i.status === 'OVERDUE').reduce((a, b) => a + b.balanceCents, 0);
    return {
      summary: {
        totalExpectedCents,
        totalCollectedCents,
        totalOutstandingCents,
        totalOverdueCents,
        verifiedCount: state.payments.filter((p) => p.status === 'VERIFIED').length,
        failedCount: state.payments.filter((p) => p.status === 'FAILED').length,
        refundedCount: state.payments.filter((p) => p.status === 'REFUNDED').length,
      },
      payments: state.payments,
      providers: PROVIDERS,
    } as T;
  }

  if (cleanPath === '/api/invoices') {
    return { invoices: state.invoices } as T;
  }

  if (cleanPath === '/api/fee-structures') {
    return {
      feeStructures: [
        { id: 1, name: 'Annual Tuition Fee', category: 'TUITION', gradeName: 'All Grades', amountCents: 2500000, billingCycle: 'ANNUAL', latePenaltyPercent: 5, isMandatory: true },
        { id: 2, name: 'Registration Fee', category: 'REGISTRATION', gradeName: 'All Grades', amountCents: 100000, billingCycle: 'ONE_TIME', latePenaltyPercent: 0, isMandatory: true },
        { id: 3, name: 'Examination Fee', category: 'EXAMINATION', gradeName: 'All Grades', amountCents: 50000, billingCycle: 'ANNUAL', latePenaltyPercent: 0, isMandatory: true },
      ],
    } as T;
  }

  if (cleanPath === '/api/employees') {
    return {
      employees: [
        { id: 1, employeeCode: 'EMP-2026-001', fullName: 'Ato Dawit Tadesse', department: 'Mathematics', position: 'Senior Teacher', employmentType: 'FULL_TIME', isTeacher: true, baseSalaryCents: 1850000, transportAllowanceCents: 150000, housingAllowanceCents: 200000, phone: '+251 911 234 501', email: 'dawit.t@demo.et', hireDate: '2021-09-01', bankName: 'Commercial Bank of Ethiopia', bankAccount: '1000234891201', status: 'ACTIVE' },
        { id: 2, employeeCode: 'EMP-2026-002', fullName: 'W/ro Bethlehem Tesfaye', department: 'Finance', position: 'Chief Accountant', employmentType: 'FULL_TIME', isTeacher: false, baseSalaryCents: 2250000, transportAllowanceCents: 180000, housingAllowanceCents: 300000, phone: '+251 911 234 506', email: 'bethlehem.t@demo.et', hireDate: '2019-10-01', bankName: 'Commercial Bank of Ethiopia', bankAccount: '1000234891206', status: 'ACTIVE' },
      ],
    } as T;
  }

  if (cleanPath === '/api/employee-attendance') {
    return {
      date: new Date().toISOString().slice(0, 10),
      summary: { total: 8, present: 6, absent: 0, late: 1, onLeave: 1 },
      records: [
        { employeeId: 1, employeeCode: 'EMP-2026-001', fullName: 'Ato Dawit Tadesse', department: 'Mathematics', position: 'Senior Teacher', status: 'PRESENT', checkInTime: '07:50', method: 'QR_CHECKIN' },
        { employeeId: 2, employeeCode: 'EMP-2026-002', fullName: 'W/ro Bethlehem Tesfaye', department: 'Finance', position: 'Chief Accountant', status: 'PRESENT', checkInTime: '07:55', method: 'MANUAL' },
      ],
      leaveRequests: [],
    } as T;
  }

  if (cleanPath === '/api/payroll') {
    return {
      config: { employeePensionPercent: 7, employerPensionPercent: 11, overtimeMultiplier: 1.5 },
      runs: [
        {
          id: 1,
          periodMonth: '2026-11',
          ethiopianMonth: 'Hidar 2019',
          status: 'PAID',
          totalGrossCents: 4930000,
          totalTaxCents: 1054000,
          totalPensionCents: 738000,
          totalNetCents: 3589000,
          payslips: [
            { id: 1, employeeCode: 'EMP-2026-001', employeeName: 'Ato Dawit Tadesse', department: 'Mathematics', bankAccount: '1000234891201', baseSalaryCents: 1850000, allowancesCents: 350000, unpaidLeaveDeductionCents: 0, grossSalaryCents: 2200000, incomeTaxCents: 470000, employeePensionCents: 129500, employerPensionCents: 203500, netSalaryCents: 1600500, paymentStatus: 'PAID', paymentReference: 'CBE-PAY-01' },
            { id: 2, employeeCode: 'EMP-2026-002', employeeName: 'W/ro Bethlehem Tesfaye', department: 'Finance', bankAccount: '1000234891206', baseSalaryCents: 2250000, allowancesCents: 480000, unpaidLeaveDeductionCents: 0, grossSalaryCents: 2730000, incomeTaxCents: 584000, employeePensionCents: 157500, employerPensionCents: 247500, netSalaryCents: 1988500, paymentStatus: 'PAID', paymentReference: 'CBE-PAY-02' },
          ],
        },
      ],
    } as T;
  }

  if (cleanPath === '/api/inventory') {
    return {
      totalValuationCents: 18789000,
      lowStockCount: 1,
      outOfStockCount: 1,
      items: [
        { id: 1, itemCode: 'INV-BK-001', name: 'Grade 10 Physics Textbook', category: 'TEXTBOOKS', quantityAvailable: 145, minStockLevel: 30, unitCostCents: 38000, totalValueCents: 5510000, storageLocation: 'Main Book Store', supplierName: 'Kuraz Publishing', status: 'IN_STOCK' },
        { id: 2, itemCode: 'INV-ST-002', name: 'Exercise Books (50-Pack)', category: 'EXERCISE_BOOKS', quantityAvailable: 18, minStockLevel: 25, unitCostCents: 145000, totalValueCents: 2610000, storageLocation: 'Stationery Vault', supplierName: 'Kuraz Publishing', status: 'LOW_STOCK' },
        { id: 3, itemCode: 'INV-CL-006', name: 'Whiteboard Markers (Box of 12)', category: 'STATIONERY', quantityAvailable: 0, minStockLevel: 15, unitCostCents: 42000, totalValueCents: 0, storageLocation: 'Faculty Supply', supplierName: 'Kuraz Publishing', status: 'OUT_OF_STOCK' },
      ],
      movements: [],
    } as T;
  }

  if (cleanPath === '/api/suppliers') {
    return {
      suppliers: [
        { id: 1, name: 'Kuraz Educational Publishing PLC', category: 'Textbooks & Stationery', contactPerson: 'Ato Bekele T.', phone: '+251 11 551 8800', tinNumber: '0011223344', balanceOwedCents: 1850000, status: 'ACTIVE' },
        { id: 2, name: 'Hawassa Textile Uniforms SC', category: 'Uniforms', contactPerson: 'Ato Solomon G.', phone: '+251 911 887 766', tinNumber: '0099887766', balanceOwedCents: 650000, status: 'ACTIVE' },
      ],
    } as T;
  }

  if (cleanPath === '/api/expenses') {
    return {
      expenses: [
        { id: 1, expenseNumber: 'EXP-2026-001', category: 'ELECTRICITY', vendorName: 'Ethiopian Electric Utility', description: 'Monthly 3-phase power bill', amountCents: 1450000, expenseDate: '2026-11-18', paymentStatus: 'PAID' },
        { id: 2, expenseNumber: 'EXP-2026-002', category: 'RENT', vendorName: 'Bole Education Properties', description: 'CMC campus annex lease', amountCents: 4500000, expenseDate: '2026-11-05', paymentStatus: 'PAID' },
      ],
      budgets: [],
    } as T;
  }

  if (cleanPath === '/api/accounting/statements') {
    return {
      incomeStatement: { totalRevenueCents: 10600000, totalExpenseCents: 22710000, netOperatingIncomeCents: -12110000 },
      balanceSheet: { totalAssetsCents: 10600000, totalLiabilitiesCents: 1792000, netEquityCents: 8808000 },
      trialBalance: [
        { id: 1, accountCode: '1010', name: 'Cash & Bank Balances', accountType: 'ASSET', totalDebitCents: 0, totalCreditCents: 9539000, netBalanceCents: -9539000 },
        { id: 2, accountCode: '1020', name: 'Mobile Money Clearing (Telebirr / Chapa)', accountType: 'ASSET', totalDebitCents: 6800000, totalCreditCents: 0, netBalanceCents: 6800000 },
        { id: 3, accountCode: '1100', name: 'Accounts Receivable - Student Fees', accountType: 'ASSET', totalDebitCents: 10600000, totalCreditCents: 6800000, netBalanceCents: 3800000 },
        { id: 4, accountCode: '4010', name: 'Tuition Fee Revenue', accountType: 'REVENUE', totalDebitCents: 0, totalCreditCents: 10000000, netBalanceCents: 10000000 },
        { id: 5, accountCode: '5010', name: 'Staff Salaries Expense', accountType: 'EXPENSE', totalDebitCents: 4930000, totalCreditCents: 0, netBalanceCents: 4930000 },
      ],
      journalLedger: [],
    } as T;
  }

  if (cleanPath === '/api/academics/overview') {
    return {
      subjects: [{ id: 1, code: 'MATH-10', name: 'Mathematics', nameAmharic: 'ሂሳብ', gradeName: 'Grade 10', weeklyHours: 5 }],
      timetables: [{ id: 1, className: 'Grade 10 - Section A', subjectName: 'Mathematics', teacherName: 'Ato Dawit Tadesse', dayOfWeek: 'MON', startTime: '08:00', endTime: '08:50', room: 'B-201' }],
      examinations: [{ id: 1, name: 'Semester I Final', examType: 'FINAL', gradeName: 'Grade 10', maxScore: 100, examDate: '2026-01-22' }],
      results: [
        { id: 1, studentCode: 'STU-2026-001', studentName: 'Abel Abebe Bikila', subjectName: 'Mathematics', examName: 'Semester I Final', score: 91, maxScore: 100, letterGrade: 'A+' },
        { id: 2, studentCode: 'STU-2026-001', studentName: 'Abel Abebe Bikila', subjectName: 'Physics', examName: 'Semester I Final', score: 86, maxScore: 100, letterGrade: 'A' },
      ],
    } as T;
  }

  if (cleanPath === '/api/student-attendance') {
    return {
      date: new Date().toISOString().slice(0, 10),
      records: state.students.map((s) => ({
        studentId: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        className: `${s.gradeName} - ${s.sectionName}`,
        sectionId: s.sectionId,
        status: 'PRESENT',
      })),
    } as T;
  }

  if (cleanPath === '/api/notifications') {
    return {
      notifications: [
        { id: 1, title: 'Demo Preview Mode Active', message: 'Sign in with Google at any time to persist records directly into Cloud SQL PostgreSQL.', channel: 'IN_APP', eventType: 'ANNOUNCEMENT', recipientRole: 'ALL', isRead: false, createdAt: new Date().toISOString() },
      ],
    } as T;
  }

  if (cleanPath === '/api/audit-logs') return { logs: [] } as T;
  if (cleanPath === '/api/users') return { users: [] } as T;

  return {} as T;
}
