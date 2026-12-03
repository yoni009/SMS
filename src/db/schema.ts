import {
  pgTable,
  serial,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  uniqueIndex,
  index,
  doublePrecision,
} from 'drizzle-orm/pg-core';

export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  country: text('country').notNull().default('Ethiopia'),
  defaultCurrency: text('default_currency').notNull().default('ETB'),
  timezone: text('timezone').notNull().default('Africa/Addis_Ababa'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const schools = pgTable('schools', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id').references(() => organizations.id),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  city: text('city').notNull().default('Addis Ababa'),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | SUSPENDED
  subscriptionPlan: text('subscription_plan').notNull().default('ENTERPRISE'),
  currency: text('currency').notNull().default('ETB'),
  timezone: text('timezone').notNull().default('Africa/Addis_Ababa'),
  locale: text('locale').notNull().default('en'),
  demoSeeded: boolean('demo_seeded').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const branches = pgTable('branches', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  isMain: boolean('is_main').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('branches_school_code_idx').on(t.schoolId, t.code),
]);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('OWNER'), // SUPER_ADMIN | OWNER | ADMIN | ACCOUNTANT | HR_MANAGER | TEACHER | PARENT | STUDENT
  schoolId: integer('school_id').references(() => schools.id),
  branchId: integer('branch_id').references(() => branches.id),
  linkedEntityId: integer('linked_entity_id'),
  locale: text('locale').notNull().default('en'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicYears = pgTable('academic_years', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  name: text('name').notNull(),
  ethiopianYear: integer('ethiopian_year').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  isCurrent: boolean('is_current').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const semesters = pgTable('semesters', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  isCurrent: boolean('is_current').notNull().default(false),
});

export const grades = pgTable('grades', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  name: text('name').notNull(),
  levelOrder: integer('level_order').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  employeeCode: text('employee_code').notNull(),
  fullName: text('full_name').notNull(),
  department: text('department').notNull(),
  position: text('position').notNull(),
  employmentType: text('employment_type').notNull().default('FULL_TIME'),
  isTeacher: boolean('is_teacher').notNull().default(false),
  baseSalaryCents: bigint('base_salary_cents', { mode: 'number' }).notNull().default(0),
  transportAllowanceCents: bigint('transport_allowance_cents', { mode: 'number' }).notNull().default(0),
  housingAllowanceCents: bigint('housing_allowance_cents', { mode: 'number' }).notNull().default(0),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  hireDate: text('hire_date').notNull(),
  bankName: text('bank_name').notNull().default('Commercial Bank of Ethiopia'),
  bankAccount: text('bank_account').notNull().default(''),
  tinNumber: text('tin_number').notNull().default(''),
  pensionEnabled: boolean('pension_enabled').notNull().default(true),
  status: text('status').notNull().default('ACTIVE'),
  photoUrl: text('photo_url').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('employees_school_code_idx').on(t.schoolId, t.employeeCode),
]);

export const sections = pgTable('sections', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  gradeId: integer('grade_id')
    .references(() => grades.id)
    .notNull(),
  name: text('name').notNull(),
  roomNumber: text('room_number').notNull().default(''),
  capacity: integer('capacity').notNull().default(45),
  homeroomTeacherId: integer('homeroom_teacher_id').references(() => employees.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  gradeId: integer('grade_id').references(() => grades.id),
  code: text('code').notNull(),
  name: text('name').notNull(),
  nameAmharic: text('name_amharic').default(''),
  weeklyHours: integer('weekly_hours').notNull().default(4),
});

export const parents = pgTable('parents', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  altPhone: text('alt_phone').default(''),
  email: text('email').default(''),
  nationalId: text('national_id').default(''),
  address: text('address').default(''),
  occupation: text('occupation').default(''),
  relationshipType: text('relationship_type').notNull().default('GUARDIAN'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  studentCode: text('student_code').notNull(),
  fullName: text('full_name').notNull(),
  fullNameAmharic: text('full_name_amharic').default(''),
  dateOfBirth: text('date_of_birth').notNull(),
  gender: text('gender').notNull(), // MALE | FEMALE
  gradeId: integer('grade_id')
    .references(() => grades.id)
    .notNull(),
  sectionId: integer('section_id')
    .references(() => sections.id)
    .notNull(),
  enrollmentDate: text('enrollment_date').notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | TRANSFERRED | GRADUATED | WITHDRAWN
  photoUrl: text('photo_url').default(''),
  medicalNotes: text('medical_notes').default('None'),
  emergencyContactName: text('emergency_contact_name').notNull(),
  emergencyContactPhone: text('emergency_contact_phone').notNull(),
  scholarshipPercent: integer('scholarship_percent').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('students_school_code_idx').on(t.schoolId, t.studentCode),
  uniqueIndex('students_duplicate_guard_idx').on(t.schoolId, t.fullName, t.dateOfBirth),
  index('students_section_idx').on(t.sectionId),
]);

export const studentParents = pgTable('student_parents', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  parentId: integer('parent_id')
    .references(() => parents.id)
    .notNull(),
  isPrimary: boolean('is_primary').notNull().default(true),
  relationship: text('relationship').notNull().default('PARENT'),
});

export const feeStructures = pgTable('fee_structures', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  gradeId: integer('grade_id').references(() => grades.id),
  name: text('name').notNull(),
  category: text('category').notNull(), // TUITION | REGISTRATION | EXAMINATION | LABORATORY | TRANSPORT | LIBRARY | UNIFORM | OTHER
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
  billingCycle: text('billing_cycle').notNull().default('ANNUAL'),
  dueDay: integer('due_day').notNull().default(15),
  latePenaltyPercent: integer('late_penalty_percent').notNull().default(0),
  isMandatory: boolean('is_mandatory').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  invoiceNumber: text('invoice_number').notNull(),
  title: text('title').notNull(),
  issueDate: text('issue_date').notNull(),
  dueDate: text('due_date').notNull(),
  subtotalCents: bigint('subtotal_cents', { mode: 'number' }).notNull().default(0),
  discountCents: bigint('discount_cents', { mode: 'number' }).notNull().default(0),
  penaltyCents: bigint('penalty_cents', { mode: 'number' }).notNull().default(0),
  totalCents: bigint('total_cents', { mode: 'number' }).notNull().default(0),
  paidCents: bigint('paid_cents', { mode: 'number' }).notNull().default(0),
  balanceCents: bigint('balance_cents', { mode: 'number' }).notNull().default(0),
  status: text('status').notNull().default('UNPAID'), // PAID | PARTIALLY_PAID | UNPAID | OVERDUE | WAIVED
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('invoices_school_number_idx').on(t.schoolId, t.invoiceNumber),
  index('invoices_student_idx').on(t.studentId),
]);

export const invoiceItems = pgTable('invoice_items', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  invoiceId: integer('invoice_id')
    .references(() => invoices.id)
    .notNull(),
  feeStructureId: integer('fee_structure_id').references(() => feeStructures.id),
  description: text('description').notNull(),
  category: text('category').notNull(),
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
});

export const paymentProviders = pgTable('payment_providers', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  code: text('code').notNull(), // TELEBIRR | CBE_BIRR | CBE | CHAPA | ARIFPAY | SANTIMPAY | BANK_TRANSFER | CASH
  displayName: text('display_name').notNull(),
  mode: text('mode').notNull().default('SANDBOX'), // SANDBOX | LIVE
  isEnabled: boolean('is_enabled').notNull().default(true),
  merchantId: text('merchant_id').default(''),
  webhookConfigured: boolean('webhook_configured').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('payment_providers_school_code_idx').on(t.schoolId, t.code),
]);

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  invoiceId: integer('invoice_id')
    .references(() => invoices.id)
    .notNull(),
  receiptNumber: text('receipt_number').notNull(),
  providerCode: text('provider_code').notNull(),
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
  currency: text('currency').notNull().default('ETB'),
  status: text('status').notNull().default('VERIFIED'), // PENDING | VERIFIED | FAILED | REFUNDED
  idempotencyKey: text('idempotency_key').notNull().unique(),
  providerReference: text('provider_reference').notNull(),
  paidByPhone: text('paid_by_phone').default(''),
  paidByName: text('paid_by_name').default(''),
  verifiedAt: timestamp('verified_at'),
  verifiedByServer: boolean('verified_by_server').notNull().default(true),
  isSandbox: boolean('is_sandbox').notNull().default(true),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('payments_school_receipt_idx').on(t.schoolId, t.receiptNumber),
  index('payments_student_idx').on(t.studentId),
]);

export const paymentTransactions = pgTable('payment_transactions', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  paymentId: integer('payment_id')
    .references(() => payments.id)
    .notNull(),
  providerCode: text('provider_code').notNull(),
  transactionRef: text('transaction_ref').notNull(),
  eventType: text('event_type').notNull(),
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
  status: text('status').notNull(),
  webhookSignatureValid: boolean('webhook_signature_valid').notNull().default(true),
  payloadSummary: text('payload_summary').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const refunds = pgTable('refunds', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  paymentId: integer('payment_id')
    .references(() => payments.id)
    .notNull(),
  invoiceId: integer('invoice_id')
    .references(() => invoices.id)
    .notNull(),
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('COMPLETED'),
  processedByUserId: integer('processed_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employeeAttendance = pgTable('employee_attendance', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  attendanceDate: text('attendance_date').notNull(),
  checkInTime: text('check_in_time').default(''),
  checkOutTime: text('check_out_time').default(''),
  status: text('status').notNull().default('PRESENT'), // PRESENT | ABSENT | LATE | ON_LEAVE | HALF_DAY
  method: text('method').notNull().default('MANUAL'),
  notes: text('notes').default(''),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('emp_attendance_unique_idx').on(t.schoolId, t.employeeId, t.attendanceDate),
]);

export const leaveRequests = pgTable('leave_requests', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  leaveType: text('leave_type').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  daysCount: integer('days_count').notNull().default(1),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const payrollConfigs = pgTable('payroll_configs', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull()
    .unique(),
  employeePensionPercent: doublePrecision('employee_pension_percent').notNull().default(7),
  employerPensionPercent: doublePrecision('employer_pension_percent').notNull().default(11),
  overtimeMultiplier: doublePrecision('overtime_multiplier').notNull().default(1.5),
  taxBracketsJson: text('tax_brackets_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const payrollRuns = pgTable('payroll_runs', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  periodMonth: text('period_month').notNull(),
  ethiopianMonth: text('ethiopian_month').default(''),
  status: text('status').notNull().default('DRAFT'), // DRAFT | REVIEWED | APPROVED | PAID
  totalGrossCents: bigint('total_gross_cents', { mode: 'number' }).notNull().default(0),
  totalTaxCents: bigint('total_tax_cents', { mode: 'number' }).notNull().default(0),
  totalPensionCents: bigint('total_pension_cents', { mode: 'number' }).notNull().default(0),
  totalNetCents: bigint('total_net_cents', { mode: 'number' }).notNull().default(0),
  approvedByUserId: integer('approved_by_user_id').references(() => users.id),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('payroll_runs_school_month_idx').on(t.schoolId, t.periodMonth),
]);

export const payslips = pgTable('payslips', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  payrollRunId: integer('payroll_run_id')
    .references(() => payrollRuns.id)
    .notNull(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  baseSalaryCents: bigint('base_salary_cents', { mode: 'number' }).notNull().default(0),
  allowancesCents: bigint('allowances_cents', { mode: 'number' }).notNull().default(0),
  bonusCents: bigint('bonus_cents', { mode: 'number' }).notNull().default(0),
  overtimeCents: bigint('overtime_cents', { mode: 'number' }).notNull().default(0),
  unpaidLeaveDeductionCents: bigint('unpaid_leave_deduction_cents', { mode: 'number' }).notNull().default(0),
  otherDeductionsCents: bigint('other_deductions_cents', { mode: 'number' }).notNull().default(0),
  grossSalaryCents: bigint('gross_salary_cents', { mode: 'number' }).notNull().default(0),
  incomeTaxCents: bigint('income_tax_cents', { mode: 'number' }).notNull().default(0),
  employeePensionCents: bigint('employee_pension_cents', { mode: 'number' }).notNull().default(0),
  employerPensionCents: bigint('employer_pension_cents', { mode: 'number' }).notNull().default(0),
  netSalaryCents: bigint('net_salary_cents', { mode: 'number' }).notNull().default(0),
  paymentStatus: text('payment_status').notNull().default('PENDING'),
  paymentReference: text('payment_reference').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const suppliers = pgTable('suppliers', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  contactPerson: text('contact_person').notNull(),
  phone: text('phone').notNull(),
  email: text('email').default(''),
  address: text('address').default(''),
  tinNumber: text('tin_number').default(''),
  balanceOwedCents: bigint('balance_owed_cents', { mode: 'number' }).notNull().default(0),
  status: text('status').notNull().default('ACTIVE'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventoryItems = pgTable('inventory_items', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  itemCode: text('item_code').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').default(''),
  quantityAvailable: integer('quantity_available').notNull().default(0),
  minStockLevel: integer('min_stock_level').notNull().default(10),
  unitCostCents: bigint('unit_cost_cents', { mode: 'number' }).notNull().default(0),
  supplierId: integer('supplier_id').references(() => suppliers.id),
  purchaseDate: text('purchase_date').notNull(),
  storageLocation: text('storage_location').notNull().default('Main Store'),
  status: text('status').notNull().default('IN_STOCK'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('inventory_school_code_idx').on(t.schoolId, t.itemCode),
]);

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  itemId: integer('item_id')
    .references(() => inventoryItems.id)
    .notNull(),
  movementType: text('movement_type').notNull(), // PURCHASE | ISSUED | DAMAGED | TRANSFER_OUT | TRANSFER_IN | ADJUSTMENT
  quantityDelta: integer('quantity_delta').notNull(),
  unitCostCents: bigint('unit_cost_cents', { mode: 'number' }).notNull().default(0),
  targetBranchId: integer('target_branch_id').references(() => branches.id),
  referenceNote: text('reference_note').default(''),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chartOfAccounts = pgTable('chart_of_accounts', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  accountCode: text('account_code').notNull(),
  name: text('name').notNull(),
  accountType: text('account_type').notNull(), // ASSET | LIABILITY | EQUITY | REVENUE | EXPENSE
  normalBalance: text('normal_balance').notNull(), // DEBIT | CREDIT
  isSystem: boolean('is_system').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('coa_school_code_idx').on(t.schoolId, t.accountCode),
]);

export const journalEntries = pgTable('journal_entries', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  entryNumber: text('entry_number').notNull(),
  entryDate: text('entry_date').notNull(),
  description: text('description').notNull(),
  sourceModule: text('source_module').notNull(),
  sourceId: integer('source_id'),
  createdByUserId: integer('created_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const journalLines = pgTable('journal_lines', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  journalEntryId: integer('journal_entry_id')
    .references(() => journalEntries.id)
    .notNull(),
  accountId: integer('account_id')
    .references(() => chartOfAccounts.id)
    .notNull(),
  debitCents: bigint('debit_cents', { mode: 'number' }).notNull().default(0),
  creditCents: bigint('credit_cents', { mode: 'number' }).notNull().default(0),
  memo: text('memo').default(''),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  expenseNumber: text('expense_number').notNull(),
  category: text('category').notNull(),
  vendorName: text('vendor_name').notNull(),
  supplierId: integer('supplier_id').references(() => suppliers.id),
  description: text('description').notNull(),
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
  expenseDate: text('expense_date').notNull(),
  paymentStatus: text('payment_status').notNull().default('PAID'), // PAID | PAYABLE
  approvedByUserId: integer('approved_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const budgets = pgTable('budgets', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  category: text('category').notNull(),
  allocatedCents: bigint('allocated_cents', { mode: 'number' }).notNull(),
  notes: text('notes').default(''),
});

export const teacherAssignments = pgTable('teacher_assignments', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  sectionId: integer('section_id')
    .references(() => sections.id)
    .notNull(),
  subjectId: integer('subject_id')
    .references(() => subjects.id)
    .notNull(),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
});

export const timetables = pgTable('timetables', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  sectionId: integer('section_id')
    .references(() => sections.id)
    .notNull(),
  subjectId: integer('subject_id')
    .references(() => subjects.id)
    .notNull(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  dayOfWeek: text('day_of_week').notNull(), // MON | TUE | WED | THU | FRI
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  room: text('room').default(''),
});

export const examinations = pgTable('examinations', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  semesterId: integer('semester_id').references(() => semesters.id),
  gradeId: integer('grade_id')
    .references(() => grades.id)
    .notNull(),
  name: text('name').notNull(),
  examType: text('exam_type').notNull().default('FINAL'),
  maxScore: integer('max_score').notNull().default(100),
  examDate: text('exam_date').notNull(),
});

export const examResults = pgTable('exam_results', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  examinationId: integer('examination_id')
    .references(() => examinations.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  subjectId: integer('subject_id')
    .references(() => subjects.id)
    .notNull(),
  score: doublePrecision('score').notNull(),
  maxScore: doublePrecision('max_score').notNull().default(100),
  letterGrade: text('letter_grade').notNull(),
  remarks: text('remarks').default(''),
  enteredByUserId: integer('entered_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('exam_results_unique_idx').on(t.examinationId, t.studentId, t.subjectId),
]);

export const studentAttendance = pgTable('student_attendance', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  sectionId: integer('section_id')
    .references(() => sections.id)
    .notNull(),
  attendanceDate: text('attendance_date').notNull(),
  status: text('status').notNull().default('PRESENT'), // PRESENT | ABSENT | LATE | EXCUSED
  notes: text('notes').default(''),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('student_att_unique_idx').on(t.schoolId, t.studentId, t.attendanceDate),
]);

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  recipientUserId: integer('recipient_user_id').references(() => users.id),
  recipientRole: text('recipient_role').default('ALL'),
  channel: text('channel').notNull().default('IN_APP'), // IN_APP | EMAIL | SMS
  eventType: text('event_type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  deliveryStatus: text('delivery_status').notNull().default('DELIVERED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationPreferences = pgTable('notification_preferences', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  eventType: text('event_type').notNull(),
  inAppEnabled: boolean('in_app_enabled').notNull().default(true),
  emailEnabled: boolean('email_enabled').notNull().default(true),
  smsEnabled: boolean('sms_enabled').notNull().default(false),
}, (t) => [
  uniqueIndex('notif_pref_school_event_idx').on(t.schoolId, t.eventType),
]);

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id').references(() => schools.id),
  userId: integer('user_id').references(() => users.id),
  userEmail: text('user_email').notNull(),
  userRole: text('user_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').default(''),
  details: text('details').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// ADMISSIONS PIPELINE
// ========================
export const admissions = pgTable('admissions', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  academicYearId: integer('academic_year_id').references(() => academicYears.id),
  applicationNumber: text('application_number').notNull(),
  applicantName: text('applicant_name').notNull(),
  applicantNameAmharic: text('applicant_name_amharic').default(''),
  dateOfBirth: text('date_of_birth').notNull(),
  gender: text('gender').notNull(), // MALE | FEMALE
  appliedGradeId: integer('applied_grade_id')
    .references(() => grades.id)
    .notNull(),
  previousSchool: text('previous_school').default(''),
  guardianName: text('guardian_name').notNull(),
  guardianPhone: text('guardian_phone').notNull(),
  guardianEmail: text('guardian_email').default(''),
  entranceScore: doublePrecision('entrance_score'),
  documentsVerified: boolean('documents_verified').notNull().default(false),
  status: text('status').notNull().default('INQUIRY'), // INQUIRY | TEST_SCHEDULED | ACCEPTED | WAITLISTED | REJECTED | ENROLLED
  interviewDate: text('interview_date').default(''),
  notes: text('notes').default(''),
  enrolledStudentId: integer('enrolled_student_id').references(() => students.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('admissions_school_appnum_idx').on(t.schoolId, t.applicationNumber),
]);

// ========================
// HOMEWORK / LMS & ACADEMIC CALENDAR
// ========================
export const homeworkAssignments = pgTable('homework_assignments', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  sectionId: integer('section_id')
    .references(() => sections.id)
    .notNull(),
  subjectId: integer('subject_id')
    .references(() => subjects.id)
    .notNull(),
  teacherEmployeeId: integer('teacher_employee_id').references(() => employees.id),
  title: text('title').notNull(),
  instructions: text('instructions').default(''),
  dueDate: text('due_date').notNull(),
  maxPoints: integer('max_points').notNull().default(20),
  status: text('status').notNull().default('PUBLISHED'), // PUBLISHED | CLOSED
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const homeworkSubmissions = pgTable('homework_submissions', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  assignmentId: integer('assignment_id')
    .references(() => homeworkAssignments.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | SUBMITTED | GRADED | LATE
  score: doublePrecision('score'),
  feedback: text('feedback').default(''),
  submittedAt: timestamp('submitted_at'),
}, (t) => [
  uniqueIndex('hw_sub_unique_idx').on(t.assignmentId, t.studentId),
]);

export const schoolEvents = pgTable('school_events', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  title: text('title').notNull(),
  category: text('category').notNull().default('ACADEMIC'), // ACADEMIC | EXAM | HOLIDAY | MEETING | FINANCE
  eventDate: text('event_date').notNull(),
  endDate: text('end_date').default(''),
  location: text('location').default('Main Campus'),
  audience: text('audience').notNull().default('ALL'), // ALL | PARENTS | TEACHERS | STUDENTS
  description: text('description').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// LIBRARY MANAGEMENT
// ========================
export const libraryBooks = pgTable('library_books', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  isbn: text('isbn').default(''),
  accessionCode: text('accession_code').notNull(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  category: text('category').notNull().default('TEXTBOOK'), // TEXTBOOK | SCIENCE | LITERATURE | REFERENCE | AMHARIC
  shelfLocation: text('shelf_location').default('Shelf A1'),
  totalCopies: integer('total_copies').notNull().default(1),
  availableCopies: integer('available_copies').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('lib_book_school_code_idx').on(t.schoolId, t.accessionCode),
]);

export const libraryLoans = pgTable('library_loans', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  bookId: integer('book_id')
    .references(() => libraryBooks.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  issuedDate: text('issued_date').notNull(),
  dueDate: text('due_date').notNull(),
  returnedDate: text('returned_date'),
  fineCents: bigint('fine_cents', { mode: 'number' }).notNull().default(0),
  status: text('status').notNull().default('ISSUED'), // ISSUED | RETURNED | OVERDUE
  issuedByUserId: integer('issued_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// SCHOOL TRANSPORT & FLEET
// ========================
export const transportRoutes = pgTable('transport_routes', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  routeCode: text('route_code').notNull(),
  routeName: text('route_name').notNull(),
  vehiclePlate: text('vehicle_plate').notNull(),
  driverName: text('driver_name').notNull(),
  driverPhone: text('driver_phone').notNull(),
  stopsSummary: text('stops_summary').notNull(),
  capacity: integer('capacity').notNull().default(30),
  monthlyFeeCents: bigint('monthly_fee_cents', { mode: 'number' }).notNull().default(0),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | MAINTENANCE
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('transport_route_code_idx').on(t.schoolId, t.routeCode),
]);

export const transportAssignments = pgTable('transport_assignments', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  routeId: integer('route_id')
    .references(() => transportRoutes.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  pickupStop: text('pickup_stop').notNull(),
  tripType: text('trip_type').notNull().default('ROUND_TRIP'), // ROUND_TRIP | MORNING_ONLY | AFTERNOON_ONLY
  status: text('status').notNull().default('ACTIVE'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('transport_student_unique_idx').on(t.schoolId, t.studentId),
]);

// ========================
// STUDENT HEALTH CLINIC & BEHAVIOR / DISCIPLINE
// ========================
export const clinicVisits = pgTable('clinic_visits', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  visitDate: text('visit_date').notNull(),
  symptoms: text('symptoms').notNull(),
  temperatureC: text('temperature_c').default('36.8'),
  treatmentGiven: text('treatment_given').notNull(),
  disposition: text('disposition').notNull().default('RETURNED_TO_CLASS'), // RETURNED_TO_CLASS | RESTING_IN_CLINIC | SENT_HOME | REFERRED
  parentNotified: boolean('parent_notified').notNull().default(false),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const behaviorRecords = pgTable('behavior_records', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  recordDate: text('record_date').notNull(),
  recordType: text('record_type').notNull(), // MERIT | WARNING | DETENTION | PARENT_CONFERENCE
  category: text('category').notNull(), // LEADERSHIP | ATTENDANCE | CONDUCT | ACADEMIC_HONOR
  points: integer('points').notNull().default(0),
  description: text('description').notNull(),
  actionTaken: text('action_taken').default(''),
  parentNotified: boolean('parent_notified').notNull().default(false),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// PROCUREMENT & PURCHASE ORDERS
// ========================
export const purchaseOrders = pgTable('purchase_orders', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  poNumber: text('po_number').notNull(),
  supplierId: integer('supplier_id')
    .references(() => suppliers.id)
    .notNull(),
  orderDate: text('order_date').notNull(),
  expectedDate: text('expected_date').default(''),
  status: text('status').notNull().default('DRAFT'), // DRAFT | APPROVED | RECEIVED | CANCELLED
  totalCents: bigint('total_cents', { mode: 'number' }).notNull().default(0),
  notes: text('notes').default(''),
  createdByUserId: integer('created_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('po_school_num_idx').on(t.schoolId, t.poNumber),
]);

export const purchaseOrderItems = pgTable('purchase_order_items', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id)
    .notNull(),
  purchaseOrderId: integer('purchase_order_id')
    .references(() => purchaseOrders.id)
    .notNull(),
  inventoryItemId: integer('inventory_item_id').references(() => inventoryItems.id),
  description: text('description').notNull(),
  quantity: integer('quantity').notNull(),
  unitCostCents: bigint('unit_cost_cents', { mode: 'number' }).notNull(),
  lineTotalCents: bigint('line_total_cents', { mode: 'number' }).notNull(),
});

