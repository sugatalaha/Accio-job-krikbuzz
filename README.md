Build **Krikbuzz Live**, a real-time mobile-first cricket match centre monorepo using **Node.js (Express + `ws`)**, **PostgreSQL**, **Redis**, and **Next.js (App Router + Tailwind CSS)**, orchestrated with **Docker Compose**.

## Preliminary setup (implemented)

Copy `.env.example` to `.env`, then start the complete stack:

```bash
cp .env.example .env
docker compose up --build
```

Open `http://localhost:3000`. The API is at `http://localhost:4000`; health can be checked with `curl http://localhost:4000/api/health`.

The default `APP_MODE=development` runs the backend with `node --watch` and the frontend with `next dev`. Source folders are mounted into the containers, so edits to application code are reflected without rebuilding or restarting the containers. Rebuild only after changing a `package.json`, lockfile, Dockerfile, or dependency.

For production-style commands, set these values in `.env`:

```env
APP_MODE=production
NODE_ENV=production
```

Then run `docker compose up --build`. The backend uses `npm start` and the frontend uses `next start`.

Seed users are `admin@krikbuzz.local` and `fan@krikbuzz.local`, both using password `password`. The database initialization scripts run on the first Postgres volume initialization.

Run the smoke test after startup:

```bash
node scripts/smoke-test.mjs
```

To reset initialized seed data during development, use `docker compose down -v` and start again.

### Architecture & Non-Negotiables

- Monorepo layout: `backend/`, `frontend/`, `docker-compose.yml`, `.env.example`, and a `README.md` with exact startup & test commands.
- Server-authoritative state: every ball delivery commits in a PostgreSQL transaction with a strictly monotonic `seq` per match and updates match totals (`runs`, `wickets`, `legal_balls`, `overs` formatted as `completed.remainder`, and `run_rate`, guarding division by zero).
- Never block the live simulator or WebSocket fan-out on LLM latency. Run commentary, moderation, Q&A, and innings summaries asynchronously or with deterministic DB-backed fallbacks.
- Support reconnection catch-up without gaps or duplicates: replay missed balls in ascending `seq` order before streaming live events, and deduplicate by `seq` on the client.

### Required API & WebSocket Contract

- `GET /api/health` -> `{ "status": "ok" }`
- `POST /api/auth/signup` `{ email, password, name }` and `POST /api/auth/login` `{ email, password }` -> `{ "token": "...", "user": { ... } }` using Bearer token auth.
- `GET /api/matches` (seed an always-live match with `id: "demo"`).
- `GET /api/matches/:id/balls?since=<seq>` -> `{ "balls": [ ... ] }` ordered by `seq > since`.
- `WebSocket /ws?matchId=<id>&since=<seq>`: emit JSON messages with `"type": "ball"` and increasing integer `"seq"`, replaying missed balls in order on connect/reconnect.
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` where `bucket` is strictly `"0-5"`, `"6-10"`, or `"11+"`.
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }`
- `POST /api/matches/:id/ask` `{ question }` -> `{ "answer": "..." }`
- `POST /api/matches/:id/simulate` -> admin-only manual simulation trigger.

### Mandatory Requirements

- **M1 Auth & roles:** signup/login; enforce `fan` and `admin` roles on the server.
- **M2 Live feed:** store every delivery with `seq`; accurate scoreboard (`runs`, `wickets`, legal-ball `overs`, `run_rate`).
- **M3 Realtime:** WebSocket fan-out within 1 second; reconnect with `since=<seq>` replays all missed balls in order before live updates.
- **M4 Predictions:** fans predict next-over runs bucket (`0-5`, `6-10`, `11+`); one prediction per fan per over; lock when the over starts; score after the over (`10` exact bucket, `3` adjacent bucket); live leaderboard.
- **M5 Fan chat:** per-match realtime chat; rate limit of `5 messages per 10 seconds` (via Redis); AI moderation blocking abuse with `HTTP 422`.
- **M6 AI:** (a) non-blocking 1-line AI commentary per ball generated strictly from ball data; (b) "Ask the match" answering questions like "who is the top scorer?" strictly from stored DB aggregates, never inventing numbers and refusing unanswerable questions.
- **M7 Product quality:** responsive mobile-first Next.js UI (scoreboard, ball-by-ball feed, predictions, leaderboard, fan chat, "Ask the match"), loading/empty/error/reconnect states, and keyboard/screen-reader basics.

### Good-to-Have / Stretch

- **G1:** Redis Pub/Sub fan-out so 2+ WebSocket backend instances stay synchronized.
- **G2:** AI innings summary with 3 highlights when an innings ends.

### Preliminary Setup Deliverables

1. Create the directory structure, `docker-compose.yml` (Postgres 16 + Redis 7 + backend/frontend services), and `.env.example`.
2. Write the PostgreSQL SQL schema & migrations (including `UNIQUE(match_id, seq)` on balls and `UNIQUE(match_id, user_id, innings, over_num)` on predictions) plus seed data for `demo` and a default `admin` + `fan` user.
3. Scaffold the Express + `ws` backend with JWT auth middleware, role guards, Zod validation, `pg` pool, `ioredis` client, atomic `seq` transaction helper, and the `demo` simulator loop (at least 1 ball every 3 seconds, looping forever).
4. Scaffold the Next.js App Router frontend with API/WS client hooks (`seq` deduplication + reconnect) and route shells.
5. Include a smoke-test script verifying `/api/health`, auth, `demo` balls, prediction locking, chat rate-limit/`422`, and WS replay.
