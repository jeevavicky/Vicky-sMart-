/**
 * Firestore Security Rules Verification Specification for Vicky's Mart.
 * Maps every Data Invariant and Dirty Dozen adversarial case against firestore.rules.
 */
export interface SecurityTestCase {
  name: string;
  actor: 'guest' | 'regular_user' | 'unverified_admin' | 'verified_admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'ALLOW' | 'DENY';
}

export const SECURITY_TEST_SUITE: SecurityTestCase[] = [
  {
    name: 'Guest can read an enabled product',
    actor: 'guest',
    operation: 'get',
    path: '/products/prod-vms-4608031 (isEnabled: true)',
    expected: 'ALLOW',
  },
  {
    name: 'Guest cannot read a disabled product',
    actor: 'guest',
    operation: 'get',
    path: '/products/prod-vms-disabled (isEnabled: false)',
    expected: 'DENY',
  },
  {
    name: 'Guest can query enabled products with where(isEnabled == true)',
    actor: 'guest',
    operation: 'list',
    path: '/products?where=isEnabled==true',
    expected: 'ALLOW',
  },
  {
    name: 'Guest cannot query all products without isEnabled == true filter',
    actor: 'guest',
    operation: 'list',
    path: '/products (unfiltered)',
    expected: 'DENY',
  },
  {
    name: 'Guest cannot create or update products',
    actor: 'guest',
    operation: 'create',
    path: '/products/prod-hack',
    expected: 'DENY',
  },
  {
    name: 'Regular signed-in non-admin cannot modify products',
    actor: 'regular_user',
    operation: 'update',
    path: '/products/prod-vms-4608031',
    expected: 'DENY',
  },
  {
    name: 'Unverified admin email cannot write products',
    actor: 'unverified_admin',
    operation: 'update',
    path: '/products/prod-vms-4608031',
    expected: 'DENY',
  },
  {
    name: 'Verified authorized admin can list all products (enabled and disabled)',
    actor: 'verified_admin',
    operation: 'list',
    path: '/products (unfiltered)',
    expected: 'ALLOW',
  },
  {
    name: 'Verified authorized admin can create/update valid product with server timestamp',
    actor: 'verified_admin',
    operation: 'create',
    path: '/products/prod-vms-4608031',
    expected: 'ALLOW',
  },
  {
    name: 'Verified authorized admin cannot write negative price or extra fields',
    actor: 'verified_admin',
    operation: 'update',
    path: '/products/prod-vms-4608031 (price: -10, unknownField: 1)',
    expected: 'DENY',
  },
  {
    name: 'Non-admin cannot escalate privilege in /admins',
    actor: 'regular_user',
    operation: 'create',
    path: '/admins/attacker-uid',
    expected: 'DENY',
  },
];
