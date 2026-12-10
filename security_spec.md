# Security Specification — Atmiya Ayurveda Firestore Rules

## 1. Master Source of Truth & Access Architecture
- **Admin Authority**: Verified Google identities matching runtime bootstrap emails (`qaah720@gmail.com`, `atmiyaayurveda@gmail.com`) with `request.auth.token.email_verified == true`, or verified UIDs explicitly listed in `/admins/{uid}` (`isAdmin()`).
- **Split-Collection PII Isolation**:
  - Public/operational user metadata lives in `/users/{userId}` (display name, wishlist, authProvider, role flag, timestamps).
  - Sensitive PII (`email`, `phone`, `addresses`) is isolated in `/users/{userId}/private/info` and strictly locked to `isOwner(userId)` or `isAdmin()`.
- **Public Catalogue & Content** (`/products/{productId}`, `/product_images/{imageId}`, `/articles/{articleId}`, `/settings/{settingId}`):
  - Publicly readable for storefront rendering and Express REST image hydration (`/db-image/:id`).
  - Write operations (`create`, `update`, `delete`) restricted exclusively to verified administrators (`isAdmin()`).
- **Compressed Image Storage** (`/product_images/{imageId}`):
  - Stores resized WebP/JPEG image `dataUrl` capped strictly at `<= 450000` bytes inside the `450000` char limit so Firestore stays well below the 1 MiB document ceiling.
- **Orders & Consultations** (`/orders/{orderId}`, `/consultations/{enquiryId}`):
  - Users can only read (`get`/`list`) orders/enquiries where `resource.data.userId == request.auth.uid`, enforced directly inside rules (zero client query trust).
  - Admins can read, list (via `isBootstrapAdmin()` with zero `get()`/`exists()` calls in `allow list`), create, and transition statuses.
  - Non-admin updates cannot bypass terminal statuses (`Delivered`, `Cancelled`, `Payment Failed` for orders; `Completed`, `Closed` for consultations).
- **Staff / Manager Registry** (`/staff_users/{staffId}`) & **Admin Registry** (`/admins/{adminId}`):
  - Strictly `isAdmin()` read/write (`allow list: if isBootstrapAdmin()`). Zero access for customers or unauthenticated callers.

## 2. Data Invariants
1. **No Anonymous / Unverified Writes**: Every `create`, `update`, and `delete` requires `request.auth != null && request.auth.token.email_verified == true`.
2. **No Shadow Fields**: Every collection enforces strict `keys().hasAll(...) && keys().hasOnly(...)` on `create` and `affectedKeys().hasOnly(...)` on `update`.
3. **Identity & Privilege Integrity**: Users cannot set or escalate `role` or `isAdmin` on `/users/{userId}`, cannot forge `userId != request.auth.uid`, and cannot alter immutable fields (`id`, `userId`, `createdAt`) on `update`.
4. **Master Gate Parent Consistency**: `/users/{userId}/private/{docId}` requires the parent `/users/{userId}` document to exist via `exists()`. Non-admin orders and consultations with a user UID require `/users/{userId}` to exist via `exists()`.
5. **Temporal Integrity**: `createdAt == request.time` on `create` and `updatedAt == request.time` on `update` (server timestamps only).
6. **Mandatory Bounded Sizes & Arrays**: Every `string` enforces `.size()`, and every `list` enforces `.size() <= MAX` plus element-level type checks.

## 3. The "Dirty Dozen" Adversarial Payloads
Each payload below MUST return `PERMISSION_DENIED`:

1. **ID Poisoning (1.5 KB Document ID)**: Attempt `create` on `/products/<1500-char-invalid-id>` or `/users/bad$id/private/info`. Rejected by `isValidId()`.
2. **Unverified Admin Email Spoof**: Caller token has `email: "qaah720@gmail.com"` with `email_verified: false` attempting `create` on `/products/prod-1`. Rejected by `isVerifiedUser()`.
3. **Shadow / Ghost Field Injection**: Admin or owner attempts `create` or `update` on `/users/{uid}` with an extra field `{ isVerifiedAdmin: true }`. Rejected by `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
4. **Privilege Escalation via User Profile**: Regular verified customer creates `/users/{uid}` with `{ role: "admin" }` or writes to `/admins/{uid}`. Rejected because `role` is only `'customer'` on `/users/{uid}` and `/admins` requires `isAdmin()`.
5. **Cross-User PII Read Blanket**: Customer A calls `get` on `/users/{customerB}/private/info`. Rejected by `isOwner(userId) || isAdmin()`.
6. **Unauthorized Collection Scraping (`list` without owner filter)**: Customer A runs an unfiltered `list` query on `/orders` or `/consultations` or `/users`. Rejected by `allow list` evaluating `resource.data.userId == request.auth.uid`.
7. **Orphaned Subcollection Write**: User attempts `create` on `/users/{uid}/private/info` before `/users/{uid}` exists. Rejected by `exists(/databases/$(database)/documents/users/$(userId))`.
8. **Client-Forged Timestamp**: Client attempts `create` on `/orders/{id}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Rejected by `incoming().createdAt == request.time`.
9. **Immutable Field Tampering (`ownerId`/`createdAt` mutation)**: Owner updates `/users/{uid}` trying to modify `id` or `createdAt`. Rejected by `incoming().id == existing().id && incoming().createdAt == existing().createdAt && affectedKeys().hasOnly(...)`.
10. **Terminal State Resurrection**: Customer attempts `update` on an order whose existing `status` is `'Delivered'` to revert it to `'Confirmed'`. Rejected by terminal state lock.
11. **Oversized Product Image ("Denial of Wallet" / 1 MiB Bomb)**: Upload attempt on `/product_images/img-1` with a `dataUrl` string of 600,000+ characters or non-image prefix. Rejected by `data.dataUrl.size() <= 450000` and `matches('^data:image/(webp|jpeg|jpg|png);base64,')`.
12. **Type Poisoning on Whitelisted Update Key**: Customer updates `/users/{uid}` changing `wishlist` to `[12345]` (number instead of string) or an array with > 100 items. Rejected by `isValidUser(incoming())` running inside `allow update`.

## 4. Test Verification
See `firestore.rules.test.ts` for executable `@firebase/rules-unit-testing` test cases asserting `assertFails(..., PERMISSION_DENIED)` across all 12 Dirty Dozen vectors plus valid happy paths.
