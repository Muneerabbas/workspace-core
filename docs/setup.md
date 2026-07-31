# Setup Guide — Running Locally

This guide takes you from a fresh clone to a working app on your own machine. Two programs run side by side: the **backend** API (port 5000) and the **frontend** UI (port 3000).

> **Just want the live app?** It's already deployed:
> - Frontend (Vercel): <https://workspace-core-seven.vercel.app>
> - Backend API (Render): <https://workspace-core-wzrj.onrender.com/api>
>
> The steps below are for running it **locally**.

---

## 1. Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 20 or newer | `node -v` |
| npm | comes with Node | `npm -v` |
| PostgreSQL | 14+ (local, or a free cloud DB) | `psql --version` |
| Git | any recent | `git --version` |

**Don't have Postgres locally?** Grab a free database from [Neon](https://neon.tech), [Supabase](https://supabase.com), or [Render](https://render.com) and use its connection string wherever `DATABASE_URL` appears below.

---

## 2. Clone the repository

```bash
git clone https://github.com/Muneerabbas/workspace-core.git
cd workspace-core
```

The repo has two apps:

```
workspace-core/
├── backend/    ← start this first
└── frontend/
```

---

## 3. Backend setup

### 3.1 Install dependencies

```bash
cd backend
npm install
```

`prisma generate` runs automatically after install (via the `postinstall` hook), producing the typed Prisma client.

### 3.2 Create the environment file

Create `backend/.env`:

```bash
# Database — both point at the same Postgres for local dev
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/workspace"
DIRECT_URL="postgresql://USER:PASSWORD@localhost:5432/workspace"

# Auth — MUST be at least 32 characters or the server refuses to boot
JWT_ACCESS_SECRET="change-me-to-a-long-random-string-of-32-plus-chars"

# Server
PORT=5000
NODE_ENV=development

# Access/refresh token lifetimes (optional — these are the defaults)
ACCESS_TOKEN_TTL="15m"
REFRESH_TOKEN_TTL_DAYS=7

# Background digest job (optional — defaults shown)
DIGEST_ENABLED=true
DIGEST_INTERVAL_MINUTES=1440   # daily
DIGEST_LOOKBACK_HOURS=24
```

> The config is validated by Zod at startup (`src/config/env.ts`). If a required variable is missing or invalid, the server **exits immediately** with a clear message instead of failing later.

### 3.3 Create the database tables

```bash
npx prisma migrate dev
```

This applies the migrations in `prisma/migrations/` and creates every table from `schema.prisma`.

### 3.4 Seed the roles

```bash
npm run seed
```

This inserts the five roles (`OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER`). **This step is required** — organizations can't be created until the roles exist, because memberships reference roles by foreign key. The seed is idempotent, so it's safe to run again.

### 3.5 Start the API

```bash
npm run dev
```

You should see `🚀 Server running on http://localhost:5000`.

**Verify it works:** open <http://localhost:5000/api/health> — you should get:

```json
{ "success": true, "message": "ok" }
```

---

## 4. Frontend setup

Open a **second terminal** (leave the backend running).

### 4.1 Install dependencies

```bash
cd frontend
npm install
```

### 4.2 Point the frontend at your local backend

By default the frontend talks to the **deployed** backend on Render. To develop against your local API, create `frontend/.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### 4.3 Start the UI

```bash
npm run dev
```

Open <http://localhost:3000>.

---

## 5. First run — create your first account and org

1. Go to <http://localhost:3000> → **Register** an account.
2. You'll be sent to **onboarding** to create your first **organization** — you become its `OWNER`.
3. You're now in the dashboard. Try:
   - **Support Hub** → create a ticket, comment on it.
   - **Review & Audit Console** → open a pull request, review it.
   - **Feature flags**, **Audit logs**, the **org switcher**, and the **notification bell**.

---

## 6. Useful commands

**Backend** (`cd backend`)

| Command | Does |
|---------|------|
| `npm run dev` | Start the API with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server (`node dist/server.js`) |
| `npm run seed` | Seed the five roles |
| `npx prisma studio` | Open a GUI to browse/edit the database |
| `npx prisma migrate dev` | Create a new migration after editing the schema |

**Frontend** (`cd frontend`)

| Command | Does |
|---------|------|
| `npm run dev` | Start Next.js in dev mode |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |

---

## 7. Troubleshooting

| Symptom | Likely cause & fix |
|---------|--------------------|
| Server exits at boot with "Invalid environment variables" | A required `.env` value is missing or `JWT_ACCESS_SECRET` is under 32 chars. Read the printed list and fix it. |
| `Can't reach database server` | `DATABASE_URL` is wrong or Postgres isn't running. Test with `psql "$DATABASE_URL"`. |
| Login works but every action is "forbidden" | The roles weren't seeded. Run `npm run seed`. |
| Frontend calls go to the Render URL, not localhost | `frontend/.env.local` is missing or the dev server wasn't restarted after adding it. |
| CORS or cookie errors in the browser console | Make sure you're using `http://localhost:3000` (not `127.0.0.1`) and the backend is on `5000`. |
| Prisma types/client out of date after editing the schema | Run `npx prisma generate` (and `npx prisma migrate dev` for schema changes). |

---

For architecture context see [architecture.md](architecture.md); for the full project story see [../DOCUMENTATION.md](../DOCUMENTATION.md).
