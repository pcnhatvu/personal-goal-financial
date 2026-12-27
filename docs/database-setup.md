# Connecting to a real database (first time)

This guide connects the API to a local MySQL database for the first time.
Schema details are in [database-design.md](database-design.md).

> The UI uses sample data when the API or database is unavailable. Its header shows whether it is using live or sample data.

For a one-command app setup using your existing MySQL server, set the credentials in `src/api/.env` (copy
`src/api/.env.example` there if needed), then double-click the project-root `start.bat`. Compose runs the API and UI;
the API connects to the MySQL server on the Windows host and applies pending Flyway migrations. Both `.env` files
are git-ignored; the root `.env` is only needed to override the default JDBC URL.

## 1. Install MySQL

Install MySQL 8.4 LTS (8.0.19 or newer is required for `CHECK` constraints and the `AS new` upsert).

- Windows: MySQL Installer, or `winget install Oracle.MySQL`
Set a root password during setup. If MySQL is already installed and running, use that server.

## 2. Create the database and the app user

Connect as root (`mysql -u root -p`) and run:

```sql
CREATE DATABASE personal_goal_financial CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'pgf'@'%' IDENTIFIED BY 'your-password';
GRANT ALL PRIVILEGES ON personal_goal_financial.* TO 'pgf'@'%';
```

The `%` host allows the API container to connect. Restrict access with your host firewall; do not expose MySQL
to untrusted networks.

## 3. Configure the API

Copy `../src/api/.env` to `src/api/.env`. The `.env` file is git-ignored. Fill it in:

```properties
DB_URL=jdbc:mysql://localhost:3306/personal_goal_financial
DB_USERNAME=pgf
DB_PASSWORD=your-password
DB_MIGRATE_AT_START=true
```

| Variable | Purpose | Default |
|---|---|---|
| `DB_URL` | JDBC URL | `jdbc:mysql://localhost:3306/personal_goal_financial` |
| `DB_USERNAME` / `DB_PASSWORD` | Credentials | `pgf` / empty |
| `DB_POOL_MAX` | Maximum pool connections | `8` |
| `DB_MIGRATE_AT_START` | Flyway applies `db/migration` on startup | `false` |

Quarkus dev mode reads `.env` automatically. In other modes, set environment variables instead:

```powershell
$env:DB_URL='jdbc:mysql://localhost:3306/personal_goal_financial'
$env:DB_USERNAME='pgf'; $env:DB_PASSWORD='your-password'
$env:DB_MIGRATE_AT_START='true'
```

## 4. Start the API

```powershell
cd src\api; .\mvnw.cmd quarkus:dev
```

On the first start, Flyway creates the schema:

- `V1__init_schema.sql`: the Finance tables
- `V2__goals.sql`: the Goals tables

The log should show `Successfully applied 2 migrations`.

## 5. Verify

```powershell
curl http://localhost:8080/pgf/api/categories
curl http://localhost:8080/pgf/api/goals/years
```

The first call should return the six categories. In MySQL:

```sql
SELECT version, description, success FROM personal_goal_financial.flyway_schema_history;
```

Both V1 and V2 should have `success = 1`.

## 6. Optional: run the integration test

`DatabaseIntegrationTest` runs the full REST flow, Finance and Goals, against a separate empty database.
Flyway migrates it, and the test deletes all rows first.

```sql
CREATE DATABASE personal_goal_financial_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

```powershell
$env:DB_IT='true'; $env:DB_IT_URL='jdbc:mysql://localhost:3306/personal_goal_financial_test'
$env:DB_IT_USERNAME='root'; $env:DB_IT_PASSWORD='...'
cd src\api; .\mvnw.cmd verify
```

## After the first run

- Never edit `V1` or `V2` once they have been applied. Flyway checks checksums (`validate-on-migrate=true`)
  and refuses to start if a file changed. Put schema changes in a new `V3__<description>.sql` file.
- `DB_MIGRATE_AT_START=true` is safe to keep. Flyway skips migrations that are already applied.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `503 Database unavailable` | MySQL is not running, or `DB_URL` is wrong. Check port `3306`. |
| `Access denied for user 'pgf'` | Wrong password, or the user's host doesn't match (`localhost` vs `%`). |
| `Unknown database` | Step 2 was skipped, or the database name in `DB_URL` is wrong. |
| `Validate failed: Migration checksum mismatch` | An applied migration file was edited. Revert it and add a `V3+` file instead. |
| Tables missing | `DB_MIGRATE_AT_START` was not `true` on startup. |
