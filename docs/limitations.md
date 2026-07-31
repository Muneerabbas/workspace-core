# Known Limitations & Future Improvements

This is a learning project built to demonstrate the *architecture* of a real multi-tenant SaaS. Several parts are intentionally simplified. This document is honest about what those are and how I'd take each one to production — being clear about the gaps is part of understanding the design.

---

## Known limitations

### Authentication & security
- **No email verification or password reset.** Registration trusts the email as-is; there's no "verify your address" or "forgot password" flow.
- **No rate limiting / brute-force protection.** Login and register endpoints will happily accept unlimited attempts. A real deployment needs throttling and lockouts.
- **Append-only audit log isn't yet enforced at the database level.** The app *treats* `AuditLog` as insert-only, and the schema is designed for it, but the Postgres `GRANT`s that would physically block `UPDATE`/`DELETE` on that table are documented, not applied.
- **The `SharedResource` "exactly one of ticket/PR" rule** is enforced in application code; the matching database `CHECK` constraint is planned but not in place.
- **No CSRF token** on the refresh endpoint. It relies on `SameSite` cookie behavior plus CORS rather than an explicit anti-CSRF token.

### Features that are mocked or simplified
- **The "AI" daily digest is a mock.** `digest.summarizer.ts` builds the summary sentence from real counts — it does **not** call a language model. The seam to drop in a real LLM exists, but isn't wired.
- **Attachments store metadata only.** The `Attachment` table records file name, type, size, and a `storageKey`, but there's no actual upload-to-S3/object-storage pipeline yet — the bytes aren't stored.
- **PR diffs are stored, not computed.** `PrVersion.diff` is a text field; there's no real diff engine generating it from the previous version.
- **Invitations aren't emailed.** An `Invitation` row with a token is created, but no email is actually sent — you'd copy the invite link manually.

### Operational / scaling
- **The background scheduler is in-process and single-instance.** It's a `setInterval` started inside the server. If you run several backend copies, each one would run the digest job, producing duplicates. Production needs a real scheduler or a distributed lock.
- **No automated tests yet.** The code is *structured* to be testable (app/server split, thin controllers, isolated services), but the test suite itself isn't written.
- **No pagination on list endpoints.** Tickets, PRs, and audit logs return full result sets. Fine for a demo, not for an org with 10,000 tickets.
- **No caching layer.** Every read hits Postgres directly.
- **No observability.** Beyond request logging (`morgan`), there are no metrics, structured logs, or error tracking (e.g. Sentry).

### Frontend
- **Limited optimistic UI.** Most actions wait for the server round-trip before updating, rather than updating instantly and reconciling.
- **Basic error surfacing.** Errors are shown, but not with the retry/toast polish a production app would have.
- **No real-time updates.** The UI refetches via TanStack Query; there are no WebSockets/SSE, so two users don't see each other's changes live.

---

## Future improvements (roadmap)

Roughly in the order I'd tackle them:

### Near term — harden what exists
1. **Enforce the audit log at the DB level** — apply the restricted-role `GRANT`s so `AuditLog` is physically insert-only, and add the `SharedResource` `CHECK` constraint.
2. **Add rate limiting** (e.g. `express-rate-limit`) on auth endpoints, plus account lockout.
3. **Write the test suite** — unit tests for services (the business rules), plus integration tests that import `app` and exercise routes end to end. The codebase was structured for exactly this.
4. **Email verification + password reset**, and actually **send invitation emails** (e.g. via Resend/SES).
5. **Pagination + filtering** on all list endpoints, with cursor-based paging for the audit log.

### Medium term — make it real
6. **Real file uploads** — presigned S3/Supabase Storage URLs, size/type enforcement, virus scanning, and a viewer.
7. **Real PR diffs** — compute and store diffs between versions server-side.
8. **Swap the mock digest for a real LLM** — call an actual model in `digest.summarizer.ts`; the surrounding job code wouldn't change.
9. **Move the scheduler out of process** — node-cron with a distributed lock, or an external cron/queue (BullMQ) hitting a job endpoint, so it's safe across multiple replicas.
10. **Real-time updates** — WebSockets or Server-Sent Events so ticket/PR changes appear live.

### Longer term — scale & polish
11. **Observability** — structured logging, metrics (Prometheus/Grafana), and error tracking (Sentry).
12. **Caching** — Redis for hot reads and for the flag-evaluation path.
13. **Full-text search** across tickets and PRs.
14. **Notifications beyond the bell** — email/Slack digests, mentions.
15. **Harden multi-tenancy further** — consider Postgres Row-Level Security (RLS) as a second line of defense behind the application-level tenant filter.
16. **CI/CD** — automated lint, test, migrate, and deploy pipeline.

---

## A note on scope

None of these gaps are accidental architecture flaws — the system was deliberately built so each one is a **localized, additive change**:

- Real files → touch the attachment repository, nothing else.
- Real AI → touch one summarizer file.
- A distributed scheduler → touch one file (`scheduler.ts`).
- DB-enforced audit rules → a migration, not a code rewrite.

That's the point of the layering and the "one rule, one place" principle described in [../DOCUMENTATION.md](../DOCUMENTATION.md): the project is a solid skeleton that each production concern can be bolted onto without disturbing the rest.
