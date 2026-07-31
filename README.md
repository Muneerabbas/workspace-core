# Workspace Core — Unified Org Workspace

A multi-tenant SaaS workspace that brings two team dashboards under one login:

- **Support Hub** — tickets, comments, and attachments (like a mini Jira/Zendesk).
- **Review & Audit Console** — pull requests, reviews, versions, feature flags, and a unified audit trail (like a mini GitHub + admin console).

On top of those sit the platform features you'd expect from a real product: role-based access control, organization switching, secure sessions, cross-organization collaboration, and an automatic "AI" daily digest.

## 🌐 Live deployment

| Part | Host | URL |
|------|------|-----|
| Frontend | **Vercel** | <https://workspace-core-seven.vercel.app> |
| Backend API | **Render** | <https://workspace-core-wzrj.onrender.com/api> |

> The backend runs on Render's free tier, so the first request after it's been idle may take ~30–60s to wake up.

> This is a full-stack learning project. The [full write-up](DOCUMENTATION.md) explains **what** it does, **how** it's built, and **why** each decision was made — read that if you want the story behind the code.

---

## Tech stack

| Layer | Choice | Why |
|-------|--------|-----|
| Backend runtime | **Node.js + Express 5** (TypeScript) | Small, explicit, well-understood HTTP layer |
| Database | **PostgreSQL** | Relational data with strong integrity guarantees |
| ORM | **Prisma 6** | Type-safe queries + migrations from a single schema |
| Auth | **JWT access tokens + httpOnly refresh cookie** | Short-lived tokens, revocable sessions |
| Validation | **Zod** | One schema validates the request *and* types it |
| Frontend | **Next.js 16 + React 19** (App Router) | File-based routing, server + client components |
| Data fetching | **TanStack Query** | Caching, refetching, loading/error states for free |
| Styling | **Tailwind CSS 4** | Utility-first styling, custom "Console" design tokens |
| Hosting | **Vercel** (frontend) + **Render** (backend + Postgres) | Simple push-to-deploy |

---

## Repository layout

```
workspace-core/
├── backend/          Express + Prisma API (the server)
│   ├── prisma/       schema.prisma, migrations, seed
│   └── src/
│       ├── modules/  feature slices: auth, tickets, pull-requests, audit, …
│       ├── middlewares/  auth, rbac, validation, audit writer, errors
│       ├── authz/    permissions.ts — the who-can-do-what matrix
│       ├── jobs/     the background digest scheduler
│       └── app.ts / server.ts
├── frontend/         Next.js app (the UI)
│   ├── app/          routes: login, register, (protected)/dashboard, tickets, …
│   ├── features/     one api.ts per domain — typed calls to the backend
│   ├── components/   layout shell, org switcher, notification bell, UI kit
│   └── lib/          api-client, token store, config
└── DOCUMENTATION.md  the full student-level explanation
```

---

## Getting started (local development)

### Prerequisites
- Node.js 20+
- A PostgreSQL database (local, or a free Postgres on Render/Supabase/Neon)

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:

```bash
DATABASE_URL="postgresql://user:pass@localhost:5432/workspace"
DIRECT_URL="postgresql://user:pass@localhost:5432/workspace"
JWT_ACCESS_SECRET="a-long-random-string-at-least-32-characters"
PORT=5000
```

Set up the database and start the server:

```bash
npx prisma migrate dev     # create tables from schema.prisma
npm run seed               # insert the five roles (OWNER…VIEWER)
npm run dev                # start on http://localhost:5000
```

Health check: <http://localhost:5000/api/health> should return `{ "success": true }`.

### 2. Frontend

```bash
cd frontend
npm install
```

Point the frontend at your local backend in `frontend/.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

```bash
npm run dev                # start on http://localhost:3000
```

Open <http://localhost:3000>, register an account, create an organization, and you're in.

> By default the frontend talks to the **deployed** backend on Render. The `.env.local` above overrides that so you develop against your own local API.

---

## How it fits together (60-second version)

1. You **register** → the backend hashes your password (bcrypt) and creates a `User`.
2. You **create an organization** → you become its `OWNER` via a `Membership` row that ties (user + org + role) together.
3. Every request carries a short-lived **access token**; when it expires the browser silently uses an httpOnly **refresh cookie** to get a new one.
4. Each API route is guarded twice: first "are you logged in?", then "does your **role** in *this* org have the required **permission**?"
5. Every write (create ticket, approve PR, toggle a flag…) also drops one row into an **append-only audit log**.
6. A background **job** wakes up on a timer and writes each user a personalized **daily digest** — the little notification bell.

The [documentation](DOCUMENTATION.md) walks through each of these in detail.

---

## Available scripts

**Backend** (`cd backend`)

| Command | Does |
|---------|------|
| `npm run dev` | Start the API with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run seed` | Seed the five roles |
| `npx prisma studio` | Open a GUI to browse the database |

**Frontend** (`cd frontend`)

| Command | Does |
|---------|------|
| `npm run dev` | Start Next.js in dev mode |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |

---

## Key concepts, at a glance

- **Multi-tenancy** — every business row carries an `organizationId`, and the query layer always filters by it, so one org can never see another's data.
- **RBAC** — roles (`OWNER > ADMIN > REVIEWER > DEVELOPER > VIEWER`) map to fine-grained permissions in one file; routes ask for a *permission*, not a role.
- **Auditability** — the `AuditLog` table is insert-only and self-contained (it snapshots the actor's email) so history survives even if a user is deleted.
- **Cross-org sharing** — two organizations can *connect*, then explicitly share a single ticket or PR with each other; guests get view/comment access only.

---

## License

ISC. Built as a learning project.
