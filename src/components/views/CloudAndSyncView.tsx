import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  ComputedOpsMetrics,
  LedgerEntry,
  OpsStoreState,
  UserRole,
  WorkspaceInvite,
  WorkspaceMember,
} from '../../types/ops';
import {
  createSmartLedgerSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetMetadata,
  pullFromGoogleSheets,
  pushToGoogleSheets,
  type SpreadsheetMetadata,
} from '../../services/googleSheetsService';

interface CloudAndSyncViewProps {
  user: User | null;
  actualRole: UserRole;
  effectiveRole: UserRole;
  previewAsClerk: boolean;
  onTogglePreviewClerk: (val: boolean) => void;
  cloudConnected: boolean;
  sheetsAccessToken: string | null;
  authLoading: boolean;
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  state: OpsStoreState;
  metrics: ComputedOpsMetrics;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onInviteMember: (email: string, displayName: string, role: UserRole) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onUpdateMemberRole: (uid: string, email: string, role: UserRole) => Promise<void>;
  onSaveSpreadsheetId: (spreadsheetId: string) => void;
  onApplyPulledSheetData: (
    entries: LedgerEntry[],
    openingBalanceFound: number | undefined,
    summary: string,
  ) => void;
  onNotify: (msg: string) => void;
}

export function CloudAndSyncView({
  user,
  actualRole,
  effectiveRole,
  previewAsClerk,
  onTogglePreviewClerk,
  cloudConnected,
  sheetsAccessToken,
  authLoading,
  members,
  invites,
  state,
  metrics,
  onSignInGoogle,
  onSignOut,
  onInviteMember,
  onRevokeInvite,
  onUpdateMemberRole,
  onSaveSpreadsheetId,
  onApplyPulledSheetData,
  onNotify,
}: CloudAndSyncViewProps) {
  const isDirector = actualRole === 'director';

  // Team Invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('clerk');
  const [inviting, setInviting] = useState(false);

  // Google Sheets Sync state
  const [sheetInput, setSheetInput] = useState(state.settings.spreadsheetId ?? '');
  const [sheetMeta, setSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [salesTab, setSalesTab] = useState('Daily Sales K');
  const [expenseTab, setExpenseTab] = useState('Daily income and expense');
  const [fuelTab, setFuelTab] = useState('Fuel Log');
  const [sheetsBusy, setSheetsBusy] = useState(false);
  const [sheetsError, setSheetsError] = useState<string | null>(null);
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);

  useEffect(() => {
    if (state.settings.spreadsheetId && !sheetInput) {
      setSheetInput(state.settings.spreadsheetId);
    }
  }, [state.settings.spreadsheetId, sheetInput]);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await onInviteMember(inviteEmail.trim(), inviteName.trim(), inviteRole);
      setInviteEmail('');
      setInviteName('');
    } finally {
      setInviting(false);
    }
  };

  const handleInspectSheet = async () => {
    if (!sheetsAccessToken) {
      setSheetsError('Sign in with Google above to grant live Google Sheets access.');
      return;
    }
    setSheetsBusy(true);
    setSheetsError(null);
    try {
      const meta = await fetchSpreadsheetMetadata(sheetInput, sheetsAccessToken);
      setSheetMeta(meta);
      onSaveSpreadsheetId(meta.spreadsheetId);

      // Auto-select closest matching tab names dynamically (never assume Sheet1)
      const titles = meta.sheets.map((s) => s.title);
      const foundSales = titles.find((t) => /sales/i.test(t)) ?? titles[0] ?? '';
      const foundExp = titles.find((t) => /income|expense/i.test(t)) ?? titles[1] ?? titles[0] ?? '';
      const foundFuel = titles.find((t) => /fuel|tank/i.test(t)) ?? '';
      setSalesTab(foundSales);
      setExpenseTab(foundExp);
      setFuelTab(foundFuel);

      onNotify(`Connected to "${meta.title}" (${titles.length} tab(s) detected)`);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Failed to inspect Google Sheet.');
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleCreateNewSheet = async () => {
    if (!sheetsAccessToken) {
      setSheetsError('Sign in with Google above to create a Google Sheet.');
      return;
    }
    setSheetsBusy(true);
    setSheetsError(null);
    try {
      const meta = await createSmartLedgerSpreadsheet(
        sheetsAccessToken,
        `Smart Ledger Ops — ${state.settings.activeDate}`,
      );
      setSheetMeta(meta);
      setSheetInput(meta.spreadsheetId);
      setSalesTab('Daily Sales K');
      setExpenseTab('Daily income and expense');
      setFuelTab('Fuel Log');
      onSaveSpreadsheetId(meta.spreadsheetId);
      onNotify(`Created new Google Sheet "${meta.title}" with 3 operational tabs`);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Failed to create Google Sheet.');
    } finally {
      setSheetsBusy(false);
    }
  };

  const handlePullFromSheets = async () => {
    if (!sheetsAccessToken) {
      setSheetsError('Sign in with Google above to read from Google Sheets.');
      return;
    }
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setSheetsError('Enter a Google Sheets URL or Spreadsheet ID first.');
      return;
    }
    setSheetsBusy(true);
    setSheetsError(null);
    try {
      const result = await pullFromGoogleSheets(
        id,
        sheetsAccessToken,
        salesTab,
        expenseTab,
        state.settings.activeDate,
      );
      onApplyPulledSheetData(result.entries, result.openingBalanceFound, result.summary);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Failed to pull from Google Sheets.');
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleConfirmedPushToSheets = async () => {
    setConfirmPushOpen(false);
    if (!sheetsAccessToken) {
      setSheetsError('Sign in with Google above to update Google Sheets.');
      return;
    }
    const id = extractSpreadsheetId(sheetInput);
    if (!id) return;

    setSheetsBusy(true);
    setSheetsError(null);
    try {
      const { updatedCells } = await pushToGoogleSheets(id, sheetsAccessToken, state, metrics, {
        salesTab,
        expenseTab,
        fuelTab: fuelTab || undefined,
      });
      onNotify(`Synced live dashboard to Google Sheets (${updatedCells} cells updated)`);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Failed to push to Google Sheets.');
    } finally {
      setSheetsBusy(false);
    }
  };

  const salesCount = state.ledger.filter((e) => e.sheetTarget === 'Daily Sales K').length;
  const expenseCount = state.ledger.filter((e) => e.sheetTarget === 'Daily income and expense').length;

  return (
    <div className="space-y-6">
      {/* 1. CLOUD ACCOUNT & ROLE ACCESS CARD */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {cloudConnected ? (
              <Cloud className="w-5 h-5 text-emerald-600" />
            ) : (
              <CloudOff className="w-5 h-5 text-slate-400" />
            )}
            <div>
              <h2 className="font-display font-bold text-slate-900 text-base">
                Cloud Database &amp; Multi-User Sign-In (Firebase Sync)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {cloudConnected
                  ? 'Live cloud synchronization active across devices with role-based permissions'
                  : 'Sign in with Google to sync ledger, staff payroll, and Google Sheets in real time'}
              </p>
            </div>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        <div className="p-6">
          {!user ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-600 space-y-1 max-w-xl">
                <p className="font-semibold text-slate-900">
                  Connect your Google account for Cloud Database &amp; Google Sheets sync
                </p>
                <p>
                  Your Director email (<span className="font-mono">yanrx.devil44@gmail.com</span>)
                  receives full Managing Director controls automatically. Invited site clerks sign
                  in with their Google account to log daily sales, expenses, fuel dips, and receipt
                  photos without seeing Personal Expenses or altering Opening Balance.
                </p>
              </div>

              {/* Official Sign in with Google button style */}
              <button
                type="button"
                onClick={() => void onSignInGoogle()}
                disabled={authLoading}
                className="inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-white border border-[#747775] hover:bg-slate-50 text-[#1F1F1F] text-sm font-medium shadow-xs transition-colors shrink-0 cursor-pointer disabled:opacity-60"
              >
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-5 h-5 block shrink-0"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
                <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'User'}
                    className="w-10 h-10 rounded-full border border-slate-200"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
                    {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-slate-900 text-sm">
                      {user.displayName || 'Team Member'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${
                        effectiveRole === 'director'
                          ? 'bg-slate-900 text-white'
                          : 'bg-amber-100 text-amber-900 border border-amber-200'
                      }`}
                    >
                      {effectiveRole === 'director' ? 'Managing Director' : 'Site Clerk'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono">{user.email}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                {!sheetsAccessToken && (
                  <button
                    type="button"
                    onClick={() => void onSignInGoogle()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reconnect Google Sheets Token</span>
                  </button>
                )}

                {isDirector && (
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={previewAsClerk}
                      onChange={(e) => onTogglePreviewClerk(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span className="font-medium text-slate-700">Preview Site Clerk View</span>
                  </label>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. ROLE PERMISSIONS MATRIX & TEAM MANAGEMENT */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-slate-700" />
            <h3 className="font-display font-bold text-slate-900 text-sm">
              Role Permissions Matrix (Director vs. Site Clerk)
            </h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {[
              ['Log Daily Sales K & Expenses', true, true],
              ['Upload Repair / Fuel Receipt Photos', true, true],
              ['Log Sand Pond Inflows & Fuel Dips', true, true],
              ['Collect Open Credit Vouchers', true, true],
              ['View / Record Personal Expenses', true, false],
              ['Edit Cash Opening Balance', true, false],
              ['Delete Historical Ledger Entries', true, false],
              ['Manage Team Roles & Invites', true, false],
            ].map(([label, dirOk, clerkOk]) => (
              <div key={String(label)} className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-700">{label}</span>
                <div className="flex items-center gap-4 font-mono text-[11px] shrink-0">
                  <span className={dirOk ? 'text-emerald-700 font-semibold' : 'text-slate-300'}>
                    Dir: {dirOk ? '✓' : '—'}
                  </span>
                  <span className={clerkOk ? 'text-emerald-700 font-semibold' : 'text-rose-500'}>
                    Clerk: {clerkOk ? '✓' : '✕'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-700" />
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Site Team &amp; Invitations (ဝန်ထမ်းအကောင့်များ)
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              {members.length} active · {invites.length} invited
            </span>
          </div>

          {isDirector && user ? (
            <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="clerk@gmail.com"
                className="sm:col-span-5 px-3 py-2 border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Clerk name"
                className="sm:col-span-3 px-3 py-2 border border-slate-300 rounded-lg"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as UserRole)}
                className="sm:col-span-2 px-2 py-2 border border-slate-300 rounded-lg"
              >
                <option value="clerk">Clerk</option>
                <option value="director">Director</option>
              </select>
              <button
                type="submit"
                disabled={inviting}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Invite</span>
              </button>
            </form>
          ) : (
            <p className="text-xs text-slate-500">
              {user
                ? 'Only the Managing Director can invite or modify site team roles.'
                : 'Sign in with Google as Director to invite site clerks and manage permissions.'}
            </p>
          )}

          {/* Active Members */}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
            {members.length === 0 ? (
              <div className="p-4 text-slate-500 text-center">
                Sign in to load synced site team members.
              </div>
            ) : (
              members.map((m) => (
                <div
                  key={m.uid}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{m.displayName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{m.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isDirector && m.email !== 'yanrx.devil44@gmail.com' ? (
                      <select
                        value={m.role}
                        onChange={(e) =>
                          void onUpdateMemberRole(m.uid, m.email, e.target.value as UserRole)
                        }
                        className="px-2 py-1 border border-slate-300 rounded text-[11px] font-medium"
                      >
                        <option value="clerk">Site Clerk</option>
                        <option value="director">Director</option>
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-semibold">
                        {m.role === 'director' ? 'Director' : 'Site Clerk'}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pending Invites */}
          {invites.length > 0 && (
            <div className="space-y-1.5 text-xs">
              <p className="text-[11px] font-semibold text-slate-500">Pending Invitations</p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="px-4 py-2 flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-medium text-slate-900">{inv.displayName}</span>{' '}
                      <span className="font-mono text-slate-500 text-[11px]">({inv.email})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Invited · {inv.role}
                      </span>
                      {isDirector && (
                        <button
                          type="button"
                          onClick={() => void onRevokeInvite(inv.id)}
                          className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                          title="Revoke invite"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. LIVE GOOGLE SHEETS TWO-WAY SYNC */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="font-display font-bold text-slate-900 text-base">
                Live Google Sheets Two-Way Sync
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Link your existing spreadsheet URL or create a new 3-tab Smart Ledger Sheet directly
                in Google Sheets
              </p>
            </div>
          </div>

          {sheetMeta && (
            <a
              href={sheetMeta.spreadsheetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
            >
              <span>Open in Google Sheets</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div className="p-6 space-y-4 text-xs">
          {sheetsError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{sheetsError}</span>
            </div>
          )}

          {!sheetsAccessToken && (
            <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200 text-amber-900 flex flex-wrap items-center justify-between gap-3">
              <span>
                Google Sheets access requires an active Google session (access tokens stay in memory
                only for security).
              </span>
              <button
                type="button"
                onClick={() => void onSignInGoogle()}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-7">
              <label className="text-slate-600 block mb-1 font-medium">
                Google Sheet URL or Spreadsheet ID
              </label>
              <input
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-slate-900"
              />
            </div>
            <div className="lg:col-span-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleInspectSheet()}
                disabled={sheetsBusy || !sheetInput.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {sheetsBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Inspect Tabs</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCreateNewSheet()}
                disabled={sheetsBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Sheet</span>
              </button>
            </div>
          </div>

          {/* Dynamic Tab Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Daily Sales Tab</label>
              {sheetMeta && sheetMeta.sheets.length > 0 ? (
                <select
                  value={salesTab}
                  onChange={(e) => setSalesTab(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                >
                  {sheetMeta.sheets.map((s) => (
                    <option key={s.sheetId} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={salesTab}
                  onChange={(e) => setSalesTab(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                />
              )}
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">
                Income &amp; Expense Tab
              </label>
              {sheetMeta && sheetMeta.sheets.length > 0 ? (
                <select
                  value={expenseTab}
                  onChange={(e) => setExpenseTab(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                >
                  {sheetMeta.sheets.map((s) => (
                    <option key={s.sheetId} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={expenseTab}
                  onChange={(e) => setExpenseTab(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                />
              )}
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">
                Fuel Log Tab (Optional)
              </label>
              {sheetMeta && sheetMeta.sheets.length > 0 ? (
                <select
                  value={fuelTab}
                  onChange={(e) => setFuelTab(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">(Skip Fuel Tab)</option>
                  {sheetMeta.sheets.map((s) => (
                    <option key={s.sheetId} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={fuelTab}
                  onChange={(e) => setFuelTab(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Ready to sync {salesCount} Daily Sales rows + {expenseCount} Cash Flow rows
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handlePullFromSheets()}
                disabled={sheetsBusy || !sheetInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Pull from Google Sheets</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmPushOpen(true)}
                disabled={sheetsBusy || !sheetInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Push Dashboard to Sheet</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* MANDATORY EXPLICIT CONFIRMATION MODAL BEFORE MUTATING GOOGLE SHEETS */}
      {confirmPushOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display font-bold text-slate-900 text-sm">
                  Confirm Update to Google Sheets
                </h3>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  You are about to overwrite cell ranges starting at <span className="font-mono">A1</span> in{' '}
                  <strong>{sheetMeta?.title || extractSpreadsheetId(sheetInput)}</strong>:
                </p>
              </div>
            </div>

            <ul className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 font-mono text-[11px] text-slate-700">
              <li>
                • Tab &quot;{salesTab}&quot;: {salesCount} sales rows
              </li>
              <li>
                • Tab &quot;{expenseTab}&quot;: {expenseCount + 1} income/expense + opening rows
              </li>
              {fuelTab && (
                <li>
                  • Tab &quot;{fuelTab}&quot;: {state.vehicles.length} fleet dip &amp; tank rows
                </li>
              )}
            </ul>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmPushOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmedPushToSheets()}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Confirm &amp; Update Sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
