# Workspace Core — Project Documentation

*A student-level walk-through of what this project is, how it's built, and why each decision was made.*

This document is written so that someone who has finished a web-dev course — knows JavaScript, has seen React and a bit of SQL — can read it top to bottom and understand the whole system. Wherever there's a design choice, I explain the reasoning, not just the result.

---

## Table of contents

1. [What is this project?](#1-what-is-this-project)
2. [The big picture (architecture)](#2-the-big-picture-architecture)
3. [The core idea: multi-tenancy](#3-the-core-idea-multi-tenancy)
4. [The data model](#4-the-data-model)
5. [The backend, layer by layer](#5-the-backend-layer-by-layer)
6. [Authentication & sessions](#6-authentication--sessions)
7. [Authorization (RBAC)](#7-authorization-rbac)
8. [The audit trail](#8-the-audit-trail)
9. [Feature flags](#9-feature-flags)
10. [The background job: AI daily digest](#10-the-background-job-ai-daily-digest)
11. [Cross-organization collaboration](#11-cross-organization-collaboration)
12. [The frontend, layer by layer](#12-the-frontend-layer-by-layer)
13. [How a single request flows end to end](#13-how-a-single-request-flows-end-to-end)
14. [How I built it (step by step)](#14-how-i-built-it-step-by-step)
15. [Deployment](#15-deployment)
16. [What I learned](#16-what-i-learned)

---

## 1. What is this project?

**Workspace Core** is a *Unified Org Workspace* — one application where a company logs in and gets two dashboards side by side:

- **Support Hub** — a place to raise and manage **tickets** (bug reports, requests), each with **comments** and file **attachments**. Think of a small Jira or Zendesk.
- **Review & Audit Console** — a place to open **pull requests**, have them **reviewed**, keep **versions** of each edit, toggle **feature flags**, and read a complete **audit log** of everything that happened. Think of a small GitHub plus an admin panel.

Both dashboards share the same users, the same login, and the same organization — that's the "unified" part.

The interesting parts of the project aren't the two dashboards themselves; they're the **platform features** that make it behave like real SaaS:

- Multiple companies ("organizations") use the same app without ever seeing each other's data.
- A user can belong to several organizations and switch between them.
- Different people have different powers (an owner can delete the org; a viewer can only read).
- Every action is recorded in a tamper-resistant log.
- A background robot writes each person a short daily summary of what needs their attention.
- Two different companies can connect and share a single ticket or PR with each other.

---

## 2. The big picture (architecture)

The project is split into two independent programs that talk over HTTP:

```
┌─────────────────────────┐         HTTPS / JSON          ┌──────────────────────────┐
│        FRONTEND         │  ───────────────────────────► │         BACKEND          │
│  Next.js 16 + React 19  │                                │   Express 5 (Node.js)    │
│  (the user interface)   │  ◄─────────────────────────── │   (the API + logic)      │
└─────────────────────────┘         JSON responses         └────────────┬─────────────┘
                                                                         │ Prisma ORM
                                                                         ▼
                                                            ┌──────────────────────────┐
                                                            │       PostgreSQL         │
                                                            │      (the database)      │
                                                            └──────────────────────────┘
```

- The **frontend** is only concerned with *showing* things and *collecting* input. It never talks to the database directly. It calls the backend's REST API.
- The **backend** owns all the rules: who can do what, what's valid, what gets written down. It's the only thing that touches the database.
- The **database** stores everything permanently.

**Why split them?** Separation of concerns. The UI can be rebuilt (mobile app, different framework) without changing a single rule, because the rules live on the server. And the server can be trusted, because a browser can be tampered with but the server can't.

---

## 3. The core idea: multi-tenancy

This is the single most important concept in the project, so it gets its own section.

**Multi-tenancy** means many separate customers (tenants) share one running copy of the app and one database, but each tenant is completely walled off from the others. In this app a tenant is an **Organization**.

There are a few ways to do this. I chose the simplest robust one: **a shared database with a tenant column**. Every table that holds business data has an `organizationId` column, and *every single query* filters by it.

```
Ticket #123  → organizationId: "org_acme"
Ticket #124  → organizationId: "org_globex"
```

When Acme asks "show me my tickets", the backend runs `WHERE organizationId = 'org_acme'`. Globex's tickets are physically in the same table but never returned. This is the "isolation is non-negotiable" rule from the spec, and it's enforced structurally — the column exists on every owned row so the guard can be uniform.

**A subtle but important detail:** IDs are `cuid()` strings (like `clx8f2...`), not `1, 2, 3`. If IDs were sequential numbers, an attacker could guess `/tickets/124` and try to read another org's data (this attack is called **BOLA / IDOR** — Broken Object-Level Authorization). Non-guessable IDs plus the tenant filter close that hole.

You'll see this reasoning written directly in the comments at the top of `backend/prisma/schema.prisma`.

---

## 4. The data model

Everything starts from the database schema (`backend/prisma/schema.prisma`). If you understand the tables, you understand the app. Here are the main ones grouped by purpose.

### Identity & tenancy

| Model | What it represents |
|-------|--------------------|
| `User` | A person. Exists **once** globally, identified by email. Password is stored as a bcrypt **hash**, never plaintext. |
| `Organization` | A tenant/company. The boundary that owns all business data. |
| `Role` | One of five named roles (OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER). Stored as a table so each role can carry a description. |
| `Membership` | The **join** between a user and an org that *also* says which role they hold there. A user has one membership per org. This is how the same person can be an OWNER in one company and a VIEWER in another. |
| `Invitation` | A pending invite to join an org at a given role, sent by email with a secret `token`. Accepting it turns into a Membership. |

The `Membership` table is the heart of the identity model. It's a classic **many-to-many with extra data on the link** (the role). Diagrammed:

```
User  ───<  Membership  >───  Organization
                 │
                 ▼
               Role
```

### Dashboard 1 — Support Hub

- `Ticket` — title, description, `status` (TODO → IN_PROGRESS → REVIEW → DONE), `priority`, labels, an author, and an optional assignee.
- `Comment` — a message on a ticket.
- `Attachment` — metadata about an uploaded file (name, type, size, and a `storageKey` pointing at the real file in object storage).

### Dashboard 2 — Review & Audit Console

- `PullRequest` — title, description, `status` (DRAFT → IN_REVIEW → APPROVED/REJECTED → MERGED), and `requiredApprovals` (the configurable "needs N approvals" rule).
- `PrReview` — one row per reviewer per PR holding their current decision (PENDING / APPROVED / CHANGES_REQUESTED / REJECTED). Counting the APPROVED rows implements the "N approvals" rule.
- `PrVersion` — an immutable snapshot taken on each edit, so the UI can show a diff between versions.
- `PrComment` — discussion comments on a PR.

### Platform features

- `AuditLog` — one row for every action, append-only (see §8).
- `FeatureFlag` / `FeatureFlagOverride` — per-org toggles with optional per-user overrides (see §9).
- `Digest` — a generated daily summary for one user; also acts as the in-app notification (see §10).
- `Session` — one row per login, used to validate and revoke refresh tokens (see §6).
- `OrgConnection` / `SharedResource` — cross-org partnerships and the specific items shared over them (see §11).

### Two habits that show up everywhere

1. **Denormalized `organizationId`.** A `Comment` belongs to a `Ticket`, which belongs to an org — so technically you could find the comment's org through a join. But I copied `organizationId` directly onto the comment too. Why? So the tenant guard can filter *any* table the same way without joining. It trades a tiny bit of redundancy for a simple, uniform security rule.

2. **Explicit indexes and delete behavior.** Every column that gets filtered a lot (`@@index([organizationId, status])`) has an index so queries stay fast. And `onDelete` is set on purpose everywhere — e.g. deleting an org cascades to its tickets, but the audit log uses `Restrict`/`SetNull` so history is never silently wiped.

---

## 5. The backend, layer by layer

The backend follows a **modular, layered** structure. Each feature (auth, tickets, PRs…) is a folder in `backend/src/modules/`, and inside each module the code is split into layers that each have one job:

```
a request comes in
      │
      ▼
routes.ts        →  which URL maps to which handler (wiring only)
      │
      ▼
middleware       →  authenticate?  authorized?  is the body valid?
      │
      ▼
controller.ts    →  read the request, call the service, shape the response
      │
      ▼
service.ts       →  the actual business rules and decisions
      │
      ▼
repository.ts    →  the database queries (Prisma)
      │
      ▼
  PostgreSQL
```

**Why so many layers?** Each layer is easy to reason about and test on its own:

- **Routes** contain *no logic* — just "POST /login → validate → controller.login". You can read the whole API surface of a module in one short file.
- **Controllers** are thin translators between HTTP and plain function calls. They don't decide anything.
- **Services** hold the real rules ("you can't approve your own PR", "only the author or an admin can delete this ticket"). This is where the interesting code lives.
- **Repositories** are the only place that knows about Prisma, so if the database changed you'd only touch these.

The app is assembled in two files kept deliberately separate:

- `app.ts` builds the Express app: security headers (`helmet`), CORS with credentials (so the refresh cookie is allowed), JSON parsing, the cookie parser, request logging, the audit middleware, then all the feature routes, then a 404 handler, then the central error handler *last*.
- `server.ts` just imports `app`, binds it to a port, and starts the background job scheduler.

Splitting them means tests can import `app` and hit routes **without** opening a network socket or starting the background timer.

### The routing switchboard

`backend/src/routes/index.ts` mounts every module under a URL prefix. Notice how the tenant is baked into the URL:

```
/api/auth/...                                  ← identity, no org yet
/api/organizations/...                         ← org management
/api/organizations/:orgId/tickets/...          ← tickets in ONE org
/api/organizations/:orgId/pull-requests/...    ← PRs in ONE org
/api/organizations/:orgId/audit-logs/...       ← that org's history
/api/organizations/:orgId/feature-flags/...
/api/me/digests/...                            ← my personal notifications
```

The `:orgId` in the path is what the RBAC middleware reads to answer "what's your role *here*?"

### Config that fails loudly

`backend/src/config/env.ts` validates every environment variable with Zod at startup. If `JWT_ACCESS_SECRET` is missing or too short, the server **refuses to boot** with a clear message, instead of crashing mysteriously later when the first user tries to log in. Nothing else in the code reads `process.env` directly — they all import the validated `env` object.

---

## 6. Authentication & sessions

Authentication answers "**who are you?**" This project uses a two-token pattern that's the industry standard for SPAs.

### Two tokens, two jobs

1. **Access token (JWT)** — short-lived (15 minutes). Sent on every request in the `Authorization: Bearer ...` header. It's signed, so the server can verify it without a database lookup. If it's stolen, it's only useful for 15 minutes.

2. **Refresh token** — long-lived (7 days). Stored in an **httpOnly cookie**, which means JavaScript on the page *cannot read it* — this protects it from XSS attacks. When the access token expires, the browser sends the refresh cookie to `/api/auth/refresh` and gets a fresh access token.

### The Session table makes tokens revocable

A plain JWT can't be "logged out" — it's valid until it expires. To fix that, every login creates a `Session` row storing a **hash** of the refresh token (never the token itself). Refreshing checks the token against this table. So:

- **Logout** = mark that session `revokedAt`.
- **Logout everywhere** = revoke *all* the user's sessions.
- The session row also holds `activeOrganizationId` — that's how the **org switcher** remembers which org you're currently looking at.

### On the frontend

`frontend/lib/api-client.ts` is a single `fetch` wrapper that every API call goes through. It:

- attaches the current access token,
- sends cookies (`credentials: "include"`) so the refresh cookie flows,
- unwraps the backend's `{ success, data }` response envelope,
- and **on a 401, transparently refreshes the token once and retries the request** — so the user never notices their token expired.

The auth routes are tiny (`register`, `login`, `refresh`, `logout`, `me`) because all the logic is in the service layer behind them.

---

## 7. Authorization (RBAC)

Authentication is "who are you"; **authorization** is "what are you allowed to do". This project uses **Role-Based Access Control (RBAC)**.

### Permissions, not roles, at the door

The naive approach is to write `if (role === "ADMIN")` all over the code. That's brittle — the day you want reviewers to also delete tickets, you're hunting through fifty files.

Instead, `backend/src/authz/permissions.ts` is the **single source of truth**. It defines granular permissions like `ticket:create`, `pr:merge`, `feature_flag:manage`, then grants each role a set of them:

```
VIEWER    → read things
DEVELOPER → VIEWER + create/update tickets, create/review/merge PRs
REVIEWER  → DEVELOPER + read the audit log
ADMIN     → REVIEWER + manage members, delete tickets, manage flags
OWNER     → ADMIN + delete the organization
```

Each role **inherits** the one below it and adds more, so the matrix reads like a staircase. Routes then ask for a *permission* (`requirePermission('ticket:delete')`), never a role. To change policy, you edit this one file — no route, controller, or service changes.

### Two levels of checks

The permission matrix is the **coarse gate** — "can this role, in general, delete tickets?" But some rules are **row-level** and a static matrix can't express them:

- "Only the ticket's *author* or an admin can delete *this* ticket."
- "Only a reviewer who is *assigned* to this PR can approve it."
- "You can't assign someone a role higher than your own."

Those finer rules live in the **service layer**, right next to the business logic. So authorization is layered: middleware does the broad check, services do the specific one.

The middleware chain for a protected route looks like:

```
authenticate  →  is this a valid, non-revoked session?
     ▼
rbac          →  does your role in :orgId hold the required permission?
     ▼
validate      →  is the request body shaped correctly (Zod)?
     ▼
controller    →  proceed
```

---

## 8. The audit trail

Regulated, security-conscious software needs to answer "who did what, when?" The `AuditLog` table does that, and its design is deliberately strict.

- **Append-only.** Rows are only ever *inserted*, never updated or deleted. There's no `updatedAt`. The plan is to enforce this at the database level too, by granting the app's DB user only `INSERT` and `SELECT` on this table — so even a bug can't rewrite history.
- **Self-contained.** Each row snapshots `actorEmail` (a copy of the email at the time) instead of only linking to the user. If that user is later deleted, the log still reads "alice@acme.com approved PR #12" — history survives. That's why the foreign key to the user is nullable with `SetNull`.
- **Structured.** Each row has a namespaced `action` (`"ticket.created"`, `"pr.approved"`), the `entityType` and `entityId` it touched, an optional `metadata` JSON blob (before/after values), and the request's IP.

### How rows get written

I didn't want every controller to remember to call "log this". Instead, `backend/src/middlewares/audit.middleware.ts` sets up a per-request **buffer**. Services push events into the buffer as they work, and the middleware **writes them all at once, but only if the request succeeded**. If the request errors out, nothing is logged — you never get a half-truth in the record.

The unified viewer in the frontend can filter this log by organization, user, date range, and action type — and each of those filters is backed by a matching composite index on the table, so it stays fast even with lots of history.

---

## 9. Feature flags

**Feature flags** let you turn features on or off without redeploying code. This project has two levels:

1. `FeatureFlag` — the **organization default** for a key like `ai_digest` or `attachments`. One row per (org, key).
2. `FeatureFlagOverride` — a **per-user** override that forces a value for one person, winning over the org default.

So evaluating a flag is: *"Does this user have an override? If yes, use it. Otherwise, use the org's default."* This is exactly how real flag systems (LaunchDarkly, Unleash) layer targeting on top of defaults, just simplified. It lets you, for example, enable a new feature for one beta tester before rolling it out to their whole company.

---

## 10. The background job: AI daily digest

Some work shouldn't happen while a user waits for a page to load. Generating everyone's daily summary is a perfect example — so it runs in the **background**.

### The pieces (kept separate on purpose)

- `jobs/scheduler.ts` — a lightweight timer that fires every `DIGEST_INTERVAL_MINUTES` (default: daily). It's started from `server.ts`, *not* `app.ts`, so importing the app in a test never kicks off background work.
- `jobs/digest.job.ts` — the job *body*. It has a simple in-memory guard so two runs can never overlap. It doesn't care *how* it was triggered.
- `modules/digests/digest.service.ts` + `digest.summarizer.ts` — the logic that looks at the last 24 hours (tickets assigned to you, PRs waiting on your review, etc.) and produces a short natural-language summary.

### Why this shape?

Because the trigger is decoupled from the work. Today it's an in-process timer. In production you'd swap `scheduler.ts` for a real cron or a queue like BullMQ (so ten server copies don't each run the job) — and because the job body lives elsewhere, that swap touches **one file**.

The "AI" summary is a **mock** — it assembles the sentence from real counts rather than calling a language model. The architecture is what matters: the same seam would let you drop in a real LLM call later without changing anything around it.

### The digest *is* the notification

Cleverly, a `Digest` row doubles as the in-app notification. It has a `readAt` field: `null` means unread. The **notification bell** in the UI just counts the user's digests where `readAt IS NULL`. Clicking one sets `readAt`, and the badge goes down. No separate notifications table needed.

---

## 11. Cross-organization collaboration

Sometimes two companies need to work together — e.g. a vendor and a client sharing one bug ticket. But you can't just drop the wall from §3. So sharing is **explicit and narrow**:

1. **Connect** — Org A sends Org B a connection request (`OrgConnection`, status PENDING). Org B accepts (ACCEPTED). Either side can REVOKE later. This is a self-referential many-to-many on `Organization` (requester ↔ addressee).
2. **Share one item** — over an accepted connection, someone shares *exactly one* ticket **or** one PR (`SharedResource`). Not "all my tickets" — one specific item.
3. **Guests get view/comment only** — the partner org can see and comment on the shared item, and *nothing else*. They can't edit it, and they can't see anything that wasn't explicitly shared.

This keeps the isolation guarantee intact: cross-org visibility only ever exists where there's a specific, revocable `SharedResource` row saying so. On the frontend this shows up as a "Shared with me" list and a per-ticket share control.

---

## 12. The frontend, layer by layer

The frontend is a **Next.js 16** app using the **App Router** and **React 19**.

### Routing by folders

In the App Router, folders under `app/` become URLs, and a `page.tsx` inside a folder is that page:

```
app/
├── login/page.tsx            →  /login
├── register/page.tsx         →  /register
├── onboarding/page.tsx       →  /onboarding      (create your first org)
├── invite/[token]/page.tsx   →  /invite/abc123   (accept an invitation)
└── (protected)/              ←  a route GROUP (parens = not in the URL)
    ├── layout.tsx            ←  the shared shell + the "are you logged in?" gate
    ├── dashboard/page.tsx    →  /dashboard
    ├── tickets/page.tsx      →  /tickets
    ├── pull-requests/page.tsx→  /pull-requests
    ├── feature-flags/page.tsx→  /feature-flags
    └── audit-logs/page.tsx   →  /audit-logs
```

The `(protected)` group has one `layout.tsx` that wraps every page inside it with the app shell (sidebar, org switcher, notification bell) and enforces that you're authenticated — so each individual page doesn't have to repeat that check.

### One folder per feature for API calls

`frontend/features/<domain>/api.ts` holds the typed functions that call the backend for that domain (`tickets`, `pull-requests`, `audit`, `digests`, `organizations`, `feature-flags`, `sharing`). Each function is a thin, typed wrapper over the shared `api-client`. Keeping them grouped by feature means everything about "tickets" is in one place.

### Data fetching with TanStack Query

Instead of manually juggling loading/error/refetch state, components use **TanStack Query** (`useQuery`, `useMutation`). It gives caching, automatic refetching, and loading/error flags for free. For example, after you create a ticket, the mutation *invalidates* the tickets query and the list refreshes itself.

### The shared plumbing in `lib/`

- `config.ts` — the backend base URL (`NEXT_PUBLIC_API_URL`, defaulting to the deployed Render backend).
- `api-client.ts` — the fetch wrapper with the token + auto-refresh logic (§6).
- `token-store.ts` — holds the in-memory access token and coordinates refresh.
- `query-client.ts` — configures TanStack Query.

### Styling: the "Console" design language

Styling is **Tailwind CSS 4** with a custom set of design tokens — a warm-neutral "Console" look (paper background, ink text, a teal accent, monospace labels) rather than the generic default. The layout uses the Geist font family. Reusable bits (badges, icons, the app shell, org switcher, notification bell) live in `components/`.

---

## 13. How a single request flows end to end

Let's trace **"a developer creates a ticket"** all the way through, since it touches almost every system.

```
1. USER clicks "Create ticket" in the browser.

2. FRONTEND: a TanStack Query mutation calls features/tickets/api.ts,
   which calls lib/api-client.ts.

3. api-client attaches the access token + cookies and does
   POST /api/organizations/org_acme/tickets  with the JSON body.

4. BACKEND app.ts: helmet, CORS, JSON parsing, and the audit buffer are set up.

5. Route matches /organizations/:orgId/tickets → the middleware chain runs:
      • authenticate  → valid session? yes, this is user "alice".
      • rbac          → does alice's role in org_acme hold ticket:create?
                        she's a DEVELOPER → yes.
      • validate      → does the body match the Zod schema? yes.

6. CONTROLLER reads orgId + body, calls ticketService.create(...).

7. SERVICE applies business rules (e.g. assignee must be a member of THIS org),
   then calls the repository, and pushes a "ticket.created" event into the
   request's audit buffer.

8. REPOSITORY runs the Prisma insert — the row is written WITH organizationId,
   so it belongs to org_acme forever.

9. On the way out, the audit middleware sees the request succeeded and writes
   the buffered "ticket.created" row into AuditLog.

10. CONTROLLER responds { success: true, data: theNewTicket }.

11. FRONTEND: api-client unwraps the envelope; TanStack Query invalidates the
    tickets list, which refetches, and the new ticket appears in the UI.
```

Every guarantee in the project showed up in that one flow: authentication, RBAC, validation, tenancy, business rules, and auditing.

---

## 14. How I built it (step by step)

Here's the order I actually built things in, because the order matters — each step depends on the one before.

**Step 1 — Design the data model first.**
Before any code, I wrote `schema.prisma`. Getting the tables and relationships right early meant the rest of the app had a solid foundation. I thought hard about the tenant column, the Membership join, and the append-only audit log here.

**Step 2 — Set up the backend skeleton.**
Express app + `server.ts`, the validated `env` config, Prisma client, and the security middleware (helmet, CORS, cookie-parser). Added a `/health` route to confirm the server and database were talking.

**Step 3 — Migrations and seeding.**
`prisma migrate dev` turned the schema into real tables. `seed.ts` inserts the five roles, which must exist before anyone can create an org (memberships reference roles by foreign key). The seed is *idempotent* (uses `upsert`), so re-running it is safe.

**Step 4 — Authentication.**
Register/login with bcrypt password hashing, JWT access tokens, refresh cookies, and the Session table. This unblocked everything else, because every other route needs a logged-in user.

**Step 5 — Organizations, memberships, and RBAC.**
Creating an org makes you its OWNER. Then I built the `permissions.ts` matrix and the `rbac` middleware so routes could be protected by permission.

**Step 6 — The two dashboards.**
With the platform in place, the feature modules (tickets, comments, attachments, then pull requests, reviews, versions) were mostly "more of the same" following the routes → controller → service → repository pattern.

**Step 7 — The cross-cutting platform features.**
The audit middleware, feature flags, cross-org sharing, and the background digest job. These weave through the existing features rather than being standalone screens.

**Step 8 — The frontend.**
Next.js App Router, the shared `api-client` with auto-refresh, the `(protected)` layout gate, then one page per feature backed by TanStack Query, and finally the "Console" styling pass.

**Step 9 — Deploy.**
Backend + PostgreSQL to Render, cross-origin cookies configured (`SameSite=None`), and the frontend pointed at the deployed API by default.

Throughout, the guiding principle was: **decide each rule in exactly one place.** Tenancy lives in the schema + query layer, policy lives in `permissions.ts`, business rules live in services, and logging lives in one middleware. That's what keeps a project this size understandable.

---

## 15. Deployment

**Live URLs**

| Part | Host | URL |
|------|------|-----|
| Frontend | Vercel | <https://workspace-core-seven.vercel.app> |
| Backend API | Render | <https://workspace-core-wzrj.onrender.com/api> |

- **Frontend** is deployed on **Vercel** (the native host for Next.js) — push to the repo and Vercel builds and serves it.
- **Backend + database** run on **Render**. The build compiles TypeScript (`tsc`) and runs `node dist/server.js`; `prisma generate` runs on install via a `postinstall` hook.
- On Render's free tier the backend **sleeps when idle**, so the first request after a quiet period can take ~30–60s to wake the service.
- Because the frontend and backend are on **different origins**, the refresh cookie is sent with `SameSite=None; Secure` so the browser allows it cross-site, and CORS is configured with `credentials: true`.
- The **frontend** defaults its API base URL to the deployed Render backend (`frontend/lib/config.ts`), so a fresh build works out of the box. Setting `NEXT_PUBLIC_API_URL` overrides it for local development.
- Environment variables (`DATABASE_URL`, `JWT_ACCESS_SECRET`, digest settings…) are validated at boot, so a misconfigured deploy fails fast with a clear error rather than serving broken requests.

---

## 16. What I learned

- **Design the schema before the code.** Almost every good decision in this project traces back to getting the tables right on day one.
- **Put each rule in one place.** Tenancy, permissions, validation, and auditing each have a single home. When requirements change, you edit one file, not fifty.
- **Layers pay off.** Splitting routes / controllers / services / repositories felt like extra typing at first, but it made the code easy to follow and change.
- **Security is structural, not sprinkled on.** Non-guessable IDs, a tenant column on every row, hashed passwords and refresh tokens, an append-only log, permission checks at the door *and* in the services — safety comes from the shape of the system, not from remembering to add a check.
- **Decouple the trigger from the work.** The background job taught me to separate *when* something runs from *what* it does, so either can change independently.

---

*For setup and commands, see the [README](README.md). The best next step is to open `backend/prisma/schema.prisma` — the comments there explain the reasoning behind every table.*
