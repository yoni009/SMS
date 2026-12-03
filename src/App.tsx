import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  School,
  BookOpen,
  CreditCard,
  FileText,
  Briefcase,
  Clock,
  Wallet,
  Package,
  Truck,
  Receipt,
  BookMarked,
  BarChart3,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  Globe,
  Search,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  PanelLeftClose,
  PanelLeftOpen,
  UserPlus,
  Library,
  Bus,
  HeartPulse,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase';
import { apiFetch, setRoleViewHeader, setDemoPreviewMode } from './lib/api';
import { Locale, t } from './lib/i18n';
import { OverviewDashboard } from './components/OverviewDashboard';
import { StudentsModule } from './components/StudentsModule';
import { FinanceModule } from './components/FinanceModule';
import { HrPayrollModule } from './components/HrPayrollModule';
import { InventoryExpensesAccountingModule } from './components/InventoryExpensesAccountingModule';
import { AcademicsNotificationsSettingsModule } from './components/AcademicsNotificationsSettingsModule';
import { CampusServicesModule } from './components/CampusServicesModule';
import { CommandPalette } from './components/CommandPalette';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallControls';

interface MeResponse {
  user: {
    id: number;
    email: string;
    fullName: string;
    role: string;
    schoolId: number | null;
    locale: Locale;
  };
  effectiveRole: string;
  school: {
    id: number;
    name: string;
    code: string;
    currency: string;
    timezone: string;
    demoSeeded: boolean;
  } | null;
  schools: Array<{ id: number; name: string; code: string; status: string; city: string }>;
  branches: Array<{ id: number; name: string; code: string; address: string; phone: string; isMain: boolean }>;
  grades: Array<{ id: number; name: string; levelOrder: number }>;
}

type NavKey =
  | 'overview'
  | 'students'
  | 'parents'
  | 'classes'
  | 'academics'
  | 'admissions'
  | 'library'
  | 'transport'
  | 'studentCare'
  | 'payments'
  | 'invoices'
  | 'employees'
  | 'attendance'
  | 'payroll'
  | 'inventory'
  | 'suppliers'
  | 'expenses'
  | 'accounting'
  | 'reports'
  | 'notifications'
  | 'settings'
  | 'parentPortal';

type NavGroup = 'Command' | 'Students & Academics' | 'Campus Services' | 'Treasury & Billing' | 'People & Stock' | 'Governance';

const NAV_ITEMS: Array<{
  key: NavKey;
  group: NavGroup;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}> = [
  { key: 'overview', group: 'Command', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN'] },
  { key: 'students', group: 'Students & Academics', icon: Users, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'TEACHER', 'ACCOUNTANT'] },
  { key: 'parents', group: 'Students & Academics', icon: UserCheck, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'ACCOUNTANT'] },
  { key: 'classes', group: 'Students & Academics', icon: School, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'TEACHER'] },
  { key: 'academics', group: 'Students & Academics', icon: BookOpen, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'TEACHER', 'PARENT', 'STUDENT'] },
  { key: 'admissions', group: 'Campus Services', icon: UserPlus, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'ACCOUNTANT'] },
  { key: 'library', group: 'Campus Services', icon: Library, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'TEACHER', 'STUDENT'] },
  { key: 'transport', group: 'Campus Services', icon: Bus, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'ACCOUNTANT', 'PARENT'] },
  { key: 'studentCare', group: 'Campus Services', icon: HeartPulse, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'TEACHER', 'PARENT'] },
  { key: 'parentPortal', group: 'Treasury & Billing', icon: CreditCard, roles: ['SUPER_ADMIN', 'OWNER', 'PARENT', 'STUDENT', 'ACCOUNTANT'] },
  { key: 'payments', group: 'Treasury & Billing', icon: CreditCard, roles: ['SUPER_ADMIN', 'OWNER', 'ACCOUNTANT', 'ADMIN'] },
  { key: 'invoices', group: 'Treasury & Billing', icon: FileText, roles: ['SUPER_ADMIN', 'OWNER', 'ACCOUNTANT', 'ADMIN'] },
  { key: 'expenses', group: 'Treasury & Billing', icon: Receipt, roles: ['SUPER_ADMIN', 'OWNER', 'ACCOUNTANT'] },
  { key: 'accounting', group: 'Treasury & Billing', icon: BookMarked, roles: ['SUPER_ADMIN', 'OWNER', 'ACCOUNTANT'] },
  { key: 'reports', group: 'Treasury & Billing', icon: BarChart3, roles: ['SUPER_ADMIN', 'OWNER', 'ACCOUNTANT', 'ADMIN'] },
  { key: 'employees', group: 'People & Stock', icon: Briefcase, roles: ['SUPER_ADMIN', 'OWNER', 'HR_MANAGER', 'ADMIN'] },
  { key: 'attendance', group: 'People & Stock', icon: Clock, roles: ['SUPER_ADMIN', 'OWNER', 'HR_MANAGER', 'ADMIN'] },
  { key: 'payroll', group: 'People & Stock', icon: Wallet, roles: ['SUPER_ADMIN', 'OWNER', 'HR_MANAGER', 'ACCOUNTANT'] },
  { key: 'inventory', group: 'People & Stock', icon: Package, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'ACCOUNTANT'] },
  { key: 'suppliers', group: 'People & Stock', icon: Truck, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'ACCOUNTANT'] },
  { key: 'notifications', group: 'Governance', icon: Bell, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'TEACHER', 'PARENT', 'STUDENT'] },
  { key: 'settings', group: 'Governance', icon: Settings, roles: ['SUPER_ADMIN', 'OWNER', 'ADMIN'] },
];

const NAV_GROUPS: NavGroup[] = ['Command', 'Students & Academics', 'Campus Services', 'Treasury & Billing', 'People & Stock', 'Governance'];

function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="28" height="28" rx="7" fill="#0066FF" />
      <path d="M14 6L21 10V18L14 22L7 18V10L14 6Z" stroke="white" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M14 14L21 10M14 14V22M14 14L7 10" stroke="#99D6FF" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export default function App() {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [previewBypass, setPreviewBypass] = useState(false);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loadingMe, setLoadingMe] = useState(false);
  const [activeNav, setActiveNav] = useState<NavKey>('overview');
  const [locale, setLocale] = useState<Locale>('en');
  const [roleView, setRoleView] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [preselectedStudentCode, setPreselectedStudentCode] = useState<string | undefined>(undefined);
  const [quickStudentJump, setQuickStudentJump] = useState('');
  const [authError, setAuthError] = useState('');
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [heroShowcaseTab, setHeroShowcaseTab] = useState<'ledger' | 'checkout' | 'payroll'>('ledger');
  const [heroPreviewStudent, setHeroPreviewStudent] = useState<'STU-2026-004' | 'STU-2026-001' | 'STU-2026-007'>('STU-2026-004');
  const [heroPreviewGateway, setHeroPreviewGateway] = useState('Telebirr');

  const [newSchool, setNewSchool] = useState({
    name: '',
    code: '',
    email: '',
    phone: '+251 11 ',
    address: '',
    city: 'Addis Ababa',
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      if (user) {
        setDemoPreviewMode(false);
        setPreviewBypass(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const enterDemoPreview = () => {
    setDemoPreviewMode(true);
    setPreviewBypass(true);
    setMe({
      user: {
        id: 0,
        email: 'owner@ethiomoderndemo.edu.et',
        fullName: 'Abebe Tadesse (Owner Preview)',
        role: 'OWNER',
        schoolId: 1,
        locale: 'en',
      },
      effectiveRole: 'OWNER',
      school: {
        id: 1,
        name: 'Ethio-Modern Academy',
        code: 'EMA-2026',
        currency: 'ETB',
        timezone: 'Africa/Addis_Ababa',
        demoSeeded: true,
      },
      schools: [{ id: 1, name: 'Ethio-Modern Academy', code: 'EMA-2026', status: 'ACTIVE', city: 'Addis Ababa' }],
      branches: [
        { id: 1, name: 'Bole Main Campus', code: 'BOLE-MAIN', address: 'Bole Medhanialem', phone: '+251 11 667 4401', isMain: true },
        { id: 2, name: 'CMC Campus', code: 'CMC-BR2', address: 'CMC Michael', phone: '+251 11 667 4402', isMain: false },
      ],
      grades: [
        { id: 1, name: 'Grade 8', levelOrder: 8 },
        { id: 2, name: 'Grade 9', levelOrder: 9 },
        { id: 3, name: 'Grade 10', levelOrder: 10 },
      ],
    });
    setRoleView('OWNER');
  };

  const loadContext = async () => {
    if (!auth.currentUser) {
      if (!previewBypass) setMe(null);
      return;
    }
    setLoadingMe(true);
    setAuthError('');
    try {
      const data = await apiFetch<MeResponse>('/api/me');
      setMe(data);
      if (data.user.locale === 'am' || data.user.locale === 'en') {
        setLocale(data.user.locale);
      }
      if (!roleView) {
        setRoleView(data.effectiveRole);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to connect to AddisCore ERP server.');
    } finally {
      setLoadingMe(false);
    }
  };

  useEffect(() => {
    if (fbUser) {
      loadContext();
    } else if (!previewBypass) {
      setMe(null);
    }
  }, [fbUser]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    setRoleViewHeader(null);
    setRoleView('');
    setDemoPreviewMode(false);
    setPreviewBypass(false);
    setMe(null);
    await signOut(auth);
  };

  const handleSeedDemo = async () => {
    setOnboardingBusy(true);
    setAuthError('');
    try {
      await apiFetch('/api/schools/seed-demo', { method: 'POST' });
      await loadContext();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to initialize demo school.');
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleCreateFirstSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardingBusy(true);
    setAuthError('');
    try {
      await apiFetch('/api/schools', { method: 'POST', body: JSON.stringify(newSchool) });
      await loadContext();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to register school.');
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleLocaleToggle = async () => {
    const next: Locale = locale === 'en' ? 'am' : 'en';
    setLocale(next);
    try {
      await apiFetch('/api/me/locale', { method: 'PATCH', body: JSON.stringify({ locale: next }) });
    } catch {
      // Non-blocking preference save
    }
  };

  const handleRoleSwitch = async (nextRole: string) => {
    setRoleView(nextRole);
    setRoleViewHeader(nextRole);
    const allowed = NAV_ITEMS.filter((item) => item.roles.includes(nextRole));
    if (!allowed.some((i) => i.key === activeNav) && allowed[0]) {
      setActiveNav(allowed[0].key);
    }
    if (!previewBypass) {
      await loadContext();
    }
  };

  const handleQuickStudentJump = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickStudentJump.trim().toUpperCase();
    if (!cleaned) return;
    setPreselectedStudentCode(cleaned);
    setActiveNav('parentPortal');
    setQuickStudentJump('');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-xs text-slate-500">
        Loading AddisCore ERP...
      </div>
    );
  }

  // Enterprise Landing / Entry Screen
  if (!fbUser && !previewBypass) {
    return (
      <div className="min-h-screen bg-[#F8FAFF] text-slate-900 flex flex-col">
        {/* 3-Zone Top Bar Contract */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
            <a href="#top" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <BrandMark />
              <span className="font-display text-base font-bold tracking-tight text-slate-900">
                AddisCore
              </span>
            </a>

            <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setHeroShowcaseTab('ledger')}
                data-active={heroShowcaseTab === 'ledger'}
                className={`erp-nav-link whitespace-nowrap shrink-0 cursor-pointer ${heroShowcaseTab === 'ledger' ? 'text-[#0066FF] font-semibold' : 'hover:text-slate-900'}`}
              >
                General Ledger
              </button>
              <button
                type="button"
                onClick={() => setHeroShowcaseTab('checkout')}
                data-active={heroShowcaseTab === 'checkout'}
                className={`erp-nav-link whitespace-nowrap shrink-0 cursor-pointer ${heroShowcaseTab === 'checkout' ? 'text-[#0066FF] font-semibold' : 'hover:text-slate-900'}`}
              >
                Student-ID Pay
              </button>
              <button
                type="button"
                onClick={() => setHeroShowcaseTab('payroll')}
                data-active={heroShowcaseTab === 'payroll'}
                className={`erp-nav-link whitespace-nowrap shrink-0 cursor-pointer ${heroShowcaseTab === 'payroll' ? 'text-[#0066FF] font-semibold' : 'hover:text-slate-900'}`}
              >
                Ethiopian Payroll
              </button>
              <a href="#capabilities" className="erp-nav-link hover:text-slate-900 whitespace-nowrap shrink-0">
                Architecture
              </a>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <PWAInstallButton variant="compact" />
              <button type="button" onClick={handleSignIn} className="erp-btn-primary text-xs sm:text-[13px]">
                Sign in with Google
              </button>
            </div>
          </div>
        </header>
        <OfflineIndicator />

        {/* Full-Width Split Hero */}
        <main id="top" className="flex-1 erp-hero-grid">
          <section className="max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="text-xs font-semibold text-[#0066FF] tracking-wide uppercase">
                Ethiopian & International School ERP
              </div>

              <h1
                className="font-display font-extrabold text-slate-900 tracking-tight leading-[1.08]"
                style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.25rem)', textWrap: 'balance' }}
              >
                Institutional command from admission to general ledger.
              </h1>

              <p className="text-[15px] text-slate-600 leading-relaxed max-w-xl">
                Built for multi-branch Ethiopian and international schools. Unify student registration, class fee ledgers, Student-ID fee settlement, progressive tax and pension payroll, inventory valuation, and double-entry accounting in one real-time platform.
              </p>

              {authError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button type="button" onClick={enterDemoPreview} className="erp-btn-primary px-5 py-3 text-sm">
                  <span>Explore Live ERP Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <PWAInstallButton variant="hero" />
                <button type="button" onClick={handleSignIn} className="erp-btn-secondary px-5 py-3 text-sm">
                  Sign in with Google
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 pt-2">
                <span>ETB Double-Entry Ledger</span>
                <span aria-hidden="true">·</span>
                <span>Sandbox Payment Portal Ready</span>
                <span aria-hidden="true">·</span>
                <span>Bilingual EN / አማ</span>
              </div>
            </div>

            {/* Interactive Live Product Preview Window */}
            <div className="lg:col-span-6">
              <div className="bg-white border border-[#D0E2FF] rounded-2xl shadow-[0_24px_60px_rgba(0,102,255,0.11)] overflow-hidden">
                <div className="px-5 py-3.5 bg-[#FAFCFF] border-b border-slate-200/80 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <BrandMark />
                    <span>Ethio-Modern Academy</span>
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 bg-[#F1F6FF] border border-[#DCEBFF] rounded-lg">
                    {[
                      { id: 'ledger' as const, label: 'Executive' },
                      { id: 'checkout' as const, label: 'Student-ID Pay' },
                      { id: 'payroll' as const, label: 'Payroll' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHeroShowcaseTab(tab.id)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                          heroShowcaseTab === tab.id
                            ? 'bg-[#0066FF] text-white shadow-xs'
                            : 'text-slate-600 hover:text-[#0052CC]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {heroShowcaseTab === 'ledger' && (
                  <div key="ledger" className="erp-view-enter p-6 space-y-5">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCEBFF]">
                        <div className="text-[11px] text-slate-500 font-medium">Collected Income</div>
                        <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">ETB 264,500</div>
                        <div className="text-[11px] text-[#0066FF] font-semibold mt-1">87% Collection</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white border border-slate-200/90">
                        <div className="text-[11px] text-slate-500 font-medium">Receivables</div>
                        <div className="text-base font-bold font-mono tabular-nums text-rose-600 mt-1">ETB 39,500</div>
                        <div className="text-[11px] text-slate-500 mt-1">5 Open Invoices</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white border border-slate-200/90">
                        <div className="text-[11px] text-slate-500 font-medium">Net Surplus</div>
                        <div className="text-base font-bold font-mono tabular-nums text-[#0052CC] mt-1">ETB 109,531</div>
                        <div className="text-[11px] text-slate-500 mt-1">Balanced GL</div>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">Grade 10 — Section A Collection</span>
                        <span className="font-mono font-semibold text-[#0066FF] tabular-nums">92%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-[#0066FF] rounded-full w-[92%] transition-all duration-500" />
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-semibold text-slate-800">Grade 9 — Section A Collection</span>
                        <span className="font-mono font-semibold text-[#00B4FF] tabular-nums">84%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-[#00B4FF] rounded-full w-[84%] transition-all duration-500" />
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">12 Students · 8 Staff · 2 Campuses Ready</span>
                      <button type="button" onClick={enterDemoPreview} className="font-semibold text-[#0066FF] hover:underline cursor-pointer">
                        Open Live Dashboard →
                      </button>
                    </div>
                  </div>
                )}

                {heroShowcaseTab === 'checkout' && (
                  <div key="checkout" className="erp-view-enter p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500 font-medium">Test Student ID Lookup:</span>
                      <div className="flex items-center gap-1.5">
                        {(['STU-2026-004', 'STU-2026-001', 'STU-2026-007'] as const).map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setHeroPreviewStudent(code)}
                            className={`px-2 py-0.5 font-mono rounded border transition-colors cursor-pointer ${
                              heroPreviewStudent === code
                                ? 'bg-[#EEF5FF] border-[#0066FF] text-[#0052CC] font-semibold'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#BFDBFE]'
                            }`}
                          >
                            {code}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-4 rounded-xl bg-[#F8FAFF] border border-[#DCEBFF]">
                      <div>
                        <div className="text-[11px] font-mono font-semibold text-[#0052CC]">{heroPreviewStudent}</div>
                        <div className="text-sm font-bold text-slate-900">
                          {heroPreviewStudent === 'STU-2026-004'
                            ? 'Hanna Tesfaye · Grade 9'
                            : heroPreviewStudent === 'STU-2026-001'
                              ? 'Abel Abebe Bikila · Grade 10'
                              : 'Bereket Alemu · Grade 8'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Outstanding Tuition</div>
                        <div className="text-base font-bold font-mono tabular-nums text-rose-600">
                          {heroPreviewStudent === 'STU-2026-004'
                            ? 'ETB 13,500.00'
                            : heroPreviewStudent === 'STU-2026-001'
                              ? 'ETB 11,500.00'
                              : 'ETB 6,800.00'}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {['Telebirr', 'CBE Birr', 'Chapa'].map((gw) => {
                        const active = heroPreviewGateway === gw;
                        return (
                          <button
                            key={gw}
                            type="button"
                            onClick={() => setHeroPreviewGateway(gw)}
                            className={`p-3 text-left rounded-lg border transition-all cursor-pointer ${
                              active
                                ? 'border-[#0066FF] bg-[#EEF5FF] text-[#0052CC] font-semibold shadow-[0_0_0_2px_rgba(0,102,255,0.1)]'
                                : 'border-slate-200 text-slate-700 hover:border-[#BFDBFE]'
                            }`}
                          >
                            <div>{gw}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">Sandbox Ready</div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0066FF]" />
                        {heroPreviewGateway} Digital Receipt + GL Posting
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPreselectedStudentCode(heroPreviewStudent);
                          enterDemoPreview();
                          setActiveNav('parentPortal');
                        }}
                        className="font-semibold text-[#0066FF] hover:underline cursor-pointer"
                      >
                        Try Checkout →
                      </button>
                    </div>
                  </div>
                )}

                {heroShowcaseTab === 'payroll' && (
                  <div key="payroll" className="erp-view-enter p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <div className="text-xs font-bold text-slate-900">Payroll Period: 2026-12 (Tahsas 2019)</div>
                        <div className="text-[11px] text-slate-500">Ethiopian Progressive Tax & 7% / 11% Statutory Pension</div>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-[#EEF5FF] text-[#0052CC] border border-[#BFDBFE]">
                        DISBURSED
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                      <div className="p-3 rounded-lg bg-[#F8FAFF] border border-[#DCEBFF]">
                        <div className="text-[11px] font-sans text-slate-500">Gross Payroll</div>
                        <div className="text-sm font-bold text-slate-900 mt-1">ETB 124,000.00</div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#F8FAFF] border border-[#DCEBFF]">
                        <div className="text-[11px] font-sans text-slate-500">Net Disbursed</div>
                        <div className="text-sm font-bold text-[#0052CC] mt-1">ETB 89,431.00</div>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Includes Printable Employee Payslips</span>
                      <button
                        type="button"
                        onClick={() => {
                          enterDemoPreview();
                          setActiveNav('payroll');
                        }}
                        className="font-semibold text-[#0066FF] hover:underline cursor-pointer"
                      >
                        Inspect Payroll →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 4-Column Architectural Capabilities Strip */}
          <section id="capabilities" className="max-w-7xl mx-auto px-6 lg:px-10 pb-16">
            <div className="erp-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
              {[
                {
                  num: '01',
                  title: 'Double-Entry Treasury',
                  desc: 'Automated journal entries, chart of accounts, trial balance, income statement, and balance sheet.',
                },
                {
                  num: '02',
                  title: 'Student-ID Fee Settlement',
                  desc: 'Lookup tuition balances by Student ID with Telebirr, CBE Birr, Chapa, ArifPay, and SantimPay adapters.',
                },
                {
                  num: '03',
                  title: 'Ethiopian HR & Payroll',
                  desc: 'QR staff attendance, leave approvals, progressive income tax, 7%/11% pension, and digital payslips.',
                },
                {
                  num: '04',
                  title: 'Multi-Campus Governance',
                  desc: 'Strict tenant isolation across branches, 8 RBAC portals, inventory valuation, and audit logging.',
                },
              ].map((cap) => (
                <div key={cap.num} className="p-6 space-y-2">
                  <div className="font-mono text-xs font-bold text-[#0066FF]">{cap.num}</div>
                  <h2 className="text-sm font-bold text-slate-900">{cap.title}</h2>
                  <p className="text-xs text-slate-500 leading-relaxed">{cap.desc}</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
    );
  }

  // Initial School Onboarding / Demo Setup Screen
  if (me && !me.school) {
    return (
      <div className="min-h-screen bg-[#F8FAFF] flex items-center justify-center p-6">
        <div className="max-w-3xl w-full erp-card p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <BrandMark />
              <div>
                <h1 className="text-xl font-bold text-slate-900">School Institution Setup</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Signed in as {me.user.email} · Load sample Ethiopian records or provision a clean institution.
                </p>
              </div>
            </div>
            <button type="button" onClick={handleSignOut} className="erp-btn-secondary text-xs">
              Sign out
            </button>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">{authError}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 border border-[#BFDBFE] bg-[#F4F8FF] rounded-xl space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#0052CC]">Option A · Evaluation Workspace</div>
                <h2 className="text-base font-bold text-slate-900">Ethio-Modern Academy (Demo Data)</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Seeds real PostgreSQL rows for 2 Addis Ababa campuses, 12 students (STU-2026-001..012), Telebirr/Chapa sandbox receipts, 8 employees, Ethiopian payroll run, stock items, and balanced ledger entries.
                </p>
              </div>
              <button
                type="button"
                disabled={onboardingBusy}
                onClick={handleSeedDemo}
                className="erp-btn-primary w-full py-2.5"
              >
                {onboardingBusy ? 'Provisioning Demo School...' : 'Load Demo School Dataset'}
              </button>
            </div>

            <form onSubmit={handleCreateFirstSchool} className="p-6 border border-slate-200 rounded-xl space-y-3 text-xs bg-white">
              <div className="text-sm font-bold text-slate-900">Option B · Register Production School</div>
              <input
                required
                placeholder="School Name (e.g. Abyssinia International School)"
                value={newSchool.name}
                onChange={(e) => setNewSchool({ ...newSchool, name: e.target.value })}
                className="erp-input"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Code (e.g. AIS-01)"
                  value={newSchool.code}
                  onChange={(e) => setNewSchool({ ...newSchool, code: e.target.value })}
                  className="erp-input"
                />
                <input
                  required
                  placeholder="Phone"
                  value={newSchool.phone}
                  onChange={(e) => setNewSchool({ ...newSchool, phone: e.target.value })}
                  className="erp-input"
                />
              </div>
              <input
                required
                type="email"
                placeholder="Official School Email"
                value={newSchool.email}
                onChange={(e) => setNewSchool({ ...newSchool, email: e.target.value })}
                className="erp-input"
              />
              <input
                required
                placeholder="Campus Address (Sub-City, Addis Ababa)"
                value={newSchool.address}
                onChange={(e) => setNewSchool({ ...newSchool, address: e.target.value })}
                className="erp-input"
              />
              <button
                type="submit"
                disabled={onboardingBusy}
                className="erp-btn-secondary w-full py-2.5 text-[#0052CC] border-[#BFDBFE] bg-[#EEF5FF]"
              >
                Create Clean Institution
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const effectiveRole = roleView || me?.effectiveRole || 'OWNER';
  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(effectiveRole));
  const schoolName = me?.school?.name || 'School ERP';
  const canPreviewRoles = me?.user.role === 'OWNER' || me?.user.role === 'SUPER_ADMIN';
  const userInitials = (me?.user.fullName || 'AO')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F8FAFF] flex">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Grouped Enterprise Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 bg-white text-slate-700 flex flex-col border-r border-slate-200/90 transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarCollapsed ? 'lg:w-[74px] w-64' : 'w-64'
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className={`h-16 border-b border-slate-200/80 flex items-center justify-between ${sidebarCollapsed ? 'lg:px-3.5 px-5' : 'px-5'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark />
            <span className={`font-display text-sm font-bold text-slate-900 tracking-tight truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              {t(locale, 'brand')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="hidden lg:inline-flex p-1.5 text-slate-400 hover:text-[#0052CC] hover:bg-[#F4F8FF] rounded-lg transition-colors cursor-pointer"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-slate-400 hover:text-slate-900 cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={`px-4 py-3 border-b border-slate-200/80 bg-[#FAFCFF] ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
          <div className="text-[11px] font-medium text-slate-500">Active Institution</div>
          <div className="text-xs font-bold text-slate-900 truncate mt-0.5">{schoolName}</div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {NAV_GROUPS.map((group) => {
            const items = visibleNav.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="space-y-1">
                <div className={`px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                  {group}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeNav === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        title={t(locale, item.key)}
                        onClick={() => {
                          setActiveNav(item.key);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                          sidebarCollapsed ? 'lg:justify-center lg:px-2' : ''
                        } ${
                          active
                            ? 'bg-[#0066FF] text-white shadow-[0_2px_10px_rgba(0,102,255,0.28)]'
                            : 'text-slate-600 hover:bg-[#F4F8FF] hover:text-[#0052CC]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                        <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{t(locale, item.key)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-200/80 bg-[#FAFCFF] space-y-2.5">
          <div className={`flex items-center gap-2.5 px-1 ${sidebarCollapsed ? 'lg:justify-center lg:px-0' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-[#EEF5FF] border border-[#BFDBFE] text-[#0052CC] text-xs font-bold flex items-center justify-center shrink-0" title={me?.user.fullName}>
              {userInitials}
            </div>
            <div className={`min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              <div className="text-xs font-semibold text-slate-900 truncate">{me?.user.fullName}</div>
              <div className="text-[11px] text-slate-500 truncate">{me?.user.email}</div>
            </div>
          </div>
          {!sidebarCollapsed && <PWAInstallButton variant="sidebar" />}
          <button
            type="button"
            onClick={handleSignOut}
            title={t(locale, 'signOut')}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-[#0052CC] hover:border-[#BFDBFE] hover:bg-[#F4F8FF] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>{t(locale, 'signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 border border-slate-200 rounded-lg cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-slate-500 truncate flex items-center gap-2">
              <span className="hidden sm:inline">{schoolName}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-[#0052CC] text-[13px]">{t(locale, activeNav)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs text-slate-500 bg-[#F8FAFC] border border-slate-200 rounded-lg hover:border-[#BFDBFE] hover:text-[#0052CC] transition-colors cursor-pointer"
              title="Open Quick Command Palette"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Quick Command</span>
              <span className="erp-kbd">⌘K</span>
            </button>

            <form onSubmit={handleQuickStudentJump} className="hidden xl:block relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickStudentJump}
                onChange={(e) => setQuickStudentJump(e.target.value)}
                placeholder="Pay Student ID..."
                className="w-40 pl-8 pr-3 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/10 transition-all"
              />
            </form>

            {canPreviewRoles && (
              <select
                value={effectiveRole}
                onChange={(e) => handleRoleSwitch(e.target.value)}
                aria-label="Preview Role Portal"
                className="erp-select py-1.5 text-xs font-semibold text-slate-700 bg-[#F8FAFF] border-[#DCEBFF]"
              >
                <option value="OWNER">Role: School Owner</option>
                <option value="SUPER_ADMIN">Role: Super Admin</option>
                <option value="ADMIN">Role: Administrator</option>
                <option value="ACCOUNTANT">Role: Accountant</option>
                <option value="HR_MANAGER">Role: HR Manager</option>
                <option value="TEACHER">Role: Teacher</option>
                <option value="PARENT">Role: Parent Portal</option>
                <option value="STUDENT">Role: Student Portal</option>
              </select>
            )}

            <PWAInstallButton variant="compact" />

            <button
              type="button"
              onClick={handleLocaleToggle}
              className="erp-btn-secondary py-1.5 px-2.5 sm:px-3 text-xs"
            >
              <Globe className="w-3.5 h-3.5 text-[#0066FF]" />
              <span className="hidden xs:inline">{locale === 'en' ? 'EN / አማ' : 'አማ / EN'}</span>
            </button>
          </div>
        </header>
        <OfflineIndicator />

        {me?.school?.demoSeeded && (
          <div className="no-print px-6 lg:px-8 py-2 bg-[#F4F8FF] border-b border-[#DCEBFF] text-[11px] text-[#003D99] flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0066FF] shrink-0" />
              <span>
                {previewBypass
                  ? 'Interactive Preview Workspace · Sample Ethiopian school records active locally.'
                  : 'Demo Institution Active · Sample Ethiopian school records persisted in Cloud SQL.'}
              </span>
            </span>
            {previewBypass ? (
              <button
                type="button"
                onClick={handleSignIn}
                className="font-semibold text-[#0066FF] hover:underline cursor-pointer"
              >
                Sign in with Google
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveNav('settings')}
                className="font-semibold text-[#0066FF] hover:underline cursor-pointer"
              >
                Institution Settings
              </button>
            )}
          </div>
        )}

        <main className="flex-1 p-4 pb-20 sm:p-6 sm:pb-20 lg:p-8 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {loadingMe && !me ? (
            <div className="text-xs text-slate-500 py-12 text-center">Loading institution workspace...</div>
          ) : (
            <div key={activeNav} className="erp-view-enter">
              {activeNav === 'overview' && (
                <OverviewDashboard
                  locale={locale}
                  branches={me?.branches || []}
                  onNavigate={(tab) => setActiveNav(tab as NavKey)}
                />
              )}

              {(activeNav === 'students' || activeNav === 'parents' || activeNav === 'classes') && (
                <StudentsModule
                  view={activeNav}
                  schoolName={schoolName}
                  grades={me?.grades || []}
                  onPayForStudent={(code) => {
                    setPreselectedStudentCode(code);
                    setActiveNav('parentPortal');
                  }}
                />
              )}

              {(activeNav === 'payments' || activeNav === 'invoices' || activeNav === 'parentPortal') && (
                <FinanceModule
                  view={activeNav}
                  schoolName={schoolName}
                  initialStudentCode={preselectedStudentCode}
                  grades={me?.grades || []}
                />
              )}

              {(activeNav === 'employees' || activeNav === 'attendance' || activeNav === 'payroll') && (
                <HrPayrollModule view={activeNav} schoolName={schoolName} />
              )}

              {(activeNav === 'inventory' ||
                activeNav === 'suppliers' ||
                activeNav === 'expenses' ||
                activeNav === 'accounting' ||
                activeNav === 'reports') && (
                <InventoryExpensesAccountingModule view={activeNav} />
              )}

              {(activeNav === 'academics' || activeNav === 'notifications' || activeNav === 'settings') && (
                <AcademicsNotificationsSettingsModule
                  view={activeNav}
                  schoolName={schoolName}
                  schools={me?.schools || []}
                  branches={me?.branches || []}
                  onReloadContext={loadContext}
                />
              )}

              {(activeNav === 'admissions' ||
                activeNav === 'library' ||
                activeNav === 'transport' ||
                activeNav === 'studentCare') && (
                <CampusServicesModule
                  view={activeNav}
                  grades={me?.grades || []}
                  userRole={effectiveRole}
                />
              )}
            </div>
          )}
        </main>

        {/* Compact Mobile Bottom App Navigation Bar */}
        <nav
          aria-label="Mobile Quick Navigation"
          className="no-print lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-14 items-center px-1">
            {visibleNav.slice(0, 4).map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveNav(item.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-[#0066FF] font-semibold' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#0066FF]' : 'text-slate-400'}`} />
                  <span className="truncate max-w-[64px]">{t(locale, item.key)}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[10px] font-medium text-slate-500 hover:text-[#0066FF] cursor-pointer"
            >
              <Menu className="w-4 h-4 text-slate-400" />
              <span>Modules</span>
            </button>
          </div>
        </nav>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        navItems={visibleNav.map((item) => ({
          key: item.key,
          label: t(locale, item.key),
          group: item.group,
          icon: item.icon,
        }))}
        onNavigate={(key) => setActiveNav(key as NavKey)}
        onPayStudent={(code) => {
          setPreselectedStudentCode(code);
          setActiveNav('parentPortal');
        }}
        onToggleLocale={handleLocaleToggle}
        localeLabel={locale === 'en' ? 'አማርኛ' : 'English'}
      />
    </div>
  );
}
