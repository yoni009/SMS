import { eq, and } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { chartOfAccounts, journalEntries, journalLines } from '../db/schema.ts';

export interface TaxBracket {
  minEtb: number;
  maxEtb: number | null;
  ratePercent: number;
  deductionEtb: number;
}

// Default Ethiopian Income Tax Proclamation progressive brackets (configurable per school)
export const DEFAULT_ETHIOPIAN_TAX_BRACKETS: TaxBracket[] = [
  { minEtb: 0, maxEtb: 600, ratePercent: 0, deductionEtb: 0 },
  { minEtb: 601, maxEtb: 1650, ratePercent: 10, deductionEtb: 60 },
  { minEtb: 1651, maxEtb: 3200, ratePercent: 15, deductionEtb: 142.5 },
  { minEtb: 3201, maxEtb: 5250, ratePercent: 20, deductionEtb: 302.5 },
  { minEtb: 5251, maxEtb: 7800, ratePercent: 25, deductionEtb: 565 },
  { minEtb: 7801, maxEtb: 10900, ratePercent: 30, deductionEtb: 955 },
  { minEtb: 10901, maxEtb: null, ratePercent: 35, deductionEtb: 1500 },
];

export function calculateIncomeTaxCents(
  taxableGrossCents: number,
  brackets: TaxBracket[]
): number {
  const taxableEtb = taxableGrossCents / 100;
  for (const b of brackets) {
    if (taxableEtb >= b.minEtb && (b.maxEtb === null || taxableEtb <= b.maxEtb)) {
      const taxEtb = Math.max(0, taxableEtb * (b.ratePercent / 100) - b.deductionEtb);
      return Math.round(taxEtb * 100);
    }
  }
  const top = brackets[brackets.length - 1];
  if (!top) return 0;
  const taxEtb = Math.max(0, taxableEtb * (top.ratePercent / 100) - top.deductionEtb);
  return Math.round(taxEtb * 100);
}

export const SYSTEM_ACCOUNTS = [
  { accountCode: '1010', name: 'Cash & Bank Balances', accountType: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1020', name: 'Mobile Money Clearing (Telebirr / CBE Birr / Chapa)', accountType: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1100', name: 'Accounts Receivable - Student Fees', accountType: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1200', name: 'School Inventory & Supplies Asset', accountType: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '2010', name: 'Accounts Payable - Suppliers & Vendors', accountType: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '2100', name: 'Salaries & Payroll Payable', accountType: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '2110', name: 'Income Tax & Pension Payable', accountType: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '3010', name: 'Owner Equity & Retained Surplus', accountType: 'EQUITY', normalBalance: 'CREDIT' },
  { accountCode: '4010', name: 'Tuition Fee Revenue', accountType: 'REVENUE', normalBalance: 'CREDIT' },
  { accountCode: '4020', name: 'Registration & Exam Fee Revenue', accountType: 'REVENUE', normalBalance: 'CREDIT' },
  { accountCode: '4030', name: 'Transport, Uniform & Books Revenue', accountType: 'REVENUE', normalBalance: 'CREDIT' },
  { accountCode: '4090', name: 'Fee Discounts & Scholarships (Contra-Revenue)', accountType: 'REVENUE', normalBalance: 'DEBIT' },
  { accountCode: '5010', name: 'Staff Salaries & Benefits Expense', accountType: 'EXPENSE', normalBalance: 'DEBIT' },
  { accountCode: '5020', name: 'Employer Pension Contribution Expense', accountType: 'EXPENSE', normalBalance: 'DEBIT' },
  { accountCode: '5030', name: 'Utilities, Rent & Maintenance Expense', accountType: 'EXPENSE', normalBalance: 'DEBIT' },
  { accountCode: '5040', name: 'Academic Supplies & Equipment Expense', accountType: 'EXPENSE', normalBalance: 'DEBIT' },
  { accountCode: '5090', name: 'General & Administrative Expenses', accountType: 'EXPENSE', normalBalance: 'DEBIT' },
] as const;

export async function ensureSchoolChartOfAccounts(schoolId: number) {
  try {
    const existing = await db
      .select()
      .from(chartOfAccounts)
      .where(eq(chartOfAccounts.schoolId, schoolId));

    if (existing.length > 0) return existing;

    const inserted = await db
      .insert(chartOfAccounts)
      .values(
        SYSTEM_ACCOUNTS.map((acc) => ({
          schoolId,
          accountCode: acc.accountCode,
          name: acc.name,
          accountType: acc.accountType,
          normalBalance: acc.normalBalance,
          isSystem: true,
        }))
      )
      .onConflictDoNothing()
      .returning();

    return inserted;
  } catch (error) {
    console.error('Failed to ensure chart of accounts:', error);
    throw new Error('Could not initialize school chart of accounts.', { cause: error });
  }
}

export async function postDoubleEntryJournal(params: {
  schoolId: number;
  entryDate: string;
  description: string;
  sourceModule: 'PAYMENT' | 'INVOICE' | 'REFUND' | 'EXPENSE' | 'PAYROLL' | 'INVENTORY' | 'MANUAL';
  sourceId?: number;
  createdByUserId?: number | null;
  lines: Array<{
    accountCode: string;
    debitCents: number;
    creditCents: number;
    memo?: string;
  }>;
}) {
  const totalDebit = params.lines.reduce((s, l) => s + l.debitCents, 0);
  const totalCredit = params.lines.reduce((s, l) => s + l.creditCents, 0);

  if (totalDebit !== totalCredit || totalDebit <= 0) {
    throw new Error(
      `Unbalanced double-entry journal: debits (${totalDebit}) must equal credits (${totalCredit}).`
    );
  }

  try {
    const accounts = await ensureSchoolChartOfAccounts(params.schoolId);
    const allAccounts =
      accounts.length > 0
        ? accounts
        : await db
            .select()
            .from(chartOfAccounts)
            .where(eq(chartOfAccounts.schoolId, params.schoolId));

    const codeToId = new Map<string, number>();
    for (const a of allAccounts) {
      codeToId.set(a.accountCode, a.id);
    }

    const entryNumber = `JE-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;

    const [entry] = await db
      .insert(journalEntries)
      .values({
        schoolId: params.schoolId,
        entryNumber,
        entryDate: params.entryDate,
        description: params.description,
        sourceModule: params.sourceModule,
        sourceId: params.sourceId ?? null,
        createdByUserId: params.createdByUserId ?? null,
      })
      .returning();

    const lineValues = params.lines.map((l) => {
      const accountId = codeToId.get(l.accountCode);
      if (!accountId) {
        throw new Error(`Account code ${l.accountCode} not found for school ${params.schoolId}`);
      }
      return {
        schoolId: params.schoolId,
        journalEntryId: entry.id,
        accountId,
        debitCents: l.debitCents,
        creditCents: l.creditCents,
        memo: l.memo || '',
      };
    });

    await db.insert(journalLines).values(lineValues);
    return entry;
  } catch (error) {
    console.error('Failed to post journal entry:', error);
    throw new Error('Failed to record double-entry accounting journal.', { cause: error });
  }
}

export async function getAccountByCode(schoolId: number, accountCode: string) {
  const rows = await db
    .select()
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.schoolId, schoolId), eq(chartOfAccounts.accountCode, accountCode)))
    .limit(1);
  return rows[0] || null;
}
