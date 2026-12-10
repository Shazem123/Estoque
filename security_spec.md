# Security Specification — Wepink Estoque Compartilhado (Firestore)

## 1. Data Invariants

1. **Master Membership Gate**: Only verified Google users (`email_verified == true`) who are either the bootstrapped store administrator (`shazemstarve.io@gmail.com`) or listed in `/members/{request.auth.uid}` can read or write `/products` or `/categories`.
2. **No Self-Privilege Escalation**: Non-admin users can NEVER create `/members/{uid}` with an arbitrary role or without a matching admin-issued `/invites/{inviteId}` document whose `email` matches `request.auth.token.email.lower()` and whose `role` matches `incoming().role`. Only admins can update or delete `/members/{userId}`.
3. **Atomic Invite Redemption**: A non-admin user may delete `/invites/{inviteId}` ONLY if the invite matches their verified email AND `/members/{request.auth.uid}` exists atomically after the batch (`existsAfter`).
4. **PII Isolation**: User email addresses are stored exclusively in `/memberProfiles/{userId}` and `/invites/{inviteId}`, never in `/members/{userId}`, and are strictly readable only by the owner (`userId == request.auth.uid`) or an admin.
5. **Product & Category Integrity**: Product `quantidade` and `estoqueMinimo` are non-negative integers (`0..1000000`), Product `precoCentavos` and optional Category `precoPadraoCentavos` are `null` or non-negative integers (`0..1000000000`), strings enforce explicit `minLength`/`maxLength` matching `firebase-blueprint.json`, `createdBy`/`createdAt` are immutable, and timestamps strictly equal `request.time`.
6. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates document IDs against `^[a-zA-Z0-9_\-]+$` (max 128 chars).
7. **Immutable Stock Movement Ledger**: `/stockMovements/{movementId}` is strictly append-only (`allow update, delete: if false`), readable only by verified team members (`isTeamMember()`), requires `actorUid == request.auth.uid`, `createdAt == request.time`, exact math invariant `delta == quantidadeNova - quantidadeAnterior` with directional checks (`entrada` => `delta > 0`, `saida` => `delta < 0`, `criacao` => `quantidadeAnterior == 0`, `exclusao` => `quantidadeNova == 0`), atomic product existence checks (`existsAfter` for active products; `exists && !existsAfter` for deletions), and stores only `actorName` (zero email/PII).
8. **Immutable Financial Sales Ledger & Atomic Line Items**: `/financialEntries/{entryId}` and its subcollection `/financialEntries/{entryId}/items/{itemId}` are strictly append-only (`allow update, delete: if false`), accessible only to verified team members (`isTeamMember()`), enforce strict numeric bounds and arithmetic invariants (`descontoCentavos <= subtotalCentavos`, `totalCentavos == subtotalCentavos - descontoCentavos`, item `subtotalCentavos == quantidade * precoUnitarioCentavos`), bind `actorUid == request.auth.uid` and `createdAt == request.time`, store zero customer PII (no phone/email/address), and require atomic parent & product existence (`existsAfter` on `/financialEntries/{entryId}` and `/products/{productId}`) on item creation plus parent existence on item reads.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path & Op | Malicious Payload / Condition | Expected Result |
|---|--------------|------------------|-------------------------------|-----------------|
| 1 | Unauthenticated Read | `GET /products/prod-1` | `auth == null` | `PERMISSION_DENIED` |
| 2 | Uninvited User Access | `LIST /financialEntries` | Signed-in verified Google user not in `/members` | `PERMISSION_DENIED` |
| 3 | Unverified Email Spoof | `CREATE /financialEntries/fin-1` | `email == 'shazemstarve.io@gmail.com'`, `email_verified == false` | `PERMISSION_DENIED` |
| 4 | Self-Admin Escalation (Create) | `CREATE /members/attackerUid` | `{ userId: "attackerUid", displayName: "Hack", role: "admin", createdAt: NOW, updatedAt: NOW }` (no valid invite) | `PERMISSION_DENIED` |
| 5 | Role Escalation (Update) | `UPDATE /members/editorUid` | Editor updates own `role` from `"editor"` to `"admin"` | `PERMISSION_DENIED` |
| 6 | Shadow / Ghost Field Injection | `CREATE /financialEntries/fin-1` | Valid sale + `{ customerPhone: "11999999999", isPaid: true }` | `PERMISSION_DENIED` |
| 7 | Financial Math / Discount Forgery | `CREATE /financialEntries/fin-2` | `{ subtotalCentavos: 10000, descontoCentavos: 15000, totalCentavos: 10000, ... }` or item `subtotalCentavos != quantidade * precoUnitarioCentavos` | `PERMISSION_DENIED` |
| 8 | Author Spoofing | `CREATE /financialEntries/fin-3` | `{ ..., actorUid: "otherUserUid" }` | `PERMISSION_DENIED` |
| 9 | Immutable Ledger Tampering | `UPDATE` or `DELETE /financialEntries/fin-1` or `/stockMovements/mov-1` | Admin or editor attempts to edit or erase an existing financial or stock record | `PERMISSION_DENIED` |
| 10 | Client Timestamp Forgery | `CREATE /financialEntries/fin-4` | `{ ..., createdAt: "2020-01-01" }` | `PERMISSION_DENIED` |
| 11 | PII Leakage across Members | `GET /memberProfiles/otherUid` | Editor reading another member's email profile | `PERMISSION_DENIED` |
| 12 | Orphaned Line Item / ID Poisoning | `CREATE /financialEntries/missingEntry/items/bad$id` | Non-existent parent `entryId` or non-existent `productId` or invalid doc ID | `PERMISSION_DENIED` |
