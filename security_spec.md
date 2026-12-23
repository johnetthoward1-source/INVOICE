# Security Specification — Eid Brothers Inc Invoicing System

## 1. Data Invariants
1. All documents live strictly beneath `/users/{userId}/...` and are owned exclusively by the verified authenticated user whose `request.auth.uid == userId`.
2. `ownerId` is immutable on update and must always equal `request.auth.uid`.
3. `createdAt` is immutable on update and must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
4. All document IDs (`userId`, `productId`, `customerId`, `invoiceId`, `itemId`, `settingId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
5. An `InvoiceItem` cannot exist without a parent `Invoice` (`existsAfter` verified on create, `exists` on update/delete) owned by the same user.
6. An `Invoice` with `status == 'paid'` is terminal: neither the invoice nor its `items` subcollection can be modified after reaching `'paid'`.
7. `amount` on every `InvoiceItem` must match `quantity * rate` within floating-point rounding tolerance (`<= 0.02`).
8. All string fields enforce explicit `size()` limits matching `firebase-blueprint.json`, and no undeclared shadow keys are permitted (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: Authenticated user `u2` calls `get` on `/users/u1/customers/cust1` (PII leak).
2. **Unverified email write**: Authenticated user with `email_verified: false` attempts to create `/users/u1/products/p1`.
3. **Identity spoofing**: User `u1` creates `/users/u1/products/p1` with `ownerId: "u2"`.
4. **Shadow key injection**: User `u1` creates `/users/u1/products/p1` with extra key `isAdmin: true`.
5. **ID poisoning**: User `u1` creates `/users/u1/products/${"a".repeat(200)}`.
6. **Negative rate poisoning**: User `u1` creates `/users/u1/products/p2` with `rate: -50`.
7. **Tampered invoice math**: User `u1` creates `/users/u1/invoices/inv1/items/i1` with `quantity: 5, rate: 10, amount: 1`.
8. **Orphan invoice item**: User `u1` creates `/users/u1/invoices/nonexistent/items/i1`.
9. **Terminal state mutation**: User `u1` updates `/users/u1/invoices/paidInv1` (already `status: "paid"`) to `status: "draft"`.
10. **Status skipping on invalid enum**: User `u1` updates `/users/u1/invoices/inv1` with `status: "approved"`.
11. **Client timestamp forgery**: User `u1` creates `/users/u1/invoices/inv1` with `createdAt: "2020-01-01T00:00:00Z"`.
12. **Blanket list scraping**: User `u2` runs `list` on `/users/u1/invoices`.
