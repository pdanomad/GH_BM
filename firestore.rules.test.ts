/**
 * Security Rules Verification Specification for BuildingNote
 * Maps each of the "Dirty Dozen" adversarial payloads to expected PERMISSION_DENIED outcomes.
 */

export interface SecurityTestCase {
  id: string;
  description: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Unauthenticated user attempts to list buildings',
    operation: 'list',
    path: '/buildings',
    authUid: null,
    emailVerified: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Unverified email user attempts to create a building',
    operation: 'create',
    path: '/buildings/b_unverified',
    authUid: 'user_a',
    emailVerified: false,
    payload: { id: 'b_unverified', ownerId: 'user_a', name: 'Test Tower' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Identity spoofing: user_a sets ownerId to user_b',
    operation: 'create',
    path: '/buildings/b_spoof',
    authUid: 'user_a',
    emailVerified: true,
    payload: { id: 'b_spoof', ownerId: 'user_b', name: 'Spoof Tower' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'ID poisoning with invalid characters',
    operation: 'create',
    path: '/buildings/invalid$$id',
    authUid: 'user_a',
    emailVerified: true,
    payload: { id: 'invalid$$id', ownerId: 'user_a', name: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Ghost field injection (isAdmin: true) on building create',
    operation: 'create',
    path: '/buildings/b_ghost',
    authUid: 'user_a',
    emailVerified: true,
    payload: { id: 'b_ghost', ownerId: 'user_a', name: 'Ghost', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Timestamp forgery on create',
    operation: 'create',
    path: '/buildings/b_time',
    authUid: 'user_a',
    emailVerified: true,
    payload: { id: 'b_time', ownerId: 'user_a', name: 'Time', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Cross-tenant unit creation under another owner building',
    operation: 'create',
    path: '/buildings/user_a_building/units/u1',
    authUid: 'user_b',
    emailVerified: true,
    payload: { id: 'u1', buildingId: 'user_a_building', ownerId: 'user_b', unitNumber: '101호' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Orphaned unit creation when parent building does not exist',
    operation: 'create',
    path: '/buildings/missing_building/units/u1',
    authUid: 'user_a',
    emailVerified: true,
    payload: { id: 'u1', buildingId: 'missing_building', ownerId: 'user_a', unitNumber: '101호' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Attempt to mutate immutable ownerId field on update',
    operation: 'update',
    path: '/buildings/user_a_building',
    authUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Value poisoning with negative deposit amount',
    operation: 'update',
    path: '/buildings/user_a_building/units/u1',
    authUid: 'user_a',
    emailVerified: true,
    payload: { deposit: -500000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Cross-tenant PII read attempt on tenant phone number',
    operation: 'get',
    path: '/buildings/user_a_building/units/u1',
    authUid: 'user_b',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Attempt to mutate buildingId during unit update',
    operation: 'update',
    path: '/buildings/user_a_building/units/u1',
    authUid: 'user_a',
    emailVerified: true,
    payload: { buildingId: 'other_building' },
    expected: 'PERMISSION_DENIED',
  },
];
