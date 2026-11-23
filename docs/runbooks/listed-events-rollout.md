# Runbook — rolling out LISTED events

Deploy order is deliberate. The migration only adds columns, so it can go first,
and the **code is released before the import**:

> If the import ran before the new release, the live build (which does not know
> `listing_type`) would render every LISTED row as a normal event with a
> "Đăng ký" button and "Hết chỗ" — a button that can only fail. Import after the
> API and the web app are live.

Prisma has no down migration. The only rollback is restoring the backup taken in
step 1.

## 0. Placeholders used below

```bash
export AZ_HOST="<azure-host>.mysql.database.azure.com"
export AZ_USER="<admin-user>"
export AZ_DB="uitivity"
export CA="~/uitivity-secrets/azure-ca.pem"
```

Never paste real credentials into a shell history or a file; the commands read
them from your environment or prompt.

## 1. Back up **after** the seed, and prove the backup

```bash
mysqldump --single-transaction --routines --triggers --set-gtid-purged=OFF \
  -h "$AZ_HOST" -u "$AZ_USER" -p "$AZ_DB" \
  | gzip > "uitivity-azure-postseed-$(date +%Y%m%d-%H%M).sql.gz"
```

Restore it into a throwaway local database and count every table:

```bash
docker compose exec -T mysql sh -c \
  'MYSQL_PWD=pass mysql -uroot -e "DROP DATABASE IF EXISTS uitivity_restore_test; \
   CREATE DATABASE uitivity_restore_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"'

gunzip -c uitivity-azure-postseed-*.sql.gz \
  | sed -e 's/^CREATE DATABASE .*$//' \
        -e 's/^USE `uitivity`;/USE `uitivity_restore_test`;/' \
  | docker compose exec -T mysql sh -c 'MYSQL_PWD=pass mysql -uroot'

docker compose exec -T mysql sh -c 'MYSQL_PWD=pass mysql -uroot -N uitivity_restore_test -e "
SELECT \"events\", COUNT(*) FROM events
UNION ALL SELECT \"users\", COUNT(*) FROM users
UNION ALL SELECT \"registrations\", COUNT(*) FROM registrations
UNION ALL SELECT \"training_point_logs\", COUNT(*) FROM training_point_logs"'
```

Record the numbers. Only continue when they match production.

### 1b. Rehearse the whole migration on that copy

```bash
cd backend
DATABASE_URL="mysql://root:pass@127.0.0.1:3306/uitivity_restore_test" \
  npx prisma migrate deploy
```

Then re-run the counts: every table must keep its row count, `_prisma_migrations`
gains exactly one row, and `SELECT COUNT(*) FROM events WHERE listing_type <>
'MANAGED'` must be 0. Do **not** import here yet; the import is rehearsed in
step 7 on a second copy if you want, or directly in production after the
release.

## 2. Open the Azure firewall for the operator IP

Azure portal → MySQL flexible server → Networking → add the current public IP.
Write down the rule name; it is removed in step 8.

## 3. Apply the migration

```bash
cd backend
DATABASE_URL="mysql://${AZ_USER}:<password>@${AZ_HOST}:3306/${AZ_DB}?sslaccept=strict" \
DATABASE_SSL_CA="$CA" npx prisma migrate deploy
```

Expected: the single `20261122093000_listed_events` entry, one
`ALTER TABLE … ADD COLUMN` and one unique index. No `DROP`, no type change.

## 4. Release the code (API and web app)

Merge `dev` into `main` through a reviewed PR. Render redeploys the API, Vercel
redeploys the web app.

Check before importing:

```bash
curl -s https://uitivity.onrender.com/api/v1/health
curl -s 'https://uitivity.onrender.com/api/v1/events?timeframe=upcoming&limit=2'
```

The second call must already answer with the new shape (`listingType`, `phase`).
The events list stays empty of LISTED rows until step 6.

## 5. Check the live release

Open `https://uitivity.id.vn/events`: the timeframe switch exists, the calendar
still works, and every existing MANAGED event looks the same as before.

## 6. Import the listed events

Dry run first (read the plan, nothing is written):

```bash
DATABASE_URL="mysql://${AZ_USER}:<password>@${AZ_HOST}:3306/${AZ_DB}?sslaccept=strict" \
DATABASE_SSL_CA="$CA" npm run db:import-events
```

Then apply. The importer refuses a non-localhost host unless `--allow-remote`
**and** `IMPORT_ALLOW_REMOTE=yes` are both present, and it asks for the database
name on an interactive terminal:

```bash
DATABASE_URL="mysql://${AZ_USER}:<password>@${AZ_HOST}:3306/${AZ_DB}?sslaccept=strict" \
DATABASE_SSL_CA="$CA" IMPORT_ALLOW_REMOTE=yes \
  npm run db:import-events -- --allow-remote --apply
```

Run it twice: the second run must report `0 created` and every record as
`unchanged`.

## 7. Check the live import

```bash
curl -s 'https://uitivity.onrender.com/api/v1/events?timeframe=past&limit=5' | head -c 600
curl -s https://uitivity.onrender.com/api/v1/events/<listed-id>
```

In the browser: a listed card shows "Thông tin tham khảo", its detail page links
to the source, and no registration or seat count is offered.

## 8. Close the firewall

Delete the rule added in step 2 and confirm the IP is gone.

## Rollback

- Code only (nothing imported): redeploy the previous `main` commit. The extra
  columns are ignored by old code.
- Bad import: restore the post-seed backup from step 1. Prisma migrations cannot
  be rolled back.
