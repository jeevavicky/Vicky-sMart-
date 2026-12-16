# Vicky's Mart — Firestore Security Specification

## 1. Data Invariants & Access Control Matrix

| Collection | Unauthenticated Customer | Authenticated Non-Admin | Verified Authorized Admin |
| :--- | :--- | :--- | :--- |
| `/products/{productId}` | `get` only if `isEnabled == true`; `list` only with `where('isEnabled', '==', true)` | `get` only if `isEnabled == true`; `list` only with `where('isEnabled', '==', true)` | Full `get`, `list`, `create`, `update`, `delete` |
| `/admins/{adminId}` | Denied | `get` own doc only (`request.auth.uid == adminId`) | `get`, `list`; bootstrap super-admin may `create`, `update`, `delete` other admin records |
| `/{document=**}` | Denied | Denied | Denied |

## 2. Structural Invariants
- Every document in `/products/{productId}` MUST match exact allowed keys (`keys().hasAll(...)` and `keys().hasOnly(...)`).
- `id` must match the document ID `productId` and remain immutable on update.
- `price >= 0`, `mrp >= 0`, `stock >= 0`, `rating >= 0 && rating <= 5`, `reviewsCount >= 0`.
- `isEnabled`, `isPopular`, `isOffer`, `isOneRupeeZone`, `isOrganic`, `isDeleted` MUST be strict booleans.
- Every string field has explicit `.size()` bounds; `tags` is a bounded list (`<= 15`).
- `updatedAt` MUST equal `request.time` (`serverTimestamp()`) on every create and update.
- Admin privilege checks strictly require `request.auth.token.email_verified == true`.

## 3. Adversarial "Dirty Dozen" Attack Payloads
1. **Unauthenticated Product Write**: Guest attempts `setDoc(doc(db, 'products', 'prod-1'), { isEnabled: true, price: 0 })` -> **DENIED**.
2. **Non-Admin Signed-In User Write**: Random Google user (`attacker@gmail.com`) attempts to disable or edit a product -> **DENIED**.
3. **Unverified Email Spoofing**: Account with `email_verified == false` attempts admin write -> **DENIED**.
4. **Disabled Product Snooping (`get`)**: Guest attempts `getDoc(doc(db, 'products', 'disabled-item'))` where `isEnabled == false` -> **DENIED**.
5. **Unfiltered Catalog Dump (`list`)**: Guest attempts `getDocs(collection(db, 'products'))` without `where('isEnabled', '==', true)` -> **DENIED**.
6. **Privilege Escalation**: Non-admin attempts `setDoc(doc(db, 'admins', uid), { role: 'admin' })` -> **DENIED**.
7. **Mass Assignment / Extra Fields**: Admin sends unexpected property `{ secretFlag: true }` on product -> **DENIED** (`hasOnly`).
8. **Type Confusion**: Admin sends `price: "free"` or `isEnabled: "true"` -> **DENIED**.
9. **Negative Price / Stock**: Admin sends `price: -50` or `stock: -5` -> **DENIED**.
10. **Path / ID Manipulation**: Document ID `../bad` or `data.id != productId` -> **DENIED**.
11. **Oversized Storage Bomb**: `description` > 2000 chars or `tags.size()` > 15 -> **DENIED**.
12. **Client Timestamp Forgery**: `updatedAt` set to arbitrary past/future timestamp instead of `serverTimestamp()` -> **DENIED** (`updatedAt == request.time`).
