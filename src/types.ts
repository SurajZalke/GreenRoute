import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'user' | 'worker' | 'municipality';

export type WasteType = 'Wet' | 'Dry' | 'Plastic' | 'E-waste' | 'Mixed';
export type CollectionStatus = 'Collected' | 'Not Collected' | 'Partial';
export type EventType = 'Fest' | 'Seminar' | 'Sports Day' | 'Cultural Night' | 'Workshop' | 'Other';
export type EventAlertStatus = 'Sent' | 'Acknowledged' | 'Dispatched' | 'Completed';
export type MissedUrgency = 'Normal' | 'High' | 'Critical';
export type MissedStatus = 'Reported' | 'Dispatched' | 'Resolved';
export type RouteStatus = 'Active' | 'At Stop' | 'Paused' | 'Completed';
export type AlertChannel = 'Push' | 'Email' | 'SMS' | 'Push + Email + SMS';
export type AlertCategory = 'Reminder' | 'Event Alert' | 'Missed Pickup' | 'Driver Arrival' | 'System';
export type FeedbackCategory =
  | 'Collection Quality'
  | 'Timeliness'
  | 'Bin Maintenance'
  | 'Driver Support'
  | 'Extra Pickup';

export interface CampusStop {
  name: string;
  zone: string;
  posX: number;
  posY: number;
  scheduledTime: string;
}

export const CAMPUS_BLOCKS: CampusStop[] = [
  { name: 'Main Building', zone: 'Academic Core', posX: 20, posY: 28, scheduledTime: '07:30' },
  { name: 'Engineering Block', zone: 'North Campus', posX: 46, posY: 22, scheduledTime: '07:50' },
  { name: 'Science Wing', zone: 'North Campus', posX: 72, posY: 26, scheduledTime: '08:10' },
  { name: 'Auditorium', zone: 'Central Plaza', posX: 48, posY: 48, scheduledTime: '08:30' },
  { name: 'Canteen', zone: 'Student Hub', posX: 24, posY: 62, scheduledTime: '08:50' },
  { name: 'Hostel A', zone: 'Residential East', posX: 76, posY: 56, scheduledTime: '09:10' },
  { name: 'Hostel B', zone: 'Residential South', posX: 66, posY: 80, scheduledTime: '09:30' },
  { name: 'Sports Complex', zone: 'West Grounds', posX: 28, posY: 84, scheduledTime: '09:50' },
];

export const WASTE_TYPES: WasteType[] = ['Wet', 'Dry', 'Plastic', 'E-waste', 'Mixed'];
export const COLLECTION_STATUSES: CollectionStatus[] = ['Collected', 'Not Collected', 'Partial'];
export const EVENT_TYPES: EventType[] = ['Fest', 'Seminar', 'Sports Day', 'Cultural Night', 'Workshop', 'Other'];
export const VEHICLE_PRESETS = ['MH-12-WM-104', 'MH-12-WM-208', 'MH-12-EV-019', 'MC-TRUCK-07'];

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  blockOrZone: string;
  smsAlertsEnabled: boolean;
  emailAlertsEnabled: boolean;
  pushAlertsEnabled: boolean;
  reminderTime: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateContact {
  ownerId: string;
  email: string;
  phone: string;
  smsPhoneVerified: boolean;
  updatedAt?: Timestamp;
}

export interface RoleRequest {
  id: string;
  uid: string;
  displayName: string;
  requestedRole: 'worker' | 'municipality';
  vehicleOrDepartment: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CollectionRecord {
  id: string;
  createdBy: string;
  createdByName: string;
  visibility: 'campus';
  recordedDate: string;
  recordedTime: string;
  locationBlock: string;
  wasteType: WasteType;
  status: CollectionStatus;
  vehicleNumber: string;
  weightKg: number;
  remarks: string;
  photoName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface EventWasteAlert {
  id: string;
  createdBy: string;
  visibility: 'campus';
  eventName: string;
  eventType: EventType;
  eventDate: string;
  expectedWasteAmount: string;
  wasteTypes: WasteType[];
  locationBlock: string;
  contactPerson: string;
  requestedPickupBy: string;
  status: EventAlertStatus;
  assignedDriverName: string;
  municipalityNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MissedPickupReport {
  id: string;
  reportedBy: string;
  reporterName: string;
  visibility: 'campus';
  locationBlock: string;
  wasteType: WasteType;
  scheduledDate: string;
  urgency: MissedUrgency;
  description: string;
  status: MissedStatus;
  assignedVehicle: string;
  resolutionNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DriverLocation {
  id: string;
  driverUid: string;
  driverName: string;
  visibility: 'campus';
  vehicleNumber: string;
  routeStatus: RouteStatus;
  currentStop: string;
  nextStop: string;
  posX: number;
  posY: number;
  etaMinutes: number;
  loadPercent: number;
  updatedAt?: Timestamp;
}

export interface NotificationDispatch {
  id: string;
  createdBy: string;
  visibility: 'campus';
  targetRole: 'all' | UserRole;
  channel: AlertChannel;
  category: AlertCategory;
  title: string;
  message: string;
  recipientSummary: string;
  createdAt?: Timestamp;
}

export interface FeedbackEntry {
  id: string;
  createdBy: string;
  authorName: string;
  authorRole: UserRole;
  visibility: 'campus';
  locationBlock: string;
  rating: number;
  category: FeedbackCategory;
  comment: string;
  status: 'New' | 'Reviewed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CampusSettings {
  collegeName: string;
  municipalityName: string;
  municipalContactName: string;
  municipalEmail: string;
  municipalPhone: string;
  dailyReminderTime: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface AuthorizedEmail {
  id: string;
  email: string;
  assignedRole: UserRole;
  label: string;
  addedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type MessageChannel = 'general' | 'dispatch' | 'events' | 'missed';
export type MessagePriority = 'normal' | 'urgent';

export interface CampusMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  visibility: 'campus';
  channel: MessageChannel;
  locationBlock: string;
  body: string;
  priority: MessagePriority;
  createdAt?: Timestamp;
}

export interface InAppAlertToast {
  id: string;
  title: string;
  body: string;
  kind: 'missed' | 'message' | 'system';
  urgent?: boolean;
  deliveredViaBrowser: boolean;
  createdAt: number;
}

export type WorkspaceTab =
  | 'dashboard'
  | 'record'
  | 'events'
  | 'missed'
  | 'tracking'
  | 'alerts'
  | 'messages'
  | 'reports'
  | 'settings';

export function sanitizeStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function formatRoleLabel(role: UserRole): string {
  if (role === 'worker') return 'Worker / Driver';
  if (role === 'municipality') return 'Municipality Officer';
  return 'Campus Coordinator';
}

export function toEmailDocKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 128);
}

