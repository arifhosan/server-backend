# server-backend

Personal API backend built with [NestJS](https://nestjs.com/) and TypeORM/MySQL.
It exposes a few unrelated endpoints used by personal projects: JWT auth, a
Home Assistant proxy for local bus times, a game playtime tracker (Windows tracker,
Steam and PSN sync), and a voice assistant backend for a self-built ESP32 speaker.

## Modules

| Module     | Routes                            | What it does                                                                 |
| ---------- | --------------------------------- | ---------------------------------------------------------------------------- |
| `auth`     | `POST /auth/register`, `POST /auth/login`, `GET /auth/verify` | Registration and JWT issuing/verification. |
| `ha`       | `GET /ha/aseag/route/:routeId`    | Cached proxy for the ASEAG public-transport endpoint (10 minute TTL).         |
| `games`    | 20 routes under `/games/*`: devices, tracker (status, heartbeats, icon), now, connections, stats (overview, sessions, library, calendar, period) | Game playtime and art: tracker heartbeats, device tokens, Steam/PSN sync. Every route with method and auth is listed in [docs/games-module.md](docs/games-module.md#routes). Env: `STEAM_API_KEY`, `GAMES_SECRET_KEY`. |
| `voice`    | `POST /voice/ota`, `GET /voice/ws`, `GET /voice/client` | ESP32 voice assistant: speech in, speech out. See [docs/voice-protocol.md](docs/voice-protocol.md). |
| `tokens`   | `GET /tokens/last7`, `POST /tokens` | Claude Code token usage per day for the portfolio. See "Token usage" below. |

The games dashboard SPA lives in `dashboard/` and ships as its own nginx image (`ghcr.io/arifhosan/server-dashboard`), served at `games.server.arifhosan.me`. See [docs/games-module.md](docs/games-module.md#deploy-runbook).

The expenses SPA lives in `expenses/` and ships as its own nginx image (`ghcr.io/arifhosan/server-expenses`), served at `expense.server.arifhosan.me`. See [docs/expenses-module.md](docs/expenses-module.md).

## Layout

This repo is one deployable serving several **unrelated** sub-projects. Each
folder under `src/modules/` is self-contained and owns everything only it uses -
its entities, DTOs, helpers, types. There is deliberately no shared `services/`
or `entities/` folder collecting unrelated things.

```
src/
  common/        genuinely cross-cutting: exception filter, error helpers
  database/      the connection itself, and column transformers
  modules/
    auth/        controller, service, dto/, entities/, types/
    ha/
    games/       devices/, tracker/, sync/, library/, legacy/, entities/, dto/, utils/
    voice/       controller, gateway/, pipeline/, clients/, audio/, public/
  main.ts        bootstrap: CORS, validation pipe, exception filter
```

**Modules must not import each other.** A module may use `src/common` and
`src/database`; reaching into a sibling is a lint error
(`boundaries/no-cross-module-import` in `eslint.config.mjs`). If two modules
genuinely need the same thing, it belongs in `src/common` or `src/database`.

Within a module, imports are relative (`./entities/user.entity`). The `@/` alias
is for shared infrastructure only (`@/common/...`, `@/database/...`).

### Adding a sub-project

1. Create `src/modules/<name>/` with its own `<name>.module.ts`.
2. Keep its entities in `src/modules/<name>/entities/` and register them with
   `TypeOrmModule.forFeature([...])`. `autoLoadEntities` picks them up, so no
   central registry needs editing.
3. Import the module in `src/app.module.ts`. That is the only shared file a new
   sub-project touches.

## Getting started

```bash
npm ci
cp .env.example .env    # then fill in real values
npm run start:dev
```

Node is pinned with [Volta](https://volta.sh/) (`node` 24, `npm` 11) in
`package.json`. With Volta installed the right versions are selected
automatically; without it, use Node 24 or newer.

NestJS 12 is published ESM-only, so the test scripts run Jest with
`NODE_OPTIONS=--experimental-vm-modules`. Jest gates its `require(esm)`
support on `vm.SourceTextModule`, which only exists under that flag.

`JWT_SECRET` is required; the app refuses to start without it. See
`.env.example` for every variable.

### Docker

```bash
docker compose up --build
```

The image is built from `node:24-slim` (Debian bookworm) in two stages rather
than from a prebuilt puppeteer image. Chrome for Testing has no linux-arm64
build, so Chromium comes from Debian's own package (152.x, one major from the
Chrome 153 puppeteer pins) and `PUPPETEER_EXECUTABLE_PATH` points at it. The app
runs as a non-root user with `dumb-init` as PID 1.

## Scripts

| Command             | Purpose                        |
| ------------------- | ------------------------------ |
| `npm run build`     | Compile to `dist/`             |
| `npm run start:dev` | Watch mode                     |
| `npm test`          | Unit tests                     |
| `npm run test:e2e`  | End-to-end tests (needs MySQL) |
| `npm run lint`      | ESLint with `--fix`            |

## Voice assistant

`src/modules/voice` is a xiaozhi-style backend for a self-built ESP32 speaker.
One WebSocket carries JSON control frames and binary audio in both directions;
the server transcribes with [voicebox](https://voicebox.server.arifhosan.me),
answers with the OpenAI-compatible
[modelrelay](https://modelrelay.server.arifhosan.me), and streams the reply
back as speech. Answers are split into sentences so playback starts before the
model has finished writing.

[docs/voice-protocol.md](docs/voice-protocol.md) is the wire contract to
implement firmware against. `GET /voice/client` serves a browser page that
speaks the same protocol, so the whole pipeline can be exercised without
hardware.

The module holds no database state: conversation history lives on the session
and dies with the socket.

## Token usage

`src/modules/tokens` stores one row per day of Claude Code usage and serves the
last seven days to [arifhosan.me](https://arifhosan.me). The dev machine runs
`npx ccusage --json` on a schedule and posts the `daily` rows as is:

```
POST /tokens
Authorization: Bearer <TOKENS_AUTH_TOKEN>
{ "days": [ { "date": "2026-10-07", "inputTokens": 0, "outputTokens": 0,
              "cacheReadTokens": 0, "cacheCreationTokens": 0,
              "totalTokens": 0, "totalCost": 0 } ] }
```

Rows are upserted by date; resend the last eight days every run and a missed
run repairs itself. `TOKENS_AUTH_TOKEN` is a fixed shared secret; while it is
unset the endpoint answers 503 rather than accepting writes.

`GET /tokens/last7` is public and returns exactly seven calendar days
(Europe/Berlin, oldest first) as `[{ date, total, cost }]`. A day without a row
is `null`, so a gap shows as a gap rather than as zero. `cost` is ccusage's
API list-price estimate, not the subscription bill.

There is no migration setup, so create the table by hand (or boot once locally
with `DB_SYNC=true`):

```sql
CREATE TABLE token_day (
  date                VARCHAR(10)   NOT NULL PRIMARY KEY,
  inputTokens         BIGINT        NOT NULL,
  outputTokens        BIGINT        NOT NULL,
  cacheReadTokens     BIGINT        NOT NULL,
  cacheCreationTokens BIGINT        NOT NULL,
  totalTokens         BIGINT        NOT NULL,
  totalCost           DECIMAL(10,2) NOT NULL,
  updatedAt           DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
);
```

## Notes and known issues

- **`DB_SYNC`** controls TypeORM's `synchronize`. Leave it `false` outside local
  development: when on, TypeORM issues DDL on every boot and will drop columns
  that no longer appear on an entity. There is no migration setup yet, so
  schema changes currently have to be applied by hand.
- **`Game.playtimeMs` holds seconds, not milliseconds.** This is a legacy table
  (the Exophase scraper is gone; nothing writes it now). It always held seconds
  and the column was never renamed; treat the name as historical.
- **The `utilities` table is orphaned.** Its module was removed; the table was
  left in place. Drop it manually if the data is not worth keeping.
- **`HaController` disables TLS verification** via `rejectUnauthorized: false`.
  The ASEAG endpoint is plain HTTP so the agent is unused today, but this would
  matter if the host ever redirects to HTTPS.
