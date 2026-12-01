# Expenses module

Design and rationale: `docs/superpowers/specs/2026-12-01-expenses-design.md`. `DB_SYNC` stays off, so every schema change below is applied by hand before deploy.

The site replaces the Grafana "Expenses" dashboard, which read the legacy tables
`monthly_summary` and `additional_expenses` (no owner column). Those tables are
kept untouched as a backup and get no new rows.

## Schema

```sql
CREATE TABLE expense_month (
  id INT AUTO_INCREMENT PRIMARY KEY,
  userId INT NOT NULL,
  month DATE NOT NULL,
  income DECIMAL(12,2) NOT NULL DEFAULT 0,
  totalSpending DECIMAL(12,2) NOT NULL DEFAULT 0,
  note VARCHAR(500) NULL,
  createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY (userId, month)
);
CREATE TABLE expense_item (
  id INT AUTO_INCREMENT PRIMARY KEY,
  monthId INT NOT NULL,
  userId INT NOT NULL,
  label VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  FOREIGN KEY (monthId) REFERENCES expense_month(id) ON DELETE CASCADE,
  INDEX (userId, category)
);
```

Undo (the tables only hold ported or new data): `DROP TABLE expense_item, expense_month;`

## Port of the legacy data

Run every step in one database session: the checks use the `@uid` variable.

1. Pre-checks. All must hold, or the new site would refuse to save the month
   these rows are in (labels and categories need text, amounts cannot be 0):

   ```sql
   SELECT MAX(CHAR_LENGTH(category)), MAX(CHAR_LENGTH(label)) FROM additional_expenses;  -- <= 50, <= 100
   SELECT COUNT(*) FROM additional_expenses
    WHERE label IS NULL OR TRIM(label) = '' OR category IS NULL OR TRIM(category) = ''
       OR amount IS NULL OR amount = 0 OR ABS(amount) > 1000000;                         -- 0
   SET lc_time_names = 'en_US';  -- %M below reads English month names
   SELECT COUNT(*) FROM monthly_summary
    WHERE STR_TO_DATE(CONCAT('1 ', record_month), '%e %M %Y') IS NULL;                    -- 0
   ```

2. Port, for the owner's user id. Look the id up at run time, never commit an
   email. Re-running adds nothing (existing months are skipped, and items only
   go into months that have none).

   ```sql
   SET @uid = (SELECT id FROM user WHERE email = ?);
   INSERT INTO expense_month (userId, month, income, totalSpending)
   SELECT @uid, STR_TO_DATE(CONCAT('1 ', record_month), '%e %M %Y'),
          COALESCE(income, 0), COALESCE(total_spending, 0)
   FROM monthly_summary
   ON DUPLICATE KEY UPDATE expense_month.id = expense_month.id;
   INSERT INTO expense_item (monthId, userId, label, category, amount, position)
   SELECT em.id, @uid, TRIM(a.label),
          CASE TRIM(a.category) WHEN 'Invest' THEN 'Investment' ELSE TRIM(a.category) END,
          a.amount, a.id
   FROM additional_expenses a
   JOIN monthly_summary ms ON ms.id = a.month_id
   JOIN expense_month em ON em.userId = @uid
     AND em.month = STR_TO_DATE(CONCAT('1 ', ms.record_month), '%e %M %Y')
   WHERE NOT EXISTS (SELECT 1 FROM expense_item x WHERE x.monthId = em.id);
   ```

3. Verify. Every pair must be equal; if one is not, run the undo and stop.

   | Check | Old | New |
   |---|---|---|
   | months (78 on 2026-12-01) | `SELECT COUNT(*) FROM monthly_summary` | `SELECT COUNT(*) FROM expense_month WHERE userId = @uid` |
   | items (294 on 2026-12-01) | `SELECT COUNT(*) FROM additional_expenses` | `SELECT COUNT(*) FROM expense_item WHERE userId = @uid` |
   | income | `SELECT SUM(income) FROM monthly_summary` | `SELECT SUM(income) FROM expense_month WHERE userId = @uid` |
   | spending | `SELECT SUM(total_spending) FROM monthly_summary` | `SELECT SUM(totalSpending) FROM expense_month WHERE userId = @uid` |
   | item amounts | `SELECT SUM(amount) FROM additional_expenses` | `SELECT SUM(amount) FROM expense_item WHERE userId = @uid` |

   Also `0` from each of:
   `SELECT COUNT(*) FROM expense_month WHERE month IS NULL`,
   `SELECT COUNT(*) FROM expense_item WHERE category = 'Invest'`,
   and this per-month comparison (items attached to the wrong month would pass the totals above):

   ```sql
   SELECT COUNT(*) FROM monthly_summary ms
   JOIN expense_month em ON em.userId = @uid
     AND em.month = STR_TO_DATE(CONCAT('1 ', ms.record_month), '%e %M %Y')
   WHERE em.income <> ms.income OR em.totalSpending <> ms.total_spending
      OR (SELECT COUNT(*) FROM additional_expenses a WHERE a.month_id = ms.id)
         <> (SELECT COUNT(*) FROM expense_item i WHERE i.monthId = em.id)
      OR COALESCE((SELECT SUM(amount) FROM additional_expenses a WHERE a.month_id = ms.id), 0)
         <> COALESCE((SELECT SUM(amount) FROM expense_item i WHERE i.monthId = em.id), 0);  -- 0
   ```

## Routes

All under `/expenses`, JWT session cookie, every query scoped to the signed-in user.

| Route | What |
|---|---|
| `GET /expenses/months` | All months with their items, newest first. |
| `GET /expenses/months/:ym` | One month (`YYYY-MM`); 404 if absent. |
| `PUT /expenses/months/:ym` | Create or replace a month and its items. |
| `DELETE /expenses/months/:ym` | Delete a month and its items; 204. |
| `GET /expenses/categories` | `[{ category, count }]`, most used first. |
| `POST /expenses/categories/rename` | `{ from, to }` → `{ moved }`; renaming into an existing name merges. |

Public host: `expense.server.arifhosan.me/api/*` (Traefik strips `/api`).

## Deploy runbook

As run on 2026-12-01 (first deploy):

1. Backup of the legacy tables as JSON: `~/backups/expenses-2026-12-01.json` on the server
   (node + mysql2 inside the backend container, DB settings from its environment).
2. Pre-checks, `CREATE TABLE`s, port and every verification above, in one session, run the
   same way. Result: 78/78 months, 294/294 items, all sums equal, per-month differences 0.
3. Push to `master` builds `server-backend` and `server-expenses` (`.github/workflows/expenses-image.yml`).
4. The live stack file is Portainer's own copy (`portainer_data/_data/compose/34/docker-compose.yml`,
   values inline, network `traefik_network`), not `docker-compose.prod.yaml`. Back it up, add the
   `expense-api` labels to `app` and the `expenses` service (see `docker-compose.prod.yaml`), then
   `sudo docker compose -p backend-api -f <that file> pull && ... up -d`.
5. Check: `expense.server.arifhosan.me/` answers 200, `/api/expenses/months` answers 401 without a
   session, and `games.server.arifhosan.me` still loads.

Later deploys only need step 3 and a stack redeploy (pull). Grafana's Expenses dashboard can be
stopped; the legacy tables stay as a read-only backup.
