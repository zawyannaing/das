import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  FuelTankSnapshot,
  LedgerEntry,
  OpsSettings,
  OpsStoreState,
  PondState,
  StaffMember,
  UserRole,
  VehicleTelemetry,
  WorkspaceInvite,
  WorkspaceMember,
} from '../types/ops';

export const WORKSPACE_ID = 'main-site';
export const DIRECTOR_EMAIL = 'yanrx.devil44@gmail.com';
export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

const app = initializeApp(firebaseConfig);
const configuredDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = configuredDatabaseId
  ? getFirestore(app, configuredDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope(SHEETS_SCOPE);
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedSheetsToken: string | null = null;
let isSigningIn = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity verification
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

void testFirestoreConnection();

export function toSafeDocId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || `doc-${Date.now()}`;
}

export function emailToInviteId(email: string): string {
  return toSafeDocId(`inv-${email.trim().toLowerCase().replace(/[@.]/g, '-')}`);
}

function clampStr(val: string | undefined, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return (s || fallback).slice(0, maxLen);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function getSheetsAccessToken(): string | null {
  return cachedSheetsToken;
}

export function clearSheetsAccessToken(): void {
  cachedSheetsToken = null;
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string | null;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedSheetsToken = credential?.accessToken ?? null;
    return { user: result.user, accessToken: cachedSheetsToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogle(): Promise<void> {
  cachedSheetsToken = null;
  await signOut(auth);
}

export function subscribeAuthState(
  onUserChange: (user: User | null, sheetsToken: string | null) => void,
): Unsubscribe {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedSheetsToken = null;
      onUserChange(null, null);
    } else if (!isSigningIn) {
      onUserChange(user, cachedSheetsToken);
    } else {
      onUserChange(user, cachedSheetsToken);
    }
  });
}

export function isBootstrappedDirectorEmail(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === DIRECTOR_EMAIL;
}

// =========================================================================
// SANITIZED PAYLOAD BUILDERS (SYNCHRONIZED WITH firebase-blueprint.json)
// =========================================================================
function buildLedgerDocPayload(
  entry: LedgerEntry,
  uid: string,
  teamUids: string[],
  isNew: boolean,
): Record<string, unknown> {
  const safeId = toSafeDocId(entry.id);
  const safeTeam = Array.from(new Set([uid, ...teamUids])).slice(0, 10);
  const visibility =
    entry.category === 'Personal' ? 'director_only' : (entry.visibility ?? 'team');

  const base: Record<string, unknown> = {
    id: safeId,
    date: clampStr(entry.date, 16, '2026-11-02'),
    voucher: clampStr(entry.voucher, 64, 'REF-001'),
    sheetTarget: entry.sheetTarget,
    category: entry.category,
    visibility,
    description: clampStr(entry.description, 300, entry.category),
    clientOrVendor: clampStr(entry.clientOrVendor, 140, 'Customer'),
    node: clampStr(entry.node, 80, 'None'),
    vehicleId: entry.vehicleId ? clampStr(toSafeDocId(entry.vehicleId), 80) : undefined,
    vehicleNo: entry.vehicleNo ? clampStr(entry.vehicleNo, 64) : undefined,
    destination: entry.destination ? clampStr(entry.destination, 64) : undefined,
    itemCode: entry.itemCode ? clampStr(entry.itemCode, 32) : undefined,
    itemName: entry.itemName ? clampStr(entry.itemName, 64) : undefined,
    unitRate: typeof entry.unitRate === 'number' ? entry.unitRate : undefined,
    materialAmount: typeof entry.materialAmount === 'number' ? entry.materialAmount : undefined,
    transportCharge: typeof entry.transportCharge === 'number' ? entry.transportCharge : undefined,
    fuelBuyMode: entry.fuelBuyMode,
    note: entry.note ? clampStr(entry.note, 240) : undefined,
    volumeLabel: clampStr(entry.volumeLabel, 64, '-'),
    qtyKyin: typeof entry.qtyKyin === 'number' ? entry.qtyKyin : undefined,
    qtyGal: typeof entry.qtyGal === 'number' ? entry.qtyGal : undefined,
    amount: Math.max(0, Number(entry.amount) || 0),
    paidAmount: Math.max(0, Number(entry.paidAmount) || 0),
    status: entry.status,
    auditNote: clampStr(entry.auditNote, 120, 'Verified'),
    linkedSaleId: entry.linkedSaleId ? clampStr(toSafeDocId(entry.linkedSaleId), 128) : undefined,
    receiptUrl: entry.receiptUrl ? clampStr(entry.receiptUrl, 300) : undefined,
    receiptCaption: entry.receiptCaption ? clampStr(entry.receiptCaption, 160) : undefined,
    staffId: entry.staffId ? clampStr(toSafeDocId(entry.staffId), 128) : undefined,
    createdBy: entry.createdBy ? toSafeDocId(entry.createdBy) : uid,
    teamUids: safeTeam,
    updatedAt: serverTimestamp(),
  };

  if (isNew) {
    base.createdAt = serverTimestamp();
  }

  return stripUndefined(base);
}

function buildStaffDocPayload(
  staff: StaffMember,
  uid: string,
  teamUids: string[],
  isNew: boolean,
): Record<string, unknown> {
  const safeId = toSafeDocId(staff.id);
  const safeTeam = Array.from(new Set([uid, ...teamUids])).slice(0, 10);

  const base: Record<string, unknown> = {
    id: safeId,
    name: clampStr(staff.name, 100, 'Staff'),
    burmeseName: clampStr(staff.burmeseName, 100, staff.name || 'ဝန်ထမ်း'),
    roleTitle: clampStr(staff.roleTitle, 80, 'Operator'),
    assignedVehicle: staff.assignedVehicle ? clampStr(staff.assignedVehicle, 64) : undefined,
    wageType: staff.wageType,
    baseRateMmk: Math.max(0, Number(staff.baseRateMmk) || 0),
    loanBalanceMmk: Math.max(0, Number(staff.loanBalanceMmk) || 0),
    totalAdvancesMmk: Math.max(0, Number(staff.totalAdvancesMmk) || 0),
    totalRepaidMmk: Math.max(0, Number(staff.totalRepaidMmk) || 0),
    totalWagesPaidMmk: Math.max(0, Number(staff.totalWagesPaidMmk) || 0),
    unitsWorked: Math.max(0, Number(staff.unitsWorked) || 0),
    lastPaidDate: staff.lastPaidDate ? clampStr(staff.lastPaidDate, 16) : undefined,
    notes: staff.notes ? clampStr(staff.notes, 240) : undefined,
    createdBy: uid,
    teamUids: safeTeam,
    updatedAt: serverTimestamp(),
  };

  if (isNew) {
    base.createdAt = serverTimestamp();
  }

  return stripUndefined(base);
}

// =========================================================================
// BOOTSTRAP USER PROFILE, ROLE RESOLUTION & WORKSPACE INITIALIZATION
// =========================================================================
export interface ResolvedUserAccess {
  role: UserRole;
  isAuthorizedMember: boolean;
  teamUids: string[];
}

export async function initializeUserAndWorkspace(
  user: User,
  seedState: OpsStoreState,
): Promise<ResolvedUserAccess> {
  const userPath = `users/${user.uid}`;
  const isBootDirector = isBootstrappedDirectorEmail(user.email) && user.emailVerified;
  let role: UserRole = isBootDirector ? 'director' : 'clerk';

  // 1. Ensure /users/{uid} profile exists
  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: clampStr(user.email ?? 'unknown@example.com', 160),
        displayName: clampStr(user.displayName ?? user.email ?? 'Team Member', 120),
        role: isBootDirector ? 'director' : 'clerk',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingRole = userSnap.data()?.role;
      if (existingRole === 'director') role = 'director';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  // 2. Check /admins/{uid}
  if (!isBootDirector) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        role = 'director';
      }
    } catch {
      // Non-admin read denial or missing doc is normal
    }
  }

  // 3. Check if workspace exists; if Director and missing, seed the cloud workspace
  const wsPath = `workspaces/${WORKSPACE_ID}`;
  let teamUids: string[] = [user.uid];
  let isAuthorizedMember = role === 'director';

  try {
    const wsRef = doc(db, 'workspaces', WORKSPACE_ID);
    const wsSnap = await getDoc(wsRef);

    if (!wsSnap.exists() && role === 'director') {
      // Seed workspace + initial records in batches
      await setDoc(wsRef, {
        id: WORKSPACE_ID,
        name: 'Smart Ledger Quarry Site',
        ownerId: user.uid,
        activeDate: seedState.settings.activeDate,
        openingBalance: seedState.settings.openingBalance,
        pumpingCostMmk: seedState.settings.pumpingCostMmk,
        pumpingKyinUnit: seedState.settings.pumpingKyinUnit,
        spreadsheetId: seedState.settings.spreadsheetId ?? '',
        teamUids: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Add director as workspace member
      await setDoc(doc(db, `workspaces/${WORKSPACE_ID}/members`, user.uid), {
        uid: user.uid,
        email: clampStr(user.email ?? DIRECTOR_EMAIL, 160),
        displayName: clampStr(user.displayName ?? 'Managing Director', 120),
        role: 'director',
        addedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      // Ponds
      for (const pond of seedState.ponds) {
        batch.set(doc(db, `workspaces/${WORKSPACE_ID}/ponds`, `pond-${pond.id}`), {
          ...pond,
          teamUids: [user.uid],
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
      // Fuel Tank
      batch.set(doc(db, `workspaces/${WORKSPACE_ID}/fuel_tank`, 'current'), {
        ...seedState.fuelTank,
        teamUids: [user.uid],
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      // Vehicles
      for (const v of seedState.vehicles) {
        const safeVid = toSafeDocId(v.id);
        batch.set(
          doc(db, `workspaces/${WORKSPACE_ID}/vehicles`, safeVid),
          stripUndefined({
            ...v,
            id: safeVid,
            teamUids: [user.uid],
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          }),
        );
      }
      // Staff
      for (const s of seedState.staff) {
        const safeSid = toSafeDocId(s.id);
        batch.set(
          doc(db, `workspaces/${WORKSPACE_ID}/staff`, safeSid),
          buildStaffDocPayload(s, user.uid, [user.uid], true),
        );
      }
      // Ledger
      for (const entry of seedState.ledger) {
        const safeEid = toSafeDocId(entry.id);
        batch.set(
          doc(db, `workspaces/${WORKSPACE_ID}/ledger`, safeEid),
          buildLedgerDocPayload(entry, user.uid, [user.uid], true),
        );
      }
      await batch.commit();
      isAuthorizedMember = true;
    } else if (wsSnap.exists()) {
      const wsData = wsSnap.data();
      if (Array.isArray(wsData.teamUids)) {
        teamUids = wsData.teamUids as string[];
      }
      if (role === 'director' || teamUids.includes(user.uid)) {
        isAuthorizedMember = true;
      }
    }
  } catch (err) {
    // If a non-invited user tries to read workspace, check if they have a pending email invite
    if (role !== 'director') {
      try {
        const invId = emailToInviteId(user.email ?? '');
        const invSnap = await getDoc(doc(db, `workspaces/${WORKSPACE_ID}/invites`, invId));
        if (invSnap.exists()) {
          isAuthorizedMember = false; // Pending Director activation / UID sync
        }
      } catch {
        // Not invited yet
      }
      return { role, isAuthorizedMember, teamUids };
    }
    handleFirestoreError(err, OperationType.GET, wsPath);
  }

  return { role, isAuthorizedMember, teamUids };
}

// =========================================================================
// REAL-TIME FIRESTORE LISTENERS
// =========================================================================
export interface CloudSyncCallbacks {
  onSettings: (settings: Partial<OpsSettings>, teamUids: string[]) => void;
  onLedger: (entries: LedgerEntry[]) => void;
  onPonds: (ponds: [PondState, PondState]) => void;
  onFuelTank: (tank: FuelTankSnapshot) => void;
  onVehicles: (vehicles: VehicleTelemetry[]) => void;
  onStaff: (staff: StaffMember[]) => void;
  onMembers: (members: WorkspaceMember[]) => void;
  onInvites: (invites: WorkspaceInvite[]) => void;
}

export function subscribeWorkspaceCloud(
  user: User,
  role: UserRole,
  callbacks: CloudSyncCallbacks,
): () => void {
  const unsubs: Unsubscribe[] = [];
  const isDirector = role === 'director';

  // 1. Workspace settings doc
  const wsPath = `workspaces/${WORKSPACE_ID}`;
  unsubs.push(
    onSnapshot(
      doc(db, 'workspaces', WORKSPACE_ID),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const teamUids = Array.isArray(d.teamUids) ? (d.teamUids as string[]) : [user.uid];
        callbacks.onSettings(
          {
            activeDate: d.activeDate,
            openingBalance: Number(d.openingBalance) || 0,
            pumpingCostMmk: Number(d.pumpingCostMmk) || 12000,
            pumpingKyinUnit: Number(d.pumpingKyinUnit) || 5,
            spreadsheetId: typeof d.spreadsheetId === 'string' ? d.spreadsheetId : undefined,
          },
          teamUids,
        );
      },
      (error) => handleFirestoreError(error, OperationType.GET, wsPath),
    ),
  );

  // 2. Ledger collection (Director reads all; Clerk queries only visibility=='team' + teamUids)
  const ledgerPath = `workspaces/${WORKSPACE_ID}/ledger`;
  const ledgerQuery = isDirector
    ? collection(db, ledgerPath)
    : query(
        collection(db, ledgerPath),
        where('visibility', '==', 'team'),
        where('teamUids', 'array-contains', user.uid),
      );

  unsubs.push(
    onSnapshot(
      ledgerQuery,
      (snap) => {
        const items: LedgerEntry[] = snap.docs
          .map((d) => {
            const x = d.data();
            return {
              id: String(x.id || d.id),
              date: String(x.date || '2026-11-02'),
              voucher: String(x.voucher || ''),
              sheetTarget: x.sheetTarget,
              category: x.category,
              visibility: x.visibility,
              description: String(x.description || ''),
              clientOrVendor: String(x.clientOrVendor || ''),
              node: String(x.node || 'None'),
              vehicleId: x.vehicleId,
              vehicleNo: x.vehicleNo,
              destination: x.destination,
              itemCode: x.itemCode,
              itemName: x.itemName,
              unitRate: x.unitRate,
              materialAmount: x.materialAmount,
              transportCharge: x.transportCharge,
              fuelBuyMode: x.fuelBuyMode,
              note: x.note,
              volumeLabel: String(x.volumeLabel || '-'),
              qtyKyin: x.qtyKyin,
              qtyGal: x.qtyGal,
              amount: Number(x.amount) || 0,
              paidAmount: Number(x.paidAmount) || 0,
              status: x.status,
              auditNote: String(x.auditNote || 'Verified'),
              linkedSaleId: x.linkedSaleId,
              receiptUrl: x.receiptUrl,
              receiptCaption: x.receiptCaption,
              staffId: x.staffId,
              createdBy: x.createdBy,
            } as LedgerEntry;
          })
          .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : b.voucher.localeCompare(a.voucher)));
        callbacks.onLedger(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, ledgerPath),
    ),
  );

  // 3. Ponds
  const pondsPath = `workspaces/${WORKSPACE_ID}/ponds`;
  const pondsQuery = isDirector
    ? collection(db, pondsPath)
    : query(collection(db, pondsPath), where('teamUids', 'array-contains', user.uid));
  unsubs.push(
    onSnapshot(
      pondsQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PondState).sort((a, b) => a.id - b.id);
        if (list.length === 2) {
          callbacks.onPonds([list[0], list[1]]);
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, pondsPath),
    ),
  );

  // 4. Fuel Tank
  const tankPath = `workspaces/${WORKSPACE_ID}/fuel_tank/current`;
  unsubs.push(
    onSnapshot(
      doc(db, `workspaces/${WORKSPACE_ID}/fuel_tank`, 'current'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        callbacks.onFuelTank({
          date: String(d.date),
          tankId: String(d.tankId),
          capacityGal: Number(d.capacityGal) || 500,
          morningDipGal: Number(d.morningDipGal) || 0,
          bulkInflowGal: Number(d.bulkInflowGal) || 0,
          dispensedToFleetGal: Number(d.dispensedToFleetGal) || 0,
          eveningDipGal: Number(d.eveningDipGal) || 0,
          unitCostPerGal: Number(d.unitCostPerGal) || 19000,
        });
      },
      (error) => handleFirestoreError(error, OperationType.GET, tankPath),
    ),
  );

  // 5. Vehicles
  const vehPath = `workspaces/${WORKSPACE_ID}/vehicles`;
  const vehQuery = isDirector
    ? collection(db, vehPath)
    : query(collection(db, vehPath), where('teamUids', 'array-contains', user.uid));
  unsubs.push(
    onSnapshot(
      vehQuery,
      (snap) => {
        if (snap.empty) return;
        const list = snap.docs.map((d) => d.data() as VehicleTelemetry);
        callbacks.onVehicles(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, vehPath),
    ),
  );

  // 6. Staff Payroll & Loans
  const staffPath = `workspaces/${WORKSPACE_ID}/staff`;
  const staffQuery = isDirector
    ? collection(db, staffPath)
    : query(collection(db, staffPath), where('teamUids', 'array-contains', user.uid));
  unsubs.push(
    onSnapshot(
      staffQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as StaffMember)
          .sort((a, b) => a.name.localeCompare(b.name));
        callbacks.onStaff(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, staffPath),
    ),
  );

  // 7. Team Members & Invites (Director sees all; Clerk sees own)
  const membersPath = `workspaces/${WORKSPACE_ID}/members`;
  const membersQuery = isDirector
    ? collection(db, membersPath)
    : query(collection(db, membersPath), where('uid', '==', user.uid));
  unsubs.push(
    onSnapshot(
      membersQuery,
      (snap) => {
        callbacks.onMembers(snap.docs.map((d) => d.data() as WorkspaceMember));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, membersPath),
    ),
  );

  if (isDirector) {
    const invitesPath = `workspaces/${WORKSPACE_ID}/invites`;
    unsubs.push(
      onSnapshot(
        collection(db, invitesPath),
        (snap) => {
          callbacks.onInvites(snap.docs.map((d) => d.data() as WorkspaceInvite));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, invitesPath),
      ),
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

// =========================================================================
// CLOUD WRITE OPERATIONS (WITH DEFENSIVE SANITIZATION & ERROR WRAPPING)
// =========================================================================
export async function createLedgerEntryCloud(
  entry: LedgerEntry,
  uid: string,
  teamUids: string[],
): Promise<void> {
  const safeId = toSafeDocId(entry.id);
  const path = `workspaces/${WORKSPACE_ID}/ledger/${safeId}`;
  try {
    await setDoc(
      doc(db, `workspaces/${WORKSPACE_ID}/ledger`, safeId),
      buildLedgerDocPayload(entry, uid, teamUids, true),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateLedgerEntryFieldsCloud(
  entryId: string,
  patch: Partial<Pick<LedgerEntry, 'paidAmount' | 'status' | 'auditNote' | 'receiptUrl' | 'receiptCaption'>>,
): Promise<void> {
  const safeId = toSafeDocId(entryId);
  const path = `workspaces/${WORKSPACE_ID}/ledger/${safeId}`;
  try {
    const sanitized = stripUndefined({
      paidAmount: patch.paidAmount,
      status: patch.status,
      auditNote: patch.auditNote ? clampStr(patch.auditNote, 120) : undefined,
      receiptUrl: patch.receiptUrl ? clampStr(patch.receiptUrl, 300) : undefined,
      receiptCaption: patch.receiptCaption ? clampStr(patch.receiptCaption, 160) : undefined,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, `workspaces/${WORKSPACE_ID}/ledger`, safeId), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteLedgerEntryCloud(entryId: string): Promise<void> {
  const safeId = toSafeDocId(entryId);
  const path = `workspaces/${WORKSPACE_ID}/ledger/${safeId}`;
  try {
    await deleteDoc(doc(db, `workspaces/${WORKSPACE_ID}/ledger`, safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function savePondsCloud(
  ponds: [PondState, PondState],
  uid: string,
  teamUids: string[],
): Promise<void> {
  const path = `workspaces/${WORKSPACE_ID}/ponds`;
  const safeTeam = Array.from(new Set([uid, ...teamUids])).slice(0, 10);
  try {
    const batch = writeBatch(db);
    for (const p of ponds) {
      batch.set(doc(db, path, `pond-${p.id}`), {
        ...p,
        teamUids: safeTeam,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveFuelAndVehiclesCloud(
  tank: FuelTankSnapshot,
  vehicles: VehicleTelemetry[],
  uid: string,
  teamUids: string[],
): Promise<void> {
  const path = `workspaces/${WORKSPACE_ID}/fuel_tank/current`;
  const safeTeam = Array.from(new Set([uid, ...teamUids])).slice(0, 10);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `workspaces/${WORKSPACE_ID}/fuel_tank`, 'current'), {
      ...tank,
      teamUids: safeTeam,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    for (const v of vehicles) {
      const safeVid = toSafeDocId(v.id);
      batch.set(
        doc(db, `workspaces/${WORKSPACE_ID}/vehicles`, safeVid),
        stripUndefined({
          ...v,
          id: safeVid,
          teamUids: safeTeam,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        }),
      );
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function upsertStaffMemberCloud(
  staff: StaffMember,
  uid: string,
  teamUids: string[],
  isNew: boolean,
): Promise<void> {
  const safeId = toSafeDocId(staff.id);
  const path = `workspaces/${WORKSPACE_ID}/staff/${safeId}`;
  try {
    const ref = doc(db, `workspaces/${WORKSPACE_ID}/staff`, safeId);
    if (isNew) {
      await setDoc(ref, buildStaffDocPayload(staff, uid, teamUids, true));
    } else {
      await updateDoc(
        ref,
        stripUndefined({
          loanBalanceMmk: Math.max(0, Number(staff.loanBalanceMmk) || 0),
          totalAdvancesMmk: Math.max(0, Number(staff.totalAdvancesMmk) || 0),
          totalRepaidMmk: Math.max(0, Number(staff.totalRepaidMmk) || 0),
          totalWagesPaidMmk: Math.max(0, Number(staff.totalWagesPaidMmk) || 0),
          unitsWorked: Math.max(0, Number(staff.unitsWorked) || 0),
          lastPaidDate: staff.lastPaidDate ? clampStr(staff.lastPaidDate, 16) : undefined,
          notes: staff.notes ? clampStr(staff.notes, 240) : undefined,
          updatedAt: serverTimestamp(),
        }),
      );
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveWorkspaceSettingsCloud(
  patch: Partial<Pick<OpsSettings, 'activeDate' | 'openingBalance' | 'pumpingCostMmk' | 'pumpingKyinUnit' | 'spreadsheetId'>>,
): Promise<void> {
  const path = `workspaces/${WORKSPACE_ID}`;
  try {
    await updateDoc(
      doc(db, 'workspaces', WORKSPACE_ID),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function inviteTeamMemberCloud(
  email: string,
  displayName: string,
  role: UserRole,
  directorUid: string,
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const invId = emailToInviteId(normalized);
  const path = `workspaces/${WORKSPACE_ID}/invites/${invId}`;
  try {
    await setDoc(doc(db, `workspaces/${WORKSPACE_ID}/invites`, invId), {
      id: invId,
      email: clampStr(normalized, 160),
      displayName: clampStr(displayName || normalized.split('@')[0], 120),
      role,
      addedBy: directorUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function revokeInviteCloud(inviteId: string): Promise<void> {
  const safeId = toSafeDocId(inviteId);
  const path = `workspaces/${WORKSPACE_ID}/invites/${safeId}`;
  try {
    await deleteDoc(doc(db, `workspaces/${WORKSPACE_ID}/invites`, safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateMemberRoleCloud(
  memberUid: string,
  email: string,
  nextRole: UserRole,
  directorUid: string,
): Promise<void> {
  const path = `workspaces/${WORKSPACE_ID}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, `workspaces/${WORKSPACE_ID}/members`, memberUid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    if (nextRole === 'director') {
      await setDoc(doc(db, 'admins', memberUid), {
        uid: memberUid,
        email: clampStr(email, 160),
        grantedBy: directorUid,
        createdAt: serverTimestamp(),
      });
    } else if (!isBootstrappedDirectorEmail(email)) {
      await deleteDoc(doc(db, 'admins', memberUid));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function batchImportLedgerCloud(
  entries: LedgerEntry[],
  uid: string,
  teamUids: string[],
): Promise<void> {
  const path = `workspaces/${WORKSPACE_ID}/ledger`;
  try {
    // Firestore batch supports up to 500 writes
    const chunk = entries.slice(0, 400);
    const batch = writeBatch(db);
    for (const entry of chunk) {
      const safeId = toSafeDocId(entry.id);
      batch.set(
        doc(db, path, safeId),
        buildLedgerDocPayload(entry, uid, teamUids, true),
      );
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
