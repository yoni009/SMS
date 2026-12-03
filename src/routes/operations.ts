import { Router } from 'express';
import { eq, and, desc } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  employees,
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
  chartOfAccounts,
  journalEntries,
  journalLines,
  subjects,
  timetables,
  examinations,
  examResults,
  studentAttendance,
  students,
  sections,
  grades,
  academicYears,
  semesters,
  notifications,
  notificationPreferences,
} from '../db/schema.ts';
import type { AuthRequest } from '../middleware/auth.ts';
import {
  requireAuth,
  requireRoles,
  requireSchool,
  recordAuditLog,
} from '../middleware/auth.ts';
import type { TaxBracket } from '../lib/accounting.ts';
import {
  DEFAULT_ETHIOPIAN_TAX_BRACKETS,
  calculateIncomeTaxCents,
  ensureSchoolChartOfAccounts,
  postDoubleEntryJournal,
} from '../lib/accounting.ts';

const router = Router();

// ========================
// HR & EMPLOYEES (PHASE 3)
// ========================
router.get('/employees', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const rows = await db
      .select()
      .from(employees)
      .where(eq(employees.schoolId, schoolId))
      .orderBy(employees.employeeCode);
    res.json({ employees: rows });
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'Failed to load employees.' });
  }
});

router.post('/employees', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'HR_MANAGER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    fullName: z.string().min(2),
    department: z.string().min(2),
    position: z.string().min(2),
    employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']).default('FULL_TIME'),
    isTeacher: z.boolean().default(false),
    baseSalaryEtb: z.number().nonnegative(),
    transportAllowanceEtb: z.number().nonnegative().default(0),
    housingAllowanceEtb: z.number().nonnegative().default(0),
    phone: z.string().min(5),
    email: z.string().email(),
    hireDate: z.string().optional(),
    bankName: z.string().default('Commercial Bank of Ethiopia'),
    bankAccount: z.string().default(''),
    tinNumber: z.string().default(''),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid employee data.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  try {
    const countExisting = (await db.select().from(employees).where(eq(employees.schoolId, schoolId))).length;
    const code = `EMP-${new Date().getFullYear()}-${String(countExisting + 1).padStart(3, '0')}`;
    const [created] = await db
      .insert(employees)
      .values({
        schoolId,
        employeeCode: code,
        fullName: d.fullName,
        department: d.department,
        position: d.position,
        employmentType: d.employmentType,
        isTeacher: d.isTeacher,
        baseSalaryCents: Math.round(d.baseSalaryEtb * 100),
        transportAllowanceCents: Math.round(d.transportAllowanceEtb * 100),
        housingAllowanceCents: Math.round(d.housingAllowanceEtb * 100),
        phone: d.phone,
        email: d.email,
        hireDate: d.hireDate || new Date().toISOString().slice(0, 10),
        bankName: d.bankName,
        bankAccount: d.bankAccount,
        tinNumber: d.tinNumber,
        status: 'ACTIVE',
      })
      .returning();

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: 'CREATE_EMPLOYEE',
      entityType: 'EMPLOYEE',
      entityId: created.id,
      details: `Hired ${created.employeeCode} (${created.fullName})`,
    });

    res.status(201).json({ employee: created });
  } catch (error) {
    console.error('Error creating employee:', error);
    res.status(500).json({ error: 'Failed to create employee.' });
  }
});

// Employee Attendance & Leaves
router.get('/employee-attendance', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
  try {
    const [allEmps, attRows, leaves] = await Promise.all([
      db.select().from(employees).where(eq(employees.schoolId, schoolId)).orderBy(employees.employeeCode),
      db.select().from(employeeAttendance).where(and(eq(employeeAttendance.schoolId, schoolId), eq(employeeAttendance.attendanceDate, date))),
      db.select().from(leaveRequests).where(eq(leaveRequests.schoolId, schoolId)).orderBy(desc(leaveRequests.createdAt)),
    ]);

    const attMap = new Map(attRows.map((a) => [a.employeeId, a]));
    const empMap = new Map(allEmps.map((e) => [e.id, e]));

    const records = allEmps.map((e) => {
      const att = attMap.get(e.id);
      return {
        employeeId: e.id,
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        department: e.department,
        position: e.position,
        attendanceDate: date,
        status: att?.status || 'UNMARKED',
        checkInTime: att?.checkInTime || '',
        checkOutTime: att?.checkOutTime || '',
        method: att?.method || '',
      };
    });

    res.json({
      date,
      summary: {
        total: allEmps.length,
        present: attRows.filter((a) => a.status === 'PRESENT').length,
        absent: attRows.filter((a) => a.status === 'ABSENT').length,
        late: attRows.filter((a) => a.status === 'LATE').length,
        onLeave: attRows.filter((a) => a.status === 'ON_LEAVE').length,
      },
      records,
      leaveRequests: leaves.map((l) => ({
        ...l,
        employeeName: empMap.get(l.employeeId)?.fullName || '',
        employeeCode: empMap.get(l.employeeId)?.employeeCode || '',
      })),
    });
  } catch (error) {
    console.error('Error loading employee attendance:', error);
    res.status(500).json({ error: 'Failed to load employee attendance.' });
  }
});

router.post('/employee-attendance', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'HR_MANAGER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    employeeId: z.number().int().positive(),
    attendanceDate: z.string(),
    status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'ON_LEAVE', 'HALF_DAY']),
    checkInTime: z.string().optional(),
    checkOutTime: z.string().optional(),
    method: z.enum(['MANUAL', 'QR_CHECKIN', 'STAFF_PORTAL']).default('MANUAL'),
    notes: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid attendance payload.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  try {
    const [record] = await db
      .insert(employeeAttendance)
      .values({
        schoolId,
        employeeId: d.employeeId,
        attendanceDate: d.attendanceDate,
        status: d.status,
        checkInTime: d.checkInTime || new Date().toTimeString().slice(0, 5),
        checkOutTime: d.checkOutTime || '',
        method: d.method,
        notes: d.notes || '',
        recordedByUserId: req.currentUser!.id,
      })
      .onConflictDoUpdate({
        target: [employeeAttendance.schoolId, employeeAttendance.employeeId, employeeAttendance.attendanceDate],
        set: {
          status: d.status,
          checkInTime: d.checkInTime || undefined,
          checkOutTime: d.checkOutTime || undefined,
          method: d.method,
          notes: d.notes || '',
          recordedByUserId: req.currentUser!.id,
        },
      })
      .returning();

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: 'MARK_EMP_ATTENDANCE',
      entityType: 'EMPLOYEE_ATTENDANCE',
      entityId: record.id,
      details: `Employee #${d.employeeId} marked ${d.status} on ${d.attendanceDate} via ${d.method}`,
    });
    res.json({ record });
  } catch (error) {
    console.error('Error recording attendance:', error);
    res.status(500).json({ error: 'Failed to save attendance.' });
  }
});

router.post('/leave-requests', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const parsed = z.object({
    employeeId: z.number().int().positive(),
    leaveType: z.enum(['ANNUAL', 'SICK', 'MATERNITY', 'UNPAID', 'EMERGENCY']),
    startDate: z.string(),
    endDate: z.string(),
    daysCount: z.number().int().positive(),
    reason: z.string().min(3),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid leave request.' });
  try {
    const [created] = await db
      .insert(leaveRequests)
      .values({ schoolId: req.currentUser!.schoolId!, ...parsed.data })
      .returning();
    res.status(201).json({ leaveRequest: created });
  } catch (error) {
    console.error('Error creating leave request:', error);
    res.status(500).json({ error: 'Failed to submit leave request.' });
  }
});

router.patch('/leave-requests/:id', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'HR_MANAGER']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({ status: z.enum(['APPROVED', 'REJECTED']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid decision.' });
  try {
    const [updated] = await db
      .update(leaveRequests)
      .set({ status: parsed.data.status, reviewedByUserId: req.currentUser!.id })
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.schoolId, req.currentUser!.schoolId!)))
      .returning();
    res.json({ leaveRequest: updated });
  } catch (error) {
    console.error('Error reviewing leave:', error);
    res.status(500).json({ error: 'Failed to update leave request.' });
  }
});

// ========================
// PAYROLL (PHASE 3)
// ========================
router.get('/payroll', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'HR_MANAGER', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [configRows, runs, slips, allEmps] = await Promise.all([
      db.select().from(payrollConfigs).where(eq(payrollConfigs.schoolId, schoolId)).limit(1),
      db.select().from(payrollRuns).where(eq(payrollRuns.schoolId, schoolId)).orderBy(desc(payrollRuns.periodMonth)),
      db.select().from(payslips).where(eq(payslips.schoolId, schoolId)),
      db.select().from(employees).where(eq(employees.schoolId, schoolId)),
    ]);

    const empMap = new Map(allEmps.map((e) => [e.id, e]));
    const config = configRows[0] || {
      employeePensionPercent: 7,
      employerPensionPercent: 11,
      overtimeMultiplier: 1.5,
      taxBracketsJson: JSON.stringify(DEFAULT_ETHIOPIAN_TAX_BRACKETS),
    };

    res.json({
      config: {
        ...config,
        taxBrackets: JSON.parse(config.taxBracketsJson) as TaxBracket[],
      },
      runs: runs.map((r) => ({
        ...r,
        payslips: slips
          .filter((s) => s.payrollRunId === r.id)
          .map((s) => ({
            ...s,
            employeeCode: empMap.get(s.employeeId)?.employeeCode || '',
            employeeName: empMap.get(s.employeeId)?.fullName || '',
            department: empMap.get(s.employeeId)?.department || '',
            bankAccount: empMap.get(s.employeeId)?.bankAccount || '',
          })),
      })),
    });
  } catch (error) {
    console.error('Error loading payroll:', error);
    res.status(500).json({ error: 'Failed to load payroll data.' });
  }
});

router.put('/payroll/config', requireAuth, requireSchool, requireRoles(['OWNER', 'HR_MANAGER', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    employeePensionPercent: z.number().min(0).max(25),
    employerPensionPercent: z.number().min(0).max(25),
    overtimeMultiplier: z.number().min(1).max(3),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid payroll configuration.' });
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [updated] = await db
      .insert(payrollConfigs)
      .values({
        schoolId,
        ...parsed.data,
        taxBracketsJson: JSON.stringify(DEFAULT_ETHIOPIAN_TAX_BRACKETS),
      })
      .onConflictDoUpdate({
        target: payrollConfigs.schoolId,
        set: { ...parsed.data, updatedAt: new Date() },
      })
      .returning();
    res.json({ config: updated });
  } catch (error) {
    console.error('Error updating payroll config:', error);
    res.status(500).json({ error: 'Failed to save payroll rules.' });
  }
});

router.post('/payroll/generate', requireAuth, requireSchool, requireRoles(['OWNER', 'HR_MANAGER', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
    ethiopianMonth: z.string().default(''),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Period must be YYYY-MM.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const existing = await db
      .select()
      .from(payrollRuns)
      .where(and(eq(payrollRuns.schoolId, schoolId), eq(payrollRuns.periodMonth, parsed.data.periodMonth)))
      .limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: `Payroll run for ${parsed.data.periodMonth} already exists.` });
    }

    const [activeEmployees, cfgRows, leaves] = await Promise.all([
      db.select().from(employees).where(and(eq(employees.schoolId, schoolId), eq(employees.status, 'ACTIVE'))),
      db.select().from(payrollConfigs).where(eq(payrollConfigs.schoolId, schoolId)).limit(1),
      db.select().from(leaveRequests).where(and(eq(leaveRequests.schoolId, schoolId), eq(leaveRequests.status, 'APPROVED'))),
    ]);

    if (activeEmployees.length === 0) {
      return res.status(400).json({ error: 'No active employees found for payroll.' });
    }

    const cfg = cfgRows[0];
    const empPensionRate = (cfg?.employeePensionPercent ?? 7) / 100;
    const erPensionRate = (cfg?.employerPensionPercent ?? 11) / 100;
    const brackets: TaxBracket[] = cfg
      ? (JSON.parse(cfg.taxBracketsJson) as TaxBracket[])
      : DEFAULT_ETHIOPIAN_TAX_BRACKETS;

    let totalGross = 0;
    let totalTax = 0;
    let totalPension = 0;
    let totalNet = 0;

    const drafts = activeEmployees.map((emp) => {
      const unpaidDays = leaves
        .filter((l) => l.employeeId === emp.id && l.leaveType === 'UNPAID' && l.startDate.startsWith(parsed.data.periodMonth))
        .reduce((a, b) => a + b.daysCount, 0);

      const base = emp.baseSalaryCents;
      const allow = emp.transportAllowanceCents + emp.housingAllowanceCents;
      const unpaidDeduction = Math.round((base / 22) * unpaidDays);
      const gross = Math.max(0, base + allow - unpaidDeduction);
      const empPension = emp.pensionEnabled ? Math.round(base * empPensionRate) : 0;
      const erPension = emp.pensionEnabled ? Math.round(base * erPensionRate) : 0;
      const tax = calculateIncomeTaxCents(gross, brackets);
      const net = Math.max(0, gross - tax - empPension);

      totalGross += gross;
      totalTax += tax;
      totalPension += empPension + erPension;
      totalNet += net;

      return { emp, base, allow, unpaidDeduction, gross, empPension, erPension, tax, net };
    });

    const [run] = await db
      .insert(payrollRuns)
      .values({
        schoolId,
        periodMonth: parsed.data.periodMonth,
        ethiopianMonth: parsed.data.ethiopianMonth,
        status: 'DRAFT',
        totalGrossCents: totalGross,
        totalTaxCents: totalTax,
        totalPensionCents: totalPension,
        totalNetCents: totalNet,
      })
      .returning();

    await db.insert(payslips).values(
      drafts.map((s) => ({
        schoolId,
        payrollRunId: run.id,
        employeeId: s.emp.id,
        baseSalaryCents: s.base,
        allowancesCents: s.allow,
        unpaidLeaveDeductionCents: s.unpaidDeduction,
        grossSalaryCents: s.gross,
        incomeTaxCents: s.tax,
        employeePensionCents: s.empPension,
        employerPensionCents: s.erPension,
        netSalaryCents: s.net,
        paymentStatus: 'PENDING',
      }))
    );

    res.status(201).json({ run });
  } catch (error) {
    console.error('Error generating payroll:', error);
    res.status(500).json({ error: 'Failed to generate monthly payroll.' });
  }
});

router.patch('/payroll/:id/status', requireAuth, requireSchool, requireRoles(['OWNER', 'HR_MANAGER', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const runId = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({
    status: z.enum(['REVIEWED', 'APPROVED', 'PAID']),
    paymentReference: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid payroll status transition.' });

  try {
    const runRows = await db
      .select()
      .from(payrollRuns)
      .where(and(eq(payrollRuns.id, runId), eq(payrollRuns.schoolId, schoolId)))
      .limit(1);
    if (runRows.length === 0) return res.status(404).json({ error: 'Payroll run not found.' });
    const run = runRows[0];

    if (parsed.data.status === 'APPROVED' && !['OWNER', 'SUPER_ADMIN'].includes(req.effectiveRole || req.currentUser!.role)) {
      return res.status(403).json({ error: 'Only the School Owner can approve payroll runs.' });
    }
    if (parsed.data.status === 'PAID' && run.status !== 'APPROVED') {
      return res.status(400).json({ error: 'Payroll must be approved by the Owner before disbursement.' });
    }

    const [updated] = await db
      .update(payrollRuns)
      .set({
        status: parsed.data.status,
        ...(parsed.data.status === 'APPROVED' ? { approvedByUserId: req.currentUser!.id } : {}),
        ...(parsed.data.status === 'PAID' ? { paidAt: new Date() } : {}),
      })
      .where(eq(payrollRuns.id, run.id))
      .returning();

    if (parsed.data.status === 'PAID') {
      const ref = parsed.data.paymentReference || `BANK-BATCH-${run.periodMonth}`;
      await db
        .update(payslips)
        .set({ paymentStatus: 'PAID', paymentReference: ref })
        .where(eq(payslips.payrollRunId, run.id));

      const slips = await db.select().from(payslips).where(eq(payslips.payrollRunId, run.id));
      const totalErPension = slips.reduce((a, b) => a + b.employerPensionCents, 0);
      const totalEmpPension = slips.reduce((a, b) => a + b.employeePensionCents, 0);

      await postDoubleEntryJournal({
        schoolId,
        entryDate: new Date().toISOString().slice(0, 10),
        description: `Payroll disbursement ${run.periodMonth} (${ref})`,
        sourceModule: 'PAYROLL',
        sourceId: run.id,
        createdByUserId: req.currentUser!.id,
        lines: [
          { accountCode: '5010', debitCents: run.totalGrossCents, creditCents: 0, memo: 'Gross salaries' },
          { accountCode: '5020', debitCents: totalErPension, creditCents: 0, memo: 'Employer pension contribution' },
          { accountCode: '1010', debitCents: 0, creditCents: run.totalNetCents, memo: 'Net salaries paid' },
          { accountCode: '2110', debitCents: 0, creditCents: run.totalTaxCents + totalEmpPension + totalErPension, memo: 'Tax & pension payable' },
        ],
      });

      await db.insert(notifications).values({
        schoolId,
        recipientRole: 'OWNER',
        channel: 'IN_APP',
        eventType: 'PAYROLL_COMPLETE',
        title: `Payroll Settled (${run.periodMonth})`,
        message: `Net salary disbursement of ${(run.totalNetCents / 100).toLocaleString()} ETB completed (${ref}).`,
      });
    }

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: `PAYROLL_${parsed.data.status}`,
      entityType: 'PAYROLL_RUN',
      entityId: run.id,
      details: `Payroll ${run.periodMonth} transitioned to ${parsed.data.status}`,
    });

    res.json({ run: updated });
  } catch (error) {
    console.error('Error updating payroll run:', error);
    res.status(500).json({ error: 'Failed to update payroll status.' });
  }
});

// ========================
// INVENTORY & SUPPLIERS (PHASE 3)
// ========================
router.get('/suppliers', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.schoolId, req.currentUser!.schoolId!))
      .orderBy(suppliers.name);
    res.json({ suppliers: rows });
  } catch (error) {
    console.error('Error fetching suppliers:', error);
    res.status(500).json({ error: 'Failed to load suppliers.' });
  }
});

router.post('/suppliers', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    name: z.string().min(2),
    category: z.string().min(2),
    contactPerson: z.string().min(2),
    phone: z.string().min(5),
    email: z.string().optional(),
    tinNumber: z.string().optional(),
    balanceOwedEtb: z.number().min(0).default(0),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid supplier fields.' });
  try {
    const [created] = await db
      .insert(suppliers)
      .values({
        schoolId: req.currentUser!.schoolId!,
        name: parsed.data.name,
        category: parsed.data.category,
        contactPerson: parsed.data.contactPerson,
        phone: parsed.data.phone,
        email: parsed.data.email || '',
        tinNumber: parsed.data.tinNumber || '',
        balanceOwedCents: Math.round(parsed.data.balanceOwedEtb * 100),
      })
      .returning();
    res.status(201).json({ supplier: created });
  } catch (error) {
    console.error('Error creating supplier:', error);
    res.status(500).json({ error: 'Failed to register supplier.' });
  }
});

router.get('/inventory', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [items, movements, allSuppliers] = await Promise.all([
      db.select().from(inventoryItems).where(eq(inventoryItems.schoolId, schoolId)).orderBy(inventoryItems.itemCode),
      db.select().from(stockMovements).where(eq(stockMovements.schoolId, schoolId)).orderBy(desc(stockMovements.createdAt)).limit(50),
      db.select().from(suppliers).where(eq(suppliers.schoolId, schoolId)),
    ]);
    const supMap = new Map(allSuppliers.map((s) => [s.id, s.name]));
    const itemMap = new Map(items.map((i) => [i.id, i.name]));
    const totalValuationCents = items.reduce((acc, i) => acc + i.quantityAvailable * i.unitCostCents, 0);

    res.json({
      totalValuationCents,
      lowStockCount: items.filter((i) => i.quantityAvailable > 0 && i.quantityAvailable <= i.minStockLevel).length,
      outOfStockCount: items.filter((i) => i.quantityAvailable <= 0).length,
      items: items.map((it) => ({
        ...it,
        totalValueCents: it.quantityAvailable * it.unitCostCents,
        supplierName: it.supplierId ? supMap.get(it.supplierId) || '' : '',
      })),
      movements: movements.map((m) => ({
        ...m,
        itemName: itemMap.get(m.itemId) || '',
      })),
    });
  } catch (error) {
    console.error('Error loading inventory:', error);
    res.status(500).json({ error: 'Failed to load inventory.' });
  }
});

router.post('/inventory', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    name: z.string().min(2),
    category: z.string().min(2),
    description: z.string().optional(),
    quantityAvailable: z.number().int().min(0),
    minStockLevel: z.number().int().min(0).default(10),
    unitCostEtb: z.number().nonnegative(),
    supplierId: z.number().int().positive().nullable().optional(),
    storageLocation: z.string().default('Main Store'),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid inventory item.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  const status = d.quantityAvailable <= 0 ? 'OUT_OF_STOCK' : d.quantityAvailable <= d.minStockLevel ? 'LOW_STOCK' : 'IN_STOCK';
  try {
    const countItems = (await db.select().from(inventoryItems).where(eq(inventoryItems.schoolId, schoolId))).length;
    const itemCode = `INV-${String(countItems + 1).padStart(4, '0')}`;
    const unitCostCents = Math.round(d.unitCostEtb * 100);
    const [created] = await db
      .insert(inventoryItems)
      .values({
        schoolId,
        itemCode,
        name: d.name,
        category: d.category,
        description: d.description || '',
        quantityAvailable: d.quantityAvailable,
        minStockLevel: d.minStockLevel,
        unitCostCents,
        supplierId: d.supplierId ?? null,
        purchaseDate: new Date().toISOString().slice(0, 10),
        storageLocation: d.storageLocation,
        status,
      })
      .returning();

    if (d.quantityAvailable > 0) {
      await db.insert(stockMovements).values({
        schoolId,
        itemId: created.id,
        movementType: 'PURCHASE',
        quantityDelta: d.quantityAvailable,
        unitCostCents,
        referenceNote: 'Initial stock creation',
        recordedByUserId: req.currentUser!.id,
      });
    }
    res.status(201).json({ item: created });
  } catch (error) {
    console.error('Error creating inventory item:', error);
    res.status(500).json({ error: 'Failed to add inventory item.' });
  }
});

router.post('/inventory/:id/movement', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const itemId = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({
    movementType: z.enum(['PURCHASE', 'ISSUED', 'DAMAGED', 'TRANSFER_OUT', 'ADJUSTMENT']),
    quantity: z.number().int().positive(),
    referenceNote: z.string().default(''),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid stock movement.' });

  try {
    const rows = await db
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.schoolId, schoolId)))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: 'Inventory item not found.' });
    const item = rows[0];

    const delta = parsed.data.movementType === 'PURCHASE' ? parsed.data.quantity : -parsed.data.quantity;
    const newQty = item.quantityAvailable + delta;
    if (newQty < 0) return res.status(400).json({ error: 'Insufficient stock quantity for this deduction.' });

    const newStatus = newQty === 0 ? 'OUT_OF_STOCK' : newQty <= item.minStockLevel ? 'LOW_STOCK' : 'IN_STOCK';
    const [updated] = await db
      .update(inventoryItems)
      .set({ quantityAvailable: newQty, status: newStatus })
      .where(eq(inventoryItems.id, item.id))
      .returning();

    await db.insert(stockMovements).values({
      schoolId,
      itemId: item.id,
      movementType: parsed.data.movementType,
      quantityDelta: delta,
      unitCostCents: item.unitCostCents,
      referenceNote: parsed.data.referenceNote,
      recordedByUserId: req.currentUser!.id,
    });

    if (newStatus !== 'IN_STOCK') {
      await db.insert(notifications).values({
        schoolId,
        recipientRole: 'OWNER',
        channel: 'IN_APP',
        eventType: 'LOW_INVENTORY',
        title: `${newStatus === 'OUT_OF_STOCK' ? 'Out of Stock' : 'Low Stock'} Alert: ${item.name}`,
        message: `${item.name} (${item.itemCode}) now has ${newQty} units remaining (min: ${item.minStockLevel}).`,
      });
    }

    res.json({ item: updated });
  } catch (error) {
    console.error('Error recording stock movement:', error);
    res.status(500).json({ error: 'Failed to update stock.' });
  }
});

// ========================
// EXPENSES & ACCOUNTING (PHASE 4)
// ========================
router.get('/expenses', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [allExpenses, allBudgets] = await Promise.all([
      db.select().from(expenses).where(eq(expenses.schoolId, schoolId)).orderBy(desc(expenses.expenseDate)),
      db.select().from(budgets).where(eq(budgets.schoolId, schoolId)),
    ]);
    res.json({ expenses: allExpenses, budgets: allBudgets });
  } catch (error) {
    console.error('Error loading expenses:', error);
    res.status(500).json({ error: 'Failed to load expenses.' });
  }
});

router.post('/expenses', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    category: z.enum(['SALARIES', 'ELECTRICITY', 'WATER', 'INTERNET', 'RENT', 'MAINTENANCE', 'SUPPLIES', 'EQUIPMENT', 'TRANSPORT', 'MARKETING', 'OTHER']),
    vendorName: z.string().min(2),
    description: z.string().min(2),
    amountEtb: z.number().positive(),
    expenseDate: z.string().optional(),
    paymentStatus: z.enum(['PAID', 'PAYABLE']).default('PAID'),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid expense entry.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  const amountCents = Math.round(d.amountEtb * 100);
  const expNum = `EXP-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  const expDate = d.expenseDate || new Date().toISOString().slice(0, 10);

  try {
    const [created] = await db
      .insert(expenses)
      .values({
        schoolId,
        expenseNumber: expNum,
        category: d.category,
        vendorName: d.vendorName,
        description: d.description,
        amountCents,
        expenseDate: expDate,
        paymentStatus: d.paymentStatus,
        approvedByUserId: req.currentUser!.id,
      })
      .returning();

    const expAccount = d.category === 'SUPPLIES' || d.category === 'EQUIPMENT' ? '5040' : ['ELECTRICITY', 'WATER', 'INTERNET', 'RENT', 'MAINTENANCE'].includes(d.category) ? '5030' : '5090';
    const creditAccount = d.paymentStatus === 'PAYABLE' ? '2010' : '1010';

    await postDoubleEntryJournal({
      schoolId,
      entryDate: expDate,
      description: `${expNum}: ${d.description} (${d.vendorName})`,
      sourceModule: 'EXPENSE',
      sourceId: created.id,
      createdByUserId: req.currentUser!.id,
      lines: [
        { accountCode: expAccount, debitCents: amountCents, creditCents: 0, memo: d.category },
        { accountCode: creditAccount, debitCents: 0, creditCents: amountCents, memo: d.vendorName },
      ],
    });

    res.status(201).json({ expense: created });
  } catch (error) {
    console.error('Error recording expense:', error);
    res.status(500).json({ error: 'Failed to record expense.' });
  }
});

router.get('/accounting/statements', requireAuth, requireSchool, requireRoles(['OWNER', 'ACCOUNTANT', 'ADMIN']), async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    await ensureSchoolChartOfAccounts(schoolId);
    const [accounts, entries, lines] = await Promise.all([
      db.select().from(chartOfAccounts).where(eq(chartOfAccounts.schoolId, schoolId)).orderBy(chartOfAccounts.accountCode),
      db.select().from(journalEntries).where(eq(journalEntries.schoolId, schoolId)).orderBy(desc(journalEntries.createdAt)).limit(60),
      db.select().from(journalLines).where(eq(journalLines.schoolId, schoolId)),
    ]);

    const trialBalance = accounts.map((acc) => {
      const accLines = lines.filter((l) => l.accountId === acc.id);
      const totalDebitCents = accLines.reduce((s, l) => s + l.debitCents, 0);
      const totalCreditCents = accLines.reduce((s, l) => s + l.creditCents, 0);
      const netBalanceCents =
        acc.normalBalance === 'DEBIT'
          ? totalDebitCents - totalCreditCents
          : totalCreditCents - totalDebitCents;
      return {
        ...acc,
        totalDebitCents,
        totalCreditCents,
        netBalanceCents,
      };
    });

    const totalRevenueCents = trialBalance
      .filter((a) => a.accountType === 'REVENUE')
      .reduce((s, a) => s + (a.normalBalance === 'CREDIT' ? a.netBalanceCents : -a.netBalanceCents), 0);
    const totalExpenseCents = trialBalance
      .filter((a) => a.accountType === 'EXPENSE')
      .reduce((s, a) => s + a.netBalanceCents, 0);
    const totalAssetsCents = trialBalance
      .filter((a) => a.accountType === 'ASSET')
      .reduce((s, a) => s + a.netBalanceCents, 0);
    const totalLiabilitiesCents = trialBalance
      .filter((a) => a.accountType === 'LIABILITY')
      .reduce((s, a) => s + a.netBalanceCents, 0);

    const accById = new Map(accounts.map((a) => [a.id, a]));
    const journalLedger = entries.map((e) => ({
      ...e,
      lines: lines
        .filter((l) => l.journalEntryId === e.id)
        .map((l) => ({
          ...l,
          accountCode: accById.get(l.accountId)?.accountCode || '',
          accountName: accById.get(l.accountId)?.name || '',
        })),
    }));

    res.json({
      incomeStatement: {
        totalRevenueCents,
        totalExpenseCents,
        netOperatingIncomeCents: totalRevenueCents - totalExpenseCents,
      },
      balanceSheet: {
        totalAssetsCents,
        totalLiabilitiesCents,
        netEquityCents: totalAssetsCents - totalLiabilitiesCents,
      },
      trialBalance,
      journalLedger,
    });
  } catch (error) {
    console.error('Error building accounting statements:', error);
    res.status(500).json({ error: 'Failed to compute double-entry accounting statements.' });
  }
});

// ========================
// ACADEMICS & ATTENDANCE (PHASE 4)
// ========================
router.get('/academics/overview', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [allSubjects, allTimetables, allExams, allResults, allSections, allGrades, allEmployees, allStudents, allAtt] = await Promise.all([
      db.select().from(subjects).where(eq(subjects.schoolId, schoolId)),
      db.select().from(timetables).where(eq(timetables.schoolId, schoolId)),
      db.select().from(examinations).where(eq(examinations.schoolId, schoolId)),
      db.select().from(examResults).where(eq(examResults.schoolId, schoolId)),
      db.select().from(sections).where(eq(sections.schoolId, schoolId)),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)).orderBy(grades.levelOrder),
      db.select().from(employees).where(eq(employees.schoolId, schoolId)),
      db.select().from(students).where(eq(students.schoolId, schoolId)).orderBy(students.studentCode),
      db.select().from(studentAttendance).where(eq(studentAttendance.schoolId, schoolId)),
    ]);

    const subMap = new Map(allSubjects.map((s) => [s.id, s]));
    const secMap = new Map(allSections.map((s) => [s.id, s]));
    const gradeMap = new Map(allGrades.map((g) => [g.id, g.name]));
    const empMap = new Map(allEmployees.map((e) => [e.id, e.fullName]));
    const stMap = new Map(allStudents.map((s) => [s.id, s]));
    const examMap = new Map(allExams.map((e) => [e.id, e.name]));

    const attendanceSummaryByCode: Record<string, { present: number; absent: number; late: number; total: number }> = {};
    for (const att of allAtt) {
      const st = stMap.get(att.studentId);
      if (!st) continue;
      if (!attendanceSummaryByCode[st.studentCode]) {
        attendanceSummaryByCode[st.studentCode] = { present: 0, absent: 0, late: 0, total: 0 };
      }
      const bucket = attendanceSummaryByCode[st.studentCode];
      bucket.total += 1;
      if (att.status === 'PRESENT') bucket.present += 1;
      else if (att.status === 'ABSENT') bucket.absent += 1;
      else if (att.status === 'LATE') bucket.late += 1;
    }

    res.json({
      subjects: allSubjects.map((s) => ({
        ...s,
        gradeName: s.gradeId ? gradeMap.get(s.gradeId) || '' : 'All',
      })),
      grades: allGrades,
      sections: allSections.map((sec) => ({
        ...sec,
        displayName: `${gradeMap.get(sec.gradeId) || ''} - ${sec.name}`.trim(),
      })),
      teachers: allEmployees.filter((e) => e.isTeacher && e.status === 'ACTIVE').map((e) => ({ id: e.id, fullName: e.fullName, department: e.department })),
      students: allStudents.filter((s) => s.status === 'ACTIVE').map((s) => ({
        id: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        gradeId: s.gradeId,
        sectionId: s.sectionId,
        gradeName: gradeMap.get(s.gradeId) || '',
        sectionName: secMap.get(s.sectionId)?.name || '',
      })),
      timetables: allTimetables.map((t) => {
        const sec = secMap.get(t.sectionId);
        return {
          ...t,
          className: sec ? `${gradeMap.get(sec.gradeId) || ''} - ${sec.name}` : '',
          subjectName: subMap.get(t.subjectId)?.name || '',
          teacherName: empMap.get(t.employeeId) || '',
        };
      }),
      examinations: allExams.map((e) => ({
        ...e,
        gradeName: gradeMap.get(e.gradeId) || '',
      })),
      results: allResults.map((r) => {
        const st = stMap.get(r.studentId);
        return {
          ...r,
          studentCode: st?.studentCode || '',
          studentName: st?.fullName || '',
          gradeName: st ? gradeMap.get(st.gradeId) || '' : '',
          sectionName: st ? secMap.get(st.sectionId)?.name || '' : '',
          subjectName: subMap.get(r.subjectId)?.name || '',
          examName: examMap.get(r.examinationId) || '',
        };
      }),
      attendanceSummaryByCode,
    });
  } catch (error) {
    console.error('Error loading academics:', error);
    res.status(500).json({ error: 'Failed to load academic records.' });
  }
});

router.post('/academics/subjects', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    code: z.string().min(2),
    name: z.string().min(2),
    nameAmharic: z.string().optional(),
    gradeId: z.number().int().positive().nullable().optional(),
    weeklyHours: z.number().int().min(1).max(20).default(4),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid subject details.' });

  try {
    const [created] = await db
      .insert(subjects)
      .values({
        schoolId: req.currentUser!.schoolId!,
        code: parsed.data.code.toUpperCase(),
        name: parsed.data.name,
        nameAmharic: parsed.data.nameAmharic || '',
        gradeId: parsed.data.gradeId ?? null,
        weeklyHours: parsed.data.weeklyHours,
      })
      .returning();
    res.status(201).json({ subject: created });
  } catch (error) {
    console.error('Error creating subject:', error);
    res.status(500).json({ error: 'Failed to add subject.' });
  }
});

router.post('/academics/timetables', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    sectionId: z.number().int().positive(),
    subjectId: z.number().int().positive(),
    employeeId: z.number().int().positive(),
    dayOfWeek: z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']),
    startTime: z.string().min(4),
    endTime: z.string().min(4),
    room: z.string().default('Room 101'),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid timetable period.' });

  try {
    const [created] = await db
      .insert(timetables)
      .values({ schoolId: req.currentUser!.schoolId!, ...parsed.data })
      .returning();
    res.status(201).json({ timetable: created });
  } catch (error) {
    console.error('Error creating timetable period:', error);
    res.status(500).json({ error: 'Failed to add timetable slot.' });
  }
});

router.post('/academics/examinations', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    name: z.string().min(2),
    examType: z.enum(['MIDTERM', 'FINAL', 'QUIZ', 'NATIONAL_MOCK']).default('FINAL'),
    gradeId: z.number().int().positive(),
    maxScore: z.number().int().positive().default(100),
    examDate: z.string().min(4),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid examination configuration.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const ay = (await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1))[0];
    if (!ay) return res.status(400).json({ error: 'No active academic year.' });
    const sem = (await db.select().from(semesters).where(eq(semesters.schoolId, schoolId)).limit(1))[0];
    const [created] = await db
      .insert(examinations)
      .values({
        schoolId,
        academicYearId: ay.id,
        semesterId: sem?.id ?? null,
        gradeId: parsed.data.gradeId,
        name: parsed.data.name,
        examType: parsed.data.examType,
        maxScore: parsed.data.maxScore,
        examDate: parsed.data.examDate,
      })
      .returning();
    res.status(201).json({ examination: created });
  } catch (error) {
    console.error('Error creating exam:', error);
    res.status(500).json({ error: 'Failed to create examination.' });
  }
});

router.post('/academics/results', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    examinationId: z.number().int().positive(),
    studentId: z.number().int().positive(),
    subjectId: z.number().int().positive(),
    score: z.number().min(0).max(100),
    remarks: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid grade entry.' });

  const d = parsed.data;
  const letterGrade =
    d.score >= 90 ? 'A+' : d.score >= 85 ? 'A' : d.score >= 80 ? 'B+' : d.score >= 75 ? 'B' : d.score >= 65 ? 'C' : d.score >= 50 ? 'D' : 'F';

  try {
    const [saved] = await db
      .insert(examResults)
      .values({
        schoolId: req.currentUser!.schoolId!,
        examinationId: d.examinationId,
        studentId: d.studentId,
        subjectId: d.subjectId,
        score: d.score,
        maxScore: 100,
        letterGrade,
        remarks: d.remarks || '',
        enteredByUserId: req.currentUser!.id,
      })
      .onConflictDoUpdate({
        target: [examResults.examinationId, examResults.studentId, examResults.subjectId],
        set: { score: d.score, letterGrade, remarks: d.remarks || '', enteredByUserId: req.currentUser!.id },
      })
      .returning();
    res.status(201).json({ result: saved });
  } catch (error) {
    console.error('Error saving exam score:', error);
    res.status(500).json({ error: 'Failed to record exam grade.' });
  }
});

router.get('/student-attendance', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
  try {
    const [allSt, attRows, allGrades, allSections] = await Promise.all([
      db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.status, 'ACTIVE'))).orderBy(students.studentCode),
      db.select().from(studentAttendance).where(and(eq(studentAttendance.schoolId, schoolId), eq(studentAttendance.attendanceDate, date))),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
      db.select().from(sections).where(eq(sections.schoolId, schoolId)),
    ]);
    const attMap = new Map(attRows.map((a) => [a.studentId, a]));
    const gradeMap = new Map(allGrades.map((g) => [g.id, g.name]));
    const secMap = new Map(allSections.map((s) => [s.id, s.name]));

    res.json({
      date,
      records: allSt.map((st) => ({
        studentId: st.id,
        studentCode: st.studentCode,
        fullName: st.fullName,
        className: `${gradeMap.get(st.gradeId) || ''} - ${secMap.get(st.sectionId) || ''}`,
        sectionId: st.sectionId,
        status: attMap.get(st.id)?.status || 'UNMARKED',
        notes: attMap.get(st.id)?.notes || '',
      })),
    });
  } catch (error) {
    console.error('Error loading student attendance:', error);
    res.status(500).json({ error: 'Failed to load student attendance.' });
  }
});

router.post('/student-attendance', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    studentId: z.number().int().positive(),
    sectionId: z.number().int().positive(),
    attendanceDate: z.string(),
    status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
    notes: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid attendance payload.' });
  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  try {
    const [saved] = await db
      .insert(studentAttendance)
      .values({
        schoolId,
        studentId: d.studentId,
        sectionId: d.sectionId,
        attendanceDate: d.attendanceDate,
        status: d.status,
        notes: d.notes || '',
        recordedByUserId: req.currentUser!.id,
      })
      .onConflictDoUpdate({
        target: [studentAttendance.schoolId, studentAttendance.studentId, studentAttendance.attendanceDate],
        set: { status: d.status, notes: d.notes || '', recordedByUserId: req.currentUser!.id },
      })
      .returning();

    if (d.status === 'ABSENT') {
      await db.insert(notifications).values({
        schoolId,
        recipientRole: 'PARENT',
        channel: 'SMS',
        eventType: 'STUDENT_ABSENCE',
        title: `Student Absence Alert (${d.attendanceDate})`,
        message: `Student #${d.studentId} was marked ABSENT on ${d.attendanceDate}.`,
      });
    }
    res.json({ record: saved });
  } catch (error) {
    console.error('Error recording student attendance:', error);
    res.status(500).json({ error: 'Failed to save student attendance.' });
  }
});

// ========================
// NOTIFICATIONS (PHASE 5)
// ========================
router.get('/notifications', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [items, prefs] = await Promise.all([
      db.select().from(notifications).where(eq(notifications.schoolId, schoolId)).orderBy(desc(notifications.createdAt)).limit(50),
      db.select().from(notificationPreferences).where(eq(notificationPreferences.schoolId, schoolId)),
    ]);
    res.json({ notifications: items, preferences: prefs });
  } catch (error) {
    console.error('Error loading notifications:', error);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.post('/notifications', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT', 'HR_MANAGER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    recipientRole: z.string().default('ALL'),
    channel: z.enum(['IN_APP', 'EMAIL', 'SMS']).default('IN_APP'),
    eventType: z.string().default('ANNOUNCEMENT'),
    title: z.string().min(2),
    message: z.string().min(3),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid notification message.' });
  try {
    const [created] = await db
      .insert(notifications)
      .values({ schoolId: req.currentUser!.schoolId!, ...parsed.data })
      .returning();
    res.status(201).json({ notification: created });
  } catch (error) {
    console.error('Error sending notification:', error);
    res.status(500).json({ error: 'Failed to send notification.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.schoolId, req.currentUser!.schoolId!)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Error marking notification read:', error);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

export default router;
