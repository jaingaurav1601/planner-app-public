# Family/Caregiver Management — Design Spec

**Date:** 2026-03-20
**Status:** Approved

---

## Overview

Allow one user (caregiver) to manage another user's (dependent's) full account data — tasks, goals, medicines, streaks, categories — via a linked-accounts model with invite-based onboarding.

**Not in scope:** sub-profiles without logins, read-only or log-only permission tiers, caregiver-specific XP/gamification.

---

## Architecture

**Pattern:** `CaregiverLink` table + acting-as middleware. Caregiver sends an email invite; dependent accepts via a token link. Once active, caregiver selects the dependent from an account switcher — the frontend sends `X-Acting-As: <dependentUserId>` on every request. Middleware validates the link and swaps `req.userId`. All existing service functions work unchanged.

---

## Schema

### New models

```prisma
enum CaregiverStatus {
  PENDING   // invite sent, not yet accepted
  ACTIVE    // accepted, full access granted
  REVOKED   // either party ended the relationship
}

model CaregiverLink {
  id          String          @id @default(cuid())
  caregiverId String
  caregiver   User            @relation("CaregiverLinks", fields: [caregiverId], references: [id], onDelete: Cascade)
  dependentId String
  dependent   User            @relation("DependentLinks", fields: [dependentId], references: [id], onDelete: Cascade)
  status      CaregiverStatus @default(PENDING)
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt

  @@unique([caregiverId, dependentId])
  @@index([dependentId, status])
}

model CaregiverInvite {
  id          String   @id @default(cuid())
  caregiverId String
  caregiver   User     @relation(fields: [caregiverId], references: [id], onDelete: Cascade)
  email       String
  token       String   @unique
  expiresAt   DateTime
  accepted    Boolean  @default(false)
  createdAt   DateTime @default(now())

  @@index([token])
}
```

### Changes to `User`

```prisma
caregiverLinks   CaregiverLink[]  @relation("CaregiverLinks")
dependentLinks   CaregiverLink[]  @relation("DependentLinks")
caregiverInvites CaregiverInvite[]
```

---

## Backend

### New module: `caregivers`

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/caregivers/invite` | caregiver | Send invite by email. Creates `CaregiverInvite` (72h expiry, secure random token). Resends if PENDING invite exists. Rejects if ACTIVE link already exists (409). |
| POST | `/api/caregivers/accept/:token` | none (public) | Accept invite. Validates token not expired. Creates `CaregiverLink` ACTIVE. If email has no account, caller must register first (signup link included in invite email). |
| GET | `/api/caregivers/links` | any | Returns both directions: `managing` (where I am caregiver) and `managedBy` (where I am dependent). Status filter: ACTIVE only by default. |
| DELETE | `/api/caregivers/links/:linkId` | caregiver or dependent | Revoke link. Sets status to REVOKED. Either party can revoke. |

### Acting-as middleware

Applied globally after JWT auth middleware:

```ts
// Pseudocode
if (req.headers['x-acting-as']) {
  const targetUserId = req.headers['x-acting-as']
  const link = await prisma.caregiverLink.findFirst({
    where: { caregiverId: req.userId, dependentId: targetUserId, status: 'ACTIVE' }
  })
  if (!link) throw new AppError('No active caregiver link', 403)
  req.userId = targetUserId  // swap — all downstream services see dependent's userId
}
```

### Constraints (service layer)

- Self-invite: `caregiverId === dependentId` → 400
- Expired token: returns 410 with "request a new invite" message
- One dependent can have multiple caregivers (multiple ACTIVE links with same `dependentId`)
- One caregiver can manage multiple dependents

---

## Frontend

### Account switcher

- Dropdown in top nav and sidebar
- Default entry: "Me" (no header sent)
- Additional entries: each ACTIVE dependent (their `name` from User)
- Selection stores `actingAs: userId` in Zustand (in-memory only, **not** persisted to localStorage — resets on refresh intentionally)
- Axios instance injects `X-Acting-As` header when `actingAs` is set

### Active session banner

When acting as a dependent, a persistent banner at the top of the app shows:
> "Managing: [Name]" + "Switch back" button

Prevents accidental edits under wrong identity.

### Dependents page: `/caregivers`

- Lists people I manage (ACTIVE links, with revoke button)
- Lists who manages me (ACTIVE links, with revoke button)
- "Add person" → email input → sends invite
- Pending invites shown with expiry countdown and resend option
- Sidebar nav link: "Family" with users icon, after Analytics, before Profile

### Invite acceptance: `/caregivers/accept/:token`

- Public page (no auth required)
- If not logged in: shows signup form pre-filled with invited email; on completion, auto-accepts and redirects to dashboard
- If already logged in: shows confirmation screen, one-click accept, redirects to dashboard
- Expired/invalid token: shows error with "ask your caregiver to resend" message

---

## Edge Cases

| Scenario | Behaviour |
|----------|-----------|
| Self-invite | 400 rejected at service level |
| Duplicate invite (PENDING exists) | Resend email, no new row created |
| Duplicate invite (ACTIVE link exists) | 409 rejected |
| Expired token | 410 with resend guidance |
| Revoked link used in acting-as header | 403 from middleware |
| Dependent deletes account | Cascade deletes `CaregiverLink` and `CaregiverInvite` |
| Caregiver deletes account | Cascade deletes links; dependent account unaffected |
| XP / streak on caregiver action | Accrues to dependent's account (userId was swapped) |
| `actingAs` on browser refresh | Resets to "Me" — in-memory Zustand state only |

---

## Testing

- Unit: `caregivers.service.ts` — invite creation, duplicate detection, token expiry, link revocation
- Integration: full invite → accept → acting-as flow; 403 on revoked/missing link; self-invite rejection
- Frontend: account switcher renders dependents; banner shows when acting-as; axios header injected
