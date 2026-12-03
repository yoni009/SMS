export type Locale = 'en' | 'am';

export function formatETB(cents: number | null | undefined, currency = 'ETB'): string {
  const value = (cents ?? 0) / 100;
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatCompactETB(cents: number | null | undefined): string {
  const value = (cents ?? 0) / 100;
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M ETB`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${(value / 1_000).toFixed(1)}k ETB`;
  }
  return `${value.toFixed(0)} ETB`;
}

export function formatAddisTime(dateInput: string | Date): string {
  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Addis_Ababa',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(d);
  } catch {
    return String(dateInput);
  }
}

export const DICTIONARY: Record<Locale, Record<string, string>> = {
  en: {
    brand: 'AddisCore ERP',
    overview: 'Overview',
    students: 'Students',
    parents: 'Parents',
    classes: 'Classes',
    academics: 'Academic Management',
    admissions: 'Admissions',
    library: 'Library',
    transport: 'Transport Fleet',
    studentCare: 'Clinic & Behavior',
    payments: 'Payments',
    invoices: 'Invoices',
    employees: 'Employees',
    attendance: 'Attendance',
    payroll: 'Payroll',
    inventory: 'Inventory',
    suppliers: 'Suppliers',
    expenses: 'Expenses',
    accounting: 'Accounting',
    reports: 'Reports',
    notifications: 'Notifications',
    settings: 'Settings',
    parentPortal: 'Parent Payment Portal',
    signIn: 'Sign in with Google',
    signOut: 'Sign out',
    totalIncome: 'Total Income',
    outstandingFees: 'Outstanding Fees',
    totalExpenses: 'Total Expenses',
    netOperatingIncome: 'Net Operating Income',
    activeStudents: 'Active Students',
    collectionRate: 'Collection Rate',
    inventoryValuation: 'Inventory Valuation',
    payrollExpenditure: 'Payroll Expenditure',
  },
  am: {
    brand: 'አዲስኮር ኢአርፒ',
    overview: 'አጠቃላይ እይታ',
    students: 'ተማሪዎች',
    parents: 'ወላጆች',
    classes: 'ክፍሎች',
    academics: 'የትምህርት አስተዳደር',
    admissions: 'ምዝገባና ማመልከቻ',
    library: 'ቤተ-መጽሐፍት',
    transport: 'ትራንስፖርት',
    studentCare: 'ክሊኒክና ስነ-ምግባር',
    payments: 'ክፍያዎች',
    invoices: 'ደረሰኞችና ሂሳብ',
    employees: 'ሰራተኞች',
    attendance: 'ክትትል (Attendance)',
    payroll: 'ደመወዝ',
    inventory: 'ንብረት ክምችት',
    suppliers: 'አቅራቢዎች',
    expenses: 'ወጪዎች',
    accounting: 'የሂሳብ መዝገብ',
    reports: 'ሪፖርቶች',
    notifications: 'ማሳወቂያዎች',
    settings: 'ቅንብሮች',
    parentPortal: 'የወላጅ ክፍያ መግቢያ',
    signIn: 'በGoogle ይግቡ',
    signOut: 'ውጣ',
    totalIncome: 'ጠቅላላ ገቢ',
    outstandingFees: 'ያልተከፈለ ክፍያ',
    totalExpenses: 'ጠቅላላ ወጪ',
    netOperatingIncome: 'የተጣራ ትርፍ',
    activeStudents: 'ንቁ ተማሪዎች',
    collectionRate: 'የክፍያ ስብሰባ መጠን',
    inventoryValuation: 'የንብረት ግምት',
    payrollExpenditure: 'የደመወዝ ወጪ',
  },
};

export function t(locale: Locale, key: string): string {
  return DICTIONARY[locale]?.[key] || DICTIONARY.en[key] || key;
}
