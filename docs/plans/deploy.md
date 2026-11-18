# Deploy skeleton plan

**Status:** completed on 2026-11-18. Azure MySQL, Render API, and Vercel
frontend are live; health, Swagger, auth, TLS, and CORS were smoke-tested.

**Goal:** a public HTTPS API connected to managed MySQL, with a public frontend
that can call it. Optimize for the fewest accounts, commands, and moving parts,
not production-grade operations.

## Live resources

- Frontend: https://uitivity.vercel.app
- API: https://uitivity.onrender.com/api/v1
- Swagger: https://uitivity.onrender.com/api/docs/
- Database: Azure Database for MySQL Flexible Server, Malaysia West

## 1. Architecture

```text
Browser -> Vercel static React app over HTTPS -> Render API over HTTPS with Bearer JWT
Render API -> managed MySQL over TLS
Operator laptop -> Prisma migrate deploy -> managed MySQL
GitHub main -> automatic deploy on Render and Vercel
Vercel and Render terminate managed TLS certificates for public traffic
```

## 2. Provider choices

Checked against public provider documentation on 2026-11-18.

| Component | Choice | Why | Free conditions / caveat |
|---|---|---|---|
| MySQL | **Azure Database for MySQL Flexible Server** | The owner has an Azure for Students subscription. It provides real MySQL 8.4, managed backups, public TLS, and no credit card. | **Provisioned and Ready:** Burstable `Standard_B1ms`, 32 GiB storage, auto-grow disabled, HA disabled, 7-day backup, Malaysia West, MySQL 8.4.11. Azure for Students includes **750 hours/month + 32 GiB storage + 32 GiB backup for 12 months**, plus $100 credit. Keep one server and do not enable HA or read replicas. |
| API | Render Web Service (Free) | Deploys a Node service directly from GitHub, supplies HTTPS, supports rollback, and has a Singapore region. | **Verified:** 0.1 CPU / 512 MB RAM, 750 instance hours per workspace per month, spins down after 15 minutes idle, and needs about one minute to wake. Render can restart free services at any time. Card requirement is not stated in the free-tier docs. |
| API fallback | Railway | Useful if Render cannot build or wake reliably. | **Verified:** new accounts get a one-time $5 credit for 30 days, then $1 free credit per month. That is not a dependable ongoing free tier. Singapore region exists. Treat Railway as a paid Hobby fallback rather than the default. |
| Frontend | Vercel Hobby | Static Vite build, automatic HTTPS, GitHub deploy, and instant rollback. | **Verified:** Hobby is free for personal, non-commercial projects with monthly usage caps. This course project fits that use. |

**Region:** Azure MySQL is in Malaysia West. Render and Railway Singapore are
verified. Azure for Students subscriptions can restrict allowed regions; the
current database was accepted by the portal in Malaysia West.

**Demo warm-up:** request `GET /api/v1/health` about two minutes before the
demo. The first request may spend about a minute waking Render. Do not add a
keep-alive service just for this project.

## 3. Backend changes needed

| Change | Reason |
|---|---|
| Keep `PORT` from `env.ts`; no code change | `server.ts` already listens on `env.PORT`, and Render injects its own port. |
| Add validated `CORS_ORIGIN` and `DATABASE_SSL_CA` environment values in `config/env.ts` | Production must fail fast when the allowed frontend origin or database trust material is missing. |
| Add a small exact-origin CORS middleware in `app.ts` | The Vercel origin differs from the Render API origin. Allow only `CORS_ORIGIN`, `Authorization`, and `Content-Type`, and answer preflight `OPTIONS`; do not use `*`. No new package is required. |
| Pass TLS options to `PrismaMariaDb` in `config/prisma.ts` | The current adapter strips `DATABASE_URL` query parameters and opens no TLS configuration, so use `ssl: { ca, rejectUnauthorized: true }`; never disable certificate verification. |
| Use `npm ci --include=dev && npm run prisma:generate && npm run build`, then `node backend/dist/src/server.js` | `NODE_ENV=production` makes plain `npm ci` omit build tools (`prisma`, TypeScript); Render also needs a freshly generated Prisma client. |
| Do **not** add a Dockerfile for Render | Render builds the repository directly with Node. A Dockerfile adds an image layer without removing any required step. Revisit only if the selected host cannot run `npm ci` and `npm run build` directly. |
| Keep the current health response behavior | It is a liveness check; smoke tests must inspect `db: "up"` rather than only the HTTP status. |

## 4. Environment variables

Never commit values. Put backend values in the Render dashboard and frontend
values in the Vercel dashboard.

| Name | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Render build/runtime and local migration shell | Managed MySQL connection URI, including its TLS parameters. |
| `DATABASE_SSL_CA` | Render runtime and local app shell | Combined Azure root CA bundle as PEM contents or a path to the PEM file. Azure currently uses DigiCert Global Root G2 and Microsoft RSA Root CA 2017. |
| `JWT_SECRET` | Render runtime | 64 hex characters from `openssl rand -hex 32`; never reuse the development value. |
| `CORS_ORIGIN` | Render runtime | Exact Vercel production origin, for example `https://project.vercel.app`; no wildcard and no trailing slash. |
| `NODE_ENV` | Render runtime | Set to `production`. |
| `PORT` | Render runtime | Injected by Render; local fallback remains 3000. |
| `VITE_API_BASE_URL` | Vercel production build | Public API base, for example `https://service.onrender.com/api/v1`. This is public, not a secret. |

## 5. Applying migrations

Options considered:

- **Run once from the owner's laptop.** `DATABASE_URL=... npm run db:deploy`.
  Pros: easy to see errors and verify the first TLS connection. Cons: manual,
  easy to forget on later schema changes.
- **Render pre-deploy command.** `npm run db:deploy` before each deploy.
  Pros: repeatable and automatic. Cons: Prisma CLI needs its own working TLS
  configuration, and a migration failure blocks the deploy.

**Recommendation:** run migrations manually from the owner's laptop for this
short delivery. The schema is already frozen, so this is a small number of
one-time operations. Before migrating, test the Azure FQDN, credentials, firewall
rule, and CA locally; if Prisma CLI cannot verify TLS, stop and fix that rather
than weakening the check. Do not use `migrate dev` or reset commands against the
cloud database.

## 6. Frontend deployment

- Set `VITE_API_BASE_URL` in Vercel's Production environment; rebuild after
  changing it because Vite inlines the value at build time.
- Import the repository into Vercel. Use the repository root, install command
  `npm ci`, build command `npm --prefix frontend run build`, and output directory
  `frontend/dist`. This preserves the existing npm workspace and root lockfile.
- Vercel supplies HTTPS. Add the final production origin to the API's
  `CORS_ORIGIN`, then redeploy/restart the API.
- If the minimal frontend uses React Router, add a Vercel rewrite of unknown
  paths to `/index.html`. Without SPA fallback, refreshing `/events/123` returns
  404 even though client-side navigation works.

## 7. Smoke tests after deploy

```bash
API="https://YOUR-API.onrender.com"
WEB="https://YOUR-FRONTEND.vercel.app"

curl -i "$API/api/v1/health"
# Expect 200 and data.db == "up".

curl -i "$API/api/docs/"
# Expect 200 and Swagger UI HTML.

EMAIL="demo.$(date +%s)@uit.edu.vn"
SID=$(date +%d%H%M%S)  # exactly eight digits
curl -i -X POST "$API/api/v1/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Deploy Smoke\",\"email\":\"$EMAIL\",\"password\":\"Secret123!\",\"phone\":\"0901234567\",\"studentId\":\"$SID\"}"
# Expect 201, a safe user, and accessToken.

curl -i -X POST "$API/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"Secret123!\"}"
# Expect 200 and a usable accessToken.

curl -i -X OPTIONS "$API/api/v1/auth/me" \
  -H "Origin: $WEB" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization"
# Expect 204 and Access-Control-Allow-Origin exactly equal to $WEB.

curl -I "$WEB"
# Expect 200 and HTTPS.
```

Open the deployed frontend, load the health screen, and confirm the browser
network panel has no CORS error. Direct `curl` validates headers, not the
browser's CORS enforcement.

## 8. Recovery

- **Bad API deploy:** use Render's rollback to one of the two previous deploys.
- **Bad frontend deploy:** use Vercel's instant rollback to the prior deployment.
- **Bad database change:** restore the pre-demo dump; do not run `migrate reset`.
- Make one `mysqldump` before the demo, for example:

```bash
mysqldump --single-transaction --no-tablespaces \
  --ssl-mode=VERIFY_IDENTITY --ssl-ca=./ca.pem \
  -h DB_HOST -P DB_PORT -u DB_USER -p DB_NAME > uitivity-demo.sql
```

Keep the dump outside Git, verify it is non-empty, and store it somewhere the
owner can find before the demo. Never put database credentials in the dump
command history or repository.

## 9. Manual checklist for the owner

1. **Azure MySQL is created.** Result: service is Ready, `Standard_B1ms`,
   32 GiB storage, HA disabled, public access enabled, database `uitivity`
   exists, and the CA bundle is saved outside Git.
2. **Add the current home IPv4 to the Azure firewall.** Result:
   `mysql` connects with `--ssl-mode=VERIFY_IDENTITY`.
3. **Create the Render account and connect GitHub.** Result: a Web Service exists
   in Singapore, deployed from `main`, using the build/start commands above.
4. **Set backend environment variables.** Result: every variable in section 4
   exists for production; no value appears in Git.
5. **Add Render's Singapore outbound ranges to the Azure firewall.** Result:
   the Render service can open port 3306 without an all-IPv4 rule.
6. **Migrate from the owner's machine after the Azure firewall allows it.**
   Result: `prisma migrate deploy` finishes and `SHOW TABLES` returns the schema.
7. **Create the Vercel project and note its production URL.** Result: the
   frontend domain is known before configuring API CORS.
8. **Set `VITE_API_BASE_URL`, deploy the frontend, then set API
   `CORS_ORIGIN` to that Vercel URL and redeploy the API.** Result: the deployed
   frontend loads data without a browser CORS error.
9. **Run every smoke test in section 7.** Result: health reports `db: up`, Swagger
   loads, register/login work, and CORS returns the exact frontend origin.
10. **Take the backup in section 8 and warm the API before the demo.** Result:
    an off-repo dump exists and the first demo request does not hit a cold start.

No provider account, service, billing method, domain, or credential is created
by the agent.

## 10. Not doing

- A separate staging environment
- Terraform or any infrastructure-as-code
- A custom CD pipeline; use the host's GitHub auto-deploy from `main`
- Advanced monitoring, alerting, or log aggregation
- A custom domain
- A CDN beyond Vercel's built-in edge
- Redis, queues, or container orchestration
- Docker unless a selected host cannot build the repository directly

## 11. Risks and open questions

1. **Home IPv4 can change.** The local ISP assigned two different IPv4 addresses
   during setup. Update the Azure firewall rule whenever local `mysql` or Prisma
   reports a timeout. Render uses its own documented outbound ranges.
2. **Azure firewall must not stay open to all IPv4.** Add Render's shared
   Singapore outbound ranges; use the all-IP rule only for a short diagnostic.
3. **Render cold starts** may add about one minute before the demo and during
   judging. Warm the API; do not rely on a free keep-alive hack.
4. **Free-tier limits can change.** Azure's 12-month MySQL allowance, Render's
   750 hours, Railway's trial credit, and Vercel's Hobby terms are current as of
   2026-11-18, not contractual.
5. **CORS and database TLS passed smoke tests on the live URLs.** Keep the
   Azure firewall restricted to Render's outbound ranges and the current local
   client; do not restore the all-IPv4 debug rule.
6. **No application login rate limiting.** This remains a known security gap
   until host-level limiting or a separately approved follow-up is added.
7. **The seed script does not exist yet.** Seed is a separate slice and must not
   be run against production until reviewed.
8. **Should the API stay on Render, or use Railway despite its limited free
   credit?** This needs an owner choice if Render's cold start is unacceptable.

## Sources checked

- Azure for Students: https://azure.microsoft.com/en-us/free/students
- Azure MySQL free 12-month overview: https://learn.microsoft.com/en-us/azure/mysql/flexible-server/overview
- Azure MySQL portal quickstart: https://learn.microsoft.com/en-us/azure/mysql/flexible-server/quickstart-create-server-portal
- Azure MySQL TLS: https://learn.microsoft.com/en-us/azure/mysql/security/security-tls
- Render free tier: https://render.com/docs/free
- Render outbound ranges: https://render.com/docs/outbound-ip-addresses
- Vercel Hobby: https://vercel.com/plans/hobby

