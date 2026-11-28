// Payload-First Security TDD specification for Firestore rules
// Each case below must evaluate to PERMISSION_DENIED against firestore.rules.

export interface DirtyDozenCase {
  name: string;
  auth: { uid: string; email_verified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    name: '1. Unauthenticated read on /users/userA',
    auth: null,
    operation: 'get',
    path: '/users/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified email create on /users/userA',
    auth: { uid: 'userA', email_verified: false },
    operation: 'create',
    path: '/users/userA',
    payload: {
      ownerId: 'userA',
      contextPrompt: 'Vlog',
      hotwords: 'TW',
      maxCharsPerLine: 16,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-user read on /users/userB',
    auth: { uid: 'userA', email_verified: true },
    operation: 'get',
    path: '/users/userB',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Cross-user create on /users/userB/dictionary/rule1',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: '/users/userB/dictionary/rule1',
    payload: {
      ownerId: 'userB',
      find: '视频',
      replace: '影片',
      enabled: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Identity spoofing ownerId on /users/userA',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: '/users/userA',
    payload: {
      ownerId: 'userB',
      contextPrompt: 'Vlog',
      hotwords: 'TW',
      maxCharsPerLine: 16,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Shadow field injection (isAdmin) on /users/userA',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: '/users/userA',
    payload: {
      ownerId: 'userA',
      contextPrompt: 'Vlog',
      hotwords: 'TW',
      maxCharsPerLine: 16,
      isAdmin: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Invalid path ID (>128 chars or bad chars) on dictionary rule',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: `/users/userA/dictionary/${'a'.repeat(130)}`,
    payload: {
      ownerId: 'userA',
      find: '水平',
      replace: '水準',
      enabled: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Oversized find string (>120 chars) on dictionary rule',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: '/users/userA/dictionary/rule1',
    payload: {
      ownerId: 'userA',
      find: 'x'.repeat(121),
      replace: '影片',
      enabled: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Type poisoning maxCharsPerLine as string on /users/userA',
    auth: { uid: 'userA', email_verified: true },
    operation: 'update',
    path: '/users/userA',
    payload: {
      maxCharsPerLine: '16',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Client-forged createdAt timestamp instead of request.time',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: '/users/userA',
    payload: {
      ownerId: 'userA',
      contextPrompt: 'Vlog',
      hotwords: 'TW',
      maxCharsPerLine: 16,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Immutable ownerId mutation on dictionary rule update',
    auth: { uid: 'userA', email_verified: true },
    operation: 'update',
    path: '/users/userA/dictionary/rule1',
    payload: {
      ownerId: 'userB',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Orphaned dictionary rule create without parent /users/userA',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: '/users/userA/dictionary/rule1',
    payload: {
      ownerId: 'userA',
      find: '視頻',
      replace: '影片',
      enabled: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
];
