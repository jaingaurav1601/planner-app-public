# Planner App — Backend

Express.js REST API with Prisma ORM, deployed on Vercel as a serverless function.

**Production URL:** `https://plannerxapp-api.vercel.app`

---

## Prerequisites

- Node.js 18+
- A Supabase project (PostgreSQL)

---

## Environment Variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | Supabase transaction pooler URL (port 6543) — used at runtime |
| `DIRECT_URL` | Supabase session pooler or direct URL — used for migrations |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens |
| `FRONTEND_URL` | Comma-separated list of allowed CORS origins |
| `NODE_ENV` | Set to `production` on Vercel |
| `CRON_SECRET` | Secret for authenticating Vercel Cron requests (auto-set by Vercel) |

Copy `.env.example` to `.env` and fill in values for local development.

---

## Local Development

```bash
npm install
npm run dev        # starts on port 4000
```

Visit `http://localhost:4000/health` to verify the server is running.

For database exploration:
```bash
npx prisma studio  # opens Prisma Studio at http://localhost:5555
```

---

## Database

Migrations are managed with Prisma.

```bash
# Create and apply a new migration (development)
npx prisma migrate dev --name <migration-name>

# Apply pending migrations (production / CI)
npx prisma migrate deploy

# Reset database (WARNING: destroys all data)
npx prisma migrate reset
```

Schema: `prisma/schema.prisma`

---

## Testing

Tests use Jest + Supertest against a real test database (configured via `DATABASE_URL`).

```bash
npm test                          # run all tests once
npm test -- --watchAll            # watch mode
npm test -- --testPathPattern=goals  # run a specific module
```

Test helpers are in `tests/helpers/`:
- `testServer.ts` — configured Supertest instance + auth helpers
- `testDb.ts` — `resetDb()` and `disconnectTestDb()`

---

## API Endpoints

| Module | Base Path | Key Endpoints |
|---|---|---|
| Auth | `/api/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout` |
| Tasks | `/api/tasks` | CRUD + `GET /today`, `PATCH /:id/complete` |
| Goals | `/api/goals` | CRUD + `GET /today`, `GET /this-week`, task linking |
| Habits | `/api/habits` | `GET /today` (today's habit tasks) |
| Streaks | `/api/streaks` | `GET /` (current streak), `POST /freeze` |
| Analytics | `/api/analytics` | Summary, completion rate, streak history, categories |
| Reminders | `/api/reminders` | CRUD |
| Notifications | `/api/notifications` | List, mark read, delete |
| Cron | `/api/cron` | Internal endpoints called by Vercel Cron |
