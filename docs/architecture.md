# System Architecture

This document describes how **Workspace Core** is put together: the major services, the two dashboards, the shared identity/organization layer underneath them, and how a request flows through the system.

> Diagrams below use [Mermaid](https://mermaid.js.org/), which GitHub renders automatically.

---

## 1. High-level overview

Workspace Core is a **single backend API** serving a **single frontend app**, backed by **one PostgreSQL database**. The backend is internally organized into three logical concerns:

- **Identity / Org service** — users, organizations, memberships, roles, sessions, invitations. The shared foundation both dashboards sit on.
- **Dashboard 1 — Support Hub** — tickets, comments, attachments.
- **Dashboard 2 — Review & Audit Console** — pull requests, reviews, versions, feature flags, audit log.

Cross-cutting platform features (RBAC, audit trail, cross-org sharing, the background digest job) weave through all three.

```mermaid
flowchart TB
    subgraph Client["🖥️  Frontend — Next.js 16 + React 19"]
        UI["App Router pages<br/>(protected) shell • org switcher • bell"]
        FEAT["features/*/api.ts<br/>typed API calls"]
        APIC["lib/api-client.ts<br/>token + auto-refresh + { success, data } unwrap"]
        UI --> FEAT --> APIC
    end

    APIC -- "HTTPS / JSON<br/>Bearer token + refresh cookie" --> GW

    subgraph Server["⚙️  Backend — Express 5 (Node.js / TypeScript)"]
        GW["app.ts<br/>helmet • CORS(credentials) • json • cookies • audit buffer"]
        MW["Middleware chain<br/>authenticate → rbac → validate"]
        GW --> MW

        subgraph IDENT["🔑 Identity / Org service"]
            AUTH["auth"]
            ORG["organizations<br/>memberships • invitations"]
        end

        subgraph D1["🎫 Dashboard 1 — Support Hub"]
            TIC["tickets"]
            COM["comments"]
            ATT["attachments"]
        end

        subgraph D2["🔀 Dashboard 2 — Review & Audit Console"]
            PR["pull-requests<br/>reviews • versions"]
            FLAG["feature-flags"]
            AUD["audit-logs"]
        end

        SHARE["🤝 sharing<br/>cross-org connections + shares"]
        MW --> IDENT
        MW --> D1
        MW --> D2
        MW --> SHARE
    end

    subgraph Jobs["⏱️ Background jobs"]
        SCHED["scheduler.ts (timer)"] --> DIG["digest.job → digest.service<br/>writes daily digests"]
    end

    IDENT -- Prisma --> DB[("🗄️ PostgreSQL")]
    D1 -- Prisma --> DB
    D2 -- Prisma --> DB
    SHARE -- Prisma --> DB
    DIG -- Prisma --> DB
```

---

## 2. The three services in detail

### Identity / Org service (the foundation)

Everything else depends on this layer. It owns **who you are** and **which org you're acting in**.

```mermaid
erDiagram
    User ||--o{ Membership : has
    Organization ||--o{ Membership : has
    Role ||--o{ Membership : grants
    Organization ||--o{ Invitation : issues
    User ||--o{ Session : "logs in via"
    Organization ||--o{ Session : "active context"

    User {
        string id PK
        string email UK
        string password "bcrypt hash"
        bool isPlatformAdmin
    }
    Organization {
        string id PK
        string slug UK
    }
    Membership {
        string userId FK
        string organizationId FK
        string roleId FK
    }
    Role {
        string name "OWNER…VIEWER"
    }
    Session {
        string refreshTokenHash UK
        string activeOrganizationId FK
        datetime revokedAt "null = active"
    }
```

**Responsibilities**
- Register / login / logout / refresh / "who am I" (`/api/auth/*`).
- Create organizations; the creator becomes `OWNER`.
- Manage members and invitations (`/api/organizations/*`).
- Issue short-lived JWT access tokens + long-lived refresh cookies.
- Track sessions so tokens are **revocable** (logout, logout-everywhere) and remember the **active org** for the org switcher.

**Why it's shared:** a `User` exists once globally and joins many orgs through `Membership`, so the same person can be an OWNER in one company and a VIEWER in another — and both dashboards see the same identity.

### Dashboard 1 — Support Hub

```mermaid
erDiagram
    Organization ||--o{ Ticket : owns
    Ticket ||--o{ Comment : has
    Ticket ||--o{ Attachment : has
    User ||--o{ Ticket : "authors / is assigned"

    Ticket {
        string organizationId FK "tenant key"
        string status "TODO…DONE"
        string priority "LOW…URGENT"
        string[] labels
    }
    Comment { string ticketId FK }
    Attachment { string storageKey "object storage" }
```

Routes are mounted under `/api/organizations/:orgId/tickets`. Every row carries `organizationId` (the tenant key), so one org never sees another's tickets.

### Dashboard 2 — Review & Audit Console

```mermaid
erDiagram
    Organization ||--o{ PullRequest : owns
    PullRequest ||--o{ PrReview : "collects decisions"
    PullRequest ||--o{ PrVersion : "snapshots edits"
    PullRequest ||--o{ PrComment : has
    Organization ||--o{ FeatureFlag : configures
    Organization ||--o{ AuditLog : records

    PullRequest {
        string status "DRAFT…MERGED"
        int requiredApprovals "needs N approvals"
        int currentVersion
    }
    PrReview { string state "PENDING…REJECTED" }
    PrVersion { int versionNumber "immutable snapshot" }
    FeatureFlag { string key "org default" }
    AuditLog { string action "append-only" }
```

Routes live under `/api/organizations/:orgId/pull-requests`, `.../feature-flags`, and `.../audit-logs`. The "requires N approvals" rule is implemented by counting `PrReview` rows whose `state = APPROVED`.

---

## 3. Backend layering (inside every module)

Each feature module is split into layers with one job each. A request falls straight down:

```mermaid
flowchart LR
    R["routes.ts<br/>URL → handler wiring"] --> MW["middleware<br/>auth • rbac • validate"]
    MW --> C["controller.ts<br/>HTTP ⇄ function call"]
    C --> S["service.ts<br/>business rules"]
    S --> Repo["repository.ts<br/>Prisma queries"]
    Repo --> DB[("PostgreSQL")]
```

- **Routes** contain no logic — just wiring.
- **Controllers** translate between HTTP and plain calls; they decide nothing.
- **Services** hold the real rules ("can't approve your own PR", "assignee must be a member of this org").
- **Repositories** are the only place that knows about Prisma.

---

## 4. Request lifecycle (create a ticket)

```mermaid
sequenceDiagram
    participant U as Browser
    participant AC as api-client
    participant GW as Express app
    participant MW as auth → rbac → validate
    participant SVC as ticket.service
    participant DB as PostgreSQL
    participant AUD as audit middleware

    U->>AC: create ticket
    AC->>GW: POST /api/organizations/org_acme/tickets<br/>Bearer token + cookie
    GW->>MW: run middleware chain
    MW->>MW: valid session? role has ticket:create? body valid?
    MW->>SVC: controller → service.create()
    SVC->>DB: insert ticket WITH organizationId
    SVC-->>AUD: buffer "ticket.created" event
    Note over AUD: on success only, write AuditLog row
    GW-->>AC: { success: true, data: ticket }
    AC-->>U: TanStack Query refetches list → UI updates
```

Every guarantee shows up in this one flow: **authentication, RBAC, validation, tenancy, business rules, and auditing**.

---

## 5. Cross-cutting concerns

| Concern | Where it lives | One-line summary |
|---------|----------------|------------------|
| **Multi-tenancy** | `organizationId` on every owned row + query-layer filter | One org can never read another's data. |
| **RBAC** | `authz/permissions.ts` + `rbac` middleware | Roles map to permissions in one file; routes ask for a permission. |
| **Audit trail** | `audit.middleware.ts` + `AuditLog` (append-only) | Every successful write logs one immutable row. |
| **Sessions** | `Session` table | Refresh tokens are hashed and revocable. |
| **Feature flags** | `FeatureFlag` + `FeatureFlagOverride` | Org default, optionally overridden per user. |
| **Background digest** | `jobs/scheduler.ts` + `digest.service` | A timer writes each user a daily summary = the notification bell. |
| **Cross-org sharing** | `OrgConnection` + `SharedResource` | Two orgs connect, then share one ticket/PR; guests get view/comment only. |

---

## 6. Technology summary

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16, React 19, TanStack Query, Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript |
| ORM / DB | Prisma 6, PostgreSQL |
| Auth | JWT (access) + httpOnly refresh cookie, bcrypt |
| Validation | Zod |
| Hosting | Vercel (frontend) + Render (backend + Postgres) |

**Live URLs:** frontend <https://workspace-core-seven.vercel.app> · backend API <https://workspace-core-wzrj.onrender.com/api>

For a narrative walk-through of *why* each choice was made, see [../DOCUMENTATION.md](../DOCUMENTATION.md).
