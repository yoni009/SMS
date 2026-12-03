import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  organizations,
  schools,
  branches,
  users,
  academicYears,
  semesters,
  grades,
  employees,
  sections,
  subjects,
  parents,
  students,
  studentParents,
  feeStructures,
  invoices,
  invoiceItems,
  paymentProviders,
  payments,
  paymentTransactions,
  employeeAttendance,
  leaveRequests,
  payrollConfigs,
  payrollRuns,
  payslips,
  suppliers,
  inventoryItems,
  stockMovements,
  expenses,
  budgets,
  teacherAssignments,
  timetables,
  examinations,
  examResults,
  studentAttendance,
  notifications,
  notificationPreferences,
  admissions,
  homeworkAssignments,
  homeworkSubmissions,
  schoolEvents,
  libraryBooks,
  libraryLoans,
  transportRoutes,
  transportAssignments,
  clinicVisits,
  behaviorRecords,
  purchaseOrders,
  purchaseOrderItems,
} from './schema.ts';
import {
  DEFAULT_ETHIOPIAN_TAX_BRACKETS,
  calculateIncomeTaxCents,
  ensureSchoolChartOfAccounts,
  postDoubleEntryJournal,
} from '../lib/accounting.ts';
import { ETHIOPIAN_PAYMENT_PROVIDERS } from '../lib/payments.ts';

export async function seedDemoSchoolForUser(userId: number): Promise<{ schoolId: number; alreadySeeded: boolean }> {
  try {
    const existingDemo = await db
      .select()
      .from(schools)
      .where(eq(schools.code, 'EMA-DEMO-01'))
      .limit(1);

    if (existingDemo.length > 0) {
      const school = existingDemo[0];
      await db
        .update(users)
        .set({ schoolId: school.id })
        .where(eq(users.id, userId));
      return { schoolId: school.id, alreadySeeded: true };
    }

    const [org] = await db
      .insert(organizations)
      .values({
        name: 'AddisCore Education Group (Demo)',
        code: 'ADDISCORE-DEMO',
        country: 'Ethiopia',
        defaultCurrency: 'ETB',
        timezone: 'Africa/Addis_Ababa',
      })
      .onConflictDoNothing()
      .returning();

    const orgRecord =
      org ||
      (await db.select().from(organizations).where(eq(organizations.code, 'ADDISCORE-DEMO')).limit(1))[0];

    const [school] = await db
      .insert(schools)
      .values({
        organizationId: orgRecord.id,
        name: 'Ethio-Modern Academy [Demo Data]',
        code: 'EMA-DEMO-01',
        email: 'bursar@ethiomoderndemo.edu.et',
        phone: '+251 11 667 4400',
        address: 'Bole Sub-City, Woreda 03, Addis Ababa',
        city: 'Addis Ababa',
        status: 'ACTIVE',
        subscriptionPlan: 'ENTERPRISE',
        currency: 'ETB',
        timezone: 'Africa/Addis_Ababa',
        locale: 'en',
        demoSeeded: true,
      })
      .returning();

    await db.update(users).set({ schoolId: school.id }).where(eq(users.id, userId));

    const insertedBranches = await db
      .insert(branches)
      .values([
        {
          schoolId: school.id,
          name: 'Bole Main Campus',
          code: 'BOLE-MAIN',
          address: 'Bole Medhanialem Road, Addis Ababa',
          phone: '+251 11 667 4401',
          isMain: true,
        },
        {
          schoolId: school.id,
          name: 'CMC Campus',
          code: 'CMC-BR2',
          address: 'CMC Michael Area, Addis Ababa',
          phone: '+251 11 667 4402',
          isMain: false,
        },
      ])
      .returning();

    const mainBranch = insertedBranches[0];
    const cmcBranch = insertedBranches[1];

    await db.update(users).set({ branchId: mainBranch.id }).where(eq(users.id, userId));

    // Academic Year & Semesters
    const [ay] = await db
      .insert(academicYears)
      .values({
        schoolId: school.id,
        name: '2018 E.C. (2025/2026)',
        ethiopianYear: 2018,
        startDate: '2025-09-11',
        endDate: '2026-07-07',
        isCurrent: true,
      })
      .returning();

    const insertedSemesters = await db
      .insert(semesters)
      .values([
        {
          schoolId: school.id,
          academicYearId: ay.id,
          name: 'Semester I (Meskerem - Tir)',
          startDate: '2025-09-11',
          endDate: '2026-01-30',
          isCurrent: false,
        },
        {
          schoolId: school.id,
          academicYearId: ay.id,
          name: 'Semester II (Yekatit - Sene)',
          startDate: '2026-02-09',
          endDate: '2026-07-07',
          isCurrent: true,
        },
      ])
      .returning();

    // Grades
    const insertedGrades = await db
      .insert(grades)
      .values([
        { schoolId: school.id, name: 'Grade 8', levelOrder: 8 },
        { schoolId: school.id, name: 'Grade 9', levelOrder: 9 },
        { schoolId: school.id, name: 'Grade 10', levelOrder: 10 },
        { schoolId: school.id, name: 'Grade 11', levelOrder: 11 },
        { schoolId: school.id, name: 'Grade 12', levelOrder: 12 },
      ])
      .returning();

    const g8 = insertedGrades[0];
    const g9 = insertedGrades[1];
    const g10 = insertedGrades[2];
    const g11 = insertedGrades[3];
    const g12 = insertedGrades[4];

    // Employees
    const insertedEmployees = await db
      .insert(employees)
      .values([
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          employeeCode: 'EMP-2026-001',
          fullName: 'Ato Dawit Tadesse',
          department: 'Mathematics',
          position: 'Senior Mathematics Teacher',
          employmentType: 'FULL_TIME',
          isTeacher: true,
          baseSalaryCents: 1850000,
          transportAllowanceCents: 150000,
          housingAllowanceCents: 200000,
          phone: '+251 911 234 501',
          email: 'dawit.t@ethiomoderndemo.edu.et',
          hireDate: '2021-09-01',
          bankName: 'Commercial Bank of Ethiopia',
          bankAccount: '1000234891201',
          tinNumber: '0045128901',
          status: 'ACTIVE',
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          employeeCode: 'EMP-2026-002',
          fullName: 'W/ro Tigist Alemu',
          department: 'Natural Sciences',
          position: 'Physics Department Head',
          employmentType: 'FULL_TIME',
          isTeacher: true,
          baseSalaryCents: 2100000,
          transportAllowanceCents: 150000,
          housingAllowanceCents: 250000,
          phone: '+251 911 234 502',
          email: 'tigist.a@ethiomoderndemo.edu.et',
          hireDate: '2020-09-01',
          bankName: 'Commercial Bank of Ethiopia',
          bankAccount: '1000234891202',
          tinNumber: '0045128902',
          status: 'ACTIVE',
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          employeeCode: 'EMP-2026-003',
          fullName: 'Ato Biruk Mekonnen',
          department: 'Languages',
          position: 'English & Literature Teacher',
          employmentType: 'FULL_TIME',
          isTeacher: true,
          baseSalaryCents: 1650000,
          transportAllowanceCents: 120000,
          housingAllowanceCents: 150000,
          phone: '+251 911 234 503',
          email: 'biruk.m@ethiomoderndemo.edu.et',
          hireDate: '2022-09-01',
          bankName: 'Awash Bank',
          bankAccount: '0132049102003',
          tinNumber: '0045128903',
          status: 'ACTIVE',
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          employeeCode: 'EMP-2026-004',
          fullName: 'W/rt Selamawit Bekele',
          department: 'Natural Sciences',
          position: 'Chemistry & Biology Teacher',
          employmentType: 'FULL_TIME',
          isTeacher: true,
          baseSalaryCents: 1720000,
          transportAllowanceCents: 120000,
          housingAllowanceCents: 150000,
          phone: '+251 911 234 504',
          email: 'selamawit.b@ethiomoderndemo.edu.et',
          hireDate: '2023-09-01',
          bankName: 'Dashen Bank',
          bankAccount: '5019283746004',
          tinNumber: '0045128904',
          status: 'ACTIVE',
        },
        {
          schoolId: school.id,
          branchId: cmcBranch.id,
          employeeCode: 'EMP-2026-005',
          fullName: 'Ato Yohannes Kebede',
          department: 'ICT',
          position: 'Computer Science Teacher',
          employmentType: 'FULL_TIME',
          isTeacher: true,
          baseSalaryCents: 1950000,
          transportAllowanceCents: 150000,
          housingAllowanceCents: 200000,
          phone: '+251 911 234 505',
          email: 'yohannes.k@ethiomoderndemo.edu.et',
          hireDate: '2022-02-15',
          bankName: 'Commercial Bank of Ethiopia',
          bankAccount: '1000234891205',
          tinNumber: '0045128905',
          status: 'ACTIVE',
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          employeeCode: 'EMP-2026-006',
          fullName: 'W/ro Bethlehem Tesfaye',
          department: 'Finance & Bursar',
          position: 'Chief School Accountant',
          employmentType: 'FULL_TIME',
          isTeacher: false,
          baseSalaryCents: 2250000,
          transportAllowanceCents: 180000,
          housingAllowanceCents: 300000,
          phone: '+251 911 234 506',
          email: 'bethlehem.t@ethiomoderndemo.edu.et',
          hireDate: '2019-10-01',
          bankName: 'Commercial Bank of Ethiopia',
          bankAccount: '1000234891206',
          tinNumber: '0045128906',
          status: 'ACTIVE',
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          employeeCode: 'EMP-2026-007',
          fullName: 'Ato Samuel Girma',
          department: 'Human Resources',
          position: 'HR & Operations Manager',
          employmentType: 'FULL_TIME',
          isTeacher: false,
          baseSalaryCents: 2050000,
          transportAllowanceCents: 150000,
          housingAllowanceCents: 250000,
          phone: '+251 911 234 507',
          email: 'samuel.g@ethiomoderndemo.edu.et',
          hireDate: '2020-11-10',
          bankName: 'Abyssinia Bank',
          bankAccount: '440192837107',
          tinNumber: '0045128907',
          status: 'ACTIVE',
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          employeeCode: 'EMP-2026-008',
          fullName: 'W/ro Rahel Desta',
          department: 'Administration',
          position: 'Registrar & Admissions Officer',
          employmentType: 'FULL_TIME',
          isTeacher: false,
          baseSalaryCents: 1450000,
          transportAllowanceCents: 100000,
          housingAllowanceCents: 120000,
          phone: '+251 911 234 508',
          email: 'rahel.d@ethiomoderndemo.edu.et',
          hireDate: '2023-01-15',
          bankName: 'Commercial Bank of Ethiopia',
          bankAccount: '1000234891208',
          tinNumber: '0045128908',
          status: 'ACTIVE',
        },
      ])
      .returning();

    // Classrooms (Sections)
    const insertedSections = await db
      .insert(sections)
      .values([
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          academicYearId: ay.id,
          gradeId: g10.id,
          name: 'Section A',
          roomNumber: 'B-201',
          capacity: 50,
          homeroomTeacherId: insertedEmployees[0].id,
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          academicYearId: ay.id,
          gradeId: g10.id,
          name: 'Section B',
          roomNumber: 'B-202',
          capacity: 45,
          homeroomTeacherId: insertedEmployees[1].id,
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          academicYearId: ay.id,
          gradeId: g9.id,
          name: 'Section A',
          roomNumber: 'B-104',
          capacity: 45,
          homeroomTeacherId: insertedEmployees[2].id,
        },
        {
          schoolId: school.id,
          branchId: cmcBranch.id,
          academicYearId: ay.id,
          gradeId: g11.id,
          name: 'Section A',
          roomNumber: 'C-301',
          capacity: 40,
          homeroomTeacherId: insertedEmployees[3].id,
        },
        {
          schoolId: school.id,
          branchId: mainBranch.id,
          academicYearId: ay.id,
          gradeId: g12.id,
          name: 'Section A',
          roomNumber: 'B-305',
          capacity: 40,
          homeroomTeacherId: insertedEmployees[4].id,
        },
        {
          schoolId: school.id,
          branchId: cmcBranch.id,
          academicYearId: ay.id,
          gradeId: g8.id,
          name: 'Section A',
          roomNumber: 'C-102',
          capacity: 45,
          homeroomTeacherId: insertedEmployees[0].id,
        },
      ])
      .returning();

    // Subjects
    const insertedSubjects = await db
      .insert(subjects)
      .values([
        { schoolId: school.id, gradeId: g10.id, code: 'MATH-10', name: 'Mathematics', nameAmharic: 'ሂሳብ', weeklyHours: 5 },
        { schoolId: school.id, gradeId: g10.id, code: 'PHYS-10', name: 'Physics', nameAmharic: 'ፊዚክስ', weeklyHours: 4 },
        { schoolId: school.id, gradeId: g10.id, code: 'CHEM-10', name: 'Chemistry', nameAmharic: 'ኬሚስትሪ', weeklyHours: 4 },
        { schoolId: school.id, gradeId: g10.id, code: 'ENG-10', name: 'English Language', nameAmharic: 'እንግሊዝኛ', weeklyHours: 5 },
        { schoolId: school.id, gradeId: g10.id, code: 'AMH-10', name: 'Amharic', nameAmharic: 'አማርኛ', weeklyHours: 3 },
        { schoolId: school.id, gradeId: g10.id, code: 'ICT-10', name: 'Information Technology', nameAmharic: 'አይሲቲ', weeklyHours: 3 },
      ])
      .returning();

    // Parents
    const parentSeed = [
      { fullName: 'Ato Abebe Bikila', phone: '+251 911 550 101', email: 'abebe.b@parent.et', address: 'Bole Woreda 03, Addis Ababa', occupation: 'Civil Engineer', relationshipType: 'FATHER' },
      { fullName: 'W/ro Makeda Solomon', phone: '+251 911 550 102', email: 'makeda.s@parent.et', address: 'Yeka Sub-City, Addis Ababa', occupation: 'Pharmacist', relationshipType: 'MOTHER' },
      { fullName: 'Ato Tewodros Kassahun', phone: '+251 911 550 103', email: 'tewodros.k@parent.et', address: 'Kirkos Sub-City, Addis Ababa', occupation: 'Exporter', relationshipType: 'FATHER' },
      { fullName: 'W/ro Hanna Mesfin', phone: '+251 911 550 104', email: 'hanna.m@parent.et', address: 'CMC Michael, Addis Ababa', occupation: 'Bank Branch Manager', relationshipType: 'MOTHER' },
      { fullName: 'Dr. Bereket Hailu', phone: '+251 911 550 105', email: 'bereket.h@parent.et', address: 'Lideta Sub-City, Addis Ababa', occupation: 'Physician', relationshipType: 'FATHER' },
      { fullName: 'W/ro Genet Worku', phone: '+251 911 550 106', email: 'genet.w@parent.et', address: 'Arada Sub-City, Addis Ababa', occupation: 'Architect', relationshipType: 'MOTHER' },
      { fullName: 'Ato Sisay Negash', phone: '+251 911 550 107', email: 'sisay.n@parent.et', address: 'Bole Atlas, Addis Ababa', occupation: 'Entrepreneur', relationshipType: 'FATHER' },
      { fullName: 'W/ro Aster Demissie', phone: '+251 911 550 108', email: 'aster.d@parent.et', address: 'Nifas Silk, Addis Ababa', occupation: 'Attorney', relationshipType: 'MOTHER' },
    ];

    const insertedParents = await db
      .insert(parents)
      .values(parentSeed.map((p) => ({ schoolId: school.id, ...p })))
      .returning();

    // Students
    const studentSeed = [
      { code: 'STU-2026-001', name: 'Abel Abebe Bikila', am: 'አቤል አበበ ቢቂላ', dob: '2010-03-14', gender: 'MALE', grade: g10, section: insertedSections[0], parentIdx: 0, payMode: 'PARTIAL', scholarship: 0 },
      { code: 'STU-2026-002', name: 'Ruth Makeda Solomon', am: 'ሩት ማክዳ ሰሎሞን', dob: '2010-07-22', gender: 'FEMALE', grade: g10, section: insertedSections[0], parentIdx: 1, payMode: 'PAID', scholarship: 0 },
      { code: 'STU-2026-003', name: 'Nahom Tewodros Kassahun', am: 'ናሆም ቴዎድሮስ ካሳሁን', dob: '2010-01-19', gender: 'MALE', grade: g10, section: insertedSections[0], parentIdx: 2, payMode: 'PAID', scholarship: 0 },
      { code: 'STU-2026-004', name: 'Lydia Hanna Mesfin', am: 'ሊዲያ ሃና መስፍን', dob: '2010-11-02', gender: 'FEMALE', grade: g10, section: insertedSections[0], parentIdx: 3, payMode: 'OVERDUE', scholarship: 0 },
      { code: 'STU-2026-005', name: 'Yonas Bereket Hailu', am: 'ዮናስ በረከት ኃይሉ', dob: '2010-05-08', gender: 'MALE', grade: g10, section: insertedSections[1], parentIdx: 4, payMode: 'PAID', scholarship: 0 },
      { code: 'STU-2026-006', name: 'Miriam Genet Worku', am: 'ሚርያም ገነት ወርቁ', dob: '2010-09-30', gender: 'FEMALE', grade: g10, section: insertedSections[1], parentIdx: 5, payMode: 'UNPAID', scholarship: 0 },
      { code: 'STU-2026-007', name: 'Kaleab Sisay Negash', am: 'ቃለአብ ሲሳይ ነጋሽ', dob: '2011-04-12', gender: 'MALE', grade: g9, section: insertedSections[2], parentIdx: 6, payMode: 'PAID', scholarship: 0 },
      { code: 'STU-2026-008', name: 'Tsion Aster Demissie', am: 'ጽዮን አስቴር ደምissie', dob: '2011-08-18', gender: 'FEMALE', grade: g9, section: insertedSections[2], parentIdx: 7, payMode: 'PARTIAL', scholarship: 0 },
      { code: 'STU-2026-009', name: 'Elias Abebe Bikila', am: 'ኤልያስ አበበ ቢቂላ', dob: '2009-02-25', gender: 'MALE', grade: g11, section: insertedSections[3], parentIdx: 0, payMode: 'PAID', scholarship: 0 },
      { code: 'STU-2026-010', name: 'Bethlehem Tewodros', am: 'ቤተልሔም ቴዎድሮስ', dob: '2009-06-11', gender: 'FEMALE', grade: g11, section: insertedSections[3], parentIdx: 2, payMode: 'WAIVED', scholarship: 100 },
      { code: 'STU-2026-011', name: 'Natnael Bereket Hailu', am: 'ናትናኤል በረከት ኃይሉ', dob: '2008-12-03', gender: 'MALE', grade: g12, section: insertedSections[4], parentIdx: 4, payMode: 'PAID', scholarship: 0 },
      { code: 'STU-2026-012', name: 'Sara Sisay Negash', am: 'ሳራ ሲሳይ ነጋሽ', dob: '2012-01-27', gender: 'FEMALE', grade: g8, section: insertedSections[5], parentIdx: 6, payMode: 'OVERDUE', scholarship: 0 },
    ];

    const insertedStudents = await db
      .insert(students)
      .values(
        studentSeed.map((s) => ({
          schoolId: school.id,
          branchId: s.section.branchId,
          academicYearId: ay.id,
          studentCode: s.code,
          fullName: s.name,
          fullNameAmharic: s.am,
          dateOfBirth: s.dob,
          gender: s.gender,
          gradeId: s.grade.id,
          sectionId: s.section.id,
          enrollmentDate: '2025-09-11',
          status: 'ACTIVE',
          medicalNotes: 'No known allergies',
          emergencyContactName: parentSeed[s.parentIdx].fullName,
          emergencyContactPhone: parentSeed[s.parentIdx].phone,
          scholarshipPercent: s.scholarship,
        }))
      )
      .returning();

    await db.insert(studentParents).values(
      insertedStudents.map((st, idx) => ({
        schoolId: school.id,
        studentId: st.id,
        parentId: insertedParents[studentSeed[idx].parentIdx].id,
        isPrimary: true,
        relationship: parentSeed[studentSeed[idx].parentIdx].relationshipType,
      }))
    );

    // Fee Structures
    const insertedFees = await db
      .insert(feeStructures)
      .values([
        { schoolId: school.id, academicYearId: ay.id, gradeId: null, name: 'Annual Tuition Fee', category: 'TUITION', amountCents: 2500000, billingCycle: 'ANNUAL', dueDay: 15, latePenaltyPercent: 5, isMandatory: true },
        { schoolId: school.id, academicYearId: ay.id, gradeId: null, name: 'Annual Registration Fee', category: 'REGISTRATION', amountCents: 100000, billingCycle: 'ONE_TIME', dueDay: 10, latePenaltyPercent: 0, isMandatory: true },
        { schoolId: school.id, academicYearId: ay.id, gradeId: null, name: 'National & Term Examination Fee', category: 'EXAMINATION', amountCents: 50000, billingCycle: 'ANNUAL', dueDay: 20, latePenaltyPercent: 0, isMandatory: true },
        { schoolId: school.id, academicYearId: ay.id, gradeId: null, name: 'Science & ICT Lab Fee', category: 'LABORATORY', amountCents: 120000, billingCycle: 'ANNUAL', dueDay: 15, latePenaltyPercent: 0, isMandatory: false },
        { schoolId: school.id, academicYearId: ay.id, gradeId: null, name: 'School Bus Transportation', category: 'TRANSPORT', amountCents: 450000, billingCycle: 'SEMESTER', dueDay: 5, latePenaltyPercent: 2, isMandatory: false },
      ])
      .returning();

    // Payment Providers
    await db.insert(paymentProviders).values(
      ETHIOPIAN_PAYMENT_PROVIDERS.map((p) => ({
        schoolId: school.id,
        code: p.code,
        displayName: p.displayName,
        mode: 'SANDBOX',
        isEnabled: true,
        merchantId: p.envKeys.length > 0 ? 'SANDBOX-MERCHANT' : 'INTERNAL',
        webhookConfigured: p.supportsWebhook,
      }))
    );

    await ensureSchoolChartOfAccounts(school.id);

    // Invoices & Payments
    const providerCycle = ['TELEBIRR', 'CHAPA', 'CBE_BIRR', 'CBE', 'ARIFPAY', 'SANTIMPAY'];
    for (let i = 0; i < insertedStudents.length; i++) {
      const st = insertedStudents[i];
      const mode = studentSeed[i].payMode;
      const subtotalCents = 2500000 + 100000 + 50000; // 26,500.00 ETB matching user prompt example!
      const discountCents = mode === 'WAIVED' ? subtotalCents : 0;
      const totalCents = subtotalCents - discountCents;
      const paidCents =
        mode === 'PAID'
          ? totalCents
          : mode === 'PARTIAL'
            ? 1500000
            : 0;
      const balanceCents = totalCents - paidCents;
      const invStatus =
        mode === 'WAIVED'
          ? 'WAIVED'
          : balanceCents === 0
            ? 'PAID'
            : paidCents > 0
              ? 'PARTIALLY_PAID'
              : mode === 'OVERDUE'
                ? 'OVERDUE'
                : 'UNPAID';

      const invNum = `INV-2026-${String(i + 1).padStart(4, '0')}`;
      const [inv] = await db
        .insert(invoices)
        .values({
          schoolId: school.id,
          branchId: st.branchId,
          academicYearId: ay.id,
          studentId: st.id,
          invoiceNumber: invNum,
          title: '2018 E.C. Annual Tuition, Registration & Examination',
          issueDate: '2025-09-12',
          dueDate: mode === 'OVERDUE' ? '2026-01-15' : '2026-12-30',
          subtotalCents,
          discountCents,
          penaltyCents: 0,
          totalCents,
          paidCents,
          balanceCents,
          status: invStatus,
          notes: mode === 'WAIVED' ? '100% Academic Merit Scholarship Waiver' : '',
        })
        .returning();

      await db.insert(invoiceItems).values([
        { schoolId: school.id, invoiceId: inv.id, feeStructureId: insertedFees[0].id, description: 'Annual Tuition Fee', category: 'TUITION', amountCents: 2500000 },
        { schoolId: school.id, invoiceId: inv.id, feeStructureId: insertedFees[1].id, description: 'Registration Fee', category: 'REGISTRATION', amountCents: 100000 },
        { schoolId: school.id, invoiceId: inv.id, feeStructureId: insertedFees[2].id, description: 'Examination Fee', category: 'EXAMINATION', amountCents: 50000 },
      ]);

      await postDoubleEntryJournal({
        schoolId: school.id,
        entryDate: '2025-09-12',
        description: `Invoice ${invNum} issued for ${st.studentCode}`,
        sourceModule: 'INVOICE',
        sourceId: inv.id,
        createdByUserId: userId,
        lines:
          discountCents > 0
            ? [
                { accountCode: '4090', debitCents: discountCents, creditCents: 0, memo: 'Scholarship waiver' },
                { accountCode: '4010', debitCents: 0, creditCents: discountCents, memo: 'Gross tuition offset' },
              ]
            : [
                { accountCode: '1100', debitCents: totalCents, creditCents: 0, memo: `Receivable ${st.studentCode}` },
                { accountCode: '4010', debitCents: 0, creditCents: 2500000, memo: 'Tuition revenue' },
                { accountCode: '4020', debitCents: 0, creditCents: 150000, memo: 'Registration & exam revenue' },
              ],
      });

      if (paidCents > 0) {
        const provider = providerCycle[i % providerCycle.length];
        const receiptNum = `RCPT-2026-${String(i + 1).padStart(4, '0')}`;
        const txRef = `${provider.slice(0, 4)}-DEMO-${10000 + i}`;
        const [pmt] = await db
          .insert(payments)
          .values({
            schoolId: school.id,
            branchId: st.branchId,
            studentId: st.id,
            invoiceId: inv.id,
            receiptNumber: receiptNum,
            providerCode: provider,
            amountCents: paidCents,
            currency: 'ETB',
            status: 'VERIFIED',
            idempotencyKey: `seed-${school.id}-${invNum}`,
            providerReference: txRef,
            paidByPhone: parentSeed[studentSeed[i].parentIdx].phone,
            paidByName: parentSeed[studentSeed[i].parentIdx].fullName,
            verifiedAt: new Date(),
            verifiedByServer: true,
            isSandbox: true,
            notes: 'Demo sandbox settlement',
          })
          .returning();

        await db.insert(paymentTransactions).values({
          schoolId: school.id,
          paymentId: pmt.id,
          providerCode: provider,
          transactionRef: txRef,
          eventType: 'PAYMENT_VERIFIED',
          amountCents: paidCents,
          status: 'VERIFIED',
          webhookSignatureValid: true,
          payloadSummary: `Sandbox verified payment for ${st.studentCode}`,
        });

        await postDoubleEntryJournal({
          schoolId: school.id,
          entryDate: '2026-11-28',
          description: `Payment ${receiptNum} via ${provider} (${st.studentCode})`,
          sourceModule: 'PAYMENT',
          sourceId: pmt.id,
          createdByUserId: userId,
          lines: [
            { accountCode: '1020', debitCents: paidCents, creditCents: 0, memo: `${provider} settlement` },
            { accountCode: '1100', debitCents: 0, creditCents: paidCents, memo: `Clear receivable ${invNum}` },
          ],
        });
      }
    }

    // Employee Attendance today
    const todayStr = new Date().toISOString().slice(0, 10);
    await db.insert(employeeAttendance).values(
      insertedEmployees.map((emp, idx) => ({
        schoolId: school.id,
        employeeId: emp.id,
        attendanceDate: todayStr,
        checkInTime: idx === 4 ? '08:22' : '07:50',
        checkOutTime: idx < 6 ? '16:15' : '',
        status: idx === 4 ? 'LATE' : idx === 7 ? 'ON_LEAVE' : 'PRESENT',
        method: idx % 2 === 0 ? 'QR_CHECKIN' : 'MANUAL',
        recordedByUserId: userId,
      }))
    );

    await db.insert(leaveRequests).values({
      schoolId: school.id,
      employeeId: insertedEmployees[7].id,
      leaveType: 'ANNUAL',
      startDate: todayStr,
      endDate: todayStr,
      daysCount: 1,
      reason: 'Family medical appointment',
      status: 'APPROVED',
      reviewedByUserId: userId,
    });

    // Payroll Config & Initial Payroll Run
    await db.insert(payrollConfigs).values({
      schoolId: school.id,
      employeePensionPercent: 7,
      employerPensionPercent: 11,
      overtimeMultiplier: 1.5,
      taxBracketsJson: JSON.stringify(DEFAULT_ETHIOPIAN_TAX_BRACKETS),
    });

    let totalGross = 0;
    let totalTax = 0;
    let totalPension = 0;
    let totalNet = 0;

    const slipDrafts = insertedEmployees.map((emp) => {
      const base = emp.baseSalaryCents;
      const allow = emp.transportAllowanceCents + emp.housingAllowanceCents;
      const gross = base + allow;
      const empPension = Math.round(base * 0.07);
      const erPension = Math.round(base * 0.11);
      const tax = calculateIncomeTaxCents(gross, DEFAULT_ETHIOPIAN_TAX_BRACKETS);
      const net = gross - tax - empPension;
      totalGross += gross;
      totalTax += tax;
      totalPension += empPension + erPension;
      totalNet += net;
      return { emp, base, allow, gross, tax, empPension, erPension, net };
    });

    const [run] = await db
      .insert(payrollRuns)
      .values({
        schoolId: school.id,
        periodMonth: '2026-11',
        ethiopianMonth: 'Hidar 2019',
        status: 'PAID',
        totalGrossCents: totalGross,
        totalTaxCents: totalTax,
        totalPensionCents: totalPension,
        totalNetCents: totalNet,
        approvedByUserId: userId,
        paidAt: new Date(),
      })
      .returning();

    await db.insert(payslips).values(
      slipDrafts.map((s, idx) => ({
        schoolId: school.id,
        payrollRunId: run.id,
        employeeId: s.emp.id,
        baseSalaryCents: s.base,
        allowancesCents: s.allow,
        grossSalaryCents: s.gross,
        incomeTaxCents: s.tax,
        employeePensionCents: s.empPension,
        employerPensionCents: s.erPension,
        netSalaryCents: s.net,
        paymentStatus: 'PAID',
        paymentReference: `CBE-PAY-202611-${idx + 1}`,
      }))
    );

    const totalEmpPension = slipDrafts.reduce((a, b) => a + b.empPension, 0);
    const totalErPension = slipDrafts.reduce((a, b) => a + b.erPension, 0);
    await postDoubleEntryJournal({
      schoolId: school.id,
      entryDate: '2026-11-28',
      description: 'Monthly Payroll Settlement - Hidar 2019 (2026-11)',
      sourceModule: 'PAYROLL',
      sourceId: run.id,
      createdByUserId: userId,
      lines: [
        { accountCode: '5010', debitCents: totalGross, creditCents: 0, memo: 'Gross salaries & allowances' },
        { accountCode: '5020', debitCents: totalErPension, creditCents: 0, memo: 'Employer 11% pension' },
        { accountCode: '1010', debitCents: 0, creditCents: totalNet, memo: 'Net salaries paid via CBE' },
        { accountCode: '2110', debitCents: 0, creditCents: totalTax + totalEmpPension + totalErPension, memo: 'Income tax & pension payable' },
      ],
    });

    // Suppliers & Inventory
    const insertedSuppliers = await db
      .insert(suppliers)
      .values([
        { schoolId: school.id, name: 'Kuraz Educational Publishing PLC', category: 'Textbooks & Stationery', contactPerson: 'Ato Bekele T.', phone: '+251 11 551 8800', email: 'sales@kurazpub.et', tinNumber: '0011223344', balanceOwedCents: 1850000, status: 'ACTIVE' },
        { schoolId: school.id, name: 'Addis Tech & Lab Solutions', category: 'Computers & Lab Equipment', contactPerson: 'W/rt Bethlehem M.', phone: '+251 11 662 9100', email: 'orders@addistech.et', tinNumber: '0055667788', balanceOwedCents: 0, status: 'ACTIVE' },
        { schoolId: school.id, name: 'Hawassa Textile Uniforms SC', category: 'Uniforms', contactPerson: 'Ato Solomon G.', phone: '+251 911 887 766', email: 'supply@hawassauniforms.et', tinNumber: '0099887766', balanceOwedCents: 650000, status: 'ACTIVE' },
      ])
      .returning();

    const invItems = await db
      .insert(inventoryItems)
      .values([
        { schoolId: school.id, branchId: mainBranch.id, itemCode: 'INV-BK-001', name: 'Grade 10 Physics Textbook', category: 'TEXTBOOKS', description: 'MoE aligned curriculum textbook', quantityAvailable: 145, minStockLevel: 30, unitCostCents: 38000, supplierId: insertedSuppliers[0].id, purchaseDate: '2025-09-05', storageLocation: 'Main Book Store A1', status: 'IN_STOCK' },
        { schoolId: school.id, branchId: mainBranch.id, itemCode: 'INV-ST-002', name: 'Sinarline Exercise Books (50-Pack)', category: 'EXERCISE_BOOKS', description: '100-page ruled exercise books', quantityAvailable: 18, minStockLevel: 25, unitCostCents: 145000, supplierId: insertedSuppliers[0].id, purchaseDate: '2025-09-10', storageLocation: 'Stationery Vault B2', status: 'LOW_STOCK' },
        { schoolId: school.id, branchId: mainBranch.id, itemCode: 'INV-UN-003', name: 'Academy Blazer (Navy, Size M)', category: 'UNIFORMS', description: 'Embroidered school crest blazer', quantityAvailable: 64, minStockLevel: 20, unitCostCents: 185000, supplierId: insertedSuppliers[2].id, purchaseDate: '2025-08-28', storageLocation: 'Uniform Shop', status: 'IN_STOCK' },
        { schoolId: school.id, branchId: mainBranch.id, itemCode: 'INV-IT-004', name: 'Desktop Workstation (i5 / 16GB)', category: 'COMPUTERS', description: 'ICT Lab student terminal', quantityAvailable: 32, minStockLevel: 5, unitCostCents: 4200000, supplierId: insertedSuppliers[1].id, purchaseDate: '2025-08-20', storageLocation: 'ICT Lab 1', status: 'IN_STOCK' },
        { schoolId: school.id, branchId: cmcBranch.id, itemCode: 'INV-LB-005', name: 'Digital Compound Microscope', category: 'LAB_EQUIPMENT', description: 'Biology lab optical unit', quantityAvailable: 12, minStockLevel: 4, unitCostCents: 1250000, supplierId: insertedSuppliers[1].id, purchaseDate: '2025-09-02', storageLocation: 'CMC Science Lab', status: 'IN_STOCK' },
        { schoolId: school.id, branchId: mainBranch.id, itemCode: 'INV-CL-006', name: 'Whiteboard Markers (Box of 12)', category: 'STATIONERY', description: 'Assorted dry-erase markers', quantityAvailable: 0, minStockLevel: 15, unitCostCents: 42000, supplierId: insertedSuppliers[0].id, purchaseDate: '2025-09-15', storageLocation: 'Faculty Supply Room', status: 'OUT_OF_STOCK' },
      ])
      .returning();

    await db.insert(stockMovements).values(
      invItems.map((it) => ({
        schoolId: school.id,
        itemId: it.id,
        movementType: 'PURCHASE',
        quantityDelta: it.quantityAvailable,
        unitCostCents: it.unitCostCents,
        referenceNote: 'Initial academic year stock intake',
        recordedByUserId: userId,
      }))
    );

    // Expenses & Budgets
    const expenseSeed = [
      { num: 'EXP-2026-001', cat: 'ELECTRICITY', vendor: 'Ethiopian Electric Utility', desc: 'Monthly 3-phase campus power bill', amt: 1450000, date: '2026-11-18', status: 'PAID' },
      { num: 'EXP-2026-002', cat: 'INTERNET', vendor: 'Ethio Telecom Fiber', desc: 'Dedicated 100Mbps campus fiber', amt: 1120000, date: '2026-11-15', status: 'PAID' },
      { num: 'EXP-2026-003', cat: 'RENT', vendor: 'Bole Education Properties PLC', desc: 'CMC annex monthly facility lease', amt: 4500000, date: '2026-11-05', status: 'PAID' },
      { num: 'EXP-2026-004', cat: 'MAINTENANCE', vendor: 'Addis Facility Care', desc: 'Science lab ventilation & plumbing service', amt: 840000, date: '2026-11-22', status: 'PAID' },
    ];
    for (const ex of expenseSeed) {
      const [insertedEx] = await db
        .insert(expenses)
        .values({
          schoolId: school.id,
          branchId: mainBranch.id,
          expenseNumber: ex.num,
          category: ex.cat,
          vendorName: ex.vendor,
          description: ex.desc,
          amountCents: ex.amt,
          expenseDate: ex.date,
          paymentStatus: ex.status,
          approvedByUserId: userId,
        })
        .returning();

      await postDoubleEntryJournal({
        schoolId: school.id,
        entryDate: ex.date,
        description: `${ex.num}: ${ex.desc}`,
        sourceModule: 'EXPENSE',
        sourceId: insertedEx.id,
        createdByUserId: userId,
        lines: [
          { accountCode: '5030', debitCents: ex.amt, creditCents: 0, memo: ex.vendor },
          { accountCode: '1010', debitCents: 0, creditCents: ex.amt, memo: 'Operating cash disbursement' },
        ],
      });
    }

    await db.insert(budgets).values([
      { schoolId: school.id, academicYearId: ay.id, category: 'SALARIES', allocatedCents: 250000000, notes: 'Annual teaching & admin payroll budget' },
      { schoolId: school.id, academicYearId: ay.id, category: 'MAINTENANCE', allocatedCents: 24000000, notes: 'Campus maintenance & lab upgrades' },
      { schoolId: school.id, academicYearId: ay.id, category: 'SUPPLIES', allocatedCents: 18000000, notes: 'Textbooks, stationery & lab consumables' },
    ]);

    // Academics: Assignments, Timetable, Exams, Results, Student Attendance
    await db.insert(teacherAssignments).values([
      { schoolId: school.id, employeeId: insertedEmployees[0].id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[0].id, academicYearId: ay.id },
      { schoolId: school.id, employeeId: insertedEmployees[1].id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[1].id, academicYearId: ay.id },
      { schoolId: school.id, employeeId: insertedEmployees[3].id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[2].id, academicYearId: ay.id },
      { schoolId: school.id, employeeId: insertedEmployees[2].id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[3].id, academicYearId: ay.id },
    ]);

    await db.insert(timetables).values([
      { schoolId: school.id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[0].id, employeeId: insertedEmployees[0].id, dayOfWeek: 'MON', startTime: '08:00', endTime: '08:50', room: 'B-201' },
      { schoolId: school.id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[1].id, employeeId: insertedEmployees[1].id, dayOfWeek: 'MON', startTime: '09:00', endTime: '09:50', room: 'Lab-1' },
      { schoolId: school.id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[3].id, employeeId: insertedEmployees[2].id, dayOfWeek: 'TUE', startTime: '08:00', endTime: '08:50', room: 'B-201' },
      { schoolId: school.id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[2].id, employeeId: insertedEmployees[3].id, dayOfWeek: 'WED', startTime: '10:15', endTime: '11:05', room: 'Chem-Lab' },
      { schoolId: school.id, sectionId: insertedSections[0].id, subjectId: insertedSubjects[5].id, employeeId: insertedEmployees[4].id, dayOfWeek: 'THU', startTime: '11:15', endTime: '12:05', room: 'ICT-1' },
    ]);

    const [exam] = await db
      .insert(examinations)
      .values({
        schoolId: school.id,
        academicYearId: ay.id,
        semesterId: insertedSemesters[0].id,
        gradeId: g10.id,
        name: 'Semester I Final Examination',
        examType: 'FINAL',
        maxScore: 100,
        examDate: '2026-01-22',
      })
      .returning();

    const grade10Students = insertedStudents.filter((s) => s.gradeId === g10.id);
    const resultRows: Array<{
      schoolId: number;
      examinationId: number;
      studentId: number;
      subjectId: number;
      score: number;
      maxScore: number;
      letterGrade: string;
      remarks: string;
      enteredByUserId: number;
    }> = [];
    for (let sIdx = 0; sIdx < grade10Students.length; sIdx++) {
      const st = grade10Students[sIdx];
      for (let subIdx = 0; subIdx < 4; subIdx++) {
        const score = Math.min(98, 74 + ((sIdx * 7 + subIdx * 5) % 24));
        const letter = score >= 90 ? 'A+' : score >= 85 ? 'A' : score >= 80 ? 'B+' : score >= 75 ? 'B' : 'C+';
        resultRows.push({
          schoolId: school.id,
          examinationId: exam.id,
          studentId: st.id,
          subjectId: insertedSubjects[subIdx].id,
          score,
          maxScore: 100,
          letterGrade: letter,
          remarks: score >= 85 ? 'Excellent mastery' : 'Satisfactory progress',
          enteredByUserId: userId,
        });
      }
    }
    await db.insert(examResults).values(resultRows);

    await db.insert(studentAttendance).values(
      insertedStudents.map((st, idx) => ({
        schoolId: school.id,
        studentId: st.id,
        sectionId: st.sectionId,
        attendanceDate: todayStr,
        status: idx === 3 ? 'ABSENT' : idx === 7 ? 'LATE' : 'PRESENT',
        notes: idx === 3 ? 'Parent notified via SMS' : '',
        recordedByUserId: userId,
      }))
    );

    // Notifications & Preferences
    const eventTypes = [
      'PAYMENT_SUCCESS',
      'PAYMENT_FAILED',
      'OVERDUE_INVOICE',
      'LOW_INVENTORY',
      'STUDENT_ABSENCE',
      'PAYROLL_COMPLETE',
      'ANNOUNCEMENT',
    ];
    await db.insert(notificationPreferences).values(
      eventTypes.map((ev) => ({
        schoolId: school.id,
        eventType: ev,
        inAppEnabled: true,
        emailEnabled: true,
        smsEnabled: ev === 'OVERDUE_INVOICE' || ev === 'STUDENT_ABSENCE' || ev === 'PAYMENT_SUCCESS',
      }))
    );

    await db.insert(notifications).values([
      {
        schoolId: school.id,
        recipientRole: 'OWNER',
        channel: 'IN_APP',
        eventType: 'LOW_INVENTORY',
        title: 'Low / Out-of-Stock Inventory Alert',
        message: 'Whiteboard Markers (INV-CL-006) is OUT OF STOCK and Sinarline Exercise Books (INV-ST-002) is below minimum stock level.',
        isRead: false,
      },
      {
        schoolId: school.id,
        recipientRole: 'ACCOUNTANT',
        channel: 'IN_APP',
        eventType: 'OVERDUE_INVOICE',
        title: 'Overdue Fee Invoices Require Follow-Up',
        message: '2 students (STU-2026-004, STU-2026-012) have overdue annual fee balances totaling 53,000.00 ETB.',
        isRead: false,
      },
      {
        schoolId: school.id,
        recipientRole: 'ALL',
        channel: 'IN_APP',
        eventType: 'ANNOUNCEMENT',
        title: 'Semester II Academic Calendar & Fee Window Open',
        message: 'Parents may settle Semester II tuition balances online using their child’s Student ID via Telebirr, CBE Birr, or Chapa.',
        isRead: false,
      },
    ]);

    // Admissions Pipeline
    await db.insert(admissions).values([
      {
        schoolId: school.id,
        academicYearId: ay.id,
        applicationNumber: 'APP-2026-001',
        applicantName: 'Mikias Yared Tadesse',
        applicantNameAmharic: 'ሚኪያስ ያሬድ ታደሰ',
        dateOfBirth: '2011-05-14',
        gender: 'MALE',
        appliedGradeId: g9.id,
        previousSchool: 'St. Joseph School Addis',
        guardianName: 'Ato Yared Tadesse',
        guardianPhone: '+251 911 440 201',
        guardianEmail: 'yared.t@parent.et',
        entranceScore: 88,
        documentsVerified: true,
        status: 'ACCEPTED',
        interviewDate: '2026-08-18',
        notes: 'Strong mathematics & English assessment result.',
      },
      {
        schoolId: school.id,
        academicYearId: ay.id,
        applicationNumber: 'APP-2026-002',
        applicantName: 'Soliyana Ermias Bekele',
        applicantNameAmharic: 'ሶሊያና ኤርሚያስ በቀለ',
        dateOfBirth: '2010-09-21',
        gender: 'FEMALE',
        appliedGradeId: g10.id,
        previousSchool: 'Sandford International',
        guardianName: 'W/ro Tigist Bekele',
        guardianPhone: '+251 911 440 202',
        guardianEmail: 'tigist.b@parent.et',
        entranceScore: null,
        documentsVerified: true,
        status: 'TEST_SCHEDULED',
        interviewDate: '2026-12-18',
        notes: 'Transcripts verified; entrance placement scheduled.',
      },
      {
        schoolId: school.id,
        academicYearId: ay.id,
        applicationNumber: 'APP-2026-003',
        applicantName: 'Robel Getachew Haile',
        applicantNameAmharic: 'ሮቤል ጌታቸው ኃይሌ',
        dateOfBirth: '2012-03-04',
        gender: 'MALE',
        appliedGradeId: g8.id,
        previousSchool: 'Gibson Youth Academy',
        guardianName: 'Ato Getachew Haile',
        guardianPhone: '+251 911 440 203',
        guardianEmail: '',
        entranceScore: null,
        documentsVerified: false,
        status: 'INQUIRY',
        interviewDate: '',
        notes: 'Awaiting birth certificate & Grade 7 report card.',
      },
      {
        schoolId: school.id,
        academicYearId: ay.id,
        applicationNumber: 'APP-2026-004',
        applicantName: 'Mahlet Fikru Desta',
        applicantNameAmharic: 'ማህሌት ፍቅሩ ደስታ',
        dateOfBirth: '2009-11-12',
        gender: 'FEMALE',
        appliedGradeId: g11.id,
        previousSchool: 'Nazareth School',
        guardianName: 'Dr. Fikru Desta',
        guardianPhone: '+251 911 440 204',
        guardianEmail: 'fikru.d@parent.et',
        entranceScore: 76,
        documentsVerified: true,
        status: 'WAITLISTED',
        interviewDate: '2026-08-22',
        notes: 'Eligible if Natural Science seat opens.',
      },
    ]);

    // Homework / LMS Assignments & Submissions
    const insertedHw = await db
      .insert(homeworkAssignments)
      .values([
        {
          schoolId: school.id,
          sectionId: insertedSections[0].id,
          subjectId: insertedSubjects[0].id,
          teacherEmployeeId: insertedEmployees[0].id,
          title: 'Quadratic Equations & Parabola Problem Set #4',
          instructions: 'Complete exercises 1-15 in Chapter 4 and show full algebraic steps.',
          dueDate: '2026-12-12',
          maxPoints: 20,
          status: 'PUBLISHED',
        },
        {
          schoolId: school.id,
          sectionId: insertedSections[0].id,
          subjectId: insertedSubjects[1].id,
          teacherEmployeeId: insertedEmployees[1].id,
          title: 'Newtonian Mechanics Lab Report',
          instructions: 'Submit friction coefficient measurements and error margin chart.',
          dueDate: '2026-12-15',
          maxPoints: 25,
          status: 'PUBLISHED',
        },
        {
          schoolId: school.id,
          sectionId: insertedSections[0].id,
          subjectId: insertedSubjects[3].id,
          teacherEmployeeId: insertedEmployees[2].id,
          title: 'Persuasive Essay: Sustainable Energy in Ethiopia',
          instructions: 'Write 600-800 words citing at least two national infrastructure examples.',
          dueDate: '2026-12-18',
          maxPoints: 30,
          status: 'PUBLISHED',
        },
      ])
      .returning();

    const hwSubRows: Array<{
      schoolId: number;
      assignmentId: number;
      studentId: number;
      status: string;
      score: number | null;
      feedback: string;
    }> = [];
    for (const hw of insertedHw) {
      for (let i = 0; i < grade10Students.length; i++) {
        const st = grade10Students[i];
        const isGraded = i === 0 || i === 1;
        hwSubRows.push({
          schoolId: school.id,
          assignmentId: hw.id,
          studentId: st.id,
          status: isGraded ? 'GRADED' : i === 2 ? 'SUBMITTED' : 'PENDING',
          score: isGraded ? Math.max(12, hw.maxPoints - i * 2) : null,
          feedback: isGraded ? 'Clear methodology and neat presentation.' : '',
        });
      }
    }
    if (hwSubRows.length > 0) {
      await db.insert(homeworkSubmissions).values(hwSubRows);
    }

    // Academic Calendar & School Events
    await db.insert(schoolEvents).values([
      {
        schoolId: school.id,
        title: 'Semester I Parent-Teacher Academic Review',
        category: 'MEETING',
        eventDate: '2026-12-14',
        endDate: '2026-12-14',
        location: 'Bole Main Auditorium',
        audience: 'PARENTS',
        description: 'Review mid-year academic performance, attendance, and scholarship standings.',
      },
      {
        schoolId: school.id,
        title: 'Ethiopian Christmas (Genna) Holiday',
        category: 'HOLIDAY',
        eventDate: '2027-01-07',
        endDate: '2027-01-07',
        location: 'All Campuses',
        audience: 'ALL',
        description: 'Campus closed for public holiday.',
      },
      {
        schoolId: school.id,
        title: 'Semester II Midterm Examinations',
        category: 'EXAM',
        eventDate: '2026-12-22',
        endDate: '2026-12-26',
        location: 'All Exam Halls',
        audience: 'STUDENTS',
        description: 'Official midterm assessment week for Grades 8-12.',
      },
      {
        schoolId: school.id,
        title: 'Annual STEM & Robotics Exhibition',
        category: 'ACADEMIC',
        eventDate: '2027-02-18',
        endDate: '2027-02-19',
        location: 'CMC Science Block',
        audience: 'ALL',
        description: 'Student physics, chemistry, and coding project showcase.',
      },
    ]);

    // Library Books & Loans
    const insertedBooks = await db
      .insert(libraryBooks)
      .values([
        { schoolId: school.id, isbn: '978-0-13-409341-3', accessionCode: 'LIB-0001', title: 'Campbell Biology (12th Edition)', author: 'Lisa A. Urry', category: 'SCIENCE', shelfLocation: 'Sci-B2', totalCopies: 6, availableCopies: 5 },
        { schoolId: school.id, isbn: '978-99944-0-124-0', accessionCode: 'LIB-0002', title: 'Fikir Eske Mekabir (Amharic Classic)', author: 'Haddis Alemayehu', category: 'AMHARIC', shelfLocation: 'Lit-A1', totalCopies: 10, availableCopies: 9 },
        { schoolId: school.id, isbn: '978-0-321-98238-4', accessionCode: 'LIB-0003', title: 'University Physics with Modern Physics', author: 'Hugh D. Young', category: 'SCIENCE', shelfLocation: 'Sci-A4', totalCopies: 8, availableCopies: 8 },
        { schoolId: school.id, isbn: '978-0-262-03384-8', accessionCode: 'LIB-0004', title: 'Introduction to Algorithms', author: 'Thomas H. Cormen', category: 'REFERENCE', shelfLocation: 'ICT-C1', totalCopies: 4, availableCopies: 4 },
      ])
      .returning();

    await db.insert(libraryLoans).values([
      {
        schoolId: school.id,
        bookId: insertedBooks[0].id,
        studentId: insertedStudents[0].id,
        issuedDate: '2026-11-10',
        dueDate: '2026-11-24',
        status: 'ISSUED',
        fineCents: 0,
        issuedByUserId: userId,
      },
      {
        schoolId: school.id,
        bookId: insertedBooks[1].id,
        studentId: insertedStudents[3].id,
        issuedDate: todayStr,
        dueDate: '2026-12-28',
        status: 'ISSUED',
        fineCents: 0,
        issuedByUserId: userId,
      },
    ]);

    // Transport Routes & Student Rider Assignments
    const insertedRoutes = await db
      .insert(transportRoutes)
      .values([
        { schoolId: school.id, routeCode: 'BUS-01', routeName: 'Bole Medhanialem -> Atlas -> Campus', vehiclePlate: 'AA-3-44821', driverName: 'Ato Girma Teshome', driverPhone: '+251 911 301 401', stopsSummary: 'Bole Brass, Medhanialem, Atlas Junction, Main Gate', capacity: 32, monthlyFeeCents: 220000, status: 'ACTIVE' },
        { schoolId: school.id, routeCode: 'BUS-02', routeName: 'CMC -> Ayat -> Hayat -> Campus', vehiclePlate: 'AA-3-51209', driverName: 'Ato Dereje Abebe', driverPhone: '+251 911 301 402', stopsSummary: 'Ayat Zone 2, CMC Michael, Salite Mihret, Main Gate', capacity: 35, monthlyFeeCents: 250000, status: 'ACTIVE' },
        { schoolId: school.id, routeCode: 'BUS-03', routeName: 'Sarbet -> Bisrate Gabriel -> Kazanchis', vehiclePlate: 'AA-3-38910', driverName: 'Ato Tarekegn Lemma', driverPhone: '+251 911 301 403', stopsSummary: 'Sarbet, Bisrate Gabriel, Mexico, Kazanchis, Main Gate', capacity: 28, monthlyFeeCents: 240000, status: 'ACTIVE' },
      ])
      .returning();

    await db.insert(transportAssignments).values([
      { schoolId: school.id, routeId: insertedRoutes[0].id, studentId: insertedStudents[0].id, pickupStop: 'Atlas Junction', tripType: 'ROUND_TRIP', status: 'ACTIVE' },
      { schoolId: school.id, routeId: insertedRoutes[0].id, studentId: insertedStudents[1].id, pickupStop: 'Bole Medhanialem', tripType: 'ROUND_TRIP', status: 'ACTIVE' },
      { schoolId: school.id, routeId: insertedRoutes[1].id, studentId: insertedStudents[3].id, pickupStop: 'CMC Michael', tripType: 'ROUND_TRIP', status: 'ACTIVE' },
      { schoolId: school.id, routeId: insertedRoutes[2].id, studentId: insertedStudents[6].id, pickupStop: 'Sarbet', tripType: 'MORNING_ONLY', status: 'ACTIVE' },
    ]);

    // Student Clinic Visits & Behavior Logs
    await db.insert(clinicVisits).values([
      {
        schoolId: school.id,
        studentId: insertedStudents[2].id,
        visitDate: todayStr,
        symptoms: 'Mild tension headache after PE',
        temperatureC: '36.7',
        treatmentGiven: 'Hydration & 30-minute infirmary rest',
        disposition: 'RETURNED_TO_CLASS',
        parentNotified: false,
        recordedByUserId: userId,
      },
      {
        schoolId: school.id,
        studentId: insertedStudents[7].id,
        visitDate: '2026-11-29',
        symptoms: 'Seasonal flu symptoms & mild fever',
        temperatureC: '38.1',
        treatmentGiven: 'Paracetamol 500mg, cold compress, parent pickup arranged',
        disposition: 'SENT_HOME',
        parentNotified: true,
        recordedByUserId: userId,
      },
    ]);

    await db.insert(behaviorRecords).values([
      {
        schoolId: school.id,
        studentId: insertedStudents[1].id,
        recordDate: todayStr,
        recordType: 'MERIT',
        category: 'ACADEMIC_HONOR',
        points: 10,
        description: '1st Place in National Science Olympiad Regional Qualifier',
        actionTaken: 'Certificate awarded at morning assembly',
        parentNotified: true,
        recordedByUserId: userId,
      },
      {
        schoolId: school.id,
        studentId: insertedStudents[0].id,
        recordDate: '2026-11-26',
        recordType: 'MERIT',
        category: 'LEADERSHIP',
        points: 5,
        description: 'Organized Grade 10 peer tutoring club for Mathematics',
        actionTaken: 'Added to student leadership honor roll',
        parentNotified: false,
        recordedByUserId: userId,
      },
      {
        schoolId: school.id,
        studentId: insertedStudents[3].id,
        recordDate: '2026-11-25',
        recordType: 'WARNING',
        category: 'ATTENDANCE',
        points: -2,
        description: 'Repeated tardiness to first-period Physics class (3 times)',
        actionTaken: 'Counselor warning & guardian SMS notification',
        parentNotified: true,
        recordedByUserId: userId,
      },
    ]);

    // Procurement Purchase Orders
    const [po1, po2] = await db
      .insert(purchaseOrders)
      .values([
        {
          schoolId: school.id,
          poNumber: 'PO-2026-0001',
          supplierId: insertedSuppliers[0].id,
          orderDate: '2026-11-24',
          expectedDate: '2026-12-08',
          status: 'APPROVED',
          totalCents: 2290000,
          notes: 'Replenish low-stock exercise books and out-of-stock whiteboard markers',
          createdByUserId: userId,
        },
        {
          schoolId: school.id,
          poNumber: 'PO-2026-0002',
          supplierId: insertedSuppliers[1].id,
          orderDate: todayStr,
          expectedDate: '2026-12-18',
          status: 'DRAFT',
          totalCents: 2500000,
          notes: '2 additional compound microscopes for CMC Science Lab',
          createdByUserId: userId,
        },
      ])
      .returning();

    await db.insert(purchaseOrderItems).values([
      {
        schoolId: school.id,
        purchaseOrderId: po1.id,
        inventoryItemId: invItems[1].id,
        description: 'Sinarline Exercise Books (50-Pack)',
        quantity: 10,
        unitCostCents: 145000,
        lineTotalCents: 1450000,
      },
      {
        schoolId: school.id,
        purchaseOrderId: po1.id,
        inventoryItemId: invItems[5].id,
        description: 'Whiteboard Markers (Box of 12)',
        quantity: 20,
        unitCostCents: 42000,
        lineTotalCents: 840000,
      },
      {
        schoolId: school.id,
        purchaseOrderId: po2.id,
        inventoryItemId: invItems[4].id,
        description: 'Digital Compound Microscope',
        quantity: 2,
        unitCostCents: 1250000,
        lineTotalCents: 2500000,
      },
    ]);

    return { schoolId: school.id, alreadySeeded: false };
  } catch (error) {
    console.error('Error seeding demo school:', error);
    throw new Error('Failed to initialize demo school records.', { cause: error });
  }
}
