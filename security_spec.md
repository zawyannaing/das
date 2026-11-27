# Security Specification — Smart Ledger Ops

## 1. Data Invariants
1. **Strict Director-Only Personal Isolation**: Any `LedgerEntry` with `category == 'Personal'` MUST have `visibility == 'director_only'` and can ONLY be read, listed, created, updated, or deleted by a verified Director (`yanrx.devil44@gmail.com` or `/admins/{uid}`). Site Clerks are mathematically blocked from reading or writing Personal Expenses.
2. **Workspace Master Gate**: Every subcollection write under `/workspaces/{workspaceId}` verifies parent workspace existence and active membership (`/workspaces/{workspaceId}/members/{uid}` or Director).
3. **Immutable Ownership & Timestamps**: `createdBy`, `ownerId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`.
4. **No Self-Assigned Roles**: On `/users/{userId}` creation, non-Director users can ONLY register with `role == 'clerk'` and cannot escalate their own `role` during updates.
5. **PII Isolation**: `/users/{userId}` and `/workspaces/{workspaceId}/members/{memberId}` contain emails and are readable only by the owner or Director.
6. **Clerk Delete & Financial Tampering Lock**: Site Clerks cannot delete historical ledger rows or mutate `openingBalance` on `/workspaces/{workspaceId}` — only Directors can adjust Opening Balance or delete entries.
7. **Zero Unbounded Lists / Strings**: All string fields enforce `.size()` bounds; `teamUids` arrays are strictly capped at `<= 10` elements with first-element type checks.
8. **Secure List Queries**: No `get()` or `exists()` inside `allow list` blocks; every `allow list` evaluates `resource.data` or verified Director token claims directly.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Role Escalation**: Non-admin user creates `/users/{uid}` with `role: "director"`.
2. **Ghost/Shadow Field Injection**: Member writes a `LedgerEntry` containing an extra undeclared field `isApproved: true`.
3. **Clerk Personal Expense Read**: Verified Clerk attempts `get` or `list` on a `LedgerEntry` where `category == "Personal"` or `visibility == "director_only"`.
4. **Clerk Personal Expense Write**: Verified Clerk attempts `create` on `/workspaces/main-site/ledger/{id}` with `category: "Personal"`.
5. **Email Spoofing Attack**: Unverified account (`email_verified: false`) with email `yanrx.devil44@gmail.com` attempts read/write.
6. **ID Poisoning Attack**: Attacker creates `/workspaces/main-site/ledger/../../evil$id` or a 200-char document ID.
7. **Clerk Opening Balance Tampering**: Clerk attempts to update `openingBalance` on `/workspaces/main-site`.
8. **Clerk Historical Ledger Deletion**: Clerk attempts `delete` on `/workspaces/main-site/ledger/{entryId}`.
9. **Identity Spoofing on Create**: Clerk creates a `LedgerEntry` with `createdBy: "other-user-uid"`.
10. **Client Timestamp Forgery**: Client creates a `StaffMember` with `createdAt` set to a past client timestamp instead of `request.time`.
11. **PII Cross-User Scraping**: Authenticated Clerk attempts `get` on `/users/{anotherUserId}`.
12. **Value Poisoning on Update**: Clerk attempts to update `status` on a `LedgerEntry` to an invalid string `"FREE"` or 1MB string.
