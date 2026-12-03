import { Router } from 'express';
import { eq, and, desc } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  admissions,
  students,
  parents,
  studentParents,
  grades,
  sections,
  academicYears,
  feeStructures,
  invoices,
  invoiceItems,
  libraryBooks,
  libraryLoans,
  transportRoutes,
  transportAssignments,
  clinicVisits,
  behaviorRecords,
  homeworkAssignments,
  homeworkSubmissions,
  schoolEvents,
  subjects,
  employees,
  suppliers,
  purchaseOrders,
  purchaseOrderItems,
  inventoryItems,
  stockMovements,
  expenses,
  notifications,
} from '../db/schema.ts';
import type { AuthRequest } from '../middleware/auth.ts';
import {
  requireAuth,
  requireRoles,
  requireSchool,
  recordAuditLog,
} from '../middleware/auth.ts';
import { postDoubleEntryJournal } from '../lib/accounting.ts';

const router = Router();

// ========================
// ADMISSIONS PIPELINE
// ========================
router.get('/admissions', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'SUPER_ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [apps, allGrades] = await Promise.all([
      db.select().from(admissions).where(eq(admissions.schoolId, schoolId)).orderBy(desc(admissions.createdAt)),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
    ]);
    const gradeMap = new Map(allGrades.map((g) => [g.id, g.name]));
    res.json({
      admissions: apps.map((a) => ({
        ...a,
        appliedGradeName: gradeMap.get(a.appliedGradeId) || '',
      })),
    });
  } catch (error) {
    console.error('Error loading admissions:', error);
    res.status(500).json({ error: 'Failed to load admissions pipeline.' });
  }
});

router.post('/admissions', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    applicantName: z.string().min(2),
    applicantNameAmharic: z.string().optional(),
    dateOfBirth: z.string().min(4),
    gender: z.enum(['MALE', 'FEMALE']),
    appliedGradeId: z.number().int().positive(),
    previousSchool: z.string().optional(),
    guardianName: z.string().min(2),
    guardianPhone: z.string().min(5),
    guardianEmail: z.string().optional(),
    interviewDate: z.string().optional(),
    notes: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid application data.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  try {
    const ay = (await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1))[0];
    const existing = await db.select().from(admissions).where(eq(admissions.schoolId, schoolId));
    const appNum = `APP-${new Date().getFullYear()}-${String(existing.length + 1).padStart(3, '0')}`;

    const [created] = await db
      .insert(admissions)
      .values({
        schoolId,
        academicYearId: ay?.id ?? null,
        applicationNumber: appNum,
        applicantName: d.applicantName.trim(),
        applicantNameAmharic: d.applicantNameAmharic || '',
        dateOfBirth: d.dateOfBirth,
        gender: d.gender,
        appliedGradeId: d.appliedGradeId,
        previousSchool: d.previousSchool || '',
        guardianName: d.guardianName,
        guardianPhone: d.guardianPhone,
        guardianEmail: d.guardianEmail || '',
        interviewDate: d.interviewDate || '',
        notes: d.notes || '',
        status: d.interviewDate ? 'TEST_SCHEDULED' : 'INQUIRY',
      })
      .returning();

    res.status(201).json({ admission: created });
  } catch (error) {
    console.error('Error creating admission:', error);
    res.status(500).json({ error: 'Failed to create admission application.' });
  }
});

router.patch('/admissions/:id', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({
    status: z.enum(['INQUIRY', 'TEST_SCHEDULED', 'ACCEPTED', 'WAITLISTED', 'REJECTED']).optional(),
    entranceScore: z.number().min(0).max(100).nullable().optional(),
    documentsVerified: z.boolean().optional(),
    interviewDate: z.string().optional(),
    notes: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid admission update.' });

  try {
    const [updated] = await db
      .update(admissions)
      .set(parsed.data)
      .where(and(eq(admissions.id, id), eq(admissions.schoolId, schoolId)))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Application not found.' });
    res.json({ admission: updated });
  } catch (error) {
    console.error('Error updating admission:', error);
    res.status(500).json({ error: 'Failed to update admission.' });
  }
});

router.post('/admissions/:id/enroll', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({
    sectionId: z.number().int().positive(),
    scholarshipPercent: z.number().int().min(0).max(100).default(0),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Target classroom section required.' });

  try {
    const appRows = await db
      .select()
      .from(admissions)
      .where(and(eq(admissions.id, id), eq(admissions.schoolId, schoolId)))
      .limit(1);
    if (appRows.length === 0) return res.status(404).json({ error: 'Application not found.' });
    const app = appRows[0];
    if (app.status === 'ENROLLED') return res.status(400).json({ error: 'Applicant is already enrolled.' });

    const secRows = await db
      .select()
      .from(sections)
      .where(and(eq(sections.id, parsed.data.sectionId), eq(sections.schoolId, schoolId)))
      .limit(1);
    if (secRows.length === 0) return res.status(404).json({ error: 'Target classroom section not found.' });
    const sec = secRows[0];

    const ay = (await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1))[0];
    if (!ay) return res.status(400).json({ error: 'No active academic year found.' });

    const existingStudents = await db.select().from(students).where(eq(students.schoolId, schoolId));
    const studentCode = `STU-${new Date().getFullYear()}-${String(existingStudents.length + 1).padStart(3, '0')}`;

    const [createdStudent] = await db
      .insert(students)
      .values({
        schoolId,
        branchId: sec.branchId,
        academicYearId: ay.id,
        studentCode,
        fullName: app.applicantName,
        fullNameAmharic: app.applicantNameAmharic || '',
        dateOfBirth: app.dateOfBirth,
        gender: app.gender,
        gradeId: sec.gradeId,
        sectionId: sec.id,
        enrollmentDate: new Date().toISOString().slice(0, 10),
        status: 'ACTIVE',
        medicalNotes: 'None',
        emergencyContactName: app.guardianName,
        emergencyContactPhone: app.guardianPhone,
        scholarshipPercent: parsed.data.scholarshipPercent,
      })
      .returning();

    const [newParent] = await db
      .insert(parents)
      .values({
        schoolId,
        fullName: app.guardianName,
        phone: app.guardianPhone,
        email: app.guardianEmail || '',
        relationshipType: 'GUARDIAN',
      })
      .returning();

    await db.insert(studentParents).values({
      schoolId,
      studentId: createdStudent.id,
      parentId: newParent.id,
      isPrimary: true,
      relationship: 'GUARDIAN',
    });

    const mandatoryFees = (await db.select().from(feeStructures).where(and(eq(feeStructures.schoolId, schoolId), eq(feeStructures.isMandatory, true))))
      .filter((f) => f.gradeId === null || f.gradeId === sec.gradeId);

    if (mandatoryFees.length > 0) {
      const subtotalCents = mandatoryFees.reduce((s, f) => s + f.amountCents, 0);
      const discountCents = Math.round((subtotalCents * parsed.data.scholarshipPercent) / 100);
      const totalCents = subtotalCents - discountCents;
      const invNum = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const [inv] = await db
        .insert(invoices)
        .values({
          schoolId,
          branchId: sec.branchId,
          academicYearId: ay.id,
          studentId: createdStudent.id,
          invoiceNumber: invNum,
          title: `${ay.name} Admission Enrollment Invoice`,
          issueDate: new Date().toISOString().slice(0, 10),
          dueDate: '2026-12-30',
          subtotalCents,
          discountCents,
          totalCents,
          paidCents: 0,
          balanceCents: totalCents,
          status: totalCents === 0 ? 'WAIVED' : 'UNPAID',
        })
        .returning();

      await db.insert(invoiceItems).values(
        mandatoryFees.map((f) => ({
          schoolId,
          invoiceId: inv.id,
          feeStructureId: f.id,
          description: f.name,
          category: f.category,
          amountCents: f.amountCents,
        }))
      );

      if (totalCents > 0) {
        await postDoubleEntryJournal({
          schoolId,
          entryDate: new Date().toISOString().slice(0, 10),
          description: `Admission enrollment invoice ${invNum} (${createdStudent.studentCode})`,
          sourceModule: 'INVOICE',
          sourceId: inv.id,
          createdByUserId: req.currentUser!.id,
          lines: [
            { accountCode: '1100', debitCents: totalCents, creditCents: 0, memo: createdStudent.studentCode },
            { accountCode: '4010', debitCents: 0, creditCents: totalCents, memo: 'Admission fee accrual' },
          ],
        });
      }
    }

    const [updatedApp] = await db
      .update(admissions)
      .set({ status: 'ENROLLED', enrolledStudentId: createdStudent.id })
      .where(eq(admissions.id, app.id))
      .returning();

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: 'CONVERT_ADMISSION_ENROLL',
      entityType: 'ADMISSION',
      entityId: app.id,
      details: `Converted ${app.applicationNumber} to enrolled student ${createdStudent.studentCode}`,
    });

    res.json({ admission: updatedApp, student: createdStudent });
  } catch (error) {
    console.error('Error enrolling applicant:', error);
    res.status(500).json({ error: 'Failed to enroll applicant.' });
  }
});

// ========================
// LIBRARY MANAGEMENT
// ========================
router.get('/library', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [books, loans, allStudents] = await Promise.all([
      db.select().from(libraryBooks).where(eq(libraryBooks.schoolId, schoolId)).orderBy(libraryBooks.accessionCode),
      db.select().from(libraryLoans).where(eq(libraryLoans.schoolId, schoolId)).orderBy(desc(libraryLoans.createdAt)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
    ]);
    const bookMap = new Map(books.map((b) => [b.id, b]));
    const stMap = new Map(allStudents.map((s) => [s.id, s]));
    const today = new Date().toISOString().slice(0, 10);

    res.json({
      summary: {
        totalTitles: books.length,
        totalCopies: books.reduce((a, b) => a + b.totalCopies, 0),
        availableCopies: books.reduce((a, b) => a + b.availableCopies, 0),
        activeLoans: loans.filter((l) => l.status !== 'RETURNED').length,
        overdueLoans: loans.filter((l) => l.status !== 'RETURNED' && l.dueDate < today).length,
      },
      books,
      loans: loans.map((l) => ({
        ...l,
        bookTitle: bookMap.get(l.bookId)?.title || '',
        accessionCode: bookMap.get(l.bookId)?.accessionCode || '',
        studentCode: stMap.get(l.studentId)?.studentCode || '',
        studentName: stMap.get(l.studentId)?.fullName || '',
        isOverdue: l.status !== 'RETURNED' && l.dueDate < today,
      })),
    });
  } catch (error) {
    console.error('Error loading library:', error);
    res.status(500).json({ error: 'Failed to load library catalog.' });
  }
});

router.post('/library/books', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    isbn: z.string().optional(),
    title: z.string().min(2),
    author: z.string().min(2),
    category: z.string().default('TEXTBOOK'),
    shelfLocation: z.string().default('Shelf A1'),
    totalCopies: z.number().int().min(1),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid book details.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const existing = await db.select().from(libraryBooks).where(eq(libraryBooks.schoolId, schoolId));
    const accessionCode = `LIB-${String(existing.length + 1).padStart(4, '0')}`;
    const [created] = await db
      .insert(libraryBooks)
      .values({
        schoolId,
        isbn: parsed.data.isbn || '',
        accessionCode,
        title: parsed.data.title,
        author: parsed.data.author,
        category: parsed.data.category,
        shelfLocation: parsed.data.shelfLocation,
        totalCopies: parsed.data.totalCopies,
        availableCopies: parsed.data.totalCopies,
      })
      .returning();
    res.status(201).json({ book: created });
  } catch (error) {
    console.error('Error adding library book:', error);
    res.status(500).json({ error: 'Failed to add book to catalog.' });
  }
});

router.post('/library/loans', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    bookId: z.number().int().positive(),
    studentId: z.number().int().positive(),
    dueDate: z.string().min(4),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Book, student, and due date required.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const bookRows = await db
      .select()
      .from(libraryBooks)
      .where(and(eq(libraryBooks.id, parsed.data.bookId), eq(libraryBooks.schoolId, schoolId)))
      .limit(1);
    if (bookRows.length === 0) return res.status(404).json({ error: 'Book not found.' });
    const book = bookRows[0];
    if (book.availableCopies <= 0) return res.status(400).json({ error: 'No copies currently available for issue.' });

    const [loan] = await db.transaction(async (tx) => {
      await tx
        .update(libraryBooks)
        .set({ availableCopies: book.availableCopies - 1 })
        .where(eq(libraryBooks.id, book.id));
      return tx
        .insert(libraryLoans)
        .values({
          schoolId,
          bookId: book.id,
          studentId: parsed.data.studentId,
          issuedDate: new Date().toISOString().slice(0, 10),
          dueDate: parsed.data.dueDate,
          status: 'ISSUED',
          issuedByUserId: req.currentUser!.id,
        })
        .returning();
    });

    res.status(201).json({ loan });
  } catch (error) {
    console.error('Error issuing book:', error);
    res.status(500).json({ error: 'Failed to issue library book.' });
  }
});

router.post('/library/loans/:id/return', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const billFineToInvoice = Boolean((req.body as { billFineToInvoice?: boolean })?.billFineToInvoice);

  try {
    const loanRows = await db
      .select()
      .from(libraryLoans)
      .where(and(eq(libraryLoans.id, id), eq(libraryLoans.schoolId, schoolId)))
      .limit(1);
    if (loanRows.length === 0) return res.status(404).json({ error: 'Loan record not found.' });
    const loan = loanRows[0];
    if (loan.status === 'RETURNED') return res.status(400).json({ error: 'Book has already been returned.' });

    const todayStr = new Date().toISOString().slice(0, 10);
    const msDiff = new Date(todayStr).getTime() - new Date(loan.dueDate).getTime();
    const overdueDays = msDiff > 0 ? Math.ceil(msDiff / (1000 * 60 * 60 * 24)) : 0;
    const fineCents = overdueDays * 1000; // 10 ETB per overdue day

    const bookRows = await db.select().from(libraryBooks).where(eq(libraryBooks.id, loan.bookId)).limit(1);
    const book = bookRows[0];

    const [updatedLoan] = await db.transaction(async (tx) => {
      if (book) {
        await tx
          .update(libraryBooks)
          .set({ availableCopies: Math.min(book.totalCopies, book.availableCopies + 1) })
          .where(eq(libraryBooks.id, book.id));
      }
      return tx
        .update(libraryLoans)
        .set({ status: 'RETURNED', returnedDate: todayStr, fineCents })
        .where(eq(libraryLoans.id, loan.id))
        .returning();
    });

    if (billFineToInvoice && fineCents > 0) {
      const stRows = await db.select().from(students).where(eq(students.id, loan.studentId)).limit(1);
      const st = stRows[0];
      if (st) {
        const invNum = `INV-LIB-${String(Date.now()).slice(-6)}`;
        const [inv] = await db
          .insert(invoices)
          .values({
            schoolId,
            branchId: st.branchId,
            academicYearId: st.academicYearId,
            studentId: st.id,
            invoiceNumber: invNum,
            title: `Library Overdue Fine (${book?.title || 'Book'})`,
            issueDate: todayStr,
            dueDate: todayStr,
            subtotalCents: fineCents,
            discountCents: 0,
            totalCents: fineCents,
            paidCents: 0,
            balanceCents: fineCents,
            status: 'UNPAID',
          })
          .returning();
        await db.insert(invoiceItems).values({
          schoolId,
          invoiceId: inv.id,
          description: `Library overdue fine (${overdueDays} days)`,
          category: 'LIBRARY',
          amountCents: fineCents,
        });
      }
    }

    res.json({ loan: updatedLoan, overdueDays, fineCents });
  } catch (error) {
    console.error('Error returning book:', error);
    res.status(500).json({ error: 'Failed to return book.' });
  }
});

// ========================
// TRANSPORT & FLEET
// ========================
router.get('/transport', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [routes, assignments, allStudents, allGrades] = await Promise.all([
      db.select().from(transportRoutes).where(eq(transportRoutes.schoolId, schoolId)).orderBy(transportRoutes.routeCode),
      db.select().from(transportAssignments).where(eq(transportAssignments.schoolId, schoolId)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
    ]);
    const stMap = new Map(allStudents.map((s) => [s.id, s]));
    const gradeMap = new Map(allGrades.map((g) => [g.id, g.name]));
    const routeMap = new Map(routes.map((r) => [r.id, r]));

    res.json({
      routes: routes.map((r) => {
        const enrolledCount = assignments.filter((a) => a.routeId === r.id && a.status === 'ACTIVE').length;
        return {
          ...r,
          enrolledCount,
          availableSeats: Math.max(0, r.capacity - enrolledCount),
        };
      }),
      assignments: assignments.map((a) => {
        const st = stMap.get(a.studentId);
        const rt = routeMap.get(a.routeId);
        return {
          ...a,
          studentCode: st?.studentCode || '',
          studentName: st?.fullName || '',
          gradeName: st ? gradeMap.get(st.gradeId) || '' : '',
          routeCode: rt?.routeCode || '',
          routeName: rt?.routeName || '',
          vehiclePlate: rt?.vehiclePlate || '',
          monthlyFeeCents: rt?.monthlyFeeCents || 0,
        };
      }),
    });
  } catch (error) {
    console.error('Error loading transport:', error);
    res.status(500).json({ error: 'Failed to load transport routes.' });
  }
});

router.post('/transport/routes', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    routeName: z.string().min(2),
    vehiclePlate: z.string().min(3),
    driverName: z.string().min(2),
    driverPhone: z.string().min(5),
    stopsSummary: z.string().min(2),
    capacity: z.number().int().min(5).default(32),
    monthlyFeeEtb: z.number().nonnegative().default(1800),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid transport route data.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const existing = await db.select().from(transportRoutes).where(eq(transportRoutes.schoolId, schoolId));
    const routeCode = `BUS-${String(existing.length + 1).padStart(2, '0')}`;
    const [created] = await db
      .insert(transportRoutes)
      .values({
        schoolId,
        routeCode,
        routeName: parsed.data.routeName,
        vehiclePlate: parsed.data.vehiclePlate.toUpperCase(),
        driverName: parsed.data.driverName,
        driverPhone: parsed.data.driverPhone,
        stopsSummary: parsed.data.stopsSummary,
        capacity: parsed.data.capacity,
        monthlyFeeCents: Math.round(parsed.data.monthlyFeeEtb * 100),
      })
      .returning();
    res.status(201).json({ route: created });
  } catch (error) {
    console.error('Error creating transport route:', error);
    res.status(500).json({ error: 'Failed to create bus route.' });
  }
});

router.post('/transport/assignments', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    routeId: z.number().int().positive(),
    studentId: z.number().int().positive(),
    pickupStop: z.string().min(2),
    tripType: z.enum(['ROUND_TRIP', 'MORNING_ONLY', 'AFTERNOON_ONLY']).default('ROUND_TRIP'),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid transport assignment.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const [saved] = await db
      .insert(transportAssignments)
      .values({
        schoolId,
        routeId: parsed.data.routeId,
        studentId: parsed.data.studentId,
        pickupStop: parsed.data.pickupStop,
        tripType: parsed.data.tripType,
        status: 'ACTIVE',
      })
      .onConflictDoUpdate({
        target: [transportAssignments.schoolId, transportAssignments.studentId],
        set: {
          routeId: parsed.data.routeId,
          pickupStop: parsed.data.pickupStop,
          tripType: parsed.data.tripType,
          status: 'ACTIVE',
        },
      })
      .returning();
    res.status(201).json({ assignment: saved });
  } catch (error) {
    console.error('Error assigning student transport:', error);
    res.status(500).json({ error: 'Failed to assign transport route.' });
  }
});

router.delete('/transport/assignments/:id', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  try {
    await db
      .delete(transportAssignments)
      .where(and(eq(transportAssignments.id, id), eq(transportAssignments.schoolId, req.currentUser!.schoolId!)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Error removing transport assignment:', error);
    res.status(500).json({ error: 'Failed to remove transport assignment.' });
  }
});

// ========================
// STUDENT CLINIC & BEHAVIOR / DISCIPLINE
// ========================
router.get('/student-care', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const role = req.effectiveRole || req.currentUser!.role;
  try {
    const [visits, records, allStudents, spLinks] = await Promise.all([
      db.select().from(clinicVisits).where(eq(clinicVisits.schoolId, schoolId)).orderBy(desc(clinicVisits.visitDate), desc(clinicVisits.id)),
      db.select().from(behaviorRecords).where(eq(behaviorRecords.schoolId, schoolId)).orderBy(desc(behaviorRecords.recordDate), desc(behaviorRecords.id)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
      db.select().from(studentParents).where(eq(studentParents.schoolId, schoolId)),
    ]);
    const stMap = new Map(allStudents.map((s) => [s.id, s]));

    let allowedStudentIds: Set<number> | null = null;
    if (role === 'PARENT' && req.currentUser!.linkedEntityId) {
      allowedStudentIds = new Set(
        spLinks.filter((l) => l.parentId === req.currentUser!.linkedEntityId).map((l) => l.studentId)
      );
    }

    const filteredVisits = allowedStudentIds ? visits.filter((v) => allowedStudentIds!.has(v.studentId)) : visits;
    const filteredRecords = allowedStudentIds ? records.filter((r) => allowedStudentIds!.has(r.studentId)) : records;

    res.json({
      clinicVisits: filteredVisits.map((v) => ({
        ...v,
        studentCode: stMap.get(v.studentId)?.studentCode || '',
        studentName: stMap.get(v.studentId)?.fullName || '',
      })),
      behaviorRecords: filteredRecords.map((r) => ({
        ...r,
        studentCode: stMap.get(r.studentId)?.studentCode || '',
        studentName: stMap.get(r.studentId)?.fullName || '',
      })),
    });
  } catch (error) {
    console.error('Error loading student care records:', error);
    res.status(500).json({ error: 'Failed to load health and behavior logs.' });
  }
});

router.post('/clinic-visits', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    studentId: z.number().int().positive(),
    visitDate: z.string().optional(),
    symptoms: z.string().min(2),
    temperatureC: z.string().default('36.8'),
    treatmentGiven: z.string().min(2),
    disposition: z.enum(['RETURNED_TO_CLASS', 'RESTING_IN_CLINIC', 'SENT_HOME', 'REFERRED']).default('RETURNED_TO_CLASS'),
    parentNotified: z.boolean().default(false),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid clinic visit record.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  try {
    const [created] = await db
      .insert(clinicVisits)
      .values({
        schoolId,
        studentId: d.studentId,
        visitDate: d.visitDate || new Date().toISOString().slice(0, 10),
        symptoms: d.symptoms,
        temperatureC: d.temperatureC,
        treatmentGiven: d.treatmentGiven,
        disposition: d.disposition,
        parentNotified: d.parentNotified,
        recordedByUserId: req.currentUser!.id,
      })
      .returning();

    if (d.parentNotified || d.disposition === 'SENT_HOME' || d.disposition === 'REFERRED') {
      const st = (await db.select().from(students).where(eq(students.id, d.studentId)).limit(1))[0];
      await db.insert(notifications).values({
        schoolId,
        recipientRole: 'PARENT',
        channel: 'SMS',
        eventType: 'CLINIC_ALERT',
        title: `School Clinic Notice (${st?.studentCode || d.studentId})`,
        message: `${st?.fullName || 'Student'} visited the school infirmary (${d.symptoms}). Disposition: ${d.disposition.replace(/_/g, ' ')}.`,
      });
    }
    res.status(201).json({ visit: created });
  } catch (error) {
    console.error('Error recording clinic visit:', error);
    res.status(500).json({ error: 'Failed to save clinic visit.' });
  }
});

router.post('/behavior-records', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    studentId: z.number().int().positive(),
    recordDate: z.string().optional(),
    recordType: z.enum(['MERIT', 'WARNING', 'DETENTION', 'PARENT_CONFERENCE']),
    category: z.string().default('CONDUCT'),
    points: z.number().int().default(0),
    description: z.string().min(2),
    actionTaken: z.string().default(''),
    parentNotified: z.boolean().default(false),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid behavior record.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  try {
    const [created] = await db
      .insert(behaviorRecords)
      .values({
        schoolId,
        studentId: d.studentId,
        recordDate: d.recordDate || new Date().toISOString().slice(0, 10),
        recordType: d.recordType,
        category: d.category,
        points: d.points,
        description: d.description,
        actionTaken: d.actionTaken,
        parentNotified: d.parentNotified,
        recordedByUserId: req.currentUser!.id,
      })
      .returning();

    if (d.parentNotified) {
      const st = (await db.select().from(students).where(eq(students.id, d.studentId)).limit(1))[0];
      await db.insert(notifications).values({
        schoolId,
        recipientRole: 'PARENT',
        channel: 'IN_APP',
        eventType: 'BEHAVIOR_NOTICE',
        title: `${d.recordType === 'MERIT' ? 'Student Commendation' : 'Student Conduct Notice'} (${st?.studentCode || ''})`,
        message: `${st?.fullName || 'Student'}: ${d.description}`,
      });
    }
    res.status(201).json({ record: created });
  } catch (error) {
    console.error('Error saving behavior record:', error);
    res.status(500).json({ error: 'Failed to save behavior record.' });
  }
});

// ========================
// HOMEWORK / LMS & SCHOOL CALENDAR
// ========================
router.get('/homework', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [assignments, subs, allSections, allGrades, allSubjects, allEmployees, allStudents] = await Promise.all([
      db.select().from(homeworkAssignments).where(eq(homeworkAssignments.schoolId, schoolId)).orderBy(desc(homeworkAssignments.dueDate)),
      db.select().from(homeworkSubmissions).where(eq(homeworkSubmissions.schoolId, schoolId)),
      db.select().from(sections).where(eq(sections.schoolId, schoolId)),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
      db.select().from(subjects).where(eq(subjects.schoolId, schoolId)),
      db.select().from(employees).where(eq(employees.schoolId, schoolId)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
    ]);
    const secMap = new Map(allSections.map((s) => [s.id, s]));
    const gradeMap = new Map(allGrades.map((g) => [g.id, g.name]));
    const subMap = new Map(allSubjects.map((s) => [s.id, s.name]));
    const empMap = new Map(allEmployees.map((e) => [e.id, e.fullName]));
    const stMap = new Map(allStudents.map((s) => [s.id, s]));

    res.json({
      assignments: assignments.map((a) => {
        const sec = secMap.get(a.sectionId);
        const aSubs = subs.filter((s) => s.assignmentId === a.id);
        return {
          ...a,
          className: sec ? `${gradeMap.get(sec.gradeId) || ''} - ${sec.name}` : '',
          subjectName: subMap.get(a.subjectId) || '',
          teacherName: a.teacherEmployeeId ? empMap.get(a.teacherEmployeeId) || '' : '',
          totalStudents: aSubs.length,
          submittedCount: aSubs.filter((s) => s.status === 'SUBMITTED' || s.status === 'GRADED').length,
          gradedCount: aSubs.filter((s) => s.status === 'GRADED').length,
          submissions: aSubs.map((s) => ({
            ...s,
            studentCode: stMap.get(s.studentId)?.studentCode || '',
            studentName: stMap.get(s.studentId)?.fullName || '',
          })),
        };
      }),
    });
  } catch (error) {
    console.error('Error loading homework:', error);
    res.status(500).json({ error: 'Failed to load homework assignments.' });
  }
});

router.post('/homework', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    sectionId: z.number().int().positive(),
    subjectId: z.number().int().positive(),
    teacherEmployeeId: z.number().int().positive().nullable().optional(),
    title: z.string().min(2),
    instructions: z.string().default(''),
    dueDate: z.string().min(4),
    maxPoints: z.number().int().positive().default(20),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid homework payload.' });

  const schoolId = req.currentUser!.schoolId!;
  const d = parsed.data;
  try {
    const [created] = await db
      .insert(homeworkAssignments)
      .values({
        schoolId,
        sectionId: d.sectionId,
        subjectId: d.subjectId,
        teacherEmployeeId: d.teacherEmployeeId ?? null,
        title: d.title,
        instructions: d.instructions,
        dueDate: d.dueDate,
        maxPoints: d.maxPoints,
      })
      .returning();

    const sectionStudents = await db
      .select()
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.sectionId, d.sectionId), eq(students.status, 'ACTIVE')));

    if (sectionStudents.length > 0) {
      await db.insert(homeworkSubmissions).values(
        sectionStudents.map((st) => ({
          schoolId,
          assignmentId: created.id,
          studentId: st.id,
          status: 'PENDING',
        }))
      );
    }

    res.status(201).json({ assignment: created });
  } catch (error) {
    console.error('Error creating homework:', error);
    res.status(500).json({ error: 'Failed to post homework assignment.' });
  }
});

router.patch('/homework/submissions/:id', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER', 'STUDENT']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({
    status: z.enum(['PENDING', 'SUBMITTED', 'GRADED', 'LATE']).optional(),
    score: z.number().min(0).max(500).nullable().optional(),
    feedback: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid submission update.' });

  try {
    const [updated] = await db
      .update(homeworkSubmissions)
      .set({
        ...parsed.data,
        ...(parsed.data.status === 'SUBMITTED' ? { submittedAt: new Date() } : {}),
      })
      .where(and(eq(homeworkSubmissions.id, id), eq(homeworkSubmissions.schoolId, req.currentUser!.schoolId!)))
      .returning();
    res.json({ submission: updated });
  } catch (error) {
    console.error('Error updating submission:', error);
    res.status(500).json({ error: 'Failed to update homework submission.' });
  }
});

router.get('/events', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(schoolEvents)
      .where(eq(schoolEvents.schoolId, req.currentUser!.schoolId!))
      .orderBy(schoolEvents.eventDate);
    res.json({ events: rows });
  } catch (error) {
    console.error('Error loading events:', error);
    res.status(500).json({ error: 'Failed to load academic calendar.' });
  }
});

router.post('/events', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'TEACHER']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    title: z.string().min(2),
    category: z.enum(['ACADEMIC', 'EXAM', 'HOLIDAY', 'MEETING', 'FINANCE']).default('ACADEMIC'),
    eventDate: z.string().min(4),
    endDate: z.string().optional(),
    location: z.string().default('Main Campus'),
    audience: z.enum(['ALL', 'PARENTS', 'TEACHERS', 'STUDENTS']).default('ALL'),
    description: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid calendar event.' });

  try {
    const [created] = await db
      .insert(schoolEvents)
      .values({
        schoolId: req.currentUser!.schoolId!,
        title: parsed.data.title,
        category: parsed.data.category,
        eventDate: parsed.data.eventDate,
        endDate: parsed.data.endDate || '',
        location: parsed.data.location,
        audience: parsed.data.audience,
        description: parsed.data.description || '',
      })
      .returning();
    res.status(201).json({ event: created });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({ error: 'Failed to save calendar event.' });
  }
});

router.delete('/events/:id', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  try {
    await db
      .delete(schoolEvents)
      .where(and(eq(schoolEvents.id, id), eq(schoolEvents.schoolId, req.currentUser!.schoolId!)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting event:', error);
    res.status(500).json({ error: 'Failed to delete calendar event.' });
  }
});

// ========================
// PROCUREMENT & PURCHASE ORDERS + SUPPLIER SETTLEMENT
// ========================
router.get('/purchase-orders', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [orders, items, allSuppliers] = await Promise.all([
      db.select().from(purchaseOrders).where(eq(purchaseOrders.schoolId, schoolId)).orderBy(desc(purchaseOrders.createdAt)),
      db.select().from(purchaseOrderItems).where(eq(purchaseOrderItems.schoolId, schoolId)),
      db.select().from(suppliers).where(eq(suppliers.schoolId, schoolId)),
    ]);
    const supMap = new Map(allSuppliers.map((s) => [s.id, s.name]));
    res.json({
      purchaseOrders: orders.map((po) => ({
        ...po,
        supplierName: supMap.get(po.supplierId) || 'Supplier',
        items: items.filter((it) => it.purchaseOrderId === po.id),
      })),
    });
  } catch (error) {
    console.error('Error loading purchase orders:', error);
    res.status(500).json({ error: 'Failed to load purchase orders.' });
  }
});

router.post('/purchase-orders', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    supplierId: z.number().int().positive(),
    expectedDate: z.string().optional(),
    notes: z.string().optional(),
    items: z.array(
      z.object({
        inventoryItemId: z.number().int().positive().nullable().optional(),
        description: z.string().min(2),
        quantity: z.number().int().positive(),
        unitCostEtb: z.number().positive(),
      })
    ).min(1),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid purchase order payload.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const existing = await db.select().from(purchaseOrders).where(eq(purchaseOrders.schoolId, schoolId));
    const poNumber = `PO-${new Date().getFullYear()}-${String(existing.length + 1).padStart(4, '0')}`;
    const totalCents = parsed.data.items.reduce(
      (sum, it) => sum + it.quantity * Math.round(it.unitCostEtb * 100),
      0
    );

    const [created] = await db
      .insert(purchaseOrders)
      .values({
        schoolId,
        poNumber,
        supplierId: parsed.data.supplierId,
        orderDate: new Date().toISOString().slice(0, 10),
        expectedDate: parsed.data.expectedDate || '',
        status: 'DRAFT',
        totalCents,
        notes: parsed.data.notes || '',
        createdByUserId: req.currentUser!.id,
      })
      .returning();

    await db.insert(purchaseOrderItems).values(
      parsed.data.items.map((it) => {
        const unitCostCents = Math.round(it.unitCostEtb * 100);
        return {
          schoolId,
          purchaseOrderId: created.id,
          inventoryItemId: it.inventoryItemId ?? null,
          description: it.description,
          quantity: it.quantity,
          unitCostCents,
          lineTotalCents: it.quantity * unitCostCents,
        };
      })
    );

    res.status(201).json({ purchaseOrder: created });
  } catch (error) {
    console.error('Error creating PO:', error);
    res.status(500).json({ error: 'Failed to create purchase order.' });
  }
});

router.patch('/purchase-orders/:id/status', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({ status: z.enum(['APPROVED', 'RECEIVED', 'CANCELLED']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid PO status transition.' });

  try {
    const poRows = await db
      .select()
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.id, id), eq(purchaseOrders.schoolId, schoolId)))
      .limit(1);
    if (poRows.length === 0) return res.status(404).json({ error: 'Purchase order not found.' });
    const po = poRows[0];
    if (po.status === 'RECEIVED' || po.status === 'CANCELLED') {
      return res.status(400).json({ error: `Purchase order is already ${po.status}.` });
    }

    const [updated] = await db
      .update(purchaseOrders)
      .set({ status: parsed.data.status })
      .where(eq(purchaseOrders.id, po.id))
      .returning();

    if (parsed.data.status === 'RECEIVED') {
      const poItems = await db
        .select()
        .from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.purchaseOrderId, po.id));

      for (const line of poItems) {
        if (line.inventoryItemId) {
          const invRows = await db
            .select()
            .from(inventoryItems)
            .where(and(eq(inventoryItems.id, line.inventoryItemId), eq(inventoryItems.schoolId, schoolId)))
            .limit(1);
          if (invRows.length > 0) {
            const inv = invRows[0];
            const newQty = inv.quantityAvailable + line.quantity;
            const newStatus = newQty <= 0 ? 'OUT_OF_STOCK' : newQty <= inv.minStockLevel ? 'LOW_STOCK' : 'IN_STOCK';
            await db
              .update(inventoryItems)
              .set({ quantityAvailable: newQty, status: newStatus })
              .where(eq(inventoryItems.id, inv.id));

            await db.insert(stockMovements).values({
              schoolId,
              itemId: inv.id,
              movementType: 'PURCHASE',
              quantityDelta: line.quantity,
              unitCostCents: line.unitCostCents,
              referenceNote: `Received via ${po.poNumber}`,
              recordedByUserId: req.currentUser!.id,
            });
          }
        }
      }

      const supRows = await db.select().from(suppliers).where(eq(suppliers.id, po.supplierId)).limit(1);
      const supplier = supRows[0];
      if (supplier) {
        await db
          .update(suppliers)
          .set({ balanceOwedCents: supplier.balanceOwedCents + po.totalCents })
          .where(eq(suppliers.id, supplier.id));
      }

      const expNum = `EXP-PO-${String(Date.now()).slice(-5)}`;
      const todayStr = new Date().toISOString().slice(0, 10);
      const [exp] = await db
        .insert(expenses)
        .values({
          schoolId,
          expenseNumber: expNum,
          category: 'SUPPLIES',
          vendorName: supplier?.name || 'Supplier',
          supplierId: po.supplierId,
          description: `Goods Received (${po.poNumber})`,
          amountCents: po.totalCents,
          expenseDate: todayStr,
          paymentStatus: 'PAYABLE',
          approvedByUserId: req.currentUser!.id,
        })
        .returning();

      await postDoubleEntryJournal({
        schoolId,
        entryDate: todayStr,
        description: `Goods received on ${po.poNumber} (${supplier?.name || ''})`,
        sourceModule: 'EXPENSE',
        sourceId: exp.id,
        createdByUserId: req.currentUser!.id,
        lines: [
          { accountCode: '5040', debitCents: po.totalCents, creditCents: 0, memo: po.poNumber },
          { accountCode: '2010', debitCents: 0, creditCents: po.totalCents, memo: supplier?.name || 'Accounts Payable' },
        ],
      });
    }

    res.json({ purchaseOrder: updated });
  } catch (error) {
    console.error('Error updating purchase order:', error);
    res.status(500).json({ error: 'Failed to update purchase order.' });
  }
});

router.post('/suppliers/:id/pay', requireAuth, requireSchool, requireRoles(['OWNER', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({ amountEtb: z.number().positive(), reference: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid payment amount required.' });

  try {
    const supRows = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, id), eq(suppliers.schoolId, schoolId)))
      .limit(1);
    if (supRows.length === 0) return res.status(404).json({ error: 'Supplier not found.' });
    const sup = supRows[0];
    const payCents = Math.min(sup.balanceOwedCents, Math.round(parsed.data.amountEtb * 100));
    if (payCents <= 0) return res.status(400).json({ error: 'Supplier has no outstanding payable.' });

    const [updated] = await db
      .update(suppliers)
      .set({ balanceOwedCents: sup.balanceOwedCents - payCents })
      .where(eq(suppliers.id, sup.id))
      .returning();

    await postDoubleEntryJournal({
      schoolId,
      entryDate: new Date().toISOString().slice(0, 10),
      description: `Vendor payable settlement to ${sup.name} (${parsed.data.reference || 'BANK'})`,
      sourceModule: 'EXPENSE',
      sourceId: sup.id,
      createdByUserId: req.currentUser!.id,
      lines: [
        { accountCode: '2010', debitCents: payCents, creditCents: 0, memo: sup.name },
        { accountCode: '1010', debitCents: 0, creditCents: payCents, memo: 'Vendor settlement' },
      ],
    });

    res.json({ supplier: updated });
  } catch (error) {
    console.error('Error paying supplier:', error);
    res.status(500).json({ error: 'Failed to settle supplier balance.' });
  }
});

export default router;
