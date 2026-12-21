# Abeo Support

A self-hosted help desk for Abeo: email ticketing, SLAs, automations, a customer
portal with knowledge base, and reports. It is built in steps; this repository
currently contains **step 1, the foundations**.

| Step | Scope | Status |
| --- | --- | --- |
| 1. Foundations | Sign-in, agents, groups, roles, branding, audit log, integrations layer, Docker, CI | ✅ This release |
| 2. Ticketing core | Tickets, statuses, types, priorities, custom fields, notes, replies, list views, search | Next |
| 3. Email channel | support@abeogroup.co.uk in and out, threading, notifications | |
| 4. SLAs and automations | SLA policy and escalation, rules, canned responses, scenarios | |
| 5. Customer portal and knowledge base | Portal sign-in, ticket forms, my tickets, articles | |
| 6. Time tracking and reports | Time entries, dashboards, SLA and agent reports, CSV export | |
| 7. Move-over tools | One-off import of contacts, companies and articles (no past tickets) | |

## What's in step 1

- **First-run setup** at `/setup` creates the first *account owner*. It only works
  while there are no agents; set `SETUP_TOKEN` to require a code as well.
- **Sign-in** with email and password. Sessions are server-side (only a hash of the
  cookie token is stored), last 14 days while in use, and end when an agent is
  deactivated or changes their password. Repeated failed sign-ins are slowed down.
- **Agents**: add, edit, deactivate, reset password, choose role, groups and
  ticket access (all tickets, their groups' tickets, or only their own).
- **Groups** with members (e.g. General Support, Development, Sales).
- **Roles**: six built-in roles (Account owner, Administrator, Team lead, Agent,
  Collaborator, Report viewer) plus custom roles built from permissions. Only an
  account owner can create or change other owners, and there is always at least one.
- **Branding**: helpdesk name, portal title, support email, main and accent colours, logo.
- **Audit log** of sign-ins and every admin change.
- **Integrations layer**: the app publishes events (e.g. `agent.created`) to a Redis
  queue; the worker delivers them to enabled integrations with retries. A signed
  **webhook** integration is included. New connectors (a CRM, Trello, …) are one file
  in `src/lib/integrations/` plus a line in `registry.ts`.
- **My profile**: name, job title, time zone, email signature, password.

## Running it on a server (Docker)

**For production use [`deploy/`](deploy) and the step-by-step guide
[docs/hosting-webhostuk.md](docs/hosting-webhostuk.md)** (HTTPS, nightly backups,
restore and updates). The quick start below runs the app on plain HTTP port 3000.

Everything runs from one image published by CI to
`ghcr.io/qboxdevs/support-desk`. On any server with Docker:

```sh
# 1. Get docker-compose.yml from this repository, then create .env next to it:
cat > .env <<'ENV'
POSTGRES_PASSWORD=change-me-to-a-long-random-string
APP_URL=https://support.example.com
SETUP_TOKEN=another-long-random-string
ENV

# 2. Start the app, worker, PostgreSQL and Redis
docker compose up -d

# 3. Visit APP_URL/setup, enter the SETUP_TOKEN and create the first owner.
```

Put a reverse proxy with HTTPS (Caddy, nginx, Traefik or a cloud load balancer) in
front of port 3000. Database and Redis data live in Docker volumes (`db-data`,
`redis-data`); back up `db-data`. Upgrading is `docker compose pull && docker compose up -d`;
migrations run automatically when the web container starts.

| Variable | Purpose |
| --- | --- |
| `POSTGRES_PASSWORD` | Password for the bundled PostgreSQL (required). |
| `APP_URL` | Public address. Use `https://` in production so cookies are marked Secure. |
| `SETUP_TOKEN` | Optional code required by the first-run setup page. |
| `WEB_PORT` | Host port for the web app (default 3000). |
| `ABEO_IMAGE` | Image to run (default `ghcr.io/qboxdevs/support-desk:latest`). |

To use a managed database or Redis instead, point `DATABASE_URL` / `REDIS_URL`
at them in `docker-compose.yml` and remove the `db` / `redis` services.

To create the first owner without the web page:
`docker compose run --rm -e OWNER_NAME=... -e OWNER_EMAIL=... -e OWNER_PASSWORD=... web create-owner`

## Development

Requirements: Node.js 22, PostgreSQL 16+, Redis 7+.

```sh
npm install
cp .env.example .env          # adjust DATABASE_URL / REDIS_URL
npm run db:migrate
npm run dev                   # web app on http://localhost:3000
npm run worker                # background worker, in another terminal
```

| Command | What it does |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm test` | Unit and database tests (Vitest; uses `TEST_DATABASE_URL`, default `abeo_test`) |
| `npm run build && npm run test:e2e` | Browser tests (Playwright) against a production build (uses `E2E_DATABASE_URL`, default `abeo_e2e`) |
| `npm run build:worker` | Bundles the worker and CLI scripts into `dist/` |

### Layout

```
src/app/              Next.js pages and server actions
  (app)/              signed-in area: dashboard, profile, admin/*
  login/, setup/      sign-in and first-run setup
  api/health          health check used by Docker and CI
src/lib/db/           Kysely database client, migrations, default data
src/lib/services/     business rules (agents, groups, roles, branding, audit, integrations)
src/lib/integrations/ integration providers (webhook) and the registry
src/lib/permissions.ts  permission keys and built-in roles
worker/               BullMQ worker (event delivery, housekeeping; later email, SLAs, rules)
e2e/, tests/          Playwright and Vitest tests
```

Database changes go in a new file under `src/lib/db/migrations/` and are listed in
`src/lib/db/migrate.ts`; never edit a migration that has shipped.

### CI

GitHub Actions (`.github/workflows/ci.yml`) runs lint, type check, unit and
database tests, browser tests, builds the Docker image and starts the full
Compose stack as a smoke test. Pushes to `main` publish the image to GHCR as
`latest` and the short commit SHA.
