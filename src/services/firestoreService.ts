import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, BOOTSTRAP_ADMIN_EMAIL, handleFirestoreError, OperationType } from '../firebase';
import {
  CAMPUS_BLOCKS,
  clampNum,
  sanitizeStr,
  toEmailDocKey,
  type AlertCategory,
  type AlertChannel,
  type AuthorizedEmail,
  type CampusMessage,
  type CampusSettings,
  type CollectionRecord,
  type CollectionStatus,
  type DriverLocation,
  type EventAlertStatus,
  type EventType,
  type EventWasteAlert,
  type FeedbackCategory,
  type FeedbackEntry,
  type InAppAlertToast,
  type MessageChannel,
  type MessagePriority,
  type MissedPickupReport,
  type MissedStatus,
  type MissedUrgency,
  type NotificationDispatch,
  type RoleRequest,
  type RouteStatus,
  type UserPrivateContact,
  type UserProfile,
  type UserRole,
  type WasteType,
} from '../types';

export interface BrowserPushResult {
  deliveredViaBrowser: boolean;
  permission: NotificationPermission | 'unsupported';
}

type ToastListener = (toast: InAppAlertToast) => void;
const toastListeners = new Set<ToastListener>();

export function subscribeInAppToasts(listener: ToastListener): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

export function emitInAppToast(toast: Omit<InAppAlertToast, 'id' | 'createdAt'>): void {
  const full: InAppAlertToast = {
    ...toast,
    id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };
  toastListeners.forEach((listener) => listener(full));
}

function playNotificationChime(urgent = false): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = urgent ? [880, 660, 880] : [587.33, 880];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.15);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Audio playback may require user gesture in browser
  }
}

export function getBrowserPushPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function triggerBrowserPush(
  title: string,
  body: string,
  options?: {
    tag?: string;
    urgent?: boolean;
    kind?: 'missed' | 'message' | 'system';
    playSound?: boolean;
    showToast?: boolean;
  }
): BrowserPushResult {
  const permission = getBrowserPushPermission();
  let deliveredViaBrowser = false;
  const tag = options?.tag || `greenroute-${Date.now()}`;

  if (permission === 'granted') {
    try {
      new Notification(title, {
        body,
        tag,
        requireInteraction: Boolean(options?.urgent),
      });
      deliveredViaBrowser = true;
    } catch {
      // Fallback to ServiceWorkerRegistration.showNotification if constructor is restricted
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(title, {
              body,
              tag,
              requireInteraction: Boolean(options?.urgent),
            })
          )
          .catch(() => {});
      }
    }
  }

  if (options?.playSound !== false) {
    playNotificationChime(Boolean(options?.urgent));
  }

  if (options?.showToast !== false) {
    emitInAppToast({
      title,
      body,
      kind: options?.kind || 'system',
      urgent: options?.urgent,
      deliveredViaBrowser,
    });
  }

  return { deliveredViaBrowser, permission };
}

export async function requestBrowserPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export interface EnsureProfileResult {
  profile: UserProfile | null;
  contact: UserPrivateContact | null;
  unauthorizedReason?: 'assigned-elsewhere' | 'not-authorized-staff';
  authorizedRole?: UserRole | null;
}

export async function getAuthorizedEmailEntry(email: string): Promise<AuthorizedEmail | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;
  const key = toEmailDocKey(cleanEmail);
  try {
    const snap = await getDoc(doc(db, 'authorizedEmails', key));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<AuthorizedEmail, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `authorizedEmails/${key}`);
  }
}

export async function upsertAuthorizedEmail(
  uid: string,
  email: string,
  assignedRole: UserRole,
  label: string
): Promise<void> {
  const cleanEmail = sanitizeStr(email.toLowerCase(), 160);
  const key = toEmailDocKey(cleanEmail);
  const ref = doc(db, 'authorizedEmails', key);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        assignedRole,
        label: sanitizeStr(label, 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: cleanEmail,
        assignedRole,
        label: sanitizeStr(label, 100),
        addedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `authorizedEmails/${key}`);
  }
}

export async function removeAuthorizedEmail(emailKey: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'authorizedEmails', emailKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `authorizedEmails/${emailKey}`);
  }
}

export async function ensureUserProfile(
  user: User,
  preferredRole: UserRole = 'user'
): Promise<EnsureProfileResult> {
  const userRef = doc(db, 'users', user.uid);
  const contactRef = doc(db, 'users', user.uid, 'private', 'contact');
  const isBootstrapAdmin =
    Boolean(user.emailVerified) && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;

  const authorizedEntry = user.email ? await getAuthorizedEmailEntry(user.email) : null;

  if (!isBootstrapAdmin && authorizedEntry && authorizedEntry.assignedRole !== preferredRole) {
    return {
      profile: null,
      contact: null,
      unauthorizedReason: 'assigned-elsewhere',
      authorizedRole: authorizedEntry.assignedRole,
    };
  }

  try {
    const snap = await getDoc(userRef);
    const contactSnap = await getDoc(contactRef);

    if (snap.exists() && contactSnap.exists()) {
      const existingProf = snap.data() as UserProfile;
      if (!isBootstrapAdmin && existingProf.role !== preferredRole) {
        return {
          profile: null,
          contact: null,
          unauthorizedReason: 'assigned-elsewhere',
          authorizedRole: existingProf.role,
        };
      }
      return {
        profile: existingProf,
        contact: contactSnap.data() as UserPrivateContact,
      };
    }

    if (snap.exists() && !isBootstrapAdmin) {
      const existingProf = snap.data() as UserProfile;
      if (existingProf.role !== preferredRole) {
        return {
          profile: null,
          contact: null,
          unauthorizedReason: 'assigned-elsewhere',
          authorizedRole: existingProf.role,
        };
      }
    }

    const displayName = sanitizeStr(
      user.displayName || user.email?.split('@')[0] || 'Campus User',
      100
    );
    const safeRole: UserRole = isBootstrapAdmin
      ? preferredRole
      : authorizedEntry
      ? authorizedEntry.assignedRole
      : preferredRole;
    const profilePayload: Omit<UserProfile, 'createdAt' | 'updatedAt'> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
    } = {
      uid: user.uid,
      displayName,
      role: snap.exists() ? (snap.data() as UserProfile).role : safeRole,
      blockOrZone: 'Main Building',
      smsAlertsEnabled: true,
      emailAlertsEnabled: true,
      pushAlertsEnabled: true,
      reminderTime: '07:15',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const contactPayload = {
      ownerId: user.uid,
      email: sanitizeStr(user.email || 'user@campus.edu', 160),
      phone: contactSnap.exists() ? (contactSnap.data() as UserPrivateContact).phone : '',
      smsPhoneVerified: false,
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    if (!snap.exists()) {
      batch.set(userRef, profilePayload);
    }
    if (!contactSnap.exists()) {
      batch.set(contactRef, contactPayload);
    }
    await batch.commit();

    const freshProfile = await getDoc(userRef);
    const freshContact = await getDoc(contactRef);
    return {
      profile: freshProfile.data() as UserProfile,
      contact: freshContact.data() as UserPrivateContact,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    displayName: string;
    blockOrZone: string;
    smsAlertsEnabled: boolean;
    emailAlertsEnabled: boolean;
    pushAlertsEnabled: boolean;
    reminderTime: string;
    email: string;
    phone: string;
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const contactRef = doc(db, 'users', uid, 'private', 'contact');
  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      displayName: sanitizeStr(updates.displayName, 100) || 'Campus User',
      blockOrZone: sanitizeStr(updates.blockOrZone, 80) || 'Main Building',
      smsAlertsEnabled: Boolean(updates.smsAlertsEnabled),
      emailAlertsEnabled: Boolean(updates.emailAlertsEnabled),
      pushAlertsEnabled: Boolean(updates.pushAlertsEnabled),
      reminderTime: sanitizeStr(updates.reminderTime, 10) || '07:15',
      updatedAt: serverTimestamp(),
    });
    batch.update(contactRef, {
      email: sanitizeStr(updates.email, 160) || 'user@campus.edu',
      phone: sanitizeStr(updates.phone, 25),
      smsPhoneVerified: sanitizeStr(updates.phone, 25).length >= 8,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserPushPreference(uid: string, enabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      pushAlertsEnabled: Boolean(enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function submitRoleRequest(
  uid: string,
  displayName: string,
  requestedRole: 'worker' | 'municipality',
  vehicleOrDepartment: string
): Promise<void> {
  const reqRef = doc(db, 'roleRequests', uid);
  try {
    await setDoc(reqRef, {
      uid,
      displayName: sanitizeStr(displayName, 100) || 'Campus User',
      requestedRole,
      vehicleOrDepartment: sanitizeStr(vehicleOrDepartment, 80) || 'Campus Unit',
      status: 'Pending',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `roleRequests/${uid}`);
  }
}

export async function reviewRoleRequest(
  requestId: string,
  targetUid: string,
  newRole: 'worker' | 'municipality',
  decision: 'Approved' | 'Rejected',
  reviewerUid: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'roleRequests', requestId), {
      status: decision,
      reviewedBy: sanitizeStr(reviewerUid, 128),
      updatedAt: serverTimestamp(),
    });
    if (decision === 'Approved') {
      batch.update(doc(db, 'users', targetUid), {
        role: newRole,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `roleRequests/${requestId}`);
  }
}

export async function updateAdminOwnRole(uid: string, role: UserRole): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function createCollectionRecord(input: {
  uid: string;
  userName: string;
  recordedDate: string;
  recordedTime: string;
  locationBlock: string;
  wasteType: WasteType;
  status: CollectionStatus;
  vehicleNumber: string;
  weightKg: number;
  remarks: string;
  photoName: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'collectionRecords'), {
      createdBy: input.uid,
      createdByName: sanitizeStr(input.userName, 100) || 'Staff',
      visibility: 'campus',
      recordedDate: sanitizeStr(input.recordedDate, 10),
      recordedTime: sanitizeStr(input.recordedTime, 12),
      locationBlock: sanitizeStr(input.locationBlock, 80),
      wasteType: input.wasteType,
      status: input.status,
      vehicleNumber: sanitizeStr(input.vehicleNumber, 30),
      weightKg: clampNum(input.weightKg, 0, 50000),
      remarks: sanitizeStr(input.remarks, 500),
      photoName: sanitizeStr(input.photoName, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'collectionRecords');
  }
}

export async function updateCollectionRecordStatus(
  recordId: string,
  status: CollectionStatus,
  vehicleNumber: string,
  weightKg: number,
  remarks: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'collectionRecords', recordId), {
      status,
      vehicleNumber: sanitizeStr(vehicleNumber, 30),
      weightKg: clampNum(weightKg, 0, 50000),
      remarks: sanitizeStr(remarks, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `collectionRecords/${recordId}`);
  }
}

export async function createEventWasteAlert(input: {
  uid: string;
  eventName: string;
  eventType: EventType;
  eventDate: string;
  expectedWasteAmount: string;
  wasteTypes: WasteType[];
  locationBlock: string;
  contactPerson: string;
  contactPhone: string;
  requestedPickupBy: string;
}): Promise<void> {
  const alertRef = doc(collection(db, 'eventAlerts'));
  const contactRef = doc(db, 'eventAlerts', alertRef.id, 'private', 'contact');
  const notifRef = doc(collection(db, 'notifications'));
  const cleanWasteTypes = input.wasteTypes.length > 0 ? input.wasteTypes.slice(0, 5) : (['Mixed'] as WasteType[]);

  try {
    const batch = writeBatch(db);
    batch.set(alertRef, {
      createdBy: input.uid,
      visibility: 'campus',
      eventName: sanitizeStr(input.eventName, 120),
      eventType: input.eventType,
      eventDate: sanitizeStr(input.eventDate, 40),
      expectedWasteAmount: sanitizeStr(input.expectedWasteAmount, 60),
      wasteTypes: cleanWasteTypes,
      locationBlock: sanitizeStr(input.locationBlock, 80),
      contactPerson: sanitizeStr(input.contactPerson, 100),
      requestedPickupBy: sanitizeStr(input.requestedPickupBy, 50),
      status: 'Sent',
      assignedDriverName: '',
      municipalityNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(contactRef, {
      createdBy: input.uid,
      contactPhone: sanitizeStr(input.contactPhone, 25) || 'Not provided',
      updatedAt: serverTimestamp(),
    });
    batch.set(notifRef, {
      createdBy: input.uid,
      visibility: 'campus',
      targetRole: 'municipality',
      channel: 'Push + Email + SMS',
      category: 'Event Alert',
      title: sanitizeStr(`Event Extra Pickup: ${input.eventName}`, 120),
      message: sanitizeStr(
        `${input.eventType} at ${input.locationBlock} on ${input.eventDate}. Est. waste: ${input.expectedWasteAmount}. Requested pickup by ${input.requestedPickupBy}.`,
        500
      ),
      recipientSummary: 'Municipality Dispatch & Campus Workers',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    triggerBrowserPush('Event Waste Alert Sent', `${input.eventName} extra pickup sent to municipality.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'eventAlerts');
  }
}

export async function getEventAlertPhone(alertId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'eventAlerts', alertId, 'private', 'contact'));
    if (!snap.exists()) return null;
    return (snap.data() as { contactPhone: string }).contactPhone;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `eventAlerts/${alertId}/private/contact`);
  }
}

export async function updateEventAlertStatus(
  alertId: string,
  uid: string,
  eventName: string,
  status: EventAlertStatus,
  assignedDriverName: string,
  municipalityNotes: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'eventAlerts', alertId), {
      status,
      assignedDriverName: sanitizeStr(assignedDriverName, 100),
      municipalityNotes: sanitizeStr(municipalityNotes, 400),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'notifications')), {
      createdBy: uid,
      visibility: 'campus',
      targetRole: 'user',
      channel: 'Push + Email + SMS',
      category: 'Event Alert',
      title: sanitizeStr(`Event Alert ${status}: ${eventName}`, 120),
      message: sanitizeStr(
        `Municipality marked "${eventName}" as ${status}.${assignedDriverName ? ` Assigned driver: ${assignedDriverName}.` : ''}`,
        500
      ),
      recipientSummary: 'Event Coordinator & Block Lead',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `eventAlerts/${alertId}`);
  }
}

export async function createMissedPickupReport(input: {
  uid: string;
  reporterName: string;
  locationBlock: string;
  wasteType: WasteType;
  scheduledDate: string;
  urgency: MissedUrgency;
  description: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    const reportRef = doc(collection(db, 'missedPickups'));
    batch.set(reportRef, {
      reportedBy: input.uid,
      reporterName: sanitizeStr(input.reporterName, 100) || 'Campus User',
      visibility: 'campus',
      locationBlock: sanitizeStr(input.locationBlock, 80),
      wasteType: input.wasteType,
      scheduledDate: sanitizeStr(input.scheduledDate, 10),
      urgency: input.urgency,
      description: sanitizeStr(input.description, 500),
      status: 'Reported',
      assignedVehicle: '',
      resolutionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'notifications')), {
      createdBy: input.uid,
      visibility: 'campus',
      targetRole: 'worker',
      channel: 'Push + Email + SMS',
      category: 'Missed Pickup',
      title: sanitizeStr(`Missed Pickup (${input.urgency}): ${input.locationBlock}`, 120),
      message: sanitizeStr(
        `${input.wasteType} waste pickup missed on ${input.scheduledDate} at ${input.locationBlock}. ${input.description}`,
        500
      ),
      recipientSummary: 'Active Drivers & Municipality Desk',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    triggerBrowserPush('Missed Pickup Reported', `${input.locationBlock} flagged for dispatch.`, {
      kind: 'missed',
      urgent: input.urgency === 'Critical',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'missedPickups');
  }
}

export async function updateMissedPickupStatus(
  reportId: string,
  uid: string,
  locationBlock: string,
  status: MissedStatus,
  assignedVehicle: string,
  resolutionNote: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'missedPickups', reportId), {
      status,
      assignedVehicle: sanitizeStr(assignedVehicle, 30),
      resolutionNote: sanitizeStr(resolutionNote, 400),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'notifications')), {
      createdBy: uid,
      visibility: 'campus',
      targetRole: 'user',
      channel: 'Push + Email + SMS',
      category: 'Missed Pickup',
      title: sanitizeStr(`Missed Pickup ${status}: ${locationBlock}`, 120),
      message: sanitizeStr(
        `Report for ${locationBlock} updated to ${status}.${assignedVehicle ? ` Vehicle: ${assignedVehicle}.` : ''} ${resolutionNote}`,
        500
      ),
      recipientSummary: 'Reporter & Block Coordinator',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `missedPickups/${reportId}`);
  }
}

export async function upsertDriverLocation(input: {
  driverId: string;
  driverUid: string;
  driverName: string;
  vehicleNumber: string;
  routeStatus: RouteStatus;
  currentStop: string;
  nextStop: string;
  posX: number;
  posY: number;
  etaMinutes: number;
  loadPercent: number;
  isNew: boolean;
}): Promise<void> {
  const ref = doc(db, 'driverLocations', input.driverId);
  try {
    if (input.isNew) {
      await setDoc(ref, {
        driverUid: input.driverUid,
        driverName: sanitizeStr(input.driverName, 100),
        visibility: 'campus',
        vehicleNumber: sanitizeStr(input.vehicleNumber, 30),
        routeStatus: input.routeStatus,
        currentStop: sanitizeStr(input.currentStop, 80),
        nextStop: sanitizeStr(input.nextStop, 80),
        posX: clampNum(input.posX, 0, 100),
        posY: clampNum(input.posY, 0, 100),
        etaMinutes: clampNum(input.etaMinutes, 0, 240),
        loadPercent: clampNum(input.loadPercent, 0, 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        routeStatus: input.routeStatus,
        currentStop: sanitizeStr(input.currentStop, 80),
        nextStop: sanitizeStr(input.nextStop, 80),
        posX: clampNum(input.posX, 0, 100),
        posY: clampNum(input.posY, 0, 100),
        etaMinutes: clampNum(input.etaMinutes, 0, 240),
        loadPercent: clampNum(input.loadPercent, 0, 100),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `driverLocations/${input.driverId}`);
  }
}

export async function dispatchNotificationAlert(input: {
  uid: string;
  targetRole: 'all' | UserRole;
  channel: AlertChannel;
  category: AlertCategory;
  title: string;
  message: string;
  recipientSummary: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      createdBy: input.uid,
      visibility: 'campus',
      targetRole: input.targetRole,
      channel: input.channel,
      category: input.category,
      title: sanitizeStr(input.title, 120),
      message: sanitizeStr(input.message, 500),
      recipientSummary: sanitizeStr(input.recipientSummary, 120),
      createdAt: serverTimestamp(),
    });
    triggerBrowserPush(input.title, input.message, {
      kind: input.category === 'Missed Pickup' ? 'missed' : 'system',
      urgent: input.category === 'Missed Pickup',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

export async function sendCampusMessage(input: {
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  channel: MessageChannel;
  locationBlock: string;
  body: string;
  priority: MessagePriority;
}): Promise<void> {
  const cleanBody = sanitizeStr(input.body, 1000);
  if (!cleanBody) return;
  try {
    await addDoc(collection(db, 'messages'), {
      senderUid: input.senderUid,
      senderName: sanitizeStr(input.senderName, 100) || 'Campus User',
      senderRole: input.senderRole,
      visibility: 'campus',
      channel: input.channel,
      locationBlock: sanitizeStr(input.locationBlock, 80),
      body: cleanBody,
      priority: input.priority,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'messages');
  }
}

export async function deleteCampusMessage(messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `messages/${messageId}`);
  }
}

export async function createFeedbackEntry(input: {
  uid: string;
  authorName: string;
  authorRole: UserRole;
  locationBlock: string;
  rating: number;
  category: FeedbackCategory;
  comment: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'feedback'), {
      createdBy: input.uid,
      authorName: sanitizeStr(input.authorName, 100) || 'Campus User',
      authorRole: input.authorRole,
      visibility: 'campus',
      locationBlock: sanitizeStr(input.locationBlock, 80),
      rating: clampNum(input.rating, 1, 5),
      category: input.category,
      comment: sanitizeStr(input.comment, 500),
      status: 'New',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'feedback');
  }
}

export async function markFeedbackReviewed(feedbackId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'feedback', feedbackId), {
      status: 'Reviewed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `feedback/${feedbackId}`);
  }
}

export async function saveCampusSettings(
  uid: string,
  settings: Omit<CampusSettings, 'updatedBy' | 'updatedAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'campus'), {
      collegeName: sanitizeStr(settings.collegeName, 120),
      municipalityName: sanitizeStr(settings.municipalityName, 120),
      municipalContactName: sanitizeStr(settings.municipalContactName, 100),
      municipalEmail: sanitizeStr(settings.municipalEmail, 120),
      municipalPhone: sanitizeStr(settings.municipalPhone, 30),
      dailyReminderTime: sanitizeStr(settings.dailyReminderTime, 20),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/campus');
  }
}

export async function loadCampusSettings(): Promise<CampusSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'campus'));
    return snap.exists() ? (snap.data() as CampusSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/campus');
  }
}

export async function seedSampleCampusData(
  uid: string,
  userName: string,
  includeFleet = false
): Promise<void> {
  const today = new Date();
  const fmtDate = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - offsetDays);
    return d.toISOString().slice(0, 10);
  };

  try {
    const existingSnap = await getDocs(
      query(collection(db, 'collectionRecords'), where('visibility', '==', 'campus'), limit(1))
    );
    if (!existingSnap.empty) return;

    const batch = writeBatch(db);
    const sampleRecords = [
      {
        locationBlock: 'Main Building',
        wasteType: 'Dry' as WasteType,
        status: 'Collected' as CollectionStatus,
        vehicleNumber: 'MH-12-WM-104',
        weightKg: 42,
        remarks: 'Morning round completed on schedule.',
        recordedDate: fmtDate(0),
        recordedTime: '07:35',
      },
      {
        locationBlock: 'Canteen',
        wasteType: 'Wet' as WasteType,
        status: 'Collected' as CollectionStatus,
        vehicleNumber: 'MH-12-WM-104',
        weightKg: 118,
        remarks: 'Organic compost bins cleared.',
        recordedDate: fmtDate(0),
        recordedTime: '08:50',
      },
      {
        locationBlock: 'Hostel A',
        wasteType: 'Mixed' as WasteType,
        status: 'Partial' as CollectionStatus,
        vehicleNumber: 'MH-12-WM-208',
        weightKg: 65,
        remarks: 'Secondary plastic cage pending afternoon van.',
        recordedDate: fmtDate(1),
        recordedTime: '09:15',
      },
      {
        locationBlock: 'Engineering Block',
        wasteType: 'E-waste' as WasteType,
        status: 'Not Collected' as CollectionStatus,
        vehicleNumber: 'MH-12-EV-019',
        weightKg: 0,
        remarks: 'Gate locked during shift; rescheduled.',
        recordedDate: fmtDate(2),
        recordedTime: '08:00',
      },
    ];

    sampleRecords.forEach((rec) => {
      const ref = doc(collection(db, 'collectionRecords'));
      batch.set(ref, {
        createdBy: uid,
        createdByName: sanitizeStr(userName, 100),
        visibility: 'campus',
        recordedDate: rec.recordedDate,
        recordedTime: rec.recordedTime,
        locationBlock: rec.locationBlock,
        wasteType: rec.wasteType,
        status: rec.status,
        vehicleNumber: rec.vehicleNumber,
        weightKg: rec.weightKg,
        remarks: rec.remarks,
        photoName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const eventRef = doc(collection(db, 'eventAlerts'));
    batch.set(eventRef, {
      createdBy: uid,
      visibility: 'campus',
      eventName: 'Annual Tech & Cultural Fest',
      eventType: 'Fest',
      eventDate: fmtDate(-2),
      expectedWasteAmount: '180 kg (14 extra bins)',
      wasteTypes: ['Wet', 'Dry', 'Plastic'],
      locationBlock: 'Auditorium',
      contactPerson: sanitizeStr(userName, 100),
      requestedPickupBy: `${fmtDate(-2)} 20:00`,
      status: 'Sent',
      assignedDriverName: '',
      municipalityNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'eventAlerts', eventRef.id, 'private', 'contact'), {
      createdBy: uid,
      contactPhone: '+91 98200 11420',
      updatedAt: serverTimestamp(),
    });

    const missedRef = doc(collection(db, 'missedPickups'));
    batch.set(missedRef, {
      reportedBy: uid,
      reporterName: sanitizeStr(userName, 100),
      visibility: 'campus',
      locationBlock: 'Hostel B',
      wasteType: 'Plastic',
      scheduledDate: fmtDate(0),
      urgency: 'High',
      description: 'Recyclables bin near East stair is full after morning round.',
      status: 'Reported',
      assignedVehicle: '',
      resolutionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (includeFleet) {
      batch.set(doc(db, 'driverLocations', 'truck_104'), {
        driverUid: uid,
        driverName: 'Ramesh Kulkarni',
        visibility: 'campus',
        vehicleNumber: 'MH-12-WM-104',
        routeStatus: 'Active',
        currentStop: CAMPUS_BLOCKS[3].name,
        nextStop: CAMPUS_BLOCKS[4].name,
        posX: CAMPUS_BLOCKS[3].posX,
        posY: CAMPUS_BLOCKS[3].posY,
        etaMinutes: 6,
        loadPercent: 54,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'driverLocations', 'truck_208'), {
        driverUid: uid,
        driverName: 'Suresh Patil',
        visibility: 'campus',
        vehicleNumber: 'MH-12-WM-208',
        routeStatus: 'At Stop',
        currentStop: CAMPUS_BLOCKS[5].name,
        nextStop: CAMPUS_BLOCKS[6].name,
        posX: CAMPUS_BLOCKS[5].posX,
        posY: CAMPUS_BLOCKS[5].posY,
        etaMinutes: 9,
        loadPercent: 72,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(collection(db, 'notifications')), {
      createdBy: uid,
      visibility: 'campus',
      targetRole: 'all',
      channel: 'Push + Email + SMS',
      category: 'Reminder',
      title: 'Daily Waste Segregation Reminder',
      message: 'Keep Wet and Dry bins separated at campus collection points before 07:30 AM pickup.',
      recipientSummary: 'All Block Coordinators & Hostel Leads',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'campus_seed');
  }
}

// -----------------------------------------------------------------------------
// Real-Time Subscriptions (Strictly Auth-Gated & Bounded with limit())
// -----------------------------------------------------------------------------
export function subscribeCampusRecords(
  callback: (rows: CollectionRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'collectionRecords'),
    where('visibility', '==', 'campus'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CollectionRecord, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'collectionRecords')
  );
}

export function subscribeEventAlerts(callback: (rows: EventWasteAlert[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'eventAlerts'),
    where('visibility', '==', 'campus'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventWasteAlert, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'eventAlerts')
  );
}

export function subscribeMissedPickups(
  callback: (rows: MissedPickupReport[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'missedPickups'),
    where('visibility', '==', 'campus'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissedPickupReport, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'missedPickups')
  );
}

export function subscribeDriverLocations(
  callback: (rows: DriverLocation[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'driverLocations'),
    where('visibility', '==', 'campus'),
    limit(15)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DriverLocation, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'driverLocations')
  );
}

export function subscribeNotifications(
  callback: (rows: NotificationDispatch[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('visibility', '==', 'campus'),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationDispatch, 'id'>) }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
  );
}

export function subscribeFeedback(callback: (rows: FeedbackEntry[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'feedback'),
    where('visibility', '==', 'campus'),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackEntry, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'feedback')
  );
}

export function subscribeRoleRequests(
  isReviewer: boolean,
  uid: string,
  callback: (rows: RoleRequest[]) => void
): Unsubscribe {
  const q = isReviewer
    ? query(collection(db, 'roleRequests'), orderBy('createdAt', 'desc'), limit(25))
    : query(collection(db, 'roleRequests'), where('uid', '==', uid), limit(5));
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoleRequest, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'roleRequests')
  );
}

export function subscribeAuthorizedEmails(
  callback: (rows: AuthorizedEmail[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'authorizedEmails'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuthorizedEmail, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'authorizedEmails')
  );
}

export function subscribeCampusMessages(
  callback: (rows: CampusMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'messages'),
    where('visibility', '==', 'campus'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CampusMessage, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'messages')
  );
}
