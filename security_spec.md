# Security Specification — 빌딩노트 (BuildingNote)

## 1. Data Invariants
1. **Ownership Isolation**: Every `/buildings/{buildingId}` and `/buildings/{buildingId}/units/{unitId}` document belongs strictly to a single verified `ownerId == request.auth.uid`.
2. **Master Gate Relational Sync**: A unit document under `/buildings/{buildingId}/units/{unitId}` cannot be read (single `get`), created, updated, or deleted unless the parent building `/buildings/{buildingId}` exists and `parent.ownerId == request.auth.uid`.
3. **Immutable Lineage & Temporal Integrity**: `id`, `ownerId`, `buildingId`, and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on both creation and update.
4. **Strict Key & Type Enforcement**: All writes pass `isValidBuilding` / `isValidUnit` checks enforcing exact `hasAll` / `hasOnly` key sets, string length limits, numeric bounds, and enum constraints.
5. **Query Security**: `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid` without relying on client-side filtering alone.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Building Read/List**: `auth = null` listing `/buildings`. Expect `PERMISSION_DENIED`.
2. **Unverified Email Building Create**: `auth.token.email_verified = false` creating `/buildings/b1`. Expect `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: User A (`uid_A`) creating `/buildings/b1` with `ownerId: "uid_B"`. Expect `PERMISSION_DENIED`.
4. **ID Poisoning (Oversized / Invalid Path Variable)**: Creating `/buildings/invalid$$id` or a 200-char ID. Expect `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Creating `/buildings/b1` with an extra field `isAdmin: true`. Expect `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Creating `/buildings/b1` with `createdAt` set to a past client timestamp instead of `request.time`. Expect `PERMISSION_DENIED`.
7. **Cross-Tenant Unit Creation (Orphan/Hijack)**: User B creating `/buildings/b1/units/u1` under User A's building. Expect `PERMISSION_DENIED`.
8. **Orphaned Unit Creation (Missing Parent)**: Creating `/buildings/non_existent/units/u1`. Expect `PERMISSION_DENIED`.
9. **Immutable Field Mutation**: User A updating `ownerId` or `createdAt` on `/buildings/b1`. Expect `PERMISSION_DENIED`.
10. **Value Poisoning on Update**: Updating `deposit: -50000` or `name: ""` (empty string) or `name` > 80 chars. Expect `PERMISSION_DENIED`.
11. **PII / Cross-Tenant List Scraping**: User B querying `/buildings` or `/buildings/b1/units` without `where('ownerId', '==', 'uid_B')` or attempting `get` on User A's unit containing `tenantPhone`. Expect `PERMISSION_DENIED`.
12. **Disallowed Update Key Mutation**: Attempting to update `buildingId` on `/buildings/b1/units/u1` during a payment status update. Expect `PERMISSION_DENIED`.
