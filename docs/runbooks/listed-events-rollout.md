# Runbook — rolling out LISTED events

Order matters: the migration only adds columns, so it can go first and the old
code keeps working. **Release the code after the migration**, never before,
because old code does not know `listing_type` and would show listed events as
normal registrable events.

Prisma has no down migration. The only rollback is restoring the backup taken in
step 1.

## 1. Back up and prove the backup

```bash
# Azure portal → the MySQL server → Backup, or:
mysqldump --single-transaction --routines --triggers \
  --set-gtid-purged=OFF \
  -h <azure-host> -u <admin> -p uitivity > uitivity-azure-$(date +%Y%m%d-%H%M).sql
```

Restore it into a throwaway local database and count every table, exactly as the
local verification did:

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD=pass mysql -uroot \
  -e "DROP DATABASE IF EXISTS uitivity_restore_test; CREATE DATABASE uitivity_restore_test"'
sed -e 's/^CREATE DATABASE .*$//' -e 's/^USE `uitivity`;/USE `uitivity_restore_test`;/' \
  uitivity-azure-*.sql | docker compose exec -T mysql sh -c 'MYSQL_PWD=pass mysql -uroot'
```

Only continue when the row counts match production.

## 2. Open the Azure firewall for the operator IP

Azure portal → MySQL flexible server → Networking → add the current public IP.
Note the rule name so it can be removed in step 7.

## 3. Apply the migration

```bash
cd backend
DATABASE_URL='mysql://<user>:<pass>@<host>:3306/uitivity?sslaccept=strict' \
DATABASE_SSL_CA=~/uitivity-secrets/azure-ca.pem \
  npx prisma migrate deploy
```

Expected: a single `20261122093000_listed_events` entry, one `ALTER TABLE ... ADD
COLUMN` and one unique index. No `DROP`, no column type change.

## 4. Import the listed events (dry run, then apply)

The importer refuses any host that is not localhost unless `--allow-remote` and
`IMPORT_ALLOW_REMOTE=yes` are both present, and it asks for the database name on
an interactive terminal before writing.

```bash
DATABASE_URL='…' DATABASE_SSL_CA=~/uitivity-secrets/azure-ca.pem \
  npm run db:import-events                     # dry run: read the plan
DATABASE_URL='…' DATABASE_SSL_CA=~/uitivity-secrets/azure-ca.pem \
  IMPORT_ALLOW_REMOTE=yes npm run db:import-events -- --allow-remote --apply
```

Run the apply twice: the second run must report `0 created` and every record as
`unchanged`.

## 5. Release the code

Merge `dev` into `main` through a reviewed PR. Render redeploys the API, Vercel
redeploys the web app. The migration is already in place, so the new code reads
the columns it expects.

## 6. Check production

```bash
curl -s https://uitivity.onrender.com/api/v1/health
curl -s 'https://uitivity.onrender.com/api/v1/events?timeframe=upcoming&limit=5' | head -c 400
curl -s https://uitivity.onrender.com/api/v1/events/<listed-id>
```

Then open `/events` in the browser: the timeframe switch works, listed cards show
"Thông tin tham khảo", a listed detail page links to its source, and registration
for a listed event is not offered.

## 7. Close the firewall

Remove the rule added in step 2 and confirm the IP is gone from the networking
page.

## Rollback

- Code only (no data written): redeploy the previous `main` commit. The extra
  columns are ignored by old code, so the app keeps working.
- Data problem (bad import): restore the backup from step 1. Prisma migrations
  cannot be rolled back.
