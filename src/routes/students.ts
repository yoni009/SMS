import { Router } from 'express';
import { eq, and, desc } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  students,
  parents,
  studentParents,
  grades,
  sections,
  academicYears,
  employees,
  invoices,
  invoiceItems,
  feeStructures,
  payments,
  examResults,
  examinations,
  subjects,
  studentAttendance,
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

function computeStudentPaymentStatus(totalCents: number, paidCents: number, balanceCents: number, hasOverdue: boolean, hasWaived: boolean) {
  if (totalCents === 0 && hasWaived) return 'WAIVED';
  if (balanceCents <= 0 && totalCents > 0) return 'PAID';
  if (hasOverdue && balanceCents > 0) return 'OVERDUE';
  if (paidCents > 0 && balanceCents > 0) return 'PARTIALLY_PAID';
  return 'UNPAID';
}

router.get('/students', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const role = req.effectiveRole || req.currentUser!.role;
  const search = ((req.query.search as string) || '').trim().toLowerCase();
  const gradeId = req.query.gradeId ? Number(req.query.gradeId) : null;
  const sectionId = req.query.sectionId ? Number(req.query.sectionId) : null;
  const statusFilter = (req.query.status as string) || '';
  const paymentFilter = (req.query.paymentStatus as string) || '';

  try {
    const [allStudents, allParents, spLinks, allGrades, allSections, allInvoices] = await Promise.all([
      db.select().from(students).where(eq(students.schoolId, schoolId)).orderBy(students.studentCode),
      db.select().from(parents).where(eq(parents.schoolId, schoolId)),
      db.select().from(studentParents).where(eq(studentParents.schoolId, schoolId)),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
      db.select().from(sections).where(eq(sections.schoolId, schoolId)),
      db.select().from(invoices).where(eq(invoices.schoolId, schoolId)),
    ]);

    const parentById = new Map(allParents.map((p) => [p.id, p]));
    const gradeById = new Map(allGrades.map((g) => [g.id, g]));
    const sectionById = new Map(allSections.map((s) => [s.id, s]));

    let scopedStudents = allStudents;
    if (role === 'PARENT' && req.currentUser!.linkedEntityId) {
      const childIds = new Set(
        spLinks.filter((l) => l.parentId === req.currentUser!.linkedEntityId).map((l) => l.studentId)
      );
      scopedStudents = allStudents.filter((s) => childIds.has(s.id));
    }

    const enriched = scopedStudents.map((st) => {
      const link = spLinks.find((l) => l.studentId === st.id && l.isPrimary) || spLinks.find((l) => l.studentId === st.id);
      const primaryParent = link ? parentById.get(link.parentId) : null;
      const stInvoices = allInvoices.filter((inv) => inv.studentId === st.id);

      const totalFeeCents = stInvoices.reduce((acc, inv) => acc + inv.totalCents, 0);
      const paidFeeCents = stInvoices.reduce((acc, inv) => acc + inv.paidCents, 0);
      const balanceCents = stInvoices.reduce((acc, inv) => acc + inv.balanceCents, 0);
      const hasOverdue = stInvoices.some((inv) => inv.status === 'OVERDUE');
      const hasWaived = stInvoices.some((inv) => inv.status === 'WAIVED');

      const paymentStatus = computeStudentPaymentStatus(totalFeeCents, paidFeeCents, balanceCents, hasOverdue, hasWaived);

      return {
        ...st,
        gradeName: gradeById.get(st.gradeId)?.name || '',
        sectionName: sectionById.get(st.sectionId)?.name || '',
        parentName: primaryParent?.fullName || st.emergencyContactName,
        parentPhone: primaryParent?.phone || st.emergencyContactPhone,
        parentEmail: primaryParent?.email || '',
        totalFeeCents,
        paidFeeCents,
        balanceCents,
        paymentStatus,
      };
    });

    const filtered = enriched.filter((row) => {
      if (gradeId && row.gradeId !== gradeId) return false;
      if (sectionId && row.sectionId !== sectionId) return false;
      if (statusFilter && row.status !== statusFilter) return false;
      if (paymentFilter && row.paymentStatus !== paymentFilter) return false;
      if (search) {
        const hay = `${row.studentCode} ${row.fullName} ${row.parentName} ${row.parentPhone} ${row.gradeName}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({ students: filtered });
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Failed to load student directory.' });
  }
});

router.get('/students/:id', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const studentId = Number(req.params.id);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ error: 'Invalid student ID.' });
  }

  try {
    const stRows = await db
      .select()
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
      .limit(1);
    if (stRows.length === 0) return res.status(404).json({ error: 'Student not found.' });

    const student = stRows[0];
    const role = req.effectiveRole || req.currentUser!.role;
    if (role === 'PARENT' && req.currentUser!.linkedEntityId) {
      const linkCheck = await db
        .select()
        .from(studentParents)
        .where(and(eq(studentParents.studentId, student.id), eq(studentParents.parentId, req.currentUser!.linkedEntityId)))
        .limit(1);
      if (linkCheck.length === 0) {
        return res.status(403).json({ error: 'Access denied to this student profile.' });
      }
    }
    const [gradeRows, sectionRows, spRows, stInvoices, stPayments, stResults, stAtt] = await Promise.all([
      db.select().from(grades).where(eq(grades.id, student.gradeId)).limit(1),
      db.select().from(sections).where(eq(sections.id, student.sectionId)).limit(1),
      db.select().from(studentParents).where(eq(studentParents.studentId, student.id)),
      db.select().from(invoices).where(and(eq(invoices.studentId, student.id), eq(invoices.schoolId, schoolId))).orderBy(desc(invoices.createdAt)),
      db.select().from(payments).where(and(eq(payments.studentId, student.id), eq(payments.schoolId, schoolId))).orderBy(desc(payments.createdAt)),
      db.select().from(examResults).where(and(eq(examResults.studentId, student.id), eq(examResults.schoolId, schoolId))),
      db.select().from(studentAttendance).where(and(eq(studentAttendance.studentId, student.id), eq(studentAttendance.schoolId, schoolId))).orderBy(desc(studentAttendance.attendanceDate)).limit(30),
    ]);

    const parentIds = spRows.map((l) => l.parentId);
    const parentRows = parentIds.length > 0
      ? (await db.select().from(parents).where(eq(parents.schoolId, schoolId))).filter((p) => parentIds.includes(p.id))
      : [];

    const allSubjects = await db.select().from(subjects).where(eq(subjects.schoolId, schoolId));
    const allExams = await db.select().from(examinations).where(eq(examinations.schoolId, schoolId));
    const subMap = new Map(allSubjects.map((s) => [s.id, s.name]));
    const examMap = new Map(allExams.map((e) => [e.id, e.name]));

    const allInvItems = await db.select().from(invoiceItems).where(eq(invoiceItems.schoolId, schoolId));
    const invoicesWithItems = stInvoices.map((inv) => ({
      ...inv,
      items: allInvItems.filter((it) => it.invoiceId === inv.id),
    }));

    const totalFeeCents = stInvoices.reduce((a, b) => a + b.totalCents, 0);
    const paidFeeCents = stInvoices.reduce((a, b) => a + b.paidCents, 0);
    const balanceCents = stInvoices.reduce((a, b) => a + b.balanceCents, 0);

    res.json({
      student: {
        ...student,
        gradeName: gradeRows[0]?.name || '',
        sectionName: sectionRows[0]?.name || '',
        totalFeeCents,
        paidFeeCents,
        balanceCents,
        paymentStatus: computeStudentPaymentStatus(
          totalFeeCents,
          paidFeeCents,
          balanceCents,
          stInvoices.some((i) => i.status === 'OVERDUE'),
          stInvoices.some((i) => i.status === 'WAIVED')
        ),
      },
      parents: parentRows,
      invoices: invoicesWithItems,
      payments: stPayments,
      results: stResults.map((r) => ({
        ...r,
        subjectName: subMap.get(r.subjectId) || 'Subject',
        examName: examMap.get(r.examinationId) || 'Exam',
      })),
      attendance: stAtt,
    });
  } catch (error) {
    console.error('Error loading student profile:', error);
    res.status(500).json({ error: 'Failed to load student profile.' });
  }
});

const createStudentSchema = z.object({
  studentCode: z.string().min(3).optional(),
  fullName: z.string().min(2),
  fullNameAmharic: z.string().optional(),
  dateOfBirth: z.string().min(4),
  gender: z.enum(['MALE', 'FEMALE']),
  gradeId: z.number().int().positive(),
  sectionId: z.number().int().positive(),
  enrollmentDate: z.string().optional(),
  medicalNotes: z.string().optional(),
  emergencyContactName: z.string().min(2),
  emergencyContactPhone: z.string().min(5),
  scholarshipPercent: z.number().int().min(0).max(100).default(0),
  parentId: z.number().int().positive().optional(),
  parentFullName: z.string().optional(),
  parentPhone: z.string().optional(),
  parentEmail: z.string().optional(),
  autoGenerateInvoice: z.boolean().default(true),
});

router.post('/students', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const parsed = createStudentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid student registration data.' });
  }
  const schoolId = req.currentUser!.schoolId!;
  const data = parsed.data;

  try {
    // Duplicate guard (same name + DOB in same school)
    const dup = await db
      .select()
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.fullName, data.fullName.trim()), eq(students.dateOfBirth, data.dateOfBirth)))
      .limit(1);

    if (dup.length > 0) {
      return res.status(409).json({
        error: `Duplicate registration prevented: ${data.fullName} (DOB ${data.dateOfBirth}) is already enrolled as ${dup[0].studentCode}.`,
      });
    }

    const ayRows = await db
      .select()
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.isCurrent, true)))
      .limit(1);
    const ay = ayRows[0] || (await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1))[0];
    if (!ay) return res.status(400).json({ error: 'Configure an active Academic Year before registering students.' });

    const sectionRows = await db
      .select()
      .from(sections)
      .where(and(eq(sections.id, data.sectionId), eq(sections.schoolId, schoolId)))
      .limit(1);
    if (sectionRows.length === 0) return res.status(404).json({ error: 'Classroom section not found.' });
    const targetSection = sectionRows[0];

    const existingCount = (await db.select().from(students).where(eq(students.schoolId, schoolId))).length;
    const studentCode = data.studentCode?.trim().toUpperCase() || `STU-${new Date().getFullYear()}-${String(existingCount + 1).padStart(3, '0')}`;

    const [created] = await db
      .insert(students)
      .values({
        schoolId,
        branchId: targetSection.branchId,
        academicYearId: ay.id,
        studentCode,
        fullName: data.fullName.trim(),
        fullNameAmharic: data.fullNameAmharic || '',
        dateOfBirth: data.dateOfBirth,
        gender: data.gender,
        gradeId: data.gradeId,
        sectionId: data.sectionId,
        enrollmentDate: data.enrollmentDate || new Date().toISOString().slice(0, 10),
        status: 'ACTIVE',
        medicalNotes: data.medicalNotes || 'None',
        emergencyContactName: data.emergencyContactName,
        emergencyContactPhone: data.emergencyContactPhone,
        scholarshipPercent: data.scholarshipPercent,
      })
      .returning();

    let linkedParentId = data.parentId;
    if (!linkedParentId && data.parentFullName && data.parentPhone) {
      const [newParent] = await db
        .insert(parents)
        .values({
          schoolId,
          fullName: data.parentFullName,
          phone: data.parentPhone,
          email: data.parentEmail || '',
          relationshipType: 'GUARDIAN',
        })
        .returning();
      linkedParentId = newParent.id;
    }

    if (linkedParentId) {
      await db.insert(studentParents).values({
        schoolId,
        studentId: created.id,
        parentId: linkedParentId,
        isPrimary: true,
        relationship: 'PARENT',
      });
    }

    if (data.autoGenerateInvoice) {
      const mandatoryFees = (await db.select().from(feeStructures).where(and(eq(feeStructures.schoolId, schoolId), eq(feeStructures.isMandatory, true))))
        .filter((f) => f.gradeId === null || f.gradeId === data.gradeId);

      if (mandatoryFees.length > 0) {
        const subtotalCents = mandatoryFees.reduce((s, f) => s + f.amountCents, 0);
        const discountCents = Math.round((subtotalCents * data.scholarshipPercent) / 100);
        const totalCents = subtotalCents - discountCents;
        const invNum = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
        const [inv] = await db
          .insert(invoices)
          .values({
            schoolId,
            branchId: targetSection.branchId,
            academicYearId: ay.id,
            studentId: created.id,
            invoiceNumber: invNum,
            title: `${ay.name} Mandatory Enrollment Fees`,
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
            description: `Enrollment invoice ${invNum} for ${created.studentCode}`,
            sourceModule: 'INVOICE',
            sourceId: inv.id,
            createdByUserId: req.currentUser!.id,
            lines: [
              { accountCode: '1100', debitCents: totalCents, creditCents: 0, memo: created.studentCode },
              { accountCode: '4010', debitCents: 0, creditCents: totalCents, memo: 'Student fee accrual' },
            ],
          });
        }
      }
    }

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: 'REGISTER_STUDENT',
      entityType: 'STUDENT',
      entityId: created.id,
      details: `Registered ${created.studentCode} (${created.fullName})`,
    });

    res.status(201).json({ student: created });
  } catch (error) {
    console.error('Error registering student:', error);
    res.status(500).json({ error: 'Failed to register student.' });
  }
});

router.post('/students/bulk', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const schema = z.object({
    rows: z.array(
      z.object({
        fullName: z.string().min(2),
        dateOfBirth: z.string().min(4),
        gender: z.enum(['MALE', 'FEMALE']),
        gradeId: z.number().int().positive(),
        sectionId: z.number().int().positive(),
        emergencyContactName: z.string().min(2),
        emergencyContactPhone: z.string().min(5),
      })
    ).min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid CSV import payload.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const ay = (await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1))[0];
    if (!ay) return res.status(400).json({ error: 'No academic year configured.' });

    const existing = await db.select().from(students).where(eq(students.schoolId, schoolId));
    let nextNum = existing.length + 1;
    let importedCount = 0;
    const skipped: Array<{ fullName: string; reason: string }> = [];

    for (const row of parsed.data.rows) {
      const duplicate = existing.find(
        (e) => e.fullName.toLowerCase() === row.fullName.trim().toLowerCase() && e.dateOfBirth === row.dateOfBirth
      );
      if (duplicate) {
        skipped.push({ fullName: row.fullName, reason: `Duplicate of ${duplicate.studentCode}` });
        continue;
      }
      const code = `STU-${new Date().getFullYear()}-${String(nextNum++).padStart(3, '0')}`;
      const [inserted] = await db
        .insert(students)
        .values({
          schoolId,
          academicYearId: ay.id,
          studentCode: code,
          fullName: row.fullName.trim(),
          dateOfBirth: row.dateOfBirth,
          gender: row.gender,
          gradeId: row.gradeId,
          sectionId: row.sectionId,
          enrollmentDate: new Date().toISOString().slice(0, 10),
          status: 'ACTIVE',
          emergencyContactName: row.emergencyContactName,
          emergencyContactPhone: row.emergencyContactPhone,
        })
        .returning();
      existing.push(inserted);
      importedCount += 1;
    }

    res.json({ ok: true, importedCount, skipped });
  } catch (error) {
    console.error('Bulk student import failed:', error);
    res.status(500).json({ error: 'Failed to process bulk student CSV import.' });
  }
});

router.patch('/students/:id', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({
    status: z.enum(['ACTIVE', 'TRANSFERRED', 'GRADUATED', 'WITHDRAWN']).optional(),
    gradeId: z.number().int().positive().optional(),
    sectionId: z.number().int().positive().optional(),
    medicalNotes: z.string().optional(),
    emergencyContactName: z.string().optional(),
    emergencyContactPhone: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid student update payload.' });

  try {
    const [updated] = await db
      .update(students)
      .set(parsed.data)
      .where(and(eq(students.id, id), eq(students.schoolId, schoolId)))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Student not found.' });

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: 'UPDATE_STUDENT',
      entityType: 'STUDENT',
      entityId: id,
      details: `Updated student ${updated.studentCode}: ${JSON.stringify(parsed.data)}`,
    });
    res.json({ student: updated });
  } catch (error) {
    console.error('Error updating student:', error);
    res.status(500).json({ error: 'Failed to update student record.' });
  }
});

router.post('/students/promote', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({
    studentIds: z.array(z.number().int().positive()).min(1),
    targetAction: z.enum(['PROMOTE', 'GRADUATE']),
    targetGradeId: z.number().int().positive().optional(),
    targetSectionId: z.number().int().positive().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid bulk promotion payload.' });

  const d = parsed.data;
  if (d.targetAction === 'PROMOTE' && (!d.targetGradeId || !d.targetSectionId)) {
    return res.status(400).json({ error: 'Target grade and section are required for promotion.' });
  }

  try {
    let updatedCount = 0;
    for (const sid of d.studentIds) {
      const patch =
        d.targetAction === 'GRADUATE'
          ? { status: 'GRADUATED' }
          : { gradeId: d.targetGradeId!, sectionId: d.targetSectionId!, status: 'ACTIVE' };
      const [upd] = await db
        .update(students)
        .set(patch)
        .where(and(eq(students.id, sid), eq(students.schoolId, schoolId)))
        .returning();
      if (upd) updatedCount += 1;
    }

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: d.targetAction === 'GRADUATE' ? 'BULK_GRADUATE_STUDENTS' : 'BULK_PROMOTE_STUDENTS',
      entityType: 'STUDENT',
      entityId: d.studentIds.join(','),
      details: `${d.targetAction} applied to ${updatedCount} students`,
    });

    res.json({ ok: true, updatedCount });
  } catch (error) {
    console.error('Error promoting students:', error);
    res.status(500).json({ error: 'Failed to process bulk promotion.' });
  }
});

router.get('/parents', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [allParents, allLinks, allStudents, allInvoices] = await Promise.all([
      db.select().from(parents).where(eq(parents.schoolId, schoolId)).orderBy(parents.fullName),
      db.select().from(studentParents).where(eq(studentParents.schoolId, schoolId)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
      db.select().from(invoices).where(eq(invoices.schoolId, schoolId)),
    ]);

    const studentMap = new Map(allStudents.map((s) => [s.id, s]));
    const result = allParents.map((p) => {
      const childIds = allLinks.filter((l) => l.parentId === p.id).map((l) => l.studentId);
      const children = childIds.map((cid) => studentMap.get(cid)).filter(Boolean);
      const totalBalanceCents = allInvoices
        .filter((inv) => childIds.includes(inv.studentId))
        .reduce((a, b) => a + b.balanceCents, 0);
      return {
        ...p,
        childrenCount: children.length,
        children: children.map((c) => ({ id: c!.id, studentCode: c!.studentCode, fullName: c!.fullName })),
        totalBalanceCents,
      };
    });
    res.json({ parents: result });
  } catch (error) {
    console.error('Error loading parents:', error);
    res.status(500).json({ error: 'Failed to load parents directory.' });
  }
});

router.post('/parents', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    fullName: z.string().min(2),
    phone: z.string().min(5),
    email: z.string().optional(),
    address: z.string().optional(),
    occupation: z.string().optional(),
    relationshipType: z.string().default('GUARDIAN'),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid parent fields.' });
  try {
    const [created] = await db
      .insert(parents)
      .values({ schoolId: req.currentUser!.schoolId!, ...parsed.data })
      .returning();
    res.status(201).json({ parent: created });
  } catch (error) {
    console.error('Error creating parent:', error);
    res.status(500).json({ error: 'Failed to register parent.' });
  }
});

router.get('/classes', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [allSections, allGrades, allEmployees, allStudents, allInvoices] = await Promise.all([
      db.select().from(sections).where(eq(sections.schoolId, schoolId)),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
      db.select().from(employees).where(eq(employees.schoolId, schoolId)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
      db.select().from(invoices).where(eq(invoices.schoolId, schoolId)),
    ]);

    const gradeMap = new Map(allGrades.map((g) => [g.id, g]));
    const empMap = new Map(allEmployees.map((e) => [e.id, e]));

    const classes = allSections.map((sec) => {
      const grade = gradeMap.get(sec.gradeId);
      const teacher = sec.homeroomTeacherId ? empMap.get(sec.homeroomTeacherId) : null;
      const enrolledStudents = allStudents.filter((s) => s.sectionId === sec.id && s.status === 'ACTIVE');
      const maleCount = enrolledStudents.filter((s) => s.gender === 'MALE').length;
      const femaleCount = enrolledStudents.filter((s) => s.gender === 'FEMALE').length;

      let paidCount = 0;
      let partialCount = 0;
      let unpaidCount = 0;
      let expectedCents = 0;
      let collectedCents = 0;

      for (const st of enrolledStudents) {
        const stInvs = allInvoices.filter((i) => i.studentId === st.id);
        const tot = stInvs.reduce((a, b) => a + b.totalCents, 0);
        const paid = stInvs.reduce((a, b) => a + b.paidCents, 0);
        const bal = stInvs.reduce((a, b) => a + b.balanceCents, 0);
        expectedCents += tot;
        collectedCents += paid;

        if (bal <= 0) paidCount += 1;
        else if (paid > 0) partialCount += 1;
        else unpaidCount += 1;
      }

      const collectionRate = expectedCents > 0 ? Math.round((collectedCents / expectedCents) * 100) : 0;

      return {
        ...sec,
        gradeName: grade?.name || '',
        levelOrder: grade?.levelOrder || 0,
        displayName: `${grade?.name || ''} - ${sec.name}`.trim(),
        teacherName: teacher?.fullName || 'Unassigned',
        enrolledCount: enrolledStudents.length,
        availableCapacity: Math.max(0, sec.capacity - enrolledStudents.length),
        maleCount,
        femaleCount,
        paidCount,
        partialCount,
        unpaidCount,
        expectedCents,
        collectedCents,
        collectionRate,
      };
    });

    classes.sort((a, b) => a.levelOrder - b.levelOrder || a.name.localeCompare(b.name));
    res.json({ classes });
  } catch (error) {
    console.error('Error loading classrooms:', error);
    res.status(500).json({ error: 'Failed to load classrooms.' });
  }
});

router.post('/classes', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    gradeId: z.number().int().positive(),
    name: z.string().min(1),
    roomNumber: z.string().optional(),
    capacity: z.number().int().min(5).max(200).default(45),
    homeroomTeacherId: z.number().int().positive().nullable().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid classroom configuration.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const ay = (await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1))[0];
    if (!ay) return res.status(400).json({ error: 'Configure an academic year first.' });
    const [created] = await db
      .insert(sections)
      .values({
        schoolId,
        academicYearId: ay.id,
        gradeId: parsed.data.gradeId,
        name: parsed.data.name,
        roomNumber: parsed.data.roomNumber || '',
        capacity: parsed.data.capacity,
        homeroomTeacherId: parsed.data.homeroomTeacherId ?? null,
      })
      .returning();
    res.status(201).json({ section: created });
  } catch (error) {
    console.error('Error creating classroom:', error);
    res.status(500).json({ error: 'Failed to create classroom.' });
  }
});

export default router;
