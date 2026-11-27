import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Eye,
  FileSpreadsheet,
  Fuel,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  Receipt,
  Shield,
  Sparkles,
  Terminal,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { createInitialOpsState, STORAGE_KEY, STORE_VERSION } from './data/seedData';
import type {
  ChatMessage,
  FuelTankSnapshot,
  LedgerCategory,
  LedgerEntry,
  OpsStoreState,
  PaymentStatus,
  StaffMember,
  TimeHorizon,
  UserRole,
  VehicleTelemetry,
  WorkspaceInvite,
  WorkspaceMember,
} from './types/ops';
import {
  buildAiContextSnapshot,
  buildLiveBriefingFallbackText,
  computeOpsMetrics,
  formatDateCellB2,
  formatMmk,
  getOutstandingAmount,
} from './utils/calculations';
import {
  exportFilteredLedgerCsv,
  exportWorkbookXlsx,
  parseImportedWorkbook,
} from './utils/workbookIO';
import {
  batchImportLedgerCloud,
  createLedgerEntryCloud,
  deleteLedgerEntryCloud,
  initializeUserAndWorkspace,
  inviteTeamMemberCloud,
  revokeInviteCloud,
  saveFuelAndVehiclesCloud,
  savePondsCloud,
  saveWorkspaceSettingsCloud,
  signInWithGoogleWorkspace,
  signOutGoogle,
  subscribeAuthState,
  subscribeWorkspaceCloud,
  updateLedgerEntryFieldsCloud,
  updateMemberRoleCloud,
  upsertStaffMemberCloud,
} from './services/firebaseService';
import { AnalyticsAndAiSection } from './components/AnalyticsAndAiSection';
import { OperationsLedgerSection } from './components/OperationsLedgerSection';
import {
  CashFlowDetailView,
  DailySalesDetailView,
  ReceivablesDetailView,
} from './components/views/FinanceDetailViews';
import {
  FleetFuelDetailView,
  OverviewView,
  SandPondsDetailView,
  type NavSectionId,
} from './components/views/OperationsDetailViews';
import { StaffPayrollView } from './components/views/StaffPayrollView';
import { CloudAndSyncView } from './components/views/CloudAndSyncView';
import {
  AddExpenseModal,
  AddSaleModal,
  SettleCreditModal,
} from './components/modals/QuickEntryModals';
import { FuelDipAuditModal } from './components/modals/FuelDipAuditModal';
import {
  MakeSchemaModal,
  WorkbookSyncModal,
} from './components/modals/WorkbookAndSchemaModals';
import { CustomerStatementModal } from './components/modals/CustomerStatementModal';
import { ReceiptPhotoModal } from './components/modals/ReceiptPhotoModal';

function loadPersistedState(): OpsStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialOpsState();
    const parsed = JSON.parse(raw) as OpsStoreState;
    if (
      parsed &&
      parsed.version === STORE_VERSION &&
      Array.isArray(parsed.ledger) &&
      Array.isArray(parsed.ponds) &&
      parsed.ponds.length === 2 &&
      Array.isArray(parsed.staff)
    ) {
      return parsed;
    }
  } catch {
    // Corrupted storage falls back cleanly to seed state
  }
  return createInitialOpsState();
}

const HORIZONS: Array<{ id: TimeHorizon; label: string }> = [
  { id: 'today', label: 'Today / ယနေ့' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: '7 Days' },
  { id: 'month', label: 'This Month' },
];

interface SidebarItem {
  id: NavSectionId;
  label: string;
  burmeseLabel: string;
  icon: typeof LayoutDashboard;
  group: 'Workspace' | 'Operations' | 'Intelligence';
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  {
    id: 'overview',
    label: 'Executive Overview',
    burmeseLabel: 'ခြုံငုံသုံးသပ်ချက်',
    icon: LayoutDashboard,
    group: 'Workspace',
  },
  {
    id: 'sales',
    label: 'Daily Sales K',
    burmeseLabel: 'အရောင်းစာရင်း',
    icon: Receipt,
    group: 'Workspace',
  },
  {
    id: 'cashflow',
    label: 'Cash Flow & Expenses',
    burmeseLabel: 'ငွေဝင် / ငွေထွက်',
    icon: Wallet,
    group: 'Workspace',
  },
  {
    id: 'receivables',
    label: 'Credit Receivables',
    burmeseLabel: 'အကြွေးကျန်စာရင်း',
    icon: Clock,
    group: 'Workspace',
  },
  {
    id: 'staff',
    label: 'Staff Payroll & Loans',
    burmeseLabel: 'ဝန်ထမ်းလစာနှင့် ချေးငွေ',
    icon: Users,
    group: 'Operations',
  },
  {
    id: 'ponds',
    label: 'Sand Ponds (1 & 2)',
    burmeseLabel: 'သဲလှောင်ကန်များ',
    icon: Layers,
    group: 'Operations',
  },
  {
    id: 'fleet-fuel',
    label: 'Fuel & Fleet P&L',
    burmeseLabel: 'ဆီနှင့် ယာဉ်အမြတ်',
    icon: Fuel,
    group: 'Operations',
  },
  {
    id: 'ai-briefing',
    label: 'AI Auditor & Briefing',
    burmeseLabel: 'AI စာရင်းစစ် & PA',
    icon: Sparkles,
    group: 'Intelligence',
  },
  {
    id: 'ledger',
    label: 'Master Ledger',
    burmeseLabel: 'စာရင်းချုပ်အပြည့်အစုံ',
    icon: BookOpen,
    group: 'Intelligence',
  },
  {
    id: 'cloud-sync',
    label: 'Cloud, Roles & Sheets',
    burmeseLabel: 'Cloud & Google Sheets',
    icon: Cloud,
    group: 'Intelligence',
  },
];

export default function App() {
  const [state, setState] = useState<OpsStoreState>(loadPersistedState);
  const stateRef = useRef<OpsStoreState>(state);
  stateRef.current = state;

  const [horizon, setHorizon] = useState<TimeHorizon>('today');
  const [activeSection, setActiveSection] = useState<NavSectionId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firebase Auth, RBAC & Cloud Sync States
  const [user, setUser] = useState<User | null>(null);
  const [actualRole, setActualRole] = useState<UserRole>('director');
  const [previewAsClerk, setPreviewAsClerk] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [teamUids, setTeamUids] = useState<string[]>([]);
  const [sheetsAccessToken, setSheetsAccessToken] = useState<string | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [authLoading, setAuthLoading] = useState(false);

  // Modals
  const [isAddSaleOpen, setIsAddSaleOpen] = useState(false);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isFuelDipOpen, setIsFuelDipOpen] = useState(false);
  const [isWorkbookOpen, setIsWorkbookOpen] = useState(false);
  const [isMakeSchemaOpen, setIsMakeSchemaOpen] = useState(false);
  const [settleTarget, setSettleTarget] = useState<LedgerEntry | null>(null);
  const [statementCustomer, setStatementCustomer] = useState<string | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<LedgerEntry | null>(null);

  // AI & Telegram States
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const [aiBriefingOverride, setAiBriefingOverride] = useState<{
    content: string;
    generatedAt: string;
  } | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'မင်္ဂလာပါ ဆရာ။ Daily Sales K၊ Cash Flow၊ ဝန်ထမ်းလစာ/ချေးငွေ၊ ဆီယိုစိမ့်မှု စာရင်းစစ်၊ သဲကန်လက်ကျန်နှင့် ကားတစ်စီးချင်း (1P-7978, 2R-8945, Sand Boat, Dozer) အမြတ်အစွန်းများကို အချိန်နှင့်တပြေးညီ မေးမြန်းနိုင်ပါသည်။',
      timestamp: 'Ready',
    },
  ]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Subscribe to Firebase Auth & Real-Time Firestore Workspace
  useEffect(() => {
    let cloudUnsub: (() => void) | null = null;
    let cancelled = false;

    const authUnsub = subscribeAuthState((firebaseUser, token) => {
      if (cloudUnsub) {
        cloudUnsub();
        cloudUnsub = null;
      }

      setUser(firebaseUser);
      setSheetsAccessToken(token);

      if (!firebaseUser) {
        setActualRole('director');
        setCloudConnected(false);
        setTeamUids([]);
        setMembers([]);
        setInvites([]);
        return;
      }

      setAuthLoading(true);
      void initializeUserAndWorkspace(firebaseUser, stateRef.current)
        .then((access) => {
          if (cancelled) return;
          setActualRole(access.role);
          setTeamUids(access.teamUids);
          setCloudConnected(access.isAuthorizedMember);

          if (!access.isAuthorizedMember) {
            showToast(
              'Signed in — waiting for Director approval in Cloud, Roles & Sheets to join live workspace.',
            );
            return;
          }

          cloudUnsub = subscribeWorkspaceCloud(firebaseUser, access.role, {
            onSettings: (settingsPatch, nextTeamUids) => {
              setTeamUids(nextTeamUids);
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  ...settingsPatch,
                },
              }));
            },
            onLedger: (entries) => {
              setState((prev) => ({ ...prev, ledger: entries }));
            },
            onPonds: (ponds) => {
              setState((prev) => ({ ...prev, ponds }));
            },
            onFuelTank: (fuelTank) => {
              setState((prev) => ({ ...prev, fuelTank }));
            },
            onVehicles: (vehicles) => {
              setState((prev) => ({ ...prev, vehicles }));
            },
            onStaff: (staff) => {
              setState((prev) => ({ ...prev, staff }));
            },
            onMembers: (nextMembers) => setMembers(nextMembers),
            onInvites: (nextInvites) => setInvites(nextInvites),
          });
        })
        .catch((err) => {
          if (cancelled) return;
          console.error('Cloud workspace init error:', err);
          setCloudConnected(false);
          showToast('Cloud sync could not connect. Working in local browser mode.');
        })
        .finally(() => {
          if (!cancelled) setAuthLoading(false);
        });
    });

    return () => {
      cancelled = true;
      authUnsub();
      if (cloudUnsub) cloudUnsub();
    };
  }, []);

  // Effective RBAC role (Director can preview Site Clerk restrictions)
  const effectiveRole: UserRole =
    actualRole === 'director' && previewAsClerk ? 'clerk' : actualRole;
  const isDirector = effectiveRole === 'director';

  // Enforce Director-only Personal Expense isolation for Clerk view
  const visibleState = useMemo<OpsStoreState>(() => {
    if (isDirector) return state;
    return {
      ...state,
      ledger: state.ledger.filter(
        (e) => e.category !== 'Personal' && e.visibility !== 'director_only',
      ),
    };
  }, [state, isDirector]);

  const metrics = useMemo(
    () => computeOpsMetrics(visibleState, horizon),
    [visibleState, horizon],
  );

  const liveAutoBriefing = useMemo(
    () => buildLiveBriefingFallbackText(visibleState, metrics),
    [visibleState, metrics],
  );

  const navigateTo = (section: NavSectionId) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeNavItem =
    SIDEBAR_ITEMS.find((i) => i.id === activeSection) ?? SIDEBAR_ITEMS[0];

  // Next sequential vouchers matching DSK-xxx and DIE-xxx
  const nextSaleVoucher = useMemo(() => {
    const nums = state.ledger
      .map((e) => {
        const m = /^DSK-(\d+)$/.exec(e.voucher);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => n > 0);
    const max = nums.length ? Math.max(...nums) : 15;
    return `DSK-${String(max + 1).padStart(3, '0')}`;
  }, [state.ledger]);

  const nextExpenseVoucher = useMemo(() => {
    const nums = state.ledger
      .map((e) => {
        const m = /^DIE-(\d+)$/.exec(e.voucher);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => n > 0);
    const max = nums.length ? Math.max(...nums) : 15;
    return `DIE-${String(max + 1).padStart(3, '0')}`;
  }, [state.ledger]);

  // AUTH & TEAM HANDLERS
  const handleSignInGoogle = async () => {
    setAuthLoading(true);
    try {
      const { user: signedUser, accessToken } = await signInWithGoogleWorkspace();
      setSheetsAccessToken(accessToken);
      showToast(`Signed in as ${signedUser.displayName || signedUser.email}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled.';
      showToast(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    setPreviewAsClerk(false);
    showToast('Signed out from Google Cloud Workspace');
  };

  const handleInviteMember = async (
    email: string,
    displayName: string,
    role: UserRole,
  ) => {
    if (!user || actualRole !== 'director') return;
    await inviteTeamMemberCloud(email, displayName, role, user.uid);
    showToast(`Invited ${email} as ${role === 'director' ? 'Director' : 'Site Clerk'}`);
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (!user || actualRole !== 'director') return;
    await revokeInviteCloud(inviteId);
    showToast('Invite removed');
  };

  const handleUpdateMemberRole = async (
    memberUid: string,
    email: string,
    role: UserRole,
  ) => {
    if (!user || actualRole !== 'director') return;
    await updateMemberRoleCloud(memberUid, email, role, user.uid);
    showToast(`Updated ${email} role to ${role}`);
  };

  // LEDGER & OPERATIONS HANDLERS
  const handleAddSale = (payload: {
    date: string;
    voucher: string;
    pondId: 1 | 2;
    vehicleNo: string;
    vehicleId?: string;
    destination: string;
    itemCode: string;
    itemName: string;
    qtyKyin: number;
    unitRate: number;
    materialAmount: number;
    transportCharge: number;
    clientOrVendor: string;
    description: string;
    amount: number;
    status: PaymentStatus;
    paidAmount: number;
    note?: string;
  }) => {
    const newEntry: LedgerEntry = {
      id: `sale-${Date.now()}`,
      date: payload.date,
      voucher: payload.voucher,
      sheetTarget: 'Daily Sales K',
      category: 'Income',
      visibility: 'team',
      description: payload.description,
      clientOrVendor: payload.clientOrVendor,
      node: `Pond ${payload.pondId}`,
      vehicleId: payload.vehicleId,
      vehicleNo: payload.vehicleNo,
      destination: payload.destination,
      itemCode: payload.itemCode,
      itemName: payload.itemName,
      unitRate: payload.unitRate,
      materialAmount: payload.materialAmount,
      transportCharge: payload.transportCharge,
      note: payload.note,
      volumeLabel: `${Number(payload.qtyKyin.toFixed(2))} kyin`,
      qtyKyin: payload.qtyKyin,
      amount: payload.amount,
      paidAmount: payload.paidAmount,
      status: payload.status,
      auditNote: payload.status === 'Paid' ? 'Verified' : 'Pending Followup',
      createdBy: user?.uid,
    };

    const updatedPonds = state.ponds.map((p) =>
      p.id === payload.pondId
        ? {
            ...p,
            stockKyin: Math.max(0, Math.round((p.stockKyin - payload.qtyKyin) * 100) / 100),
            todayDispatchedKyin:
              Math.round((p.todayDispatchedKyin + payload.qtyKyin) * 100) / 100,
          }
        : p,
    ) as [typeof state.ponds[0], typeof state.ponds[1]];

    const updatedVehicles = payload.vehicleId
      ? state.vehicles.map((v) =>
          v.id === payload.vehicleId
            ? {
                ...v,
                attributedRevenue:
                  v.attributedRevenue + (payload.transportCharge || payload.amount),
              }
            : v,
        )
      : state.vehicles;

    setState((prev) => ({
      ...prev,
      ponds: updatedPonds,
      vehicles: updatedVehicles,
      ledger: [newEntry, ...prev.ledger],
    }));

    if (cloudConnected && user) {
      void createLedgerEntryCloud(newEntry, user.uid, teamUids);
      void savePondsCloud(updatedPonds, user.uid, teamUids);
      if (payload.vehicleId) {
        void saveFuelAndVehiclesCloud(state.fuelTank, updatedVehicles, user.uid, teamUids);
      }
    }

    setAiBriefingOverride(null);
    showToast(`Recorded ${payload.voucher} (+${formatMmk(payload.amount)} MMK) to Daily Sales K`);
  };

  const handleAddExpense = (payload: {
    date: string;
    voucher: string;
    category: LedgerCategory;
    fuelBuyMode?: 'tank_purchase' | 'direct_refill';
    description: string;
    clientOrVendor: string;
    node: string;
    amount: number;
    qtyGal?: number;
    qtyKyin?: number;
    note?: string;
    receiptUrl?: string;
    receiptCaption?: string;
  }) => {
    if (!isDirector && payload.category === 'Personal') {
      showToast('Personal expenses are restricted to Managing Director accounts.');
      return;
    }

    const isMainTankBuy =
      payload.category === 'Fuel Buy' && payload.fuelBuyMode === 'tank_purchase';

    const newEntry: LedgerEntry = {
      id: `exp-${Date.now()}`,
      date: payload.date,
      voucher: payload.voucher,
      sheetTarget: 'Daily income and expense',
      category: payload.category,
      visibility: payload.category === 'Personal' ? 'director_only' : 'team',
      fuelBuyMode: payload.fuelBuyMode,
      description: payload.description,
      clientOrVendor: payload.clientOrVendor,
      node: payload.node,
      note: payload.note,
      receiptUrl: payload.receiptUrl,
      receiptCaption: payload.receiptCaption,
      volumeLabel:
        payload.category === 'Fuel Buy' && payload.qtyGal
          ? `${isMainTankBuy ? '+' : ''}${payload.qtyGal.toLocaleString()} Gal`
          : payload.category === 'Labour' && payload.qtyKyin
            ? `${payload.qtyKyin} kyin`
            : payload.category === 'Credit Collection'
              ? 'Cash Receipt'
              : payload.note || '-',
      qtyGal: payload.qtyGal,
      qtyKyin: payload.qtyKyin,
      amount: payload.amount,
      paidAmount: payload.amount,
      status: 'Paid',
      auditNote:
        payload.category === 'Personal'
          ? 'Isolated'
          : isMainTankBuy
            ? 'Inventory Asset'
            : payload.category === 'Fuel Buy'
              ? 'Direct Burn'
              : 'Verified',
      createdBy: user?.uid,
    };

    const nextFuelTank =
      isMainTankBuy && payload.qtyGal
        ? {
            ...state.fuelTank,
            bulkInflowGal: state.fuelTank.bulkInflowGal + payload.qtyGal,
            eveningDipGal: state.fuelTank.eveningDipGal + payload.qtyGal,
          }
        : state.fuelTank;

    setState((prev) => ({
      ...prev,
      fuelTank: nextFuelTank,
      ledger: [newEntry, ...prev.ledger],
    }));

    if (cloudConnected && user) {
      void createLedgerEntryCloud(newEntry, user.uid, teamUids);
      if (isMainTankBuy && payload.qtyGal) {
        void saveFuelAndVehiclesCloud(nextFuelTank, state.vehicles, user.uid, teamUids);
      }
    }

    setAiBriefingOverride(null);
    showToast(`Saved ${payload.voucher} (${payload.category}) to Daily income and expense`);
  };

  const handleConfirmSettleCredit = (entryId: string, collectAmountMmk: number) => {
    const target = state.ledger.find((e) => e.id === entryId);
    if (!target) return;
    const outstanding = getOutstandingAmount(target);
    const applied = Math.min(outstanding, collectAmountMmk);
    const newPaid = target.paidAmount + applied;
    const fullyPaid = newPaid >= target.amount;
    const nextStatus: PaymentStatus = fullyPaid ? 'Paid' : 'Partial';
    const nextAudit = fullyPaid ? 'Verified' : 'Partial Paid';

    const receiptEntry: LedgerEntry = {
      id: `col-${Date.now()}`,
      date: state.settings.activeDate,
      voucher: `COL-${Date.now().toString().slice(-4)}`,
      sheetTarget: 'Daily income and expense',
      category: 'Credit Collection',
      visibility: 'team',
      description: `Credit Settled (${target.voucher}) — ${target.clientOrVendor}`,
      clientOrVendor: target.clientOrVendor,
      node: 'None',
      volumeLabel: 'Cash Receipt',
      amount: applied,
      paidAmount: applied,
      status: 'Paid',
      auditNote: 'Verified',
      linkedSaleId: target.id,
      createdBy: user?.uid,
    };

    setState((prev) => ({
      ...prev,
      ledger: [
        receiptEntry,
        ...prev.ledger.map((e) =>
          e.id === entryId
            ? {
                ...e,
                paidAmount: newPaid,
                status: nextStatus,
                auditNote: nextAudit,
              }
            : e,
        ),
      ],
    }));

    if (cloudConnected && user) {
      void createLedgerEntryCloud(receiptEntry, user.uid, teamUids);
      void updateLedgerEntryFieldsCloud(entryId, {
        paidAmount: newPaid,
        status: nextStatus,
        auditNote: nextAudit,
      });
    }

    setAiBriefingOverride(null);
    showToast(
      `Collected +${formatMmk(applied)} MMK from ${target.clientOrVendor} into Cash Drawer`,
    );
  };

  const handleAttachReceipt = (entryId: string, receiptUrl: string, caption: string) => {
    setState((prev) => ({
      ...prev,
      ledger: prev.ledger.map((e) =>
        e.id === entryId ? { ...e, receiptUrl, receiptCaption: caption } : e,
      ),
    }));
    setReceiptTarget((prev) =>
      prev && prev.id === entryId ? { ...prev, receiptUrl, receiptCaption: caption } : prev,
    );
    if (cloudConnected && user) {
      void updateLedgerEntryFieldsCloud(entryId, {
        receiptUrl,
        receiptCaption: caption,
      });
    }
    showToast('Receipt photo attached and saved');
  };

  // STAFF PAYROLL & LOAN TRACKER HANDLERS
  const handleAddStaff = (memberData: Omit<StaffMember, 'id'>) => {
    const newMember: StaffMember = {
      ...memberData,
      id: `staff-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      staff: [...prev.staff, newMember],
    }));
    if (cloudConnected && user) {
      void upsertStaffMemberCloud(newMember, user.uid, teamUids, true);
    }
    showToast(`Added ${newMember.name} (${newMember.roleTitle}) to Staff Payroll`);
  };

  const handlePayWage = (
    staffId: string,
    amountMmk: number,
    units: number,
    note: string,
  ) => {
    const member = state.staff.find((s) => s.id === staffId);
    if (!member) return;

    const updatedMember: StaffMember = {
      ...member,
      totalWagesPaidMmk: member.totalWagesPaidMmk + amountMmk,
      unitsWorked: member.unitsWorked + units,
      lastPaidDate: state.settings.activeDate,
    };

    const ledgerEntry: LedgerEntry = {
      id: `wage-${Date.now()}`,
      date: state.settings.activeDate,
      voucher: nextExpenseVoucher,
      sheetTarget: 'Daily income and expense',
      category: 'Labour',
      visibility: 'team',
      description: `${member.name} - ${member.roleTitle}`,
      clientOrVendor: member.name,
      node: member.assignedVehicle || 'None',
      note: note || `${units} ${member.wageType === 'trip' ? 'trip(s)' : 'day(s)'} wage`,
      volumeLabel: `${units} ${member.wageType === 'trip' ? 'trips' : 'days'}`,
      amount: amountMmk,
      paidAmount: amountMmk,
      status: 'Paid',
      auditNote: 'Payroll Verified',
      staffId: member.id,
      createdBy: user?.uid,
    };

    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) => (s.id === staffId ? updatedMember : s)),
      ledger: [ledgerEntry, ...prev.ledger],
    }));

    if (cloudConnected && user) {
      void upsertStaffMemberCloud(updatedMember, user.uid, teamUids, false);
      void createLedgerEntryCloud(ledgerEntry, user.uid, teamUids);
    }

    setAiBriefingOverride(null);
    showToast(
      `Paid ${formatMmk(amountMmk)} MMK wage to ${member.name} (posted to Cash Flow)`,
    );
  };

  const handleGiveLoanAdvance = (staffId: string, amountMmk: number, note: string) => {
    const member = state.staff.find((s) => s.id === staffId);
    if (!member) return;

    const updatedMember: StaffMember = {
      ...member,
      loanBalanceMmk: member.loanBalanceMmk + amountMmk,
      totalAdvancesMmk: member.totalAdvancesMmk + amountMmk,
      lastPaidDate: state.settings.activeDate,
    };

    const ledgerEntry: LedgerEntry = {
      id: `adv-${Date.now()}`,
      date: state.settings.activeDate,
      voucher: nextExpenseVoucher,
      sheetTarget: 'Daily income and expense',
      category: 'Loan Repayment',
      visibility: 'team',
      description: `${member.name} - ${member.roleTitle} (Loan / Advance)`,
      clientOrVendor: member.name,
      node: member.assignedVehicle || 'None',
      note: note || 'Staff cash advance',
      volumeLabel: 'Loan Advance',
      amount: amountMmk,
      paidAmount: amountMmk,
      status: 'Paid',
      auditNote: 'Staff Loan Out',
      staffId: member.id,
      createdBy: user?.uid,
    };

    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) => (s.id === staffId ? updatedMember : s)),
      ledger: [ledgerEntry, ...prev.ledger],
    }));

    if (cloudConnected && user) {
      void upsertStaffMemberCloud(updatedMember, user.uid, teamUids, false);
      void createLedgerEntryCloud(ledgerEntry, user.uid, teamUids);
    }

    setAiBriefingOverride(null);
    showToast(
      `Recorded ${formatMmk(amountMmk)} MMK loan advance to ${member.name} (posted to Cash Flow)`,
    );
  };

  const handleRecordLoanRepayment = (staffId: string, amountMmk: number, note: string) => {
    const member = state.staff.find((s) => s.id === staffId);
    if (!member) return;

    const applied =
      member.loanBalanceMmk > 0 ? Math.min(member.loanBalanceMmk, amountMmk) : amountMmk;
    const updatedMember: StaffMember = {
      ...member,
      loanBalanceMmk: Math.max(0, member.loanBalanceMmk - applied),
      totalRepaidMmk: member.totalRepaidMmk + applied,
      lastPaidDate: state.settings.activeDate,
    };

    const ledgerEntry: LedgerEntry = {
      id: `repay-${Date.now()}`,
      date: state.settings.activeDate,
      voucher: `REP-${Date.now().toString().slice(-4)}`,
      sheetTarget: 'Daily income and expense',
      category: 'Credit Collection',
      visibility: 'team',
      description: `Staff Loan Repaid — ${member.name}`,
      clientOrVendor: member.name,
      node: member.assignedVehicle || 'None',
      note: note || 'Loan repayment cash in',
      volumeLabel: 'Loan Repaid',
      amount: applied,
      paidAmount: applied,
      status: 'Paid',
      auditNote: 'Loan Settled',
      staffId: member.id,
      createdBy: user?.uid,
    };

    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) => (s.id === staffId ? updatedMember : s)),
      ledger: [ledgerEntry, ...prev.ledger],
    }));

    if (cloudConnected && user) {
      void upsertStaffMemberCloud(updatedMember, user.uid, teamUids, false);
      void createLedgerEntryCloud(ledgerEntry, user.uid, teamUids);
    }

    setAiBriefingOverride(null);
    showToast(
      `Recorded +${formatMmk(applied)} MMK loan repayment from ${member.name} into Cash Drawer`,
    );
  };

  const handleUpdateOpeningBalance = (nextVal: number) => {
    if (!isDirector) {
      showToast('Only the Managing Director can edit Opening Balance.');
      return;
    }
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, openingBalance: nextVal },
    }));
    if (cloudConnected && user) {
      void saveWorkspaceSettingsCloud({ openingBalance: nextVal });
    }
    setAiBriefingOverride(null);
    showToast(`Opening Balance updated to ${formatMmk(nextVal)} MMK`);
  };

  const handleSaveSpreadsheetId = (spreadsheetId: string) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, spreadsheetId },
    }));
    if (cloudConnected && user && isDirector) {
      void saveWorkspaceSettingsCloud({ spreadsheetId });
    }
  };

  const handleSwitchPonds = () => {
    const nextPonds = state.ponds.map((p) => ({
      ...p,
      status: p.status === 'Selling' ? ('Filling' as const) : ('Selling' as const),
    })) as [typeof state.ponds[0], typeof state.ponds[1]];

    setState((prev) => ({ ...prev, ponds: nextPonds }));
    if (cloudConnected && user) {
      void savePondsCloud(nextPonds, user.uid, teamUids);
    }
    setAiBriefingOverride(null);
    const nextSelling = state.ponds.find((p) => p.status === 'Filling');
    showToast(`Pond switchover complete: ${nextSelling?.name ?? 'Pond'} is now Active Selling`);
  };

  const handleSavePumpingRate = (costMmk: number, kyinUnit: number) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        pumpingCostMmk: costMmk,
        pumpingKyinUnit: kyinUnit,
      },
    }));
    if (cloudConnected && user && isDirector) {
      void saveWorkspaceSettingsCloud({ pumpingCostMmk: costMmk, pumpingKyinUnit: kyinUnit });
    }
    setAiBriefingOverride(null);
    showToast(`Pumping formula updated: ${formatMmk(costMmk)} MMK = ${kyinUnit} ကျင်း`);
  };

  const handleLogPondInflow = (pondId: 1 | 2, addedKyin: number) => {
    const updatedPonds = state.ponds.map((p) =>
      p.id === pondId
        ? {
            ...p,
            stockKyin: Math.min(p.capacityKyin, p.stockKyin + addedKyin),
            todayInflowKyin: p.todayInflowKyin + addedKyin,
          }
        : p,
    ) as [typeof state.ponds[0], typeof state.ponds[1]];

    setState((prev) => ({ ...prev, ponds: updatedPonds }));
    if (cloudConnected && user) {
      void savePondsCloud(updatedPonds, user.uid, teamUids);
    }
    setAiBriefingOverride(null);
    showToast(`Logged +${addedKyin} ကျင်း boat inflow into Pond ${pondId}`);
  };

  const handleSaveFuelAudit = (tank: FuelTankSnapshot, vehicles: VehicleTelemetry[]) => {
    setState((prev) => ({
      ...prev,
      fuelTank: tank,
      vehicles,
    }));
    if (cloudConnected && user) {
      void saveFuelAndVehiclesCloud(tank, vehicles, user.uid, teamUids);
    }
    setAiBriefingOverride(null);
    showToast('3-Tier Fuel Dip Audit saved and Vehicle P&L recalculated');
  };

  const handleDeleteEntry = (id: string) => {
    if (!isDirector) {
      showToast('Only the Managing Director can delete ledger entries.');
      return;
    }
    setState((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((e) => e.id !== id),
    }));
    if (cloudConnected && user) {
      void deleteLedgerEntryCloud(id);
    }
    setAiBriefingOverride(null);
    showToast('Ledger entry removed');
  };

  const handleApplyImportedEntries = (
    importedEntries: LedgerEntry[],
    openingBalanceFound: number | undefined,
    summary: string,
  ) => {
    setState((prev) => ({
      ...prev,
      settings:
        openingBalanceFound !== undefined && isDirector
          ? { ...prev.settings, openingBalance: openingBalanceFound }
          : prev.settings,
      ledger: [...importedEntries, ...prev.ledger],
    }));

    if (cloudConnected && user) {
      if (importedEntries.length > 0) {
        void batchImportLedgerCloud(importedEntries, user.uid, teamUids);
      }
      if (openingBalanceFound !== undefined && isDirector) {
        void saveWorkspaceSettingsCloud({ openingBalance: openingBalanceFound });
      }
    }

    setAiBriefingOverride(null);
    showToast(
      `Imported ${importedEntries.length} rows from ${summary}${openingBalanceFound !== undefined ? ' (Opening Balance synced)' : ''}`,
    );
  };

  const handleImportWorkbook = async (file: File) => {
    try {
      const { importedEntries, openingBalanceFound, sheetSummary } =
        await parseImportedWorkbook(file, state.settings.activeDate);
      if (importedEntries.length === 0 && openingBalanceFound === undefined) {
        showToast('No valid transaction rows found in file.');
        return;
      }
      handleApplyImportedEntries(importedEntries, openingBalanceFound, sheetSummary);
    } catch {
      showToast('Could not parse file. Ensure it is a valid .xlsx or .csv workbook.');
    }
  };

  const handleResetDemoData = () => {
    const fresh = createInitialOpsState();
    setState(fresh);
    setAiBriefingOverride(null);
    setBriefingError(null);
    setHorizon('today');
    showToast('Baseline 2.11.2026 workbook dataset restored');
  };

  // LIVE GEMINI AI & TELEGRAM HANDLERS
  const handleSendAiQuestion = async (question: string) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setIsChatLoading(true);

    try {
      const contextSnapshot = buildAiContextSnapshot(visibleState, metrics, horizon);
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: chatMessages
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content })),
          contextSnapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gemini AI request failed.');
      }

      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.answer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI endpoint.';
      setChatMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          content: msg,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleRegenerateBriefing = async () => {
    setIsGeneratingBriefing(true);
    setBriefingError(null);
    try {
      const contextSnapshot = buildAiContextSnapshot(visibleState, metrics, horizon);
      const res = await fetch('/api/ai/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contextSnapshot }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to generate AI Telegram briefing.');
      }

      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setAiBriefingOverride({
        content: data.briefing,
        generatedAt: timeStr,
      });
      showToast('Evening Telegram PA Briefing generated with Gemini AI');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate Telegram briefing with AI.';
      setBriefingError(msg);
    } finally {
      setIsGeneratingBriefing(false);
    }
  };

  const activeBriefingText = aiBriefingOverride?.content ?? liveAutoBriefing;
  const activeBriefingTime = aiBriefingOverride?.generatedAt ?? 'Live Sync';

  const handleCopyBriefing = async () => {
    await navigator.clipboard.writeText(activeBriefingText);
    showToast('Telegram PA Briefing copied to clipboard');
  };

  const handleSendTelegram = async () => {
    setIsSendingTelegram(true);
    try {
      const res = await fetch('/api/telegram/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: activeBriefingText }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Telegram dispatch failed.');
      }
      showToast('Briefing dispatched directly to Telegram!');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Configure TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on server to send directly.',
      );
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const openCreditCount = useMemo(
    () =>
      visibleState.ledger.filter(
        (e) => e.category === 'Income' && getOutstandingAmount(e) > 0,
      ).length,
    [visibleState.ledger],
  );

  const staffWithLoansCount = useMemo(
    () => state.staff.filter((s) => s.loanBalanceMmk > 0).length,
    [state.staff],
  );

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Sidebar Brand Header */}
      <div className="h-15 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('overview')}
          className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap cursor-pointer"
        >
          Smart Ledger Ops
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {(['Workspace', 'Operations', 'Intelligence'] as const).map((group) => {
          const items = SIDEBAR_ITEMS.filter((item) => item.group === group);
          return (
            <div key={group}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400">
                {group}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  const countBadge =
                    item.id === 'receivables' && openCreditCount > 0
                      ? String(openCreditCount)
                      : item.id === 'fleet-fuel' && metrics.flaggedVehicles.length > 0
                        ? `${metrics.flaggedVehicles.length}!`
                        : item.id === 'staff' && staffWithLoansCount > 0
                          ? String(staffWithLoansCount)
                          : null;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-white' : 'text-slate-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.label}</div>
                          <div
                            className={`text-[10px] truncate ${
                              isActive ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            {item.burmeseLabel}
                          </div>
                        </div>
                      </div>
                      {countBadge && (
                        <span
                          className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : countBadge.includes('!')
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {countBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Sidebar Bottom Cloud Account & Utilities */}
      <div className="p-3 border-t border-slate-200 space-y-1.5 bg-slate-50/60 shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('cloud-sync')}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            {cloudConnected ? (
              <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <CloudOff className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-900 truncate">
                {user ? user.displayName || user.email : 'Sign in to Cloud'}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {cloudConnected
                  ? isDirector
                    ? 'Managing Director · Synced'
                    : 'Site Clerk · Synced'
                  : 'Local Mode · Tap to Sync'}
              </div>
            </div>
          </div>
          <Shield
            className={`w-3.5 h-3.5 shrink-0 ${
              isDirector ? 'text-slate-800' : 'text-amber-600'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setIsWorkbookOpen(true);
          }}
          className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="truncate">Excel Import / Export</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setIsMakeSchemaOpen(true);
          }}
          className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">Make.com &amp; Audit Schema</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* DESKTOP FIXED LEFT MENU BAR (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* MOBILE DRAWER OVERLAY */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* DIRECTOR PREVIEW-AS-CLERK BANNER */}
        {actualRole === 'director' && previewAsClerk && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Site Clerk Preview Active:</strong> Personal Expenses, Opening Balance edits,
                and Delete controls are hidden.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewAsClerk(false)}
              className="px-2.5 py-1 rounded-md bg-amber-900 text-white font-semibold hover:bg-amber-800 cursor-pointer"
            >
              Return to Director View
            </button>
          </div>
        )}

        {/* TOP HEADER (Contextual Breadcrumb + 2 Primary Actions) */}
        <header className="sticky top-0 z-30 h-15 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <button
                type="button"
                onClick={() => navigateTo('overview')}
                className="text-slate-500 hover:text-slate-900 font-medium whitespace-nowrap cursor-pointer"
              >
                Operations
              </button>
              <span className="text-slate-300">/</span>
              <span className="font-display font-bold text-slate-900 truncate">
                {activeNavItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsAddExpenseOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-slate-600" />
              <span>Income / Expense</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddSaleOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Sale</span>
            </button>
          </div>
        </header>

        {/* WORKSPACE VIEWPORT */}
        <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* SECTION TITLE + CELL B2 DATE + PERIOD SELECTOR BAR */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
                {activeNavItem.label}{' '}
                <span className="text-slate-400 font-normal text-sm ml-1">
                  · {activeNavItem.burmeseLabel}
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeSection === 'overview'
                  ? 'Click any card or left menu section to open full itemized details'
                  : `Showing ${metrics.horizonLabel} · Cell B2 Active Date: ${formatDateCellB2(state.settings.activeDate)}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-slate-500">Cell B2:</span>
                <input
                  type="date"
                  value={state.settings.activeDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    if (!nextDate) return;
                    const nextTank = { ...state.fuelTank, date: nextDate };
                    setState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, activeDate: nextDate },
                      fuelTank: nextTank,
                    }));
                    if (cloudConnected && user && isDirector) {
                      void saveWorkspaceSettingsCloud({ activeDate: nextDate });
                    }
                    setAiBriefingOverride(null);
                    showToast(`Operating date set to ${formatDateCellB2(nextDate)}`);
                  }}
                  className="font-mono font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
                />
              </label>

              <div
                className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-medium"
                role="tablist"
                aria-label="Reporting period"
              >
                {HORIZONS.map((h) => {
                  const isActive = horizon === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setHorizon(h.id);
                        showToast(`Reporting horizon: ${h.label}`);
                      }}
                      className={`px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {h.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ACTIVE SECTION DETAIL ROUTER */}
          {activeSection === 'overview' && (
            <OverviewView
              metrics={metrics}
              activeDate={state.settings.activeDate}
              ponds={state.ponds}
              fuelTank={state.fuelTank}
              ledger={visibleState.ledger}
              isDirector={isDirector}
              onNavigate={navigateTo}
            />
          )}

          {activeSection === 'sales' && (
            <DailySalesDetailView
              ledger={visibleState.ledger}
              activeDate={state.settings.activeDate}
              horizon={horizon}
              metrics={metrics}
              isDirector={isDirector}
              onOpenAddSale={() => setIsAddSaleOpen(true)}
              onOpenSettleModal={(entry) => setSettleTarget(entry)}
              onOpenCustomerStatement={(name) => setStatementCustomer(name)}
              onDeleteEntry={handleDeleteEntry}
              onExportCsv={(rows) => {
                exportFilteredLedgerCsv(rows, state.settings.activeDate);
                showToast(`Exported ${rows.length} Daily Sales K rows to CSV`);
              }}
            />
          )}

          {activeSection === 'cashflow' && (
            <CashFlowDetailView
              ledger={visibleState.ledger}
              activeDate={state.settings.activeDate}
              horizon={horizon}
              metrics={metrics}
              openingBalance={state.settings.openingBalance}
              isDirector={isDirector}
              onUpdateOpeningBalance={handleUpdateOpeningBalance}
              onOpenAddExpense={() => setIsAddExpenseOpen(true)}
              onOpenReceiptModal={(entry) => setReceiptTarget(entry)}
              onDeleteEntry={handleDeleteEntry}
            />
          )}

          {activeSection === 'receivables' && (
            <ReceivablesDetailView
              ledger={visibleState.ledger}
              activeDate={state.settings.activeDate}
              onOpenSettleModal={(entry) => setSettleTarget(entry)}
              onOpenCustomerStatement={(name) => setStatementCustomer(name)}
            />
          )}

          {activeSection === 'staff' && (
            <StaffPayrollView
              staff={state.staff}
              ledger={visibleState.ledger}
              activeDate={state.settings.activeDate}
              onAddStaff={handleAddStaff}
              onPayWage={handlePayWage}
              onGiveLoanAdvance={handleGiveLoanAdvance}
              onRecordLoanRepayment={handleRecordLoanRepayment}
            />
          )}

          {activeSection === 'ponds' && (
            <SandPondsDetailView
              ponds={state.ponds}
              fuelTank={state.fuelTank}
              metrics={metrics}
              ledger={visibleState.ledger}
              pumpingCostMmk={state.settings.pumpingCostMmk}
              pumpingKyinUnit={state.settings.pumpingKyinUnit}
              onSwitchPonds={handleSwitchPonds}
              onSavePumpingRate={handleSavePumpingRate}
              onLogPondInflow={handleLogPondInflow}
              onOpenFuelDipModal={() => setIsFuelDipOpen(true)}
            />
          )}

          {activeSection === 'fleet-fuel' && (
            <FleetFuelDetailView
              ponds={state.ponds}
              fuelTank={state.fuelTank}
              metrics={metrics}
              ledger={visibleState.ledger}
              pumpingCostMmk={state.settings.pumpingCostMmk}
              pumpingKyinUnit={state.settings.pumpingKyinUnit}
              onSwitchPonds={handleSwitchPonds}
              onSavePumpingRate={handleSavePumpingRate}
              onLogPondInflow={handleLogPondInflow}
              onOpenFuelDipModal={() => setIsFuelDipOpen(true)}
            />
          )}

          {activeSection === 'ai-briefing' && (
            <AnalyticsAndAiSection
              metrics={metrics}
              activeDateLabel={formatDateCellB2(state.settings.activeDate)}
              briefingText={activeBriefingText}
              briefingUpdatedAt={activeBriefingTime}
              briefingIsAi={Boolean(aiBriefingOverride)}
              isGeneratingBriefing={isGeneratingBriefing}
              briefingError={briefingError}
              chatMessages={chatMessages}
              isChatLoading={isChatLoading}
              isSendingTelegram={isSendingTelegram}
              onRegenerateBriefing={handleRegenerateBriefing}
              onCopyBriefing={handleCopyBriefing}
              onSendTelegram={handleSendTelegram}
              onSendAiQuestion={handleSendAiQuestion}
            />
          )}

          {activeSection === 'ledger' && (
            <OperationsLedgerSection
              ledger={visibleState.ledger}
              activeDate={state.settings.activeDate}
              horizon={horizon}
              isDirector={isDirector}
              onOpenAddSale={() => setIsAddSaleOpen(true)}
              onOpenSettleModal={(entry) => setSettleTarget(entry)}
              onOpenReceiptModal={(entry) => setReceiptTarget(entry)}
              onDeleteEntry={handleDeleteEntry}
              onExportFilteredCsv={(filtered) => {
                exportFilteredLedgerCsv(filtered, state.settings.activeDate);
                showToast(`Exported ${filtered.length} filtered rows to CSV`);
              }}
            />
          )}

          {activeSection === 'cloud-sync' && (
            <CloudAndSyncView
              user={user}
              actualRole={actualRole}
              effectiveRole={effectiveRole}
              previewAsClerk={previewAsClerk}
              onTogglePreviewClerk={setPreviewAsClerk}
              cloudConnected={cloudConnected}
              sheetsAccessToken={sheetsAccessToken}
              authLoading={authLoading}
              members={members}
              invites={invites}
              state={visibleState}
              metrics={metrics}
              onSignInGoogle={handleSignInGoogle}
              onSignOut={handleSignOut}
              onInviteMember={handleInviteMember}
              onRevokeInvite={handleRevokeInvite}
              onUpdateMemberRole={handleUpdateMemberRole}
              onSaveSpreadsheetId={handleSaveSpreadsheetId}
              onApplyPulledSheetData={handleApplyImportedEntries}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* MODALS */}
      <AddSaleModal
        isOpen={isAddSaleOpen}
        activeDate={state.settings.activeDate}
        nextVoucher={nextSaleVoucher}
        ponds={state.ponds}
        vehicles={state.vehicles}
        onClose={() => setIsAddSaleOpen(false)}
        onSubmit={handleAddSale}
      />

      <AddExpenseModal
        isOpen={isAddExpenseOpen}
        activeDate={state.settings.activeDate}
        nextVoucher={nextExpenseVoucher}
        isDirector={isDirector}
        onClose={() => setIsAddExpenseOpen(false)}
        onSubmit={handleAddExpense}
      />

      <SettleCreditModal
        entry={settleTarget}
        activeDate={state.settings.activeDate}
        onClose={() => setSettleTarget(null)}
        onConfirmSettle={handleConfirmSettleCredit}
      />

      <CustomerStatementModal
        customerName={statementCustomer}
        ledger={visibleState.ledger}
        activeDate={state.settings.activeDate}
        onClose={() => setStatementCustomer(null)}
        onOpenSettleModal={(entry) => {
          setStatementCustomer(null);
          setSettleTarget(entry);
        }}
        onCopied={(msg) => showToast(msg)}
      />

      <ReceiptPhotoModal
        entry={receiptTarget}
        onClose={() => setReceiptTarget(null)}
        onAttachReceipt={handleAttachReceipt}
      />

      <FuelDipAuditModal
        isOpen={isFuelDipOpen}
        fuelTank={state.fuelTank}
        vehicles={state.vehicles}
        onClose={() => setIsFuelDipOpen(false)}
        onSaveFuelAudit={handleSaveFuelAudit}
      />

      <WorkbookSyncModal
        isOpen={isWorkbookOpen}
        entryCount={visibleState.ledger.length}
        activeDate={formatDateCellB2(state.settings.activeDate)}
        onClose={() => setIsWorkbookOpen(false)}
        onExportXlsx={() => {
          exportWorkbookXlsx(visibleState, metrics);
          showToast(`Exported Smart_Ledger_Ops_${state.settings.activeDate}.xlsx`);
        }}
        onImportFile={handleImportWorkbook}
        onResetDemoData={handleResetDemoData}
      />

      <MakeSchemaModal
        isOpen={isMakeSchemaOpen}
        onClose={() => setIsMakeSchemaOpen(false)}
        onCopied={(msg) => showToast(msg)}
      />

      {/* TOAST NOTIFICATION */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 border border-slate-800 text-xs max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium">{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
