import { Router } from 'express';
import { eq, and, desc } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  feeStructures,
  invoices,
  invoiceItems,
  payments,
  paymentTransactions,
  paymentProviders,
  refunds,
  students,
  grades,
  sections,
  academicYears,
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
import type { ProviderCode } from '../lib/payments.ts';
import {
  ETHIOPIAN_PAYMENT_PROVIDERS,
  initiateAndVerifyPayment,
  isProviderLiveConfigured,
  verifyWebhookSignature,
} from '../lib/payments.ts';

const router = Router();

router.get('/fee-structures', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [fees, allGrades] = await Promise.all([
      db.select().from(feeStructures).where(eq(feeStructures.schoolId, schoolId)).orderBy(feeStructures.id),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
    ]);
    const gradeMap = new Map(allGrades.map((g) => [g.id, g.name]));
    res.json({
      feeStructures: fees.map((f) => ({
        ...f,
        gradeName: f.gradeId ? gradeMap.get(f.gradeId) || 'Grade' : 'All Grades',
      })),
    });
  } catch (error) {
    console.error('Error loading fee structures:', error);
    res.status(500).json({ error: 'Failed to load fee structures.' });
  }
});

router.post('/fee-structures', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    name: z.string().min(2),
    category: z.enum(['TUITION', 'REGISTRATION', 'EXAMINATION', 'LABORATORY', 'TRANSPORT', 'LIBRARY', 'UNIFORM', 'OTHER']),
    amountEtb: z.number().positive(),
    gradeId: z.number().int().positive().nullable().optional(),
    billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'SEMESTER', 'ANNUAL', 'ONE_TIME']).default('ANNUAL'),
    latePenaltyPercent: z.number().int().min(0).max(50).default(0),
    isMandatory: z.boolean().default(true),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid fee structure fields.' });

  const schoolId = req.currentUser!.schoolId!;
  try {
    const ay = (await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1))[0];
    if (!ay) return res.status(400).json({ error: 'Configure an active academic year first.' });
    const [created] = await db
      .insert(feeStructures)
      .values({
        schoolId,
        academicYearId: ay.id,
        gradeId: parsed.data.gradeId ?? null,
        name: parsed.data.name,
        category: parsed.data.category,
        amountCents: Math.round(parsed.data.amountEtb * 100),
        billingCycle: parsed.data.billingCycle,
        latePenaltyPercent: parsed.data.latePenaltyPercent,
        isMandatory: parsed.data.isMandatory,
      })
      .returning();
    res.status(201).json({ feeStructure: created });
  } catch (error) {
    console.error('Error creating fee structure:', error);
    res.status(500).json({ error: 'Failed to save fee structure.' });
  }
});

router.get('/invoices', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const statusFilter = (req.query.status as string) || '';
  try {
    const [allInvoices, allStudents, allGrades, allItems] = await Promise.all([
      db.select().from(invoices).where(eq(invoices.schoolId, schoolId)).orderBy(desc(invoices.createdAt)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
      db.select().from(grades).where(eq(grades.schoolId, schoolId)),
      db.select().from(invoiceItems).where(eq(invoiceItems.schoolId, schoolId)),
    ]);
    const stMap = new Map(allStudents.map((s) => [s.id, s]));
    const gradeMap = new Map(allGrades.map((g) => [g.id, g.name]));

    const enriched = allInvoices
      .filter((inv) => !statusFilter || inv.status === statusFilter)
      .map((inv) => {
        const st = stMap.get(inv.studentId);
        return {
          ...inv,
          studentCode: st?.studentCode || '',
          studentName: st?.fullName || '',
          gradeName: st ? gradeMap.get(st.gradeId) || '' : '',
          items: allItems.filter((it) => it.invoiceId === inv.id),
        };
      });
    res.json({ invoices: enriched });
  } catch (error) {
    console.error('Error loading invoices:', error);
    res.status(500).json({ error: 'Failed to load invoices.' });
  }
});

router.post('/invoices', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const parsed = z.object({
    studentId: z.number().int().positive(),
    title: z.string().min(2),
    dueDate: z.string().min(4),
    discountEtb: z.number().min(0).default(0),
    items: z.array(
      z.object({
        feeStructureId: z.number().int().positive().optional(),
        description: z.string().min(1),
        category: z.string().default('TUITION'),
        amountEtb: z.number().positive(),
      })
    ).min(1),
  }).safeParse(req.body);

  if (!parsed.success) return res.status(400).json({ error: 'Invalid invoice payload.' });
  const schoolId = req.currentUser!.schoolId!;
  const data = parsed.data;

  try {
    const stRows = await db
      .select()
      .from(students)
      .where(and(eq(students.id, data.studentId), eq(students.schoolId, schoolId)))
      .limit(1);
    if (stRows.length === 0) return res.status(404).json({ error: 'Student not found.' });
    const student = stRows[0];

    const subtotalCents = data.items.reduce((acc, it) => acc + Math.round(it.amountEtb * 100), 0);
    const discountCents = Math.min(subtotalCents, Math.round(data.discountEtb * 100));
    const totalCents = subtotalCents - discountCents;
    const invNum = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    const [created] = await db
      .insert(invoices)
      .values({
        schoolId,
        branchId: student.branchId,
        academicYearId: student.academicYearId,
        studentId: student.id,
        invoiceNumber: invNum,
        title: data.title,
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: data.dueDate,
        subtotalCents,
        discountCents,
        penaltyCents: 0,
        totalCents,
        paidCents: 0,
        balanceCents: totalCents,
        status: totalCents === 0 ? 'WAIVED' : 'UNPAID',
      })
      .returning();

    await db.insert(invoiceItems).values(
      data.items.map((it) => ({
        schoolId,
        invoiceId: created.id,
        feeStructureId: it.feeStructureId ?? null,
        description: it.description,
        category: it.category,
        amountCents: Math.round(it.amountEtb * 100),
      }))
    );

    if (totalCents > 0) {
      await postDoubleEntryJournal({
        schoolId,
        entryDate: new Date().toISOString().slice(0, 10),
        description: `Invoice ${invNum} issued to ${student.studentCode}`,
        sourceModule: 'INVOICE',
        sourceId: created.id,
        createdByUserId: req.currentUser!.id,
        lines: [
          { accountCode: '1100', debitCents: totalCents, creditCents: 0, memo: student.studentCode },
          { accountCode: '4010', debitCents: 0, creditCents: totalCents, memo: data.title },
        ],
      });
    }

    res.status(201).json({ invoice: created });
  } catch (error) {
    console.error('Error generating invoice:', error);
    res.status(500).json({ error: 'Failed to generate invoice.' });
  }
});

router.patch('/invoices/:id/waive', requireAuth, requireSchool, requireRoles(['OWNER', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({ reason: z.string().min(3) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Waiver reason required.' });

  try {
    const invRows = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, id), eq(invoices.schoolId, schoolId)))
      .limit(1);
    if (invRows.length === 0) return res.status(404).json({ error: 'Invoice not found.' });
    const inv = invRows[0];
    if (inv.balanceCents <= 0) return res.status(400).json({ error: 'Invoice already has zero balance.' });

    const waivedAmount = inv.balanceCents;
    const [updated] = await db
      .update(invoices)
      .set({
        discountCents: inv.discountCents + waivedAmount,
        totalCents: inv.paidCents,
        balanceCents: 0,
        status: 'WAIVED',
        notes: parsed.data.reason,
      })
      .where(eq(invoices.id, inv.id))
      .returning();

    await postDoubleEntryJournal({
      schoolId,
      entryDate: new Date().toISOString().slice(0, 10),
      description: `Fee waiver on ${inv.invoiceNumber}: ${parsed.data.reason}`,
      sourceModule: 'INVOICE',
      sourceId: inv.id,
      createdByUserId: req.currentUser!.id,
      lines: [
        { accountCode: '4090', debitCents: waivedAmount, creditCents: 0, memo: 'Fee waiver approved' },
        { accountCode: '1100', debitCents: 0, creditCents: waivedAmount, memo: `Write off receivable ${inv.invoiceNumber}` },
      ],
    });

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: 'WAIVE_INVOICE',
      entityType: 'INVOICE',
      entityId: inv.id,
      details: `Waived ${(waivedAmount / 100).toFixed(2)} ETB on ${inv.invoiceNumber}: ${parsed.data.reason}`,
    });

    res.json({ invoice: updated });
  } catch (error) {
    console.error('Error waiving invoice:', error);
    res.status(500).json({ error: 'Failed to waive invoice balance.' });
  }
});

// Parent Student-ID Lookup for centralized payment workflow
router.get('/payments/lookup/:studentCode', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  const code = req.params.studentCode.trim().toUpperCase();
  if (!code) return res.status(400).json({ error: 'Student ID is required.' });

  try {
    const stRows = await db
      .select()
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.studentCode, code)))
      .limit(1);

    if (stRows.length === 0) {
      return res.status(404).json({ error: `No student found with Student ID "${code}".` });
    }
    const student = stRows[0];

    const [gradeRows, secRows, stInvoices, providers] = await Promise.all([
      db.select().from(grades).where(eq(grades.id, student.gradeId)).limit(1),
      db.select().from(sections).where(eq(sections.id, student.sectionId)).limit(1),
      db.select().from(invoices).where(and(eq(invoices.studentId, student.id), eq(invoices.schoolId, schoolId))).orderBy(invoices.dueDate),
      db.select().from(paymentProviders).where(and(eq(paymentProviders.schoolId, schoolId), eq(paymentProviders.isEnabled, true))),
    ]);

    const outstandingCents = stInvoices.reduce((a, b) => a + b.balanceCents, 0);

    res.json({
      student: {
        id: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        gradeName: gradeRows[0]?.name || '',
        sectionName: secRows[0]?.name || '',
        outstandingCents,
      },
      invoices: stInvoices,
      providers: providers.map((p) => ({
        ...p,
        liveConfigured: isProviderLiveConfigured(p.code as ProviderCode),
      })),
    });
  } catch (error) {
    console.error('Error in Student-ID payment lookup:', error);
    res.status(500).json({ error: 'Failed to retrieve student billing profile.' });
  }
});

router.get('/payments', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const schoolId = req.currentUser!.schoolId!;
  try {
    const [allPayments, allStudents, allInvoices, allTx, providers] = await Promise.all([
      db.select().from(payments).where(eq(payments.schoolId, schoolId)).orderBy(desc(payments.createdAt)),
      db.select().from(students).where(eq(students.schoolId, schoolId)),
      db.select().from(invoices).where(eq(invoices.schoolId, schoolId)),
      db.select().from(paymentTransactions).where(eq(paymentTransactions.schoolId, schoolId)).orderBy(desc(paymentTransactions.createdAt)),
      db.select().from(paymentProviders).where(eq(paymentProviders.schoolId, schoolId)),
    ]);

    const stMap = new Map(allStudents.map((s) => [s.id, s]));
    const invMap = new Map(allInvoices.map((i) => [i.id, i]));

    const enrichedPayments = allPayments.map((p) => {
      const st = stMap.get(p.studentId);
      const inv = invMap.get(p.invoiceId);
      return {
        ...p,
        studentCode: st?.studentCode || '',
        studentName: st?.fullName || '',
        invoiceNumber: inv?.invoiceNumber || '',
      };
    });

    const totalExpectedCents = allInvoices.reduce((a, b) => a + b.totalCents, 0);
    const totalCollectedCents = allPayments
      .filter((p) => p.status === 'VERIFIED')
      .reduce((a, b) => a + b.amountCents, 0);
    const totalOutstandingCents = allInvoices.reduce((a, b) => a + b.balanceCents, 0);
    const totalOverdueCents = allInvoices
      .filter((i) => i.status === 'OVERDUE')
      .reduce((a, b) => a + b.balanceCents, 0);

    res.json({
      summary: {
        totalExpectedCents,
        totalCollectedCents,
        totalOutstandingCents,
        totalOverdueCents,
        verifiedCount: allPayments.filter((p) => p.status === 'VERIFIED').length,
        failedCount: allPayments.filter((p) => p.status === 'FAILED').length,
        refundedCount: allPayments.filter((p) => p.status === 'REFUNDED').length,
      },
      payments: enrichedPayments,
      transactions: allTx,
      providers: providers.map((p) => ({
        ...p,
        liveConfigured: isProviderLiveConfigured(p.code as ProviderCode),
        spec: ETHIOPIAN_PAYMENT_PROVIDERS.find((s) => s.code === p.code),
      })),
    });
  } catch (error) {
    console.error('Error loading payments:', error);
    res.status(500).json({ error: 'Failed to load payment records.' });
  }
});

const initiatePaymentSchema = z.object({
  studentCode: z.string().min(2),
  invoiceId: z.number().int().positive(),
  providerCode: z.enum(['TELEBIRR', 'CBE_BIRR', 'CBE', 'CHAPA', 'ARIFPAY', 'SANTIMPAY', 'BANK_TRANSFER', 'CASH']),
  amountEtb: z.number().positive(),
  paidByPhone: z.string().optional(),
  paidByName: z.string().optional(),
  idempotencyKey: z.string().min(8),
  simulateFailure: z.boolean().optional(),
});

router.post('/payments/initiate', requireAuth, requireSchool, async (req: AuthRequest, res) => {
  const parsed = initiatePaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment request.' });
  }
  const schoolId = req.currentUser!.schoolId!;
  const data = parsed.data;
  const amountCents = Math.round(data.amountEtb * 100);

  try {
    // 1. Idempotency check
    const existingIdempotent = await db
      .select()
      .from(payments)
      .where(eq(payments.idempotencyKey, data.idempotencyKey))
      .limit(1);

    if (existingIdempotent.length > 0) {
      return res.json({
        payment: existingIdempotent[0],
        idempotentReplay: true,
        message: 'Duplicate request prevented via idempotency protection.',
      });
    }

    // 2. Verify student and invoice belong to school and have valid remaining balance
    const stRows = await db
      .select()
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.studentCode, data.studentCode.trim().toUpperCase())))
      .limit(1);
    if (stRows.length === 0) return res.status(404).json({ error: 'Student ID not found.' });
    const student = stRows[0];

    const invRows = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, data.invoiceId), eq(invoices.studentId, student.id), eq(invoices.schoolId, schoolId)))
      .limit(1);
    if (invRows.length === 0) return res.status(404).json({ error: 'Invoice not found for this student.' });
    const invoice = invRows[0];

    if (invoice.balanceCents <= 0) {
      return res.status(400).json({ error: 'This invoice is already settled.' });
    }
    if (amountCents > invoice.balanceCents) {
      return res.status(400).json({
        error: `Payment exceeds remaining invoice balance of ${(invoice.balanceCents / 100).toFixed(2)} ETB.`,
      });
    }

    // 3. Call provider gateway (real API when configured, or clearly labeled sandbox)
    const gatewayResult = await initiateAndVerifyPayment({
      providerCode: data.providerCode,
      amountCents,
      studentCode: student.studentCode,
      invoiceNumber: invoice.invoiceNumber,
      payerPhone: data.paidByPhone,
      payerEmail: req.currentUser!.email,
      idempotencyKey: data.idempotencyKey,
      simulateFailure: data.simulateFailure,
    });

    const receiptNumber = `RCPT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    // 4. Atomic database transaction for payment, invoice balance, audit & double-entry ledger
    const result = await db.transaction(async (tx) => {
      const [pmt] = await tx
        .insert(payments)
        .values({
          schoolId,
          branchId: student.branchId,
          studentId: student.id,
          invoiceId: invoice.id,
          receiptNumber,
          providerCode: data.providerCode,
          amountCents,
          currency: 'ETB',
          status: gatewayResult.status,
          idempotencyKey: data.idempotencyKey,
          providerReference: gatewayResult.providerReference,
          paidByPhone: data.paidByPhone || '',
          paidByName: data.paidByName || req.currentUser!.fullName,
          verifiedAt: gatewayResult.status === 'VERIFIED' ? new Date() : null,
          verifiedByServer: gatewayResult.status === 'VERIFIED',
          isSandbox: gatewayResult.isSandbox,
          notes: gatewayResult.verificationNotes,
        })
        .returning();

      await tx.insert(paymentTransactions).values({
        schoolId,
        paymentId: pmt.id,
        providerCode: data.providerCode,
        transactionRef: gatewayResult.providerReference,
        eventType: gatewayResult.status === 'VERIFIED' ? 'PAYMENT_VERIFIED' : gatewayResult.status === 'FAILED' ? 'PAYMENT_FAILED' : 'PAYMENT_PENDING',
        amountCents,
        status: gatewayResult.status,
        webhookSignatureValid: true,
        payloadSummary: gatewayResult.verificationNotes,
      });

      let updatedInvoice = invoice;
      if (gatewayResult.status === 'VERIFIED') {
        const newPaid = invoice.paidCents + amountCents;
        const newBalance = Math.max(0, invoice.totalCents - newPaid);
        const newStatus = newBalance === 0 ? 'PAID' : 'PARTIALLY_PAID';
        const [invUpd] = await tx
          .update(invoices)
          .set({
            paidCents: newPaid,
            balanceCents: newBalance,
            status: newStatus,
          })
          .where(eq(invoices.id, invoice.id))
          .returning();
        updatedInvoice = invUpd;
      }

      return { pmt, updatedInvoice };
    });

    if (gatewayResult.status === 'VERIFIED') {
      const debitAccount = data.providerCode === 'CASH' || data.providerCode === 'BANK_TRANSFER' ? '1010' : '1020';
      await postDoubleEntryJournal({
        schoolId,
        entryDate: new Date().toISOString().slice(0, 10),
        description: `Verified fee receipt ${receiptNumber} (${student.studentCode}) via ${data.providerCode}`,
        sourceModule: 'PAYMENT',
        sourceId: result.pmt.id,
        createdByUserId: req.currentUser!.id,
        lines: [
          { accountCode: debitAccount, debitCents: amountCents, creditCents: 0, memo: gatewayResult.providerReference },
          { accountCode: '1100', debitCents: 0, creditCents: amountCents, memo: `Settle ${invoice.invoiceNumber}` },
        ],
      });

      await db.insert(notifications).values({
        schoolId,
        recipientRole: 'ACCOUNTANT',
        channel: 'IN_APP',
        eventType: 'PAYMENT_SUCCESS',
        title: `Fee Payment Received (${student.studentCode})`,
        message: `${(amountCents / 100).toLocaleString()} ETB collected via ${data.providerCode} · Receipt ${receiptNumber}.`,
      });
    } else if (gatewayResult.status === 'FAILED') {
      await db.insert(notifications).values({
        schoolId,
        recipientRole: 'ACCOUNTANT',
        channel: 'IN_APP',
        eventType: 'PAYMENT_FAILED',
        title: `Payment Declined (${student.studentCode})`,
        message: `${(amountCents / 100).toLocaleString()} ETB attempt via ${data.providerCode} failed verification.`,
      });
    }

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: `PAYMENT_${gatewayResult.status}`,
      entityType: 'PAYMENT',
      entityId: result.pmt.id,
      details: `${receiptNumber} | ${data.providerCode} | ${(amountCents / 100).toFixed(2)} ETB | Sandbox=${gatewayResult.isSandbox}`,
    });

    res.status(201).json({
      payment: result.pmt,
      invoice: result.updatedInvoice,
      checkoutUrl: gatewayResult.checkoutUrl,
      student: {
        studentCode: student.studentCode,
        fullName: student.fullName,
      },
    });
  } catch (error) {
    console.error('Error processing payment:', error);
    res.status(500).json({ error: 'Payment verification failed on server.' });
  }
});

// Signed webhook receiver for asynchronous Ethiopian gateways
router.post('/payments/webhook/:providerCode', async (req, res) => {
  const providerCode = req.params.providerCode.toUpperCase();
  const signature = (req.headers['x-chapa-signature'] || req.headers['x-webhook-signature']) as string | undefined;
  const rawBody = JSON.stringify(req.body || {});
  const isValid = verifyWebhookSignature(rawBody, signature, process.env.PAYMENT_WEBHOOK_SECRET);

  if (!isValid) {
    return res.status(401).json({ error: 'Invalid webhook signature.' });
  }

  const { txRef, status } = req.body as { txRef?: string; status?: string };
  if (!txRef) return res.status(400).json({ error: 'Missing transaction reference.' });

  try {
    const pmtRows = await db
      .select()
      .from(payments)
      .where(eq(payments.providerReference, txRef))
      .limit(1);
    if (pmtRows.length === 0) return res.status(404).json({ error: 'Transaction not found.' });
    const pmt = pmtRows[0];

    if (pmt.status === 'VERIFIED') {
      return res.json({ ok: true, idempotent: true });
    }

    const nextStatus = status === 'success' || status === 'VERIFIED' ? 'VERIFIED' : 'FAILED';
    await db
      .update(payments)
      .set({
        status: nextStatus,
        verifiedAt: nextStatus === 'VERIFIED' ? new Date() : null,
        verifiedByServer: nextStatus === 'VERIFIED',
      })
      .where(eq(payments.id, pmt.id));

    await db.insert(paymentTransactions).values({
      schoolId: pmt.schoolId,
      paymentId: pmt.id,
      providerCode,
      transactionRef: txRef,
      eventType: `WEBHOOK_${nextStatus}`,
      amountCents: pmt.amountCents,
      status: nextStatus,
      webhookSignatureValid: true,
      payloadSummary: 'Signed webhook processed',
    });

    if (nextStatus === 'VERIFIED') {
      const invRows = await db.select().from(invoices).where(eq(invoices.id, pmt.invoiceId)).limit(1);
      if (invRows.length > 0) {
        const inv = invRows[0];
        const newPaid = inv.paidCents + pmt.amountCents;
        const newBal = Math.max(0, inv.totalCents - newPaid);
        await db
          .update(invoices)
          .set({ paidCents: newPaid, balanceCents: newBal, status: newBal === 0 ? 'PAID' : 'PARTIALLY_PAID' })
          .where(eq(invoices.id, inv.id));
      }
    }

    res.json({ ok: true, status: nextStatus });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({ error: 'Failed to process payment webhook.' });
  }
});

router.post('/payments/:id/refund', requireAuth, requireSchool, requireRoles(['OWNER', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const paymentId = Number(req.params.id);
  const schoolId = req.currentUser!.schoolId!;
  const parsed = z.object({ reason: z.string().min(3) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Refund reason required.' });

  try {
    const pmtRows = await db
      .select()
      .from(payments)
      .where(and(eq(payments.id, paymentId), eq(payments.schoolId, schoolId)))
      .limit(1);
    if (pmtRows.length === 0) return res.status(404).json({ error: 'Payment not found.' });
    const pmt = pmtRows[0];
    if (pmt.status !== 'VERIFIED') return res.status(400).json({ error: 'Only verified payments can be refunded.' });

    const invRows = await db.select().from(invoices).where(eq(invoices.id, pmt.invoiceId)).limit(1);
    const inv = invRows[0];

    await db.transaction(async (tx) => {
      await tx.update(payments).set({ status: 'REFUNDED' }).where(eq(payments.id, pmt.id));
      await tx.insert(refunds).values({
        schoolId,
        paymentId: pmt.id,
        invoiceId: pmt.invoiceId,
        amountCents: pmt.amountCents,
        reason: parsed.data.reason,
        status: 'COMPLETED',
        processedByUserId: req.currentUser!.id,
      });
      if (inv) {
        const newPaid = Math.max(0, inv.paidCents - pmt.amountCents);
        const newBal = inv.totalCents - newPaid;
        await tx
          .update(invoices)
          .set({
            paidCents: newPaid,
            balanceCents: newBal,
            status: newPaid === 0 ? 'UNPAID' : 'PARTIALLY_PAID',
          })
          .where(eq(invoices.id, inv.id));
      }
    });

    await postDoubleEntryJournal({
      schoolId,
      entryDate: new Date().toISOString().slice(0, 10),
      description: `Refund of ${pmt.receiptNumber}: ${parsed.data.reason}`,
      sourceModule: 'REFUND',
      sourceId: pmt.id,
      createdByUserId: req.currentUser!.id,
      lines: [
        { accountCode: '1100', debitCents: pmt.amountCents, creditCents: 0, memo: 'Restore receivable upon refund' },
        { accountCode: '1020', debitCents: 0, creditCents: pmt.amountCents, memo: `Refund ${pmt.receiptNumber}` },
      ],
    });

    await recordAuditLog({
      schoolId,
      userId: req.currentUser!.id,
      userEmail: req.currentUser!.email,
      userRole: req.currentUser!.role,
      action: 'REFUND_PAYMENT',
      entityType: 'PAYMENT',
      entityId: pmt.id,
      details: `Refunded ${(pmt.amountCents / 100).toFixed(2)} ETB (${pmt.receiptNumber}): ${parsed.data.reason}`,
    });

    res.json({ ok: true });
  } catch (error) {
    console.error('Error processing refund:', error);
    res.status(500).json({ error: 'Failed to process refund.' });
  }
});

router.patch('/payment-providers/:id', requireAuth, requireSchool, requireRoles(['OWNER', 'ADMIN', 'ACCOUNTANT']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({
    isEnabled: z.boolean().optional(),
    merchantId: z.string().optional(),
    mode: z.enum(['SANDBOX', 'LIVE']).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid provider settings.' });
  try {
    const [updated] = await db
      .update(paymentProviders)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(paymentProviders.id, id), eq(paymentProviders.schoolId, req.currentUser!.schoolId!)))
      .returning();
    res.json({ provider: updated });
  } catch (error) {
    console.error('Error updating provider:', error);
    res.status(500).json({ error: 'Failed to update payment provider.' });
  }
});

export default router;
