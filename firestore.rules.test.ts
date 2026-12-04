// Firestore Security Rules Verification Specification (Dirty Dozen Cases)
export interface SecurityTestCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authenticated: boolean;
  emailVerified?: boolean;
  isAdmin?: boolean;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    name: '1. Unauthenticated create olympiad denied',
    operation: 'create',
    path: 'olympiads/oly-hack',
    authenticated: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unauthenticated list students denied',
    operation: 'list',
    path: 'students',
    authenticated: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Unauthenticated list studentLookup denied',
    operation: 'list',
    path: 'studentLookup',
    authenticated: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Unauthenticated read teacher_auth denied',
    operation: 'get',
    path: 'settings/teacher_auth',
    authenticated: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Unverified admin email denied',
    operation: 'create',
    path: 'olympiads/oly-2',
    authenticated: true,
    emailVerified: false,
    isAdmin: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Invalid document ID rejected',
    operation: 'get',
    path: `olympiads/${'a'.repeat(140)}`,
    authenticated: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Shadow field on registration rejected',
    operation: 'create',
    path: 'registrations/reg_oly-1_st-1',
    authenticated: false,
    payload: { id: 'reg_oly-1_st-1', extraShadow: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Non-admin attempt score tampering rejected',
    operation: 'update',
    path: 'attempts/att_oly-1_st-1',
    authenticated: false,
    payload: { score: 999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Registration for non-existent student rejected',
    operation: 'create',
    path: 'registrations/reg_oly-1_fake',
    authenticated: false,
    payload: { studentId: 'fake', olympiadId: 'oly-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Client-forged timestamp on attempt rejected',
    operation: 'create',
    path: 'attempts/att_oly-1_st-1',
    authenticated: false,
    payload: { finishedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Non-admin olympiad price tampering rejected',
    operation: 'update',
    path: 'olympiads/oly-1',
    authenticated: false,
    payload: { priceUzs: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Non-admin attempt delete rejected',
    operation: 'delete',
    path: 'attempts/att_oly-1_st-1',
    authenticated: false,
    expected: 'PERMISSION_DENIED',
  },
];
