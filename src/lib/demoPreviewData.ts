// Clearly labeled client-side Demo Preview dataset used ONLY when the user chooses
// "Explore Live ERP Workspace" before signing in with Google + Cloud SQL.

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
  classes: Array<{
    id: number;
    gradeId: number;
    name: string;
    displayName: string;
    roomNumber: string;
    capacity: number;
    teacherName: string;
  }>;
  extraParents: Array<{
    id: number;
    fullName: string;
    phone: string;
    email: string;
    occupation: string;
    relationshipType: string;
  }>;
  feeStructures: Array<{
    id: number;
    name: string;
    category: string;
    gradeName: string;
    amountCents: number;
    billingCycle: string;
    latePenaltyPercent: number;
    isMandatory: boolean;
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
  employees: Array<{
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
  }>;
  employeeAttendance: Array<{
    employeeId: number;
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'ON_LEAVE';
    checkInTime: string;
    method: 'MANUAL' | 'QR_CHECKIN';
  }>;
  leaveRequests: Array<{
    id: number;
    employeeName: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    daysCount: number;
    reason: string;
    status: string;
  }>;
  payrollRuns: Array<{
    id: number;
    periodMonth: string;
    ethiopianMonth: string;
    status: string;
    totalGrossCents: number;
    totalTaxCents: number;
    totalPensionCents: number;
    totalNetCents: number;
    payslips: Array<{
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
    }>;
  }>;
  inventoryItems: Array<{
    id: number;
    itemCode: string;
    name: string;
    category: string;
    quantityAvailable: number;
    minStockLevel: number;
    unitCostCents: number;
    totalValueCents: number;
    storageLocation: string;
    supplierName: string;
    status: string;
  }>;
  inventoryMovements: Array<{
    id: number;
    itemName: string;
    movementType: string;
    quantity: number;
    referenceNote: string;
    createdAt: string;
  }>;
  suppliers: Array<{
    id: number;
    name: string;
    category: string;
    contactPerson: string;
    phone: string;
    tinNumber: string;
    balanceOwedCents: number;
    status: string;
  }>;
  expenses: Array<{
    id: number;
    expenseNumber: string;
    category: string;
    vendorName: string;
    description: string;
    amountCents: number;
    expenseDate: string;
    paymentStatus: string;
  }>;
  studentAttendanceMap: Record<number, 'PRESENT' | 'ABSENT' | 'LATE'>;
  notifications: Array<{
    id: number;
    title: string;
    message: string;
    channel: string;
    eventType: string;
    recipientRole: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

const GRADE_NAMES: Record<number, string> = {
  1: 'Grade 8',
  2: 'Grade 9',
  3: 'Grade 10',
};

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
      fullName: 'Hanna Tesfaye',
      fullNameAmharic: 'ሃና ተስፋዬ',
      dateOfBirth: '2011-04-12',
      gender: 'FEMALE',
      gradeId: 2,
      sectionId: 2,
      gradeName: 'Grade 9',
      sectionName: 'Section A',
      parentName: 'Ato Tesfaye Negash',
      parentPhone: '+251 911 550 107',
      emergencyContactName: 'Ato Tesfaye Negash',
      emergencyContactPhone: '+251 911 550 107',
      medicalNotes: 'None',
      enrollmentDate: '2025-09-11',
      status: 'ACTIVE',
      scholarshipPercent: 0,
      totalFeeCents: 2650000,
      paidFeeCents: 1300000,
      balanceCents: 1350000,
      paymentStatus: 'PARTIALLY_PAID',
    },
    {
      id: 5,
      studentCode: 'STU-2026-007',
      fullName: 'Bereket Alemu',
      fullNameAmharic: 'በረከት አለሙ',
      dateOfBirth: '2012-01-19',
      gender: 'MALE',
      gradeId: 1,
      sectionId: 3,
      gradeName: 'Grade 8',
      sectionName: 'Section A',
      parentName: 'Ato Alemu Bekele',
      parentPhone: '+251 911 550 112',
      emergencyContactName: 'Ato Alemu Bekele',
      emergencyContactPhone: '+251 911 550 112',
      medicalNotes: 'None',
      enrollmentDate: '2025-09-11',
      status: 'ACTIVE',
      scholarshipPercent: 0,
      totalFeeCents: 1850000,
      paidFeeCents: 1170000,
      balanceCents: 680000,
      paymentStatus: 'PARTIALLY_PAID',
    },
  ],
  classes: [
    { id: 1, gradeId: 3, name: 'Section A', displayName: 'Grade 10 - Section A', roomNumber: 'B-201', capacity: 50, teacherName: 'Ato Dawit Tadesse' },
    { id: 2, gradeId: 2, name: 'Section A', displayName: 'Grade 9 - Section A', roomNumber: 'B-104', capacity: 45, teacherName: 'Ato Biruk Mekonnen' },
    { id: 3, gradeId: 1, name: 'Section A', displayName: 'Grade 8 - Section A', roomNumber: 'B-101', capacity: 45, teacherName: 'W/ro Tigist Haile' },
  ],
  extraParents: [],
  feeStructures: [
    { id: 1, name: 'Annual Tuition Fee', category: 'TUITION', gradeName: 'All Grades', amountCents: 2500000, billingCycle: 'ANNUAL', latePenaltyPercent: 5, isMandatory: true },
    { id: 2, name: 'Registration Fee', category: 'REGISTRATION', gradeName: 'All Grades', amountCents: 100000, billingCycle: 'ONE_TIME', latePenaltyPercent: 0, isMandatory: true },
    { id: 3, name: 'Examination Fee', category: 'EXAMINATION', gradeName: 'All Grades', amountCents: 50000, billingCycle: 'ANNUAL', latePenaltyPercent: 0, isMandatory: true },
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
      studentName: 'Hanna Tesfaye',
      gradeName: 'Grade 9',
      title: '2018 E.C. Annual Tuition, Registration & Exam',
      dueDate: '2026-12-30',
      totalCents: 2650000,
      paidCents: 1300000,
      balanceCents: 1350000,
      status: 'PARTIALLY_PAID',
      items: [
        { id: 10, description: 'Annual Tuition Fee', category: 'TUITION', amountCents: 2500000 },
        { id: 11, description: 'Registration Fee', category: 'REGISTRATION', amountCents: 100000 },
        { id: 12, description: 'Examination Fee', category: 'EXAMINATION', amountCents: 50000 },
      ],
    },
    {
      id: 5,
      invoiceNumber: 'INV-2026-0005',
      studentId: 5,
      studentCode: 'STU-2026-007',
      studentName: 'Bereket Alemu',
      gradeName: 'Grade 8',
      title: '2018 E.C. Grade 8 Tuition & Lab Package',
      dueDate: '2026-12-30',
      totalCents: 1850000,
      paidCents: 1170000,
      balanceCents: 680000,
      status: 'PARTIALLY_PAID',
      items: [
        { id: 13, description: 'Annual Tuition Fee', category: 'TUITION', amountCents: 1700000 },
        { id: 14, description: 'Lab & Exam Fee', category: 'EXAMINATION', amountCents: 150000 },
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
      studentName: 'Hanna Tesfaye',
      invoiceNumber: 'INV-2026-0004',
      receiptNumber: 'RCPT-2026-0003',
      providerCode: 'CBE_BIRR',
      amountCents: 1300000,
      status: 'VERIFIED',
      providerReference: 'CBEB-DEMO-10003',
      paidByPhone: '+251 911 550 107',
      paidByName: 'Ato Tesfaye Negash',
      isSandbox: true,
      notes: 'Preview sandbox installment',
      createdAt: new Date().toISOString(),
    },
    {
      id: 4,
      studentId: 5,
      invoiceId: 5,
      studentCode: 'STU-2026-007',
      studentName: 'Bereket Alemu',
      invoiceNumber: 'INV-2026-0005',
      receiptNumber: 'RCPT-2026-0004',
      providerCode: 'TELEBIRR',
      amountCents: 1170000,
      status: 'VERIFIED',
      providerReference: 'TELE-DEMO-10004',
      paidByPhone: '+251 911 550 112',
      paidByName: 'Ato Alemu Bekele',
      isSandbox: true,
      notes: 'Preview sandbox installment',
      createdAt: new Date().toISOString(),
    },
  ],
  employees: [
    { id: 1, employeeCode: 'EMP-2026-001', fullName: 'Ato Dawit Tadesse', department: 'Mathematics', position: 'Senior Teacher', employmentType: 'FULL_TIME', isTeacher: true, baseSalaryCents: 1850000, transportAllowanceCents: 150000, housingAllowanceCents: 200000, phone: '+251 911 234 501', email: 'dawit.t@demo.et', hireDate: '2021-09-01', bankName: 'Commercial Bank of Ethiopia', bankAccount: '1000234891201', status: 'ACTIVE' },
    { id: 2, employeeCode: 'EMP-2026-002', fullName: 'W/ro Bethlehem Tesfaye', department: 'Finance', position: 'Chief Accountant', employmentType: 'FULL_TIME', isTeacher: false, baseSalaryCents: 2250000, transportAllowanceCents: 180000, housingAllowanceCents: 300000, phone: '+251 911 234 506', email: 'bethlehem.t@demo.et', hireDate: '2019-10-01', bankName: 'Commercial Bank of Ethiopia', bankAccount: '1000234891206', status: 'ACTIVE' },
  ],
  employeeAttendance: [
    { employeeId: 1, status: 'PRESENT', checkInTime: '07:50', method: 'QR_CHECKIN' },
    { employeeId: 2, status: 'PRESENT', checkInTime: '07:55', method: 'MANUAL' },
  ],
  leaveRequests: [
    { id: 1, employeeName: 'Ato Dawit Tadesse', leaveType: 'ANNUAL', startDate: '2026-12-10', endDate: '2026-12-12', daysCount: 3, reason: 'Family travel', status: 'PENDING' },
  ],
  payrollRuns: [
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
  inventoryItems: [
    { id: 1, itemCode: 'INV-BK-001', name: 'Grade 10 Physics Textbook', category: 'TEXTBOOKS', quantityAvailable: 145, minStockLevel: 30, unitCostCents: 38000, totalValueCents: 5510000, storageLocation: 'Main Book Store', supplierName: 'Kuraz Publishing', status: 'IN_STOCK' },
    { id: 2, itemCode: 'INV-ST-002', name: 'Exercise Books (50-Pack)', category: 'EXERCISE_BOOKS', quantityAvailable: 18, minStockLevel: 25, unitCostCents: 145000, totalValueCents: 2610000, storageLocation: 'Stationery Vault', supplierName: 'Kuraz Publishing', status: 'LOW_STOCK' },
    { id: 3, itemCode: 'INV-CL-006', name: 'Whiteboard Markers (Box of 12)', category: 'STATIONERY', quantityAvailable: 0, minStockLevel: 15, unitCostCents: 42000, totalValueCents: 0, storageLocation: 'Faculty Supply', supplierName: 'Kuraz Publishing', status: 'OUT_OF_STOCK' },
  ],
  inventoryMovements: [],
  suppliers: [
    { id: 1, name: 'Kuraz Educational Publishing PLC', category: 'Textbooks & Stationery', contactPerson: 'Ato Bekele T.', phone: '+251 11 551 8800', tinNumber: '0011223344', balanceOwedCents: 1850000, status: 'ACTIVE' },
    { id: 2, name: 'Hawassa Textile Uniforms SC', category: 'Uniforms', contactPerson: 'Ato Solomon G.', phone: '+251 911 887 766', tinNumber: '0099887766', balanceOwedCents: 650000, status: 'ACTIVE' },
  ],
  expenses: [
    { id: 1, expenseNumber: 'EXP-2026-001', category: 'ELECTRICITY', vendorName: 'Ethiopian Electric Utility', description: 'Monthly 3-phase power bill', amountCents: 1450000, expenseDate: '2026-11-18', paymentStatus: 'PAID' },
    { id: 2, expenseNumber: 'EXP-2026-002', category: 'RENT', vendorName: 'Bole Education Properties', description: 'CMC campus annex lease', amountCents: 4500000, expenseDate: '2026-11-05', paymentStatus: 'PAID' },
  ],
  studentAttendanceMap: {},
  notifications: [
    {
      id: 1,
      title: 'Demo Preview Mode Active',
      message: 'Sign in with Google at any time to persist records directly into Cloud SQL PostgreSQL.',
      channel: 'IN_APP',
      eventType: 'ANNOUNCEMENT',
      recipientRole: 'ALL',
      isRead: false,
      createdAt: new Date().toISOString(),
    },
  ],
};

const state: PreviewState = structuredClone(initialState);

const PROVIDERS = [
  { id: 1, code: 'TELEBIRR', displayName: 'Telebirr (Ethio Telecom)', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 2, code: 'CBE_BIRR', displayName: 'CBE Birr', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 3, code: 'CBE', displayName: 'Commercial Bank of Ethiopia', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 4, code: 'CHAPA', displayName: 'Chapa', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 5, code: 'ARIFPAY', displayName: 'ArifPay', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 6, code: 'SANTIMPAY', displayName: 'SantimPay', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
  { id: 7, code: 'CASH', displayName: 'Bursar Cash Counter', mode: 'SANDBOX', isEnabled: true, liveConfigured: false },
];

function computeEthTaxCents(taxableCents: number): number {
  const etb = taxableCents / 100;
  let taxEtb = 0;
  if (etb <= 600) taxEtb = 0;
  else if (etb <= 1650) taxEtb = etb * 0.1 - 60;
  else if (etb <= 3200) taxEtb = etb * 0.15 - 142.5;
  else if (etb <= 5250) taxEtb = etb * 0.2 - 302.5;
  else if (etb <= 7800) taxEtb = etb * 0.25 - 565;
  else if (etb <= 10900) taxEtb = etb * 0.3 - 955;
  else taxEtb = etb * 0.35 - 1500;
  return Math.max(0, Math.round(taxEtb * 100));
}

export function handleDemoPreviewApi<T>(path: string, options: RequestInit = {}): T {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const cleanPath = path.split('?')[0];

  if (cleanPath === '/api/overview') {
    const totalIncomeCents = state.payments.filter((p) => p.status === 'VERIFIED').reduce((a, b) => a + b.amountCents, 0);
    const totalExpectedFeesCents = state.invoices.reduce((a, b) => a + b.totalCents, 0);
    const totalOutstandingFeesCents = state.invoices.reduce((a, b) => a + b.balanceCents, 0);
    const payrollExpenditureCents = state.payrollRuns.reduce((a, b) => a + b.totalGrossCents, 0);
    const operatingExpCents = state.expenses.reduce((a, b) => a + b.amountCents, 0);
    const totalExpensesCents = payrollExpenditureCents + operatingExpCents;
    const invVal = state.inventoryItems.reduce((a, b) => a + b.totalValueCents, 0);
    const supPayable = state.suppliers.reduce((a, b) => a + b.balanceOwedCents, 0);

    const present = state.employeeAttendance.filter((a) => a.status === 'PRESENT').length;
    const late = state.employeeAttendance.filter((a) => a.status === 'LATE').length;
    const absent = state.employeeAttendance.filter((a) => a.status === 'ABSENT').length;
    const onLeave = state.employeeAttendance.filter((a) => a.status === 'ON_LEAVE').length;

    const gradeStats = ['Grade 10', 'Grade 9', 'Grade 8'].map((g) => {
      const cohort = state.students.filter((s) => s.gradeName === g);
      return {
        grade: g,
        expectedEtb: Math.round(cohort.reduce((a, s) => a + s.totalFeeCents, 0) / 100),
        collectedEtb: Math.round(cohort.reduce((a, s) => a + s.paidFeeCents, 0) / 100),
        outstandingEtb: Math.round(cohort.reduce((a, s) => a + s.balanceCents, 0) / 100),
      };
    });

    return {
      range: 'year',
      kpis: {
        totalRegisteredStudents: state.students.length,
        totalActiveStudents: state.students.filter((s) => s.status === 'ACTIVE').length,
        totalEmployees: state.employees.length,
        totalTeachers: state.employees.filter((e) => e.isTeacher).length,
        totalClasses: state.classes.length,
        totalBranches: 2,
        totalIncomeCents,
        todayCollectionCents: totalIncomeCents,
        totalExpectedFeesCents,
        totalOutstandingFeesCents,
        totalExpensesCents,
        monthlyRevenueCents: totalIncomeCents,
        monthlyExpensesCents: totalExpensesCents,
        netOperatingIncomeCents: totalIncomeCents - totalExpensesCents,
        inventoryValuationCents: invVal,
        supplierPayableCents: supPayable,
        payrollExpenditureCents,
        collectionRatePercent: totalExpectedFeesCents > 0 ? Math.round((totalIncomeCents / totalExpectedFeesCents) * 100) : 0,
      },
      attendanceStats: { totalEmployees: state.employees.length, present, late, absent, onLeave },
      providerBreakdown: ['TELEBIRR', 'CHAPA', 'CBE_BIRR', 'ARIFPAY', 'SANTIMPAY', 'CASH']
        .map((code) => ({
          provider: code,
          amountCents: state.payments.filter((p) => p.status === 'VERIFIED' && p.providerCode === code).reduce((a, b) => a + b.amountCents, 0),
          count: state.payments.filter((p) => p.status === 'VERIFIED' && p.providerCode === code).length,
        }))
        .filter((x) => x.count > 0),
      gradeFinance: gradeStats,
      classOccupancy: state.classes.map((c) => {
        const enrolled = state.students.filter((s) => s.sectionId === c.id && s.status === 'ACTIVE').length;
        return {
          name: c.displayName,
          enrolled,
          capacity: c.capacity,
          occupancyPercent: c.capacity > 0 ? Math.round((enrolled / c.capacity) * 100) : 0,
        };
      }),
      cashFlowTrend: [
        { month: 'Sep', revenueEtb: 45000, expenseEtb: 32000 },
        { month: 'Oct', revenueEtb: 68000, expenseEtb: 48000 },
        { month: 'Nov', revenueEtb: Math.round(totalIncomeCents / 100), expenseEtb: Math.round(totalExpensesCents / 100) },
      ],
      lowStockCount: state.inventoryItems.filter((i) => i.quantityAvailable <= i.minStockLevel).length,
      overdueInvoiceCount: state.invoices.filter((i) => i.status === 'OVERDUE').length,
    } as T;
  }

  if (cleanPath === '/api/students' && method === 'GET') {
    return { students: state.students } as T;
  }

  if (cleanPath === '/api/students' && method === 'POST') {
    const nextId = state.students.length ? Math.max(...state.students.map((s) => s.id)) + 1 : 1;
    const nextNum = nextId + 2; // keeps 007 unique
    const code = `STU-2026-${String(nextNum).padStart(3, '0')}`;
    const gradeId = Number(body.gradeId) || 3;
    const sectionId = Number(body.sectionId) || 1;
    const cls = state.classes.find((c) => c.id === sectionId);
    const gradeName = GRADE_NAMES[gradeId] || 'Grade 10';
    const created = {
      id: nextId,
      studentCode: code,
      fullName: body.fullName,
      fullNameAmharic: body.fullNameAmharic || '',
      dateOfBirth: body.dateOfBirth,
      gender: body.gender,
      gradeId,
      sectionId,
      gradeName,
      sectionName: cls?.name || 'Section A',
      parentName: body.parentFullName || body.emergencyContactName,
      parentPhone: body.parentPhone || body.emergencyContactPhone,
      emergencyContactName: body.emergencyContactName,
      emergencyContactPhone: body.emergencyContactPhone,
      medicalNotes: body.medicalNotes || 'None',
      enrollmentDate: new Date().toISOString().slice(0, 10),
      status: 'ACTIVE',
      scholarshipPercent: Number(body.scholarshipPercent) || 0,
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
      gradeName,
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

  if (cleanPath === '/api/students/bulk' && method === 'POST') {
    const rows = Array.isArray(body.rows) ? body.rows : [];
    let importedCount = 0;
    const skipped: Array<{ fullName: string; reason: string }> = [];
    for (const row of rows) {
      if (!row.fullName) continue;
      if (state.students.some((s) => s.fullName.toLowerCase() === String(row.fullName).toLowerCase())) {
        skipped.push({ fullName: row.fullName, reason: 'Duplicate full name' });
        continue;
      }
      const nextId = state.students.length + 1;
      const code = `STU-2026-${String(nextId + 10).padStart(3, '0')}`;
      const gradeId = Number(row.gradeId) || 3;
      const sectionId = Number(row.sectionId) || 1;
      const gradeName = GRADE_NAMES[gradeId] || 'Grade 10';
      state.students.push({
        id: nextId,
        studentCode: code,
        fullName: row.fullName,
        fullNameAmharic: '',
        dateOfBirth: row.dateOfBirth || '2010-01-01',
        gender: row.gender || 'MALE',
        gradeId,
        sectionId,
        gradeName,
        sectionName: 'Section A',
        parentName: row.emergencyContactName || 'Parent',
        parentPhone: row.emergencyContactPhone || '+251911000000',
        emergencyContactName: row.emergencyContactName || 'Parent',
        emergencyContactPhone: row.emergencyContactPhone || '+251911000000',
        medicalNotes: 'None',
        enrollmentDate: new Date().toISOString().slice(0, 10),
        status: 'ACTIVE',
        scholarshipPercent: 0,
        totalFeeCents: 2650000,
        paidFeeCents: 0,
        balanceCents: 2650000,
        paymentStatus: 'UNPAID',
      });
      importedCount += 1;
    }
    return { importedCount, skipped } as T;
  }

  if (cleanPath.startsWith('/api/students/') && method === 'GET') {
    const id = Number(cleanPath.split('/').pop());
    const st = state.students.find((s) => s.id === id) || state.students[0];
    return {
      student: st,
      parents: [{ id: 1, fullName: st.parentName, phone: st.parentPhone, email: '', occupation: 'Guardian', relationshipType: 'PARENT' }],
      invoices: state.invoices.filter((i) => i.studentId === st.id),
      payments: state.payments.filter((p) => p.studentId === st.id),
      results: [
        { id: 1, examName: 'Semester I Final', subjectName: 'Mathematics', score: 91, maxScore: 100, letterGrade: 'A+' },
      ],
    } as T;
  }

  if (cleanPath.startsWith('/api/students/') && method === 'PATCH') {
    const id = Number(cleanPath.split('/').pop());
    const st = state.students.find((s) => s.id === id);
    if (st) {
      if (body.status) st.status = body.status;
      if (body.gradeId) {
        st.gradeId = Number(body.gradeId);
        st.gradeName = GRADE_NAMES[st.gradeId] || st.gradeName;
      }
      if (body.sectionId) {
        st.sectionId = Number(body.sectionId);
        const cls = state.classes.find((c) => c.id === st.sectionId);
        if (cls) st.sectionName = cls.name;
      }
    }
    return { student: st } as T;
  }

  if (cleanPath === '/api/classes' && method === 'GET') {
    return {
      classes: state.classes.map((c) => {
        const enrolled = state.students.filter((s) => s.sectionId === c.id && s.status === 'ACTIVE');
        const expectedCents = enrolled.reduce((a, s) => a + s.totalFeeCents, 0);
        const collectedCents = enrolled.reduce((a, s) => a + s.paidFeeCents, 0);
        return {
          ...c,
          enrolledCount: enrolled.length,
          availableCapacity: Math.max(0, c.capacity - enrolled.length),
          maleCount: enrolled.filter((s) => s.gender === 'MALE').length,
          femaleCount: enrolled.filter((s) => s.gender === 'FEMALE').length,
          paidCount: enrolled.filter((s) => s.paymentStatus === 'PAID').length,
          partialCount: enrolled.filter((s) => s.paymentStatus === 'PARTIALLY_PAID').length,
          unpaidCount: enrolled.filter((s) => s.paymentStatus === 'UNPAID' || s.paymentStatus === 'OVERDUE').length,
          expectedCents,
          collectedCents,
          collectionRate: expectedCents > 0 ? Math.round((collectedCents / expectedCents) * 100) : 0,
        };
      }),
    } as T;
  }

  if (cleanPath === '/api/classes' && method === 'POST') {
    const gradeId = Number(body.gradeId) || 3;
    const gradeName = GRADE_NAMES[gradeId] || 'Grade 10';
    const created = {
      id: state.classes.length + 1,
      gradeId,
      name: body.name || 'Section B',
      displayName: `${gradeName} - ${body.name || 'Section B'}`,
      roomNumber: body.roomNumber || 'B-205',
      capacity: Number(body.capacity) || 45,
      teacherName: 'Unassigned',
    };
    state.classes.push(created);
    return { classSection: created } as T;
  }

  if (cleanPath === '/api/parents' && method === 'GET') {
    const fromStudents = state.students.map((s, idx) => ({
      id: idx + 1,
      fullName: s.parentName,
      phone: s.parentPhone,
      email: '',
      occupation: 'Parent',
      relationshipType: 'GUARDIAN',
      childrenCount: 1,
      children: [{ id: s.id, studentCode: s.studentCode, fullName: s.fullName }],
      totalBalanceCents: s.balanceCents,
    }));
    const extras = state.extraParents.map((p) => ({
      ...p,
      childrenCount: 0,
      children: [],
      totalBalanceCents: 0,
    }));
    return { parents: [...fromStudents, ...extras] } as T;
  }

  if (cleanPath === '/api/parents' && method === 'POST') {
    const created = {
      id: 100 + state.extraParents.length + 1,
      fullName: body.fullName,
      phone: body.phone,
      email: body.email || '',
      occupation: body.occupation || 'Guardian',
      relationshipType: body.relationshipType || 'GUARDIAN',
    };
    state.extraParents.push(created);
    return { parent: created } as T;
  }

  if (cleanPath.startsWith('/api/payments/lookup/')) {
    const code = decodeURIComponent(cleanPath.split('/').pop() || '').toUpperCase();
    const st = state.students.find((s) => s.studentCode === code);
    if (!st) throw new Error(`No student found with ID "${code}". Try STU-2026-001, STU-2026-004, or STU-2026-007.`);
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

  if (cleanPath.startsWith('/api/payments/') && cleanPath.endsWith('/refund') && method === 'POST') {
    const id = Number(cleanPath.split('/')[3]);
    const pmt = state.payments.find((p) => p.id === id);
    if (pmt && pmt.status === 'VERIFIED') {
      pmt.status = 'REFUNDED';
      const inv = state.invoices.find((i) => i.id === pmt.invoiceId);
      const st = state.students.find((s) => s.id === pmt.studentId);
      if (inv) {
        inv.paidCents = Math.max(0, inv.paidCents - pmt.amountCents);
        inv.balanceCents = inv.totalCents - inv.paidCents;
        inv.status = inv.paidCents === 0 ? 'UNPAID' : 'PARTIALLY_PAID';
      }
      if (st) {
        st.paidFeeCents = Math.max(0, st.paidFeeCents - pmt.amountCents);
        st.balanceCents = st.totalFeeCents - st.paidFeeCents;
        st.paymentStatus = st.paidFeeCents === 0 ? 'UNPAID' : 'PARTIALLY_PAID';
      }
    }
    return { ok: true } as T;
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

  if (cleanPath.startsWith('/api/invoices/') && cleanPath.endsWith('/waive') && method === 'PATCH') {
    const id = Number(cleanPath.split('/')[3]);
    const inv = state.invoices.find((i) => i.id === id);
    if (inv) {
      const waivedAmount = inv.balanceCents;
      inv.balanceCents = 0;
      inv.status = 'WAIVED';
      const st = state.students.find((s) => s.id === inv.studentId);
      if (st) {
        st.balanceCents = Math.max(0, st.balanceCents - waivedAmount);
        st.paymentStatus = st.balanceCents === 0 ? 'WAIVED' : st.paymentStatus;
      }
    }
    return { ok: true } as T;
  }

  if (cleanPath === '/api/invoices') {
    return { invoices: state.invoices } as T;
  }

  if (cleanPath === '/api/fee-structures' && method === 'GET') {
    return { feeStructures: state.feeStructures } as T;
  }

  if (cleanPath === '/api/fee-structures' && method === 'POST') {
    const created = {
      id: state.feeStructures.length + 1,
      name: body.name,
      category: body.category || 'TUITION',
      gradeName: body.gradeId ? GRADE_NAMES[Number(body.gradeId)] || 'Grade' : 'All Grades',
      amountCents: Math.round(Number(body.amountEtb) * 100),
      billingCycle: body.billingCycle || 'ANNUAL',
      latePenaltyPercent: Number(body.latePenaltyPercent) || 0,
      isMandatory: Boolean(body.isMandatory),
    };
    state.feeStructures.push(created);
    return { feeStructure: created } as T;
  }

  if (cleanPath === '/api/employees' && method === 'GET') {
    return { employees: state.employees } as T;
  }

  if (cleanPath === '/api/employees' && method === 'POST') {
    const nextId = state.employees.length + 1;
    const created = {
      id: nextId,
      employeeCode: `EMP-2026-${String(nextId).padStart(3, '0')}`,
      fullName: body.fullName,
      department: body.department || 'Academic',
      position: body.position || 'Teacher',
      employmentType: body.employmentType || 'FULL_TIME',
      isTeacher: Boolean(body.isTeacher),
      baseSalaryCents: Math.round(Number(body.baseSalaryEtb) * 100),
      transportAllowanceCents: Math.round(Number(body.transportAllowanceEtb || 0) * 100),
      housingAllowanceCents: Math.round(Number(body.housingAllowanceEtb || 0) * 100),
      phone: body.phone || '+251 911 000 000',
      email: body.email || '',
      hireDate: new Date().toISOString().slice(0, 10),
      bankName: body.bankName || 'Commercial Bank of Ethiopia',
      bankAccount: body.bankAccount || '1000234899999',
      status: 'ACTIVE',
    };
    state.employees.push(created);
    state.employeeAttendance.push({ employeeId: created.id, status: 'PRESENT', checkInTime: '08:00', method: 'MANUAL' });
    return { employee: created } as T;
  }

  if (cleanPath === '/api/employee-attendance' && method === 'GET') {
    const records = state.employees.map((e) => {
      const att = state.employeeAttendance.find((a) => a.employeeId === e.id);
      return {
        employeeId: e.id,
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        department: e.department,
        position: e.position,
        status: att?.status || 'PRESENT',
        checkInTime: att?.checkInTime || '07:55',
        method: att?.method || 'MANUAL',
      };
    });
    return {
      date: new Date().toISOString().slice(0, 10),
      summary: {
        total: records.length,
        present: records.filter((r) => r.status === 'PRESENT').length,
        absent: records.filter((r) => r.status === 'ABSENT').length,
        late: records.filter((r) => r.status === 'LATE').length,
        onLeave: records.filter((r) => r.status === 'ON_LEAVE').length,
      },
      records,
      leaveRequests: state.leaveRequests,
    } as T;
  }

  if (cleanPath === '/api/employee-attendance' && method === 'POST') {
    const existing = state.employeeAttendance.find((a) => a.employeeId === Number(body.employeeId));
    if (existing) {
      existing.status = body.status;
      existing.method = body.method || 'MANUAL';
    } else {
      state.employeeAttendance.push({
        employeeId: Number(body.employeeId),
        status: body.status,
        checkInTime: '08:05',
        method: body.method || 'MANUAL',
      });
    }
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/api/leave-requests/') && method === 'PATCH') {
    const id = Number(cleanPath.split('/').pop());
    const req = state.leaveRequests.find((r) => r.id === id);
    if (req && body.status) req.status = body.status;
    return { ok: true } as T;
  }

  if (cleanPath === '/api/payroll' && method === 'GET') {
    return {
      config: { employeePensionPercent: 7, employerPensionPercent: 11, overtimeMultiplier: 1.5 },
      runs: state.payrollRuns,
    } as T;
  }

  if (cleanPath === '/api/payroll/generate' && method === 'POST') {
    const slips = state.employees.map((e, idx) => {
      const allowancesCents = e.transportAllowanceCents + e.housingAllowanceCents;
      const grossSalaryCents = e.baseSalaryCents + allowancesCents;
      const incomeTaxCents = computeEthTaxCents(grossSalaryCents);
      const employeePensionCents = Math.round(e.baseSalaryCents * 0.07);
      const employerPensionCents = Math.round(e.baseSalaryCents * 0.11);
      const netSalaryCents = grossSalaryCents - incomeTaxCents - employeePensionCents;
      return {
        id: Date.now() + idx,
        employeeCode: e.employeeCode,
        employeeName: e.fullName,
        department: e.department,
        bankAccount: e.bankAccount,
        baseSalaryCents: e.baseSalaryCents,
        allowancesCents,
        unpaidLeaveDeductionCents: 0,
        grossSalaryCents,
        incomeTaxCents,
        employeePensionCents,
        employerPensionCents,
        netSalaryCents,
        paymentStatus: 'PENDING',
        paymentReference: '',
      };
    });
    const run = {
      id: state.payrollRuns.length + 1,
      periodMonth: body.periodMonth || '2026-12',
      ethiopianMonth: body.ethiopianMonth || 'Tahsas 2019',
      status: 'DRAFT',
      totalGrossCents: slips.reduce((a, b) => a + b.grossSalaryCents, 0),
      totalTaxCents: slips.reduce((a, b) => a + b.incomeTaxCents, 0),
      totalPensionCents: slips.reduce((a, b) => a + b.employeePensionCents + b.employerPensionCents, 0),
      totalNetCents: slips.reduce((a, b) => a + b.netSalaryCents, 0),
      payslips: slips,
    };
    state.payrollRuns.unshift(run);
    return { run } as T;
  }

  if (cleanPath.startsWith('/api/payroll/') && cleanPath.endsWith('/status') && method === 'PATCH') {
    const id = Number(cleanPath.split('/')[3]);
    const run = state.payrollRuns.find((r) => r.id === id);
    if (run && body.status) {
      run.status = body.status;
      if (body.status === 'PAID') {
        run.payslips.forEach((p, idx) => {
          p.paymentStatus = 'PAID';
          p.paymentReference = `CBE-PAY-${run.id}-${idx + 1}`;
        });
      }
    }
    return { run } as T;
  }

  if (cleanPath === '/api/inventory' && method === 'GET') {
    return {
      totalValuationCents: state.inventoryItems.reduce((a, b) => a + b.totalValueCents, 0),
      lowStockCount: state.inventoryItems.filter((i) => i.quantityAvailable > 0 && i.quantityAvailable <= i.minStockLevel).length,
      outOfStockCount: state.inventoryItems.filter((i) => i.quantityAvailable <= 0).length,
      items: state.inventoryItems,
      movements: state.inventoryMovements,
    } as T;
  }

  if (cleanPath === '/api/inventory' && method === 'POST') {
    const qty = Number(body.quantityAvailable) || 0;
    const min = Number(body.minStockLevel) || 10;
    const costCents = Math.round(Number(body.unitCostEtb || 0) * 100);
    const item = {
      id: state.inventoryItems.length + 1,
      itemCode: body.itemCode || `INV-${state.inventoryItems.length + 1}`,
      name: body.name,
      category: body.category || 'STATIONERY',
      quantityAvailable: qty,
      minStockLevel: min,
      unitCostCents: costCents,
      totalValueCents: qty * costCents,
      storageLocation: body.storageLocation || 'Main Store',
      supplierName: 'Kuraz Publishing',
      status: qty <= 0 ? 'OUT_OF_STOCK' : qty <= min ? 'LOW_STOCK' : 'IN_STOCK',
    };
    state.inventoryItems.push(item);
    return { item } as T;
  }

  if (cleanPath.startsWith('/api/inventory/') && cleanPath.endsWith('/movement') && method === 'POST') {
    const id = Number(cleanPath.split('/')[3]);
    const item = state.inventoryItems.find((i) => i.id === id);
    const qty = Number(body.quantity) || 0;
    if (item) {
      if (body.movementType === 'PURCHASE') item.quantityAvailable += qty;
      else item.quantityAvailable = Math.max(0, item.quantityAvailable - qty);
      item.totalValueCents = item.quantityAvailable * item.unitCostCents;
      item.status =
        item.quantityAvailable <= 0 ? 'OUT_OF_STOCK' : item.quantityAvailable <= item.minStockLevel ? 'LOW_STOCK' : 'IN_STOCK';
      state.inventoryMovements.unshift({
        id: state.inventoryMovements.length + 1,
        itemName: item.name,
        movementType: body.movementType,
        quantity: qty,
        referenceNote: body.referenceNote || '',
        createdAt: new Date().toISOString(),
      });
    }
    return { item } as T;
  }

  if (cleanPath === '/api/suppliers' && method === 'GET') {
    return { suppliers: state.suppliers } as T;
  }

  if (cleanPath === '/api/suppliers' && method === 'POST') {
    const sup = {
      id: state.suppliers.length + 1,
      name: body.name,
      category: body.category || 'General Supply',
      contactPerson: body.contactPerson || '',
      phone: body.phone || '',
      tinNumber: body.tinNumber || '',
      balanceOwedCents: Math.round(Number(body.balanceOwedEtb || 0) * 100),
      status: 'ACTIVE',
    };
    state.suppliers.push(sup);
    return { supplier: sup } as T;
  }

  if (cleanPath === '/api/expenses' && method === 'GET') {
    return { expenses: state.expenses, budgets: [] } as T;
  }

  if (cleanPath === '/api/expenses' && method === 'POST') {
    const exp = {
      id: state.expenses.length + 1,
      expenseNumber: `EXP-2026-${String(state.expenses.length + 1).padStart(3, '0')}`,
      category: body.category || 'SUPPLIES',
      vendorName: body.vendorName,
      description: body.description,
      amountCents: Math.round(Number(body.amountEtb) * 100),
      expenseDate: body.expenseDate || new Date().toISOString().slice(0, 10),
      paymentStatus: body.paymentStatus || 'PAID',
    };
    state.expenses.unshift(exp);
    return { expense: exp } as T;
  }

  if (cleanPath === '/api/accounting/statements') {
    const revenueCents = state.invoices.reduce((a, b) => a + b.totalCents, 0);
    const expenseCents =
      state.payrollRuns.reduce((a, b) => a + b.totalGrossCents, 0) + state.expenses.reduce((a, b) => a + b.amountCents, 0);
    const cashCollectedCents = state.payments.filter((p) => p.status === 'VERIFIED').reduce((a, b) => a + b.amountCents, 0);
    const arBalanceCents = state.invoices.reduce((a, b) => a + b.balanceCents, 0);
    return {
      incomeStatement: {
        totalRevenueCents: revenueCents,
        totalExpenseCents: expenseCents,
        netOperatingIncomeCents: revenueCents - expenseCents,
      },
      balanceSheet: {
        totalAssetsCents: cashCollectedCents + arBalanceCents,
        totalLiabilitiesCents: 1792000,
        netEquityCents: cashCollectedCents + arBalanceCents - 1792000,
      },
      trialBalance: [
        { id: 1, accountCode: '1010', name: 'Cash & Bank Balances', accountType: 'ASSET', totalDebitCents: 0, totalCreditCents: state.expenses.reduce((a, b) => a + b.amountCents, 0), netBalanceCents: -state.expenses.reduce((a, b) => a + b.amountCents, 0) },
        { id: 2, accountCode: '1020', name: 'Mobile Money Clearing (Telebirr / Chapa)', accountType: 'ASSET', totalDebitCents: cashCollectedCents, totalCreditCents: 0, netBalanceCents: cashCollectedCents },
        { id: 3, accountCode: '1100', name: 'Accounts Receivable - Student Fees', accountType: 'ASSET', totalDebitCents: revenueCents, totalCreditCents: cashCollectedCents, netBalanceCents: arBalanceCents },
        { id: 4, accountCode: '4010', name: 'Tuition Fee Revenue', accountType: 'REVENUE', totalDebitCents: 0, totalCreditCents: revenueCents, netBalanceCents: revenueCents },
        { id: 5, accountCode: '5010', name: 'Staff Salaries & Expenses', accountType: 'EXPENSE', totalDebitCents: expenseCents, totalCreditCents: 0, netBalanceCents: expenseCents },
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
        { id: 2, studentCode: 'STU-2026-004', studentName: 'Hanna Tesfaye', subjectName: 'Physics', examName: 'Semester I Final', score: 88, maxScore: 100, letterGrade: 'A' },
      ],
    } as T;
  }

  if (cleanPath === '/api/student-attendance' && method === 'GET') {
    return {
      date: new Date().toISOString().slice(0, 10),
      records: state.students.map((s) => ({
        studentId: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        className: `${s.gradeName} - ${s.sectionName}`,
        sectionId: s.sectionId,
        status: state.studentAttendanceMap[s.id] || 'PRESENT',
      })),
    } as T;
  }

  if (cleanPath === '/api/student-attendance' && method === 'POST') {
    if (body.studentId && body.status) {
      state.studentAttendanceMap[Number(body.studentId)] = body.status;
    }
    return { ok: true } as T;
  }

  if (cleanPath === '/api/notifications' && method === 'GET') {
    return { notifications: state.notifications } as T;
  }

  if (cleanPath === '/api/notifications' && method === 'POST') {
    state.notifications.unshift({
      id: state.notifications.length + 1,
      title: body.title || 'Announcement',
      message: body.message || '',
      channel: body.channel || 'IN_APP',
      eventType: body.eventType || 'ANNOUNCEMENT',
      recipientRole: body.recipientRole || 'ALL',
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    return { ok: true } as T;
  }

  if (cleanPath === '/api/audit-logs') return { logs: [] } as T;
  if (cleanPath === '/api/users') return { users: [] } as T;

  return {} as T;
}
