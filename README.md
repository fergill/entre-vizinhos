# Entre Vizinhos

A Brazilian Portuguese web application for condominium residents and property managers. Residents can report maintenance problems, follow their resolution, find recommended professionals and download their own invoices. Managers can publish notices, track service contracts and respond to requests.

![Entre Vizinhos dashboard with synthetic records](docs/dashboard.png)

## Run locally

Use Node.js 24 and npm. No cloud account is required for local development.

```sh
npm ci
npm run dev
```

Open [localhost on port 8787](http://127.0.0.1:8787). The terminal prints temporary codes for one administrator and two residents. Use separate browser profiles to compare permissions. Restarting the process resets the local data.

For a read-only tour of the invoice examples alongside the interactive portal simulation, run `npm run demo` and open the URL printed by Vite. The static demo uses fictional records and has no access to the private API.

## Architecture

A React and TypeScript frontend calls a single HTTP gateway. Three Cloudflare Workers communicate through private service bindings. Each service owns a separate D1 database. Miniflare runs this topology locally.

```mermaid
flowchart TD
  UI["React · Vite"] --> GW["API gateway"]
  GW --> Auth["Identity and invoices"]
  GW --> Directory["Directory and reviews"]
  GW --> Condo["Condominium operations"]
  Auth --> A[("Identity D1")]
  Directory --> B[("Directory D1")]
  Condo --> C[("Operations D1 · FTS5")]
  Condo --> Files["KV · shared documents"]
```

- **Access control.** The gateway resolves the session for protected requests. Only Identity receives the session cookie. Maintenance permissions do not extend to other residents’ invoices.
- **Concurrency.** Ticket updates carry a revision number. A stale update returns HTTP 409. A unique constraint prevents concurrent uploads from creating duplicate monthly invoices.
- **Failure isolation.** With `npm run dev -- --offline=catalog`, the directory returns HTTP 503 while maintenance requests remain available. When Identity is unavailable, protected requests fail closed.
- **Design choices.** The [invoice use cases](src/billing/application/invoices.ts) depend on a storage interface. A [D1 adapter](src/billing/adapters/d1.ts) implements it. The [single-Worker MVC implementation](src/index.ts) remains as a baseline for contract regression tests.

[Architecture decisions in Portuguese](docs/architecture.md) · [Regression scenarios](tests/regression/portal.test.mjs) · [CI workflow](.github/workflows/ci.yml)

## Verification

```sh
npx playwright install chromium
npm run ci
```

| Command | Coverage |
| --- | --- |
| `npm run test:unit` | Domain policies, time calculations and validation |
| `npm run test:integration` | Authentication, persistence, search, privacy and service failures |
| `npm run test:functional` | Browser workflows and responsive demo checks in Chromium |
| `npm run test:regression` | Shared MVC and microservice contracts, dependency boundaries |
| `npm run cloud:check` | Local Wrangler dry run for all four Workers |

GitHub Actions runs the suites on pushes and pull requests. The workflow does not deploy to a cloud account.

## Deployment boundaries

This repository ships with synthetic fixtures, placeholder resource identifiers and an empty verification key. Signed owner provisioning is disabled by default. Local document search uses SQLite FTS5. Generative AI requires a separate binding and is disabled in the default configuration.

Keep credentials, personal records, production exports and cloud resource mappings outside version control. The local environment is ephemeral. Before handling real documents, configure private service bindings, persistent resources, retention, recovery and access controls for the deployment.
