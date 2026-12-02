import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Package,
  PackageX,
  Plus,
  Printer,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatETB } from '../lib/i18n';
import {
  CsvExportButton,
  EmptyState,
  LoadingRows,
  Modal,
  NoticeBanner,
  SectionHeader,
  StatusLabel,
  exportToCsv,
} from './shared';

export function InventoryExpensesAccountingModule({
  view,
}: {
  view: 'inventory' | 'suppliers' | 'expenses' | 'accounting' | 'reports';
}) {
  const [invData, setInvData] = useState<{
    totalValuationCents: number;
    lowStockCount: number;
    outOfStockCount: number;
    items: Array<{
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
    movements: Array<{
      id: number;
      itemName: string;
      movementType: string;
      quantityDelta: number;
      referenceNote: string;
      createdAt: string;
    }>;
  } | null>(null);

  const [suppliers, setSuppliers] = useState<Array<{
    id: number;
    name: string;
    category: string;
    contactPerson: string;
    phone: string;
    tinNumber: string;
    balanceOwedCents: number;
    status: string;
  }>>([]);

  const [expData, setExpData] = useState<{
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
    budgets: Array<{ id: number; category: string; allocatedCents: number; notes: string }>;
  } | null>(null);

  const [acctData, setAcctData] = useState<{
    incomeStatement: { totalRevenueCents: number; totalExpenseCents: number; netOperatingIncomeCents: number };
    balanceSheet: { totalAssetsCents: number; totalLiabilitiesCents: number; netEquityCents: number };
    trialBalance: Array<{
      id: number;
      accountCode: string;
      name: string;
      accountType: string;
      totalDebitCents: number;
      totalCreditCents: number;
      netBalanceCents: number;
    }>;
    journalLedger: Array<{
      id: number;
      entryNumber: string;
      entryDate: string;
      description: string;
      sourceModule: string;
      lines: Array<{ id: number; accountCode: string; accountName: string; debitCents: number; creditCents: number }>;
    }>;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');

  const [showAddInv, setShowAddInv] = useState(false);
  const [showAddExp, setShowAddExp] = useState(false);
  const [showAddSup, setShowAddSup] = useState(false);

  const [invForm, setInvForm] = useState({
    name: '',
    category: 'TEXTBOOKS',
    quantityAvailable: 50,
    minStockLevel: 15,
    unitCostEtb: 450,
    storageLocation: 'Main Store',
  });

  const [expForm, setExpForm] = useState({
    category: 'MAINTENANCE',
    vendorName: '',
    description: '',
    amountEtb: 4500,
    paymentStatus: 'PAID',
  });

  const [supForm, setSupForm] = useState({
    name: '',
    category: 'Stationery & Books',
    contactPerson: '',
    phone: '+251 11',
    tinNumber: '',
    balanceOwedEtb: 0,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [invRes, supRes, expRes, accRes] = await Promise.all([
        apiFetch<NonNullable<typeof invData>>('/api/inventory'),
        apiFetch<{ suppliers: typeof suppliers }>('/api/suppliers'),
        apiFetch<NonNullable<typeof expData>>('/api/expenses'),
        apiFetch<NonNullable<typeof acctData>>('/api/accounting/statements'),
      ]);
      setInvData(invRes);
      setSuppliers(supRes.suppliers);
      setExpData(expRes);
      setAcctData(accRes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load financial & stock modules.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [view]);

  const handleStockMovement = async (itemId: number, movementType: 'PURCHASE' | 'ISSUED' | 'DAMAGED', qty = 5) => {
    try {
      await apiFetch(`/api/inventory/${itemId}/movement`, {
        method: 'POST',
        body: JSON.stringify({ movementType, quantity: qty, referenceNote: `${movementType} via ERP console` }),
      });
      setNotice(`Recorded ${movementType} (${qty} units).`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Stock update failed.');
    }
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          ...invForm,
          quantityAvailable: Number(invForm.quantityAvailable),
          minStockLevel: Number(invForm.minStockLevel),
          unitCostEtb: Number(invForm.unitCostEtb),
        }),
      });
      setShowAddInv(false);
      setNotice('Inventory item added.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add item.');
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({ ...expForm, amountEtb: Number(expForm.amountEtb) }),
      });
      setShowAddExp(false);
      setNotice('Expense recorded and double-entry journal posted.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record expense.');
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/suppliers', {
        method: 'POST',
        body: JSON.stringify({ ...supForm, balanceOwedEtb: Number(supForm.balanceOwedEtb) }),
      });
      setShowAddSup(false);
      setNotice('Supplier added.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add supplier.');
    }
  };

  return (
    <div className="space-y-6">
      <NoticeBanner notice={notice} error={errorMsg} onDismissNotice={() => setNotice('')} />

      {view === 'inventory' && invData && (
        <>
          <SectionHeader
            title="School Inventory & Asset Stock Control"
            description="Real-time stock valuation, automated low-stock alerts, branch transfers, and issuance tracking"
            actions={
              <>
                <CsvExportButton
                  onClick={() =>
                    exportToCsv(
                      'inventory.csv',
                      invData.items.map((i) => ({
                        Code: i.itemCode,
                        Item: i.name,
                        Category: i.category,
                        Qty: i.quantityAvailable,
                        UnitCostETB: (i.unitCostCents / 100).toFixed(2),
                        TotalValueETB: (i.totalValueCents / 100).toFixed(2),
                        Status: i.status,
                      }))
                    )
                  }
                />
                <button type="button" onClick={() => setShowAddInv(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Stock Item</span>
                </button>
              </>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="erp-card p-5 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Inventory Valuation</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                  {formatETB(invData.totalValuationCents)}
                </div>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-[#0066FF] flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <div className="erp-card p-5 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-amber-800">Low Stock Alerts</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-amber-800 mt-1.5">
                  {invData.lowStockCount}
                </div>
              </div>
              <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="erp-card p-5 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-rose-800">Out of Stock Items</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1.5">
                  {invData.outOfStockCount}
                </div>
              </div>
              <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <PackageX className="w-4 h-4" />
              </div>
            </div>
          </div>

          {invData.items.length === 0 ? (
            <div className="erp-card">
              <EmptyState title="Inventory catalog is empty" description="Add school textbooks, lab kits, uniforms, or ICT equipment to track stock." />
            </div>
          ) : (
            <div className="erp-table-wrap">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className="erp-th">Item Code</th>
                    <th className="erp-th">Asset / Supply</th>
                    <th className="erp-th">Location</th>
                    <th className="erp-th text-right">Qty / Min</th>
                    <th className="erp-th text-right">Total Value</th>
                    <th className="erp-th">Status</th>
                    <th className="erp-th text-right">Stock Movement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invData.items.map((it) => (
                    <tr key={it.id} className="hover:bg-[#F8FAFF] transition-colors">
                      <td className="erp-td font-mono font-semibold text-[#0052CC] whitespace-nowrap">{it.itemCode}</td>
                      <td className="erp-td">
                        <div className="font-semibold text-slate-900">{it.name}</div>
                        <div className="text-[11px] text-slate-500">{it.category} · {it.supplierName || 'Internal'}</div>
                      </td>
                      <td className="erp-td text-slate-600">{it.storageLocation}</td>
                      <td className="erp-td text-right font-mono tabular-nums">
                        <strong className="text-slate-900">{it.quantityAvailable}</strong>{' '}
                        <span className="text-slate-400">/ {it.minStockLevel}</span>
                      </td>
                      <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatETB(it.totalValueCents)}
                      </td>
                      <td className="erp-td"><StatusLabel status={it.status} /></td>
                      <td className="erp-td text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleStockMovement(it.id, 'PURCHASE', 10)}
                          className="px-2.5 py-1 text-xs font-semibold border border-[#BFDBFE] bg-[#EEF5FF] text-[#0052CC] rounded-md hover:bg-[#DCEBFF] cursor-pointer"
                        >
                          +10 Intake
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStockMovement(it.id, 'ISSUED', 2)}
                          className="px-2.5 py-1 text-xs font-medium border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                        >
                          -2 Issue
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {view === 'suppliers' && (
        <>
          <SectionHeader
            title="Approved Suppliers & Vendor Payables"
            description="Track Ethiopian publishers, ICT vendors, uniform suppliers, and outstanding payables"
            actions={
              <button type="button" onClick={() => setShowAddSup(true)} className="erp-btn-primary">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Supplier</span>
              </button>
            }
          />
          {suppliers.length === 0 ? (
            <div className="erp-card">
              <EmptyState title="No suppliers added" description="Register approved school vendors and TIN numbers to track payables." />
            </div>
          ) : (
            <div className="erp-table-wrap">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className="erp-th">Supplier</th>
                    <th className="erp-th">Category</th>
                    <th className="erp-th">Contact & TIN</th>
                    <th className="erp-th text-right">Balance Owed</th>
                    <th className="erp-th">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F8FAFF] transition-colors">
                      <td className="erp-td font-semibold text-slate-900">{s.name}</td>
                      <td className="erp-td text-slate-600">{s.category}</td>
                      <td className="erp-td text-slate-600">
                        {s.contactPerson} · <span className="font-mono">{s.phone}</span> · TIN {s.tinNumber || '—'}
                      </td>
                      <td className="erp-td text-right font-mono tabular-nums font-bold text-rose-700">
                        {formatETB(s.balanceOwedCents)}
                      </td>
                      <td className="erp-td"><StatusLabel status={s.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {view === 'expenses' && expData && (
        <>
          <SectionHeader
            title="Operating Expenses & Budget Control"
            description="Every recorded expense automatically posts balanced debits and credits to the General Ledger"
            actions={
              <>
                <CsvExportButton
                  onClick={() =>
                    exportToCsv(
                      'expenses.csv',
                      expData.expenses.map((e) => ({
                        Number: e.expenseNumber,
                        Category: e.category,
                        Vendor: e.vendorName,
                        Description: e.description,
                        AmountETB: (e.amountCents / 100).toFixed(2),
                        Date: e.expenseDate,
                        Status: e.paymentStatus,
                      }))
                    )
                  }
                />
                <button type="button" onClick={() => setShowAddExp(true)} className="erp-btn-primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Expense</span>
                </button>
              </>
            }
          />
          {expData.expenses.length === 0 ? (
            <div className="erp-card">
              <EmptyState title="No expenses recorded" description="Log school operating expenditures to maintain live General Ledger alignment." />
            </div>
          ) : (
            <div className="erp-table-wrap">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className="erp-th">Expense #</th>
                    <th className="erp-th">Category & Vendor</th>
                    <th className="erp-th">Description</th>
                    <th className="erp-th">Date</th>
                    <th className="erp-th text-right">Amount</th>
                    <th className="erp-th">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expData.expenses.map((ex) => (
                    <tr key={ex.id} className="hover:bg-[#F8FAFF] transition-colors">
                      <td className="erp-td font-mono font-semibold text-[#0052CC] whitespace-nowrap">{ex.expenseNumber}</td>
                      <td className="erp-td">
                        <div className="font-semibold text-slate-900">{ex.vendorName}</div>
                        <div className="text-[11px] text-slate-500">{ex.category}</div>
                      </td>
                      <td className="erp-td text-slate-600">{ex.description}</td>
                      <td className="erp-td font-mono text-slate-600 whitespace-nowrap">{ex.expenseDate}</td>
                      <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatETB(ex.amountCents)}
                      </td>
                      <td className="erp-td"><StatusLabel status={ex.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {(view === 'accounting' || view === 'reports') && acctData && (
        <>
          <SectionHeader
            title={view === 'reports' ? 'Executive Financial Statements & Export Center' : 'Double-Entry General Ledger & Trial Balance'}
            description="Balanced asset, liability, equity, revenue, and expense accounts derived directly from journal postings"
            actions={
              <>
                <CsvExportButton
                  label="Export Trial Balance"
                  onClick={() =>
                    exportToCsv(
                      'trial-balance.csv',
                      acctData.trialBalance.map((a) => ({
                        Code: a.accountCode,
                        Account: a.name,
                        Type: a.accountType,
                        DebitETB: (a.totalDebitCents / 100).toFixed(2),
                        CreditETB: (a.totalCreditCents / 100).toFixed(2),
                        NetBalanceETB: (a.netBalanceCents / 100).toFixed(2),
                      }))
                    )
                  }
                />
                <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Statements</span>
                </button>
              </>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="erp-card overflow-hidden">
              <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80">
                <h3 className="text-sm font-bold text-slate-900">Income Statement Summary</h3>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div className="flex justify-between items-center font-mono tabular-nums pb-2.5 border-b border-slate-100">
                  <span className="font-sans text-slate-600">Net Recognized Revenue</span>
                  <span className="font-bold text-[#0066FF]">{formatETB(acctData.incomeStatement.totalRevenueCents)}</span>
                </div>
                <div className="flex justify-between items-center font-mono tabular-nums pb-2.5 border-b border-slate-100">
                  <span className="font-sans text-slate-600">Total Operating & Payroll Expenses</span>
                  <span className="font-bold text-rose-700">{formatETB(acctData.incomeStatement.totalExpenseCents)}</span>
                </div>
                <div className="flex justify-between items-center font-mono tabular-nums px-3.5 py-2.5 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE]">
                  <span className="font-sans font-bold text-[#003D99]">Net Operating Surplus / (Deficit)</span>
                  <span className="text-sm font-bold text-[#0052CC]">{formatETB(acctData.incomeStatement.netOperatingIncomeCents)}</span>
                </div>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80">
                <h3 className="text-sm font-bold text-slate-900">Balance Sheet Summary</h3>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div className="flex justify-between items-center font-mono tabular-nums pb-2.5 border-b border-slate-100">
                  <span className="font-sans text-slate-600">Total Assets (Cash, Clearing, Receivables)</span>
                  <span className="font-bold text-slate-900">{formatETB(acctData.balanceSheet.totalAssetsCents)}</span>
                </div>
                <div className="flex justify-between items-center font-mono tabular-nums pb-2.5 border-b border-slate-100">
                  <span className="font-sans text-slate-600">Total Liabilities (Payables, Tax & Pension)</span>
                  <span className="font-bold text-slate-900">{formatETB(acctData.balanceSheet.totalLiabilitiesCents)}</span>
                </div>
                <div className="flex justify-between items-center font-mono tabular-nums px-3.5 py-2.5 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE]">
                  <span className="font-sans font-bold text-[#003D99]">Net Institutional Equity</span>
                  <span className="text-sm font-bold text-[#0052CC]">{formatETB(acctData.balanceSheet.netEquityCents)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="erp-table-wrap">
            <div className="px-5 py-3.5 border-b border-slate-200/80 bg-[#FAFCFF] text-xs font-bold uppercase tracking-wider text-slate-500">
              Chart of Accounts — Trial Balance
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="erp-th">Code</th>
                  <th className="erp-th">Account Name</th>
                  <th className="erp-th">Type</th>
                  <th className="erp-th text-right">Total Debits</th>
                  <th className="erp-th text-right">Total Credits</th>
                  <th className="erp-th text-right">Net Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {acctData.trialBalance.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFF] transition-colors">
                    <td className="erp-td font-mono font-semibold text-[#0052CC]">{a.accountCode}</td>
                    <td className="erp-td font-semibold text-slate-900">{a.name}</td>
                    <td className="erp-td text-slate-500">{a.accountType}</td>
                    <td className="erp-td text-right font-mono tabular-nums text-slate-700">{formatETB(a.totalDebitCents)}</td>
                    <td className="erp-td text-right font-mono tabular-nums text-slate-700">{formatETB(a.totalCreditCents)}</td>
                    <td className="erp-td text-right font-mono tabular-nums font-bold text-slate-900">{formatETB(a.netBalanceCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#0066FF]" />
              <h3 className="text-sm font-bold text-slate-900">Recent Double-Entry Journal Postings</h3>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {acctData.journalLedger.slice(0, 12).map((je) => (
                <div key={je.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#0052CC]">{je.entryNumber}</span>
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF5FF] text-[#0052CC] border border-[#BFDBFE] rounded">
                        {je.sourceModule}
                      </span>
                    </div>
                    <span className="font-mono text-slate-500">{je.entryDate}</span>
                  </div>
                  <div className="text-slate-700 font-medium">{je.description}</div>
                  <div className="bg-[#F8FAFF] border border-slate-200/80 rounded-lg overflow-hidden">
                    <div className="grid grid-cols-12 px-3 py-1.5 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <span className="col-span-6">Ledger Account</span>
                      <span className="col-span-3 text-right">Debit (Dr)</span>
                      <span className="col-span-3 text-right">Credit (Cr)</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {je.lines.map((l) => (
                        <div key={l.id} className="grid grid-cols-12 px-3 py-1.5 font-mono text-[11px] tabular-nums">
                          <span className="col-span-6 text-slate-700 truncate">
                            <span className="text-[#0052CC] font-semibold mr-1.5">{l.accountCode}</span>
                            {l.accountName}
                          </span>
                          <span className="col-span-3 text-right font-semibold text-slate-900">
                            {l.debitCents > 0 ? formatETB(l.debitCents) : '—'}
                          </span>
                          <span className="col-span-3 text-right font-semibold text-[#0052CC]">
                            {l.creditCents > 0 ? formatETB(l.creditCents) : '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {loading && <LoadingRows />}

      {/* Modals */}
      <Modal open={showAddInv} onClose={() => setShowAddInv(false)} title="Add Inventory Asset / Supply">
        <form onSubmit={handleAddInventory} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Item Name</label>
            <input required value={invForm.name} onChange={(e) => setInvForm({ ...invForm, name: e.target.value })} className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select value={invForm.category} onChange={(e) => setInvForm({ ...invForm, category: e.target.value })} className="erp-select w-full">
                {['TEXTBOOKS', 'EXERCISE_BOOKS', 'STATIONERY', 'UNIFORMS', 'COMPUTERS', 'LAB_EQUIPMENT', 'FURNITURE', 'SPORTS', 'CLEANING', 'OFFICE'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Unit Cost (ETB)</label>
              <input type="number" required value={invForm.unitCostEtb} onChange={(e) => setInvForm({ ...invForm, unitCostEtb: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Initial Qty</label>
              <input type="number" required value={invForm.quantityAvailable} onChange={(e) => setInvForm({ ...invForm, quantityAvailable: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Min Alert Level</label>
              <input type="number" required value={invForm.minStockLevel} onChange={(e) => setInvForm({ ...invForm, minStockLevel: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Location</label>
              <input value={invForm.storageLocation} onChange={(e) => setInvForm({ ...invForm, storageLocation: e.target.value })} className="erp-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddInv(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Item</button>
          </div>
        </form>
      </Modal>

      <Modal open={showAddExp} onClose={() => setShowAddExp(false)} title="Record School Operating Expense">
        <form onSubmit={handleAddExpense} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="erp-select w-full">
                {['ELECTRICITY', 'WATER', 'INTERNET', 'RENT', 'MAINTENANCE', 'SUPPLIES', 'EQUIPMENT', 'TRANSPORT', 'MARKETING', 'OTHER'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount (ETB)</label>
              <input type="number" required value={expForm.amountEtb} onChange={(e) => setExpForm({ ...expForm, amountEtb: Number(e.target.value) })} className="erp-input font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Vendor / Payee</label>
            <input required value={expForm.vendorName} onChange={(e) => setExpForm({ ...expForm, vendorName: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input required value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="erp-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddExp(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Post Expense</button>
          </div>
        </form>
      </Modal>

      <Modal open={showAddSup} onClose={() => setShowAddSup(false)} title="Register Approved Supplier">
        <form onSubmit={handleAddSupplier} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Supplier Company Name</label>
            <input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="erp-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contact Person</label>
              <input required value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input required value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="erp-input font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddSup(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
