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
  @@index([caregiverId, status])  // needed for GET /links managing direction
}

model CaregiverInvite {
  id          String   @id @default(cuid())
  caregiverId String
  caregiver   User     @relation("CaregiverSentInvites", fields: [caregiverId], references: [id], onDelete: Cascade)
  email       String
  token       String   @unique  // @unique implicitly creates an index — no @@index([token]) needed
  expiresAt   DateTime
  accepted    Boolean  @default(false)
  createdAt   DateTime @default(now())

  @@index([caregiverId, email])   // used for duplicate-invite lookup (WHERE caregiverId=? AND email=? AND accepted=false)
}
```

### Changes to `User`

```prisma
caregiverLinks   CaregiverLink[]  @relation("CaregiverLinks")
dependentLinks   CaregiverLink[]  @relation("DependentLinks")
caregiverInvites CaregiverInvite[] @relation("CaregiverSentInvites")
```

---

## Backend

### New module: `caregivers`

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/caregivers/invite` | caregiver (JWT required) | Send invite by email. Creates `CaregiverInvite` (72h expiry, secure random token). Sends email inline (synchronously in route handler). Resends if PENDING invite exists for same `caregiverId + email` (updates token + expiry, no new row). Rejects if ACTIVE link already exists (409). |
| POST | `/api/caregivers/accept/:token` | **JWT required** | Accept invite. Requires the dependent to be logged in. Validates token not expired and `req.userId` email matches `invite.email`. Sets `invite.accepted = true` and creates `CaregiverLink` ACTIVE atomically in a transaction. Re-presenting an already-accepted token returns 409. |
| GET | `/api/caregivers/links` | JWT required | Returns: `managing` (ACTIVE links where I am caregiver), `managedBy` (ACTIVE links where I am dependent), `pendingInvites` (PENDING invites I sent, with expiry). |
| DELETE | `/api/caregivers/links/:linkId` | JWT required, **no acting-as** | Revoke link. Reads `req.originalUserId` (set by auth middleware before acting-as swap). Validates caller is the caregiver or dependent on the link. Sets status to REVOKED. Blocked if `X-Acting-As` header is present (403 — must revoke as yourself). |

### Acting-as middleware

Applied globally after JWT auth middleware. Saves original identity before swapping:

```ts
// Pseudocode
req.originalUserId = req.userId  // always preserve before any swap

if (req.headers['x-acting-as']) {
  const targetUserId = req.headers['x-acting-as']
  const link = await prisma.caregiverLink.findFirst({
    where: { caregiverId: req.originalUserId, dependentId: targetUserId, status: 'ACTIVE' }
  })
  if (!link) throw new AppError('No active caregiver link', 403)
  req.userId = targetUserId  // swap — all downstream services see dependent's userId
}
```

### Email dispatch

Invite emails are sent **inline** (synchronously in the route handler) using the existing email utility. No cron involvement. The `accepted` boolean on `CaregiverInvite` is the sole source of truth for invite state.

### Accept endpoint — auth model

The dependent **must be logged in** to accept. The invite email contains two links:
- "Accept" link → `/caregivers/accept/:token` (requires login; if not logged in, redirects to `/login?redirect=/caregivers/accept/:token`)
- "Sign up and accept" link → `/register?invite=:token` (for dependents without an account; on registration completion, auto-calls the accept endpoint)

After acceptance, the frontend redirects to `/dashboard`.

### Constraints (service layer)

- Self-invite: `caregiverId === dependentId` → 400
- Expired token: returns 410 with "request a new invite" message
- Email mismatch on accept: `req.userId.email !== invite.email` → 403
- One dependent can have multiple caregivers (multiple ACTIVE links with same `dependentId`)
- One caregiver can manage multiple dependents

---

## Frontend

### Account switcher

- Dropdown in top nav and sidebar
- Default entry: "Me" (no header sent)
- Additional entries: each ACTIVE dependent (their `name` from User), fetched from `GET /api/caregivers/links`
- Selection stores `actingAs: userId` in Zustand (in-memory only, **not** persisted to localStorage — resets on refresh intentionally)
- Axios instance injects `X-Acting-As` header when `actingAs` is set
- Axios instance **omits** `X-Acting-As` for `DELETE /api/caregivers/links/*` requests regardless of `actingAs` state

### Active session banner

When acting as a dependent, a persistent banner at the top of the app shows:
> "Managing: [Name]" + "Switch back" button

Prevents accidental edits under wrong identity.

### Dependents page: `/caregivers`

- Lists people I manage (ACTIVE links, with revoke button)
- Lists who manages me (ACTIVE links, with revoke button)
- Lists pending invites I sent with expiry countdown and resend option (from `pendingInvites` in `GET /api/caregivers/links`)
- "Add person" → email input → sends invite
- Sidebar nav link: "Family" with users icon, after Analytics, before Profile

### Invite acceptance: `/caregivers/accept/:token`

- Requires login — if not logged in, redirects to `/login?redirect=/caregivers/accept/:token`
- If already logged in: shows confirmation screen (project name + inviter name), one-click accept, redirects to dashboard
- Expired/invalid token: shows error with "ask your caregiver to resend" message
- Already-accepted token: shows "This invite has already been used" message

### Registration + accept flow: `/register?invite=:token`

- Standard signup form pre-filled with invited email (email field read-only)
- On successful registration, auto-calls `POST /api/caregivers/accept/:token` and redirects to dashboard

---

## Edge Cases

| Scenario | Behaviour |
|----------|-----------|
| Self-invite | 400 rejected at service level |
| Duplicate invite (PENDING exists) | Update token + expiry, resend email, no new row |
| Duplicate invite (ACTIVE link exists) | 409 rejected |
| Expired token | 410 with resend guidance |
| Already-accepted token re-presented | 409 |
| Email mismatch on accept (logged-in user ≠ invited email) | 403 |
| Revoke while acting-as | 403 — revoke endpoint checks for `X-Acting-As` header and rejects |
| Revoked link used in acting-as header | 403 from middleware |
| Dependent deletes account | Cascade deletes `CaregiverLink` and `CaregiverInvite` |
| Caregiver deletes account | Cascade deletes links; dependent account unaffected |
| XP / streak on caregiver action | Accrues to dependent's account (userId was swapped) |
| `actingAs` on browser refresh | Resets to "Me" — in-memory Zustand state only |

---

## Testing

- Unit: `caregivers.service.ts` — invite creation, duplicate detection (resend), token expiry, email mismatch, already-accepted token, link revocation, self-invite rejection, revoke-while-acting-as rejection
- Integration: full invite → accept → acting-as flow; 403 on revoked/missing link; pending invites appear in GET /links response; `req.originalUserId` preserved through middleware
- Frontend: account switcher renders dependents; banner shows when acting-as; axios header injected; revoke requests omit acting-as header
