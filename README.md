# Planner App

A full-stack productivity planner with streaks, goals, reminders, and analytics — better than TimePlanner.

![Node.js](https://img.shields.io/badge/Node.js-18%2B-green?logo=node.js)
![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%2B-blue?logo=postgresql)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)

---

## Features

- Task scheduling with priorities (LOW/MEDIUM/HIGH/URGENT), categories, and due dates
- Daily & weekly goals with task linking and auto-completion
- Streak tracking with freeze tokens and nightly cron jobs
- Email reminders via nodemailer with cron delivery
- In-app notifications (task reminder, streak at risk, goal completed, streak broken)
- Analytics dashboard: completion rate, streak history, goal completion, productivity by category
- JWT auth with access (15m) + refresh (7d) tokens and rotation with reuse detection
- Real-time notification polling every 30s

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | Next.js 14 App Router, TypeScript, Tailwind CSS, shadcn/ui v4, React Query v5, Zustand, Axios, Recharts, react-hook-form + Zod |
| **Backend** | Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, JWT, bcryptjs, nodemailer, node-cron, Zod |

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm 9+

---

## Setup Instructions

1. **Clone the repo**
   ```bash
   git clone https://github.com/<your-username>/planner-app.git
   cd planner-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example backend/.env
   # Edit backend/.env with your values
   ```

4. **Set up the database**
   ```bash
   cd backend
   npx prisma migrate dev
   npx ts-node prisma/seed.ts   # optional demo data
   ```

5. **Start development servers**
   ```bash
   cd ..
   npm run dev
   ```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string for development |
| `DATABASE_TEST_URL` | PostgreSQL connection string for test database |
| `JWT_ACCESS_SECRET` | Secret key for signing access tokens |
| `JWT_REFRESH_SECRET` | Secret key for signing refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | Access token expiry (e.g. `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token expiry (e.g. `7d`) |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port (e.g. `587`) |
| `SMTP_USER` | SMTP username / email address |
| `SMTP_PASS` | SMTP password or app password |
| `SMTP_FROM` | Display name + address for outgoing mail |
| `PORT` | Port for the Express server (default `4000`) |
| `NODE_ENV` | Runtime environment (`development` / `production` / `test`) |
| `FRONTEND_URL` | URL of the frontend app for CORS and email links |

### Frontend (`frontend/.env.local`)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Base URL of the backend API (e.g. `http://localhost:4000`) |

---

## Running Tests

```bash
# Backend tests (79 tests)
cd backend && npm test

# Frontend tests (28 tests)
cd frontend && npm test
```

---

## API Overview

| Group | Base Path | Description |
|-------|-----------|-------------|
| Auth | `/api/auth` | Register, login, logout, token refresh |
| Tasks | `/api/tasks` | CRUD for tasks, completion, filtering by category/priority |
| Goals | `/api/goals` | Create/manage daily & weekly goals, link tasks |
| Streaks | `/api/streaks` | View current streak, use freeze tokens |
| Reminders | `/api/reminders` | Schedule and manage email reminders for tasks |
| Notifications | `/api/notifications` | List, mark-read, and dismiss in-app notifications |
| Analytics | `/api/analytics` | Completion rates, streak history, productivity by category |

---

## Project Structure

```
planner-app/
├── backend/           # Express + Prisma API
│   ├── prisma/        # Schema, migrations, seed
│   ├── src/           # Routes, controllers, services, middleware
│   └── tests/         # Jest test suites
├── frontend/          # Next.js 14 App Router
│   ├── public/        # Static assets
│   └── src/           # Pages, components, hooks, stores
├── .env.example       # Template for backend/.env
├── package.json       # Monorepo root (npm workspaces)
└── README.md
```

---

## License

MIT
