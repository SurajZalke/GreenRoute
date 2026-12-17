/**
 * Adversarial Security Rules Verification Spec ("Dirty Dozen")
 * Maps the 12 adversarial payloads from security_spec.md to expected PERMISSION_DENIED outcomes.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const dirtyDozenSecurityCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Role self-escalation on user profile create',
    collection: '/users/user123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user123', displayName: 'Attacker', role: 'municipality', blockOrZone: 'Hostel A' },
  },
  {
    id: 2,
    name: 'Role mutation on user profile update',
    collection: '/users/user123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'worker' },
  },
  {
    id: 3,
    name: 'Unverified email write blocked',
    collection: '/collectionRecords/rec1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdBy: 'unverifiedUid', status: 'Collected', wasteType: 'Wet' },
  },
  {
    id: 4,
    name: 'Shadow ghost field rejected by hasOnly',
    collection: '/collectionRecords/rec2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdBy: 'user123', status: 'Collected', isApproved: true },
  },
  {
    id: 5,
    name: 'Cross-user PII read on private contact',
    collection: '/users/victimUid/private/contact',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 6,
    name: 'Regular user reading organizer phone in eventAlerts private contact',
    collection: '/eventAlerts/alert1/private/contact',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 7,
    name: 'Backdated client createdAt timestamp forgery',
    collection: '/missedPickups/rep1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { reportedBy: 'user123', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 8,
    name: 'Invalid document ID characters rejected by isValidId',
    collection: '/collectionRecords/bad$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdBy: 'user123' },
  },
  {
    id: 9,
    name: 'Terminal state re-opening of Resolved missed pickup',
    collection: '/missedPickups/rep1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'Reported' },
  },
  {
    id: 10,
    name: 'Regular user attempting municipal dispatch on event alert',
    collection: '/eventAlerts/alert1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'Dispatched', assignedDriverName: 'Driver X' },
  },
  {
    id: 11,
    name: 'Event wasteTypes array exceeding max length or wrong element type',
    collection: '/eventAlerts/alert2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { wasteTypes: [1, 2, 3, 4, 5, 6] },
  },
  {
    id: 12,
    name: 'Regular user listing another user roleRequests',
    collection: '/roleRequests',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { whereUid: 'otherUserUid' },
  },
];
