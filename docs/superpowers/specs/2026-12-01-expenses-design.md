# Expenses site: design

Status: draft for approval · 2026-12-01

## 1. Intent

Monthly income and spending live in two MySQL tables in `api_db` and are viewed
only through a Grafana dashboard ("Expenses", 6 panels). Rows are entered by hand
(no n8n flow or code writes them). The owner wants this moved to its own site,
`expense.server.arifhosan.me`, built like the games dashboard
(`games.server.arifhosan.me`, folder `dashboard/`):

- the same login (the existing NestJS auth: email + password, session cookie),
- data **per user** (today the tables have no owner),
- a page to **enter new costs**,
- **several mobile-friendly tabs**, each a different view of the data.

The owner left the page design and the entry flow to the builder, with the games
dashboard as the model.

## 2. Goals, non-goals, anti-goals

Goals
- Every view the Grafana dashboard has, reachable on a phone in one or two taps.
- Entering a month (income, total spending, itemized costs) on a phone in under a
  minute, and fixing a past month just as easily.
- All 78 existing months (June 2020 to November 2026) and 294 itemized costs
  ported to the owner's account, numbers unchanged.

Non-goals
- Bank import, receipts, budgets, alerts, multi-currency.
- Day-level tracking. The unit stays the month.
- Single sign-on across subdomains. Signing in once per site is accepted by the owner.
- Keeping Grafana in step. The owner switches to the new site immediately and
  stops Grafana themselves; the old tables stay untouched as a backup.

Anti-goals (a failure even if it works)
- Any number on the new site that differs from what the old data says.
- One user seeing another user's months.
- Desktop-only layouts: tables that scroll sideways or charts unreadable at 375 px.

## 3. What exists today

Tables in `api_db` (same MySQL server and database the backend already uses):

```
monthly_summary(id, record_month VARCHAR(50) UNIQUE, income, regular_cost,
                extra_costs, total_spending, savings)   -- DECIMAL(10,2)
additional_expenses(id, month_id -> monthly_summary.id ON DELETE CASCADE,
                    label VARCHAR(100), category VARCHAR(100), amount)
```

Measured 2026-12-01:
- 78 months, `record_month` all in the form `November 2026`, ids in month order.
- Only `income` and `total_spending` are filled. `regular_cost`, `extra_costs`,
  `savings` are NULL in every row and are dropped.
- 294 itemized costs ("additional expenses"). They are part of `total_spending`,
  not on top of it. 18 are negative (refunds). Range -1100 to 3250.
- 28 categories, including near-duplicates (`Invest` 7 / `Investment` 28,
  `Family/Charity` 1, `BD` 1).
- `api_db.user` has one row: the owner.

Grafana panels to carry over:
1. Last month saved = income - total_spending.
2. Income and total spending per month, last 24 months.
3. Last month's itemized costs by category (pie).
4. Big costs: items with amount > 500, labels containing `BD` or `Bangladesh` left out.
5. All-time itemized total per category.
6. Basic living cost per month = total_spending - sum(items of that month).

## 4. Approaches considered

1. **Expenses module in `server-backend` + a new web app `expenses/` beside
   `dashboard/` (chosen).** Same auth guard, same database, same build and deploy
   pattern as games. Own image, own workflow, own host.
2. Expense tabs inside the games app, served on both hosts. Less setup, but it
   mixes two products in one app and the owner asked for a separate site.
3. A separate service in its own repo. Dropped: it would need its own copy of auth.

The owner left the how to the builder; approach 1 is the builder's pick.

## 5. Data model (new tables)

`DB_SYNC` stays off, so the SQL below is applied by hand before deploy, recorded
in a new `docs/expenses-module.md` runbook in the same style as
`docs/games-module.md`.

```sql
CREATE TABLE expense_month (
  id INT AUTO_INCREMENT PRIMARY KEY,
  userId INT NOT NULL,
  month DATE NOT NULL,                 -- always the 1st of the month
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
  userId INT NOT NULL,                 -- denormalized for per-user queries and checks
  label VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,       -- negative = refund
  position INT NOT NULL DEFAULT 0,     -- order as entered
  FOREIGN KEY (monthId) REFERENCES expense_month(id) ON DELETE CASCADE,
  INDEX (userId, category)
);
```

Money is DECIMAL in MySQL and travels as a string in JSON (`"3425.86"`), as
mysql2 returns it; the web app parses it once at the edge. Builder's call:
currency is shown as EUR (`3,425.86 €`, de-DE grouping not required; use
`en-GB` number format with a `€` suffix). The owner can change the symbol later
in one constant.

### Port (one-time, idempotent)

A SQL script in the runbook, run after the tables exist. The owner's user id is
looked up by email at run time (variable `@uid`), never hardcoded in the repo.

```sql
SET @uid = (SELECT id FROM user WHERE email = :ownerEmail);
INSERT INTO expense_month (userId, month, income, totalSpending)
SELECT @uid, STR_TO_DATE(CONCAT('1 ', record_month), '%e %M %Y'),
       COALESCE(income, 0), COALESCE(total_spending, 0)
FROM monthly_summary
ON DUPLICATE KEY UPDATE expense_month.id = expense_month.id;  -- re-running changes nothing
INSERT INTO expense_item (monthId, userId, label, category, amount, position)
SELECT em.id, @uid, COALESCE(a.label, ''),
       CASE a.category WHEN 'Invest' THEN 'Investment' ELSE COALESCE(a.category, 'Misc') END,
       a.amount, a.id
FROM additional_expenses a
JOIN monthly_summary ms ON ms.id = a.month_id
JOIN expense_month em ON em.userId = @uid
  AND em.month = STR_TO_DATE(CONCAT('1 ', ms.record_month), '%e %M %Y')
WHERE NOT EXISTS (SELECT 1 FROM expense_item x WHERE x.monthId = em.id);
```

Verification queries in the runbook, all must match before the site goes live:
78 months, 294 items, sum(income), sum(totalSpending) and sum(amount) equal to the
old tables, no NULL `month`. Before porting, check
`MAX(CHAR_LENGTH(category))` and `MAX(CHAR_LENGTH(label))` on the old table fit
the new columns (50 and 100); widen the new column if not. Builder's call: `Invest` is merged into `Investment`
(same meaning, 7 rows); every other category is kept as is. The owner can rename
categories later on the entry page (see 7.6), so no other cleanup is done now.

## 6. API (NestJS module `src/modules/expenses`)

All routes under `/expenses`, guarded by `JwtAuthGuard`, user from
`@CurrentUser()`, as `StatsController` in games does. Every query filters by
`userId`; a month id or month key of another user answers 404.

| Route | Purpose |
|---|---|
| `GET /expenses/months` | All of the user's months, each with its items: `[{ month: '2026-11', income, totalSpending, note, items: [{ id, label, category, amount }] }]`, newest first. |
| `GET /expenses/months/:ym` | One month (`ym` = `YYYY-MM`), 404 if absent. |
| `PUT /expenses/months/:ym` | Create or replace one month: `{ income, totalSpending, note?, items: [{ label, category, amount }] }`. In one transaction: upsert the month, delete its items, insert the new list in order. Returns the saved month. |
| `DELETE /expenses/months/:ym` | Delete the month and its items. |
| `GET /expenses/categories` | `[{ category, count }]` used by the entry page's category picker, most used first. |
| `POST /expenses/categories/rename` | `{ from, to }`: renames a category across all of the user's items. |

Validation (class-validator DTOs, as in the rest of the backend): `ym` matches
`^\d{4}-(0[1-9]|1[0-2])$` and is not more than one month in the future; income
and totalSpending are 0 to 1,000,000; item amount -1,000,000 to 1,000,000 and not
0; label 1 to 100 chars trimmed; category 1 to 50 chars trimmed; at most 200 items.

Why the whole history in one call: about 80 months and 300 items today, under
100 KB as JSON, growing by one month a month. Every view is computed in the
browser from that one response, so tabs switch instantly and there is one place
that computes the numbers (see 7.7). Revisit only if a user passes ~2,000 items.

Tests: service and controller specs in the style of the games module, including a
second user who must not see or change the first user's months.

## 7. Web app (`expenses/`)

Copied from `dashboard/` (Vite, React 19, react-router, no chart library,
hand-drawn SVG charts, nginx with `security-headers.conf`, the same tokens and
shell CSS). Builder's call: copy, not a shared package. The shared part is
small (auth context, API client, login page, shell, a few components) and the two
apps can drift without breaking each other.

Brand: "Expenses" with its own small logo mark; same colors and type as Playtime
so the two sites read as one family.

### 7.1 Shell and tabs

Same `AppShell` pattern as games: top nav on wide screens, bottom tab bar on
phones (icon + short label). Five tabs plus an Add action:

```
 Phone (375 px)
+-----------------------------------+
| [logo] Expenses          [+ Add]  |
+-----------------------------------+
|                                   |
|            tab content            |
|                                   |
+-----------------------------------+
| Home | Months | Categ. | Trends | Big |
+-----------------------------------+
```

`+ Add` sits in the header on every page (phones and desktop) and opens
`/add` for the current month. Range-based tabs share one range toggle
(`12 m` / `24 m` / `All`, default `24 m`), remembered in `localStorage`. Ranges
count back from the newest month that has data (that month included), not from
today.

### 7.2 Home (`/`)

The "how am I doing" view.
- Four stat cards (2 x 2 on phones): **Last month saved** (income - spending,
  green/red), **Savings rate** last month (saved / income), **Average saved per
  month** over the range, **Saved this year** so far.
- Chart: income vs total spending per month over the range (two lines, saved
  area shaded between them; spending above income shades red).
- "Last month" card: its itemized costs, biggest first, and a link to the month.
- Empty state for a new user: one sentence and a button to add the first month.

"Last month" = the newest month that has data, not the calendar month.

### 7.3 Months (`/months`, `/months/:ym`)

- List, newest first, grouped by year with a year total row (income, spent,
  saved). Each row: month name, spent, saved (colored), a thin bar of
  basic cost vs itemized costs. No sideways scrolling: on phones a row is two lines.
- Month detail: the four numbers (income, spent, saved, basic cost), a category
  donut of its itemized costs, the item list, previous/next month arrows, and an
  **Edit** button to `/add?month=YYYY-MM`.

### 7.4 Categories (`/categories`, `/categories/:name`)

- Horizontal bars, one per category, total itemized amount over the range,
  biggest first, with count and share of all itemized costs. Refunds net out
  inside their category.
- Category detail: total per year as bars, and every item in it (month, label,
  amount), newest first.

### 7.5 Trends (`/trends`)

- **Basic living cost** per month (total spending - itemized costs) with a
  12-month rolling average line. This is Grafana panel 6.
- **Saved per month** as bars, above/below zero.
- **Per year** table: income, spent, saved, savings rate, itemized share. Five
  short columns fit at 375 px; if not, the itemized column hides on phones.

### 7.6 Big costs (`/big`)

Grafana panel 4. Items over a threshold, biggest first: amount, label, category,
month. Two filters at the top, remembered in `localStorage`:
- threshold, default 500;
- "Hide labels containing", default `BD, Bangladesh` (comma-separated, case-insensitive).
Plus the shared range toggle.

### 7.7 Add / edit (`/add?month=YYYY-MM`)

One page for both new and past months.

```
+-----------------------------------+
| < Nov 2026 >   (month picker)     |
| Income          [ 3425.86      ]  |
| Total spending  [ 4113.34      ]  |
|-----------------------------------|
| Itemized costs                    |
| [Flight Dhaka     ] [Travel  v]   |
| [          1200.00] [ x ]         |
| [Laptop           ] [Electr. v]   |
| [           899.00] [ x ]         |
| [+ Add cost]                      |
|-----------------------------------|
| Saved 1,312.52   Basic cost 2,014 |
| [ Save month ]     [Delete month] |
+-----------------------------------+
```

- Opens on the month in the URL, else the current calendar month. If that month
  exists it loads it for editing; the arrows switch months (asking first if
  there are unsaved changes).
- Income and total spending are entered by hand, as today. Builder's call: total
  spending stays a typed number, not a sum, because the itemized costs are only
  the notable ones and the rest of spending is not itemized.
- Each cost row: label, category (a picker of the user's categories, most used
  first, with "New category..." at the end), amount. A negative amount is a
  refund; the amount field allows the minus sign and shows refunds in green.
- An optional one-line note for the month under the item list (max 500
  chars), shown on the month detail page.
- Live summary under the list: saved, basic cost. A warning (not a block) if the
  itemized total is above total spending.
- `inputmode="decimal"` on number fields, comma accepted as decimal separator.
- Save = one `PUT`; on success go to the month detail page. Delete asks to
  confirm.
- Category rename lives here too, behind a small "Manage categories" link:
  pick a category, type a new name, confirm, then `POST /expenses/categories/rename`.
  Renaming into a name that already exists merges the two; the confirm dialog
  says so and shows how many items move.

### 7.8 Computation in one place

All derived numbers (saved, savings rate, basic cost, range filters, category
totals, rolling average, year totals) come from one `lib/derive.ts` with unit
tests against a fixture copied from real months, including a refund and a month
whose items exceed its total. Pages never do their own arithmetic.

### 7.9 Login

Same `LoginPage`, `AuthContext` and API client as games, talking to
`/api/auth/*` on the expenses host. Builder's call: sign-in only, no sign-up
page, matching the games site. "Per user" is a safeguard and a base for later;
other people can be added through the existing account flow when wanted. The session cookie is host-only, so the user
signs in once per site; accepted by the owner. After sign-in, `?next=` returns to
where they were.

## 8. Deploy

- **Image**: `expenses/Dockerfile` (as `dashboard/Dockerfile`) builds
  `ghcr.io/arifhosan/server-expenses:latest`; workflow
  `.github/workflows/expenses-image.yml` copied from `dashboard-image.yml` with
  paths `expenses/**`.
- **Backend**: the expenses module ships in the existing backend image.
- **Compose** (`docker-compose.prod.yaml`, applied to the Portainer stack
  `backend-api` as games was): a new `expenses` service (nginx image) with
  Traefik router `expense` on `Host(\`expense.server.arifhosan.me\`)`, and a
  backend router `expense-api` on the same host with `PathPrefix(\`/api\`)`,
  `stripprefix /api`, service `backend`, exactly like `games-api`.
- DNS: the wildcard `*.server.arifhosan.me` already resolves to the server; the
  TLS certificate comes from the existing `myresolver`.
- **Cutover (owner's decision): immediate.** The owner stops entering data in
  the old tables and stops Grafana. There is no sync back and no dual running:
  after the port, the new tables are the only source. The old tables are kept
  read-only as a backup and are not dropped.
- **Who runs it (owner's decision): the builder**, over the existing SSH access,
  checking each step and reporting before the next. Before any SQL, take a
  `mysqldump` of `monthly_summary` and `additional_expenses` (the new tables are
  empty, so undoing the port is `DROP TABLE expense_item, expense_month`).
- **Order**: dump old tables -> create tables -> run port + verification ->
  deploy backend -> deploy web app -> check on a phone-width browser -> report
  to the owner. Stopping Grafana is the owner's step.

## 9. Left to the builder

- Exact colors per category (stable: hash of the name into the token palette).
- Chart details (ticks, tooltips on tap) within the games dashboard's style.
- Icons for the five tabs.
- Whether month list rows show the bar on phones if space is tight.
