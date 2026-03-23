# Planner App

A full-stack productivity planner with tasks, goals, streaks, medicines, gamification, and family/caregiver support.

![Node.js](https://img.shields.io/badge/Node.js-18%2B-green?logo=node.js)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%2B-blue?logo=postgresql)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## Features

- **Tasks** — scheduling with priorities (LOW/MEDIUM/HIGH/URGENT), categories, due dates, projects
- **Goals** — daily & weekly goals with task linking and auto-completion detection
- **Streaks** — daily streak tracking with freeze tokens and nightly cron processing
- **Medicines** — medication schedule with dose logging, daily reminders, and history
- **Gamification** — XP system, levels, achievements across Productivity/Health/Fitness tracks
- **Family/Caregiver** — invite family members to manage each other's data; account switching with full acting-as support
- **Projects** — collaborative task lists with member invites
- **Notifications** — in-app + email notifications via [Resend](https://resend.com)
- **Analytics** — completion rates, streak history, productivity by category/hour
- **Auth** — JWT access + refresh tokens with rotation and reuse detection

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | Next.js 16 App Router, TypeScript, Tailwind CSS, shadcn/ui, React Query v5, Zustand, Axios, Recharts |
| **Backend** | Express 5, TypeScript, Prisma ORM, PostgreSQL (Neon), JWT, bcryptjs, Resend, Zod |
| **Infra** | Vercel (frontend + backend serverless), Neon Postgres, Vercel Cron |

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+ (or a [Neon](https://neon.tech) account for hosted Postgres)
- [Resend](https://resend.com) account for email
- npm 9+

---

## Local Setup

### 1. Clone the repo

```bash
git clone https://github.com/jaingaurav1601/planner-app.git
cd planner-app
npm install
```

### 2. Configure backend environment

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your database URL, JWT secrets, and Resend API key
```

### 3. Configure frontend environment

```bash
cp frontend/.env.example frontend/.env.local
# NEXT_PUBLIC_API_URL=http://localhost:4000 is the default — no change needed for local dev
```

### 4. Set up the database

```bash
cd backend
npx prisma migrate dev
npx ts-node prisma/seed.ts   # optional: seed with demo data
cd ..
```

### 5. Start both servers

```bash
npm run dev
# Frontend: http://localhost:3000
# Backend:  http://localhost:4000
```

---

## Environment Variables

### Backend (`backend/.env`)

See [`backend/.env.example`](backend/.env.example) for the full template.

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Postgres connection string (port 6543 for Neon pooler) |
| `DIRECT_URL` | Yes | Direct Postgres URL for migrations |
| `JWT_ACCESS_SECRET` | Yes | ≥32 random chars — `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET` | Yes | ≥32 random chars — `openssl rand -hex 32` |
| `RESEND_API_KEY` | Yes | API key from [resend.com](https://resend.com) |
| `RESEND_FROM_EMAIL` | Yes | Verified sender address |
| `CRON_SECRET` | Yes | Random secret for securing cron endpoints |
| `FRONTEND_URL` | Yes | Allowed CORS origin(s), comma-separated |

### Frontend (`frontend/.env.local`)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Yes | Backend URL (e.g. `http://localhost:4000`) |

---

## Running Tests

```bash
# Backend (Jest)
cd backend && npm test

# Frontend (Vitest/Jest)
cd frontend && npm test
```

---

## Deployment (Vercel)

Both frontend and backend deploy to Vercel independently.

```bash
# Backend
cd backend && vercel --prod

# Frontend
cd frontend && vercel --prod
```

Set all environment variables in the Vercel project settings. Vercel automatically sets `CRON_SECRET` for cron job endpoints — no manual configuration needed.

---

## Project Structure

```
planner-app/
├── backend/
│   ├── api/index.ts          # Vercel serverless entry point
│   ├── prisma/               # Schema, migrations, seed
│   └── src/
│       ├── modules/          # Feature modules (auth, tasks, goals, medicines, ...)
│       ├── middleware/        # auth, actingAs, validate, error
│       └── services/         # Email, token
├── frontend/
│   └── src/
│       ├── app/              # Next.js App Router pages
│       ├── components/       # UI components by feature
│       ├── hooks/            # React Query hooks
│       ├── services/         # API client wrappers
│       └── store/            # Zustand state
├── docs/                     # Design specs and implementation plans
└── package.json              # Monorepo root (npm workspaces)
```

---

## Security

Found a vulnerability? Please email `jaingauravgj16@gmail.com` rather than opening a public issue.

---

## License

MIT — see [LICENSE](LICENSE)
