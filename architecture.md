# Krikbuzz Live — Architecture

Krikbuzz Live is a real-time, mobile-first cricket match centre monorepo built with **Next.js (App Router + Tailwind CSS)**, **Node.js (Express + `ws`)**, **PostgreSQL 16**, **Redis 7**, and **Google Gemini (`@google/genai`)**.

---

## 1. System Overview

```mermaid
flowchart LR
    Browser["Browser (Next.js App)"] -->|"REST and Cookie or Bearer"| Express["Express API (4000)"]
    Browser -->|"WebSocket /ws"| WS["ws Server (4000)"]
    Express -->|"SQL Transactions"| PG[("PostgreSQL 16")]
    WS -->|"Replay missed seq"| PG
    Express -->|"Rate Limit 5 per 10s"| Redis[("Redis 7")]
    Express -->|"Async Commentary"| Gemini["Google Gemini API"]
    Sim["3s Demo Simulator"] -->|"deliver"| PG
    Sim -->|"broadcast ball"| WS
    Gemini -->|"broadcast commentary"| WS
```

### Tech Stack
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, Tailwind CSS | Responsive match centre UI, optimistic/live state, WebSocket client |
| **Backend API** | Node.js, Express 4, Zod, `jsonwebtoken`, `bcryptjs` | REST endpoints, JWT auth (`cookie-parser` + Bearer), role guards |
| **Realtime** | `ws` (WebSocketServer attached to HTTP server) | Live `ball`, `commentary`, and `chat` fan-out + `since` replay |
| **Database** | PostgreSQL 16 (`pg`) | Server-authoritative match state, monotonic `seq` balls, predictions, chat |
| **Cache / Rate Limit** | Redis 7 (`ioredis`) | Per-user chat rate limiting (`5 messages / 10 seconds`) |
| **AI** | `@google/genai` (default `gemini-3.8-flash`) | Non-blocking 1-line ball commentary with deterministic fallback |
| **Orchestration** | Docker Compose | Local & production multi-service setup |

---

## 2. Monorepo Structure

```text
.
├── docker-compose.yml              # Postgres, Redis, backend, frontend services
├── .env.example                    # Environment variable template
├── scripts/smoke-test.mjs          # End-to-end verification script
├── backend/
│   ├── Dockerfile
│   ├── db/
│   │   ├── 001_schema.sql          # Tables, constraints, indexes
│   │   └── 002_seed.sql            # Demo match + seed users
│   └── src/
│       ├── server.js               # Express app, CORS, WS server, 3s simulator loop
│       ├── realtime.js             # In-memory matchId -> WebSocket Set + replay
│       ├── db/index.js             # pg Pool & ioredis client
│       ├── middleware/
│       │   ├── auth.js             # JWT cookie/Bearer parsing & role guards
│       │   └── errorHandler.js     # Centralized Express error handler
│       ├── routes/
│       │   ├── authRoutes.js       # /api/auth/*
│       │   └── matchRoutes.js      # /api/matches/*
│       ├── controllers/
│       │   ├── authController.js   # signup, login, logout
│       │   ├── matchController.js  # matches, balls, predictions, chat, ask, leaderboard
│       │   └── simulationController.js # Atomic delivery transaction + manual simulate
│       └── services/
│           └── commentaryService.js # Non-blocking Gemini commentary + fallback
└── frontend/
    ├── Dockerfile
    ├── next.config.mjs             # output: 'standalone'
    ├── app/
    │   ├── layout.js               # Root layout
    │   ├── page.js                 # Main match centre page
    │   ├── login/page.js           # Login route
    │   └── signup/page.js          # Signup route
    └── src/
        ├── lib/api.js              # Fetch wrapper (API/WS URLs, Bearer + credentials)
        ├── hooks/useMatchSocket.js # Reconnecting WS hook with seq deduplication
        └── components/             # ScoreboardCard, BallFeed, PredictionsPanel,
                                    # LeaderboardCard, ChatPanel, AskMatchPanel, etc.
```

---

## 3. Core Data Flows

### 3.1 Atomic Ball Delivery & Non-Blocking AI Commentary
Implemented in [`backend/src/controllers/simulationController.js`](backend/src/controllers/simulationController.js) and [`backend/src/services/commentaryService.js`](backend/src/services/commentaryService.js):

1. `server.js` triggers `deliver("demo")` every 3 seconds (admins can also trigger `POST /api/matches/:id/simulate`).
2. `deliver(matchId)` opens a PostgreSQL transaction (`BEGIN`), locks the match row (`SELECT ... FOR UPDATE`), computes `seq = MAX(seq) + 1`, inserts into `balls` with `commentary = null`, updates `matches` (`runs`, `wickets`, `legal_balls`), and `COMMIT`s.
3. Immediately after commit, `broadcast(matchId, { type: "ball", ...delivery })` pushes the delivery to all connected WebSocket clients—never blocked by LLM latency.
4. `enrichCommentary(delivery)` runs asynchronously in the background, calls Gemini (or falls back deterministically if `AI_API_KEY` is unset or errors), updates `balls.commentary`, and broadcasts `{ type: "commentary", seq, commentary }`.

### 3.2 WebSocket Fan-Out & Gap-Free Reconnection
Implemented in [`backend/src/realtime.js`](backend/src/realtime.js) and [`frontend/src/hooks/useMatchSocket.js`](frontend/src/hooks/useMatchSocket.js):

- Clients connect to `/ws?matchId=<id>&since=<lastSeq>`.
- On connection, the server registers the socket in an in-memory `Map<matchId, Set<WebSocket>>` and replays all rows from `balls` where `seq > since` ordered by `seq`.
- The frontend `useMatchSocket` hook maintains `lastSeq` and a `seen` `Set` to deduplicate replayed and live `ball` events.
- On disconnect, `useMatchSocket` runs a REST catch-up (`GET /api/matches/:id/balls?since=...`) and reconnects with exponential backoff (`700ms` up to `8000ms`).

### 3.3 Authentication & Authorization
Implemented in [`backend/src/middleware/auth.js`](backend/src/middleware/auth.js) and [`backend/src/controllers/authController.js`](backend/src/controllers/authController.js):

- `signup` and `login` issue a 7-day JWT (`HS256`) both in the JSON response (`token`) and as an `httpOnly`, `sameSite: "lax"` cookie (`krikbuzz_token`, `secure: true` in `NODE_ENV=production`).
- `validateCookie` runs globally and checks either the `krikbuzz_token` cookie or `Authorization: Bearer <token>` header.
- Protected endpoints enforce `requireAuth` (logged-in `fan` or `admin`) or `requireRole("admin")`.

### 3.4 Fan Chat & Rate Limiting
- `POST /api/matches/:id/chat` increments a Redis counter per user (`INCR` with a 10-second `EXPIRE` on first message) to enforce `5 messages per 10 seconds`.
- Valid messages are persisted to `chat_messages` and broadcast to the match room as `{ type: "chat", message }`.

---

## 4. Database Schema

Defined in [`backend/db/001_schema.sql`](backend/db/001_schema.sql):

| Table | Key Columns & Constraints |
| :--- | :--- |
| `users` | `id` (UUID PK), `email` (UNIQUE), `password_hash`, `name`, `role` (`'fan' \| 'admin'`) |
| `matches` | `id` (TEXT PK), `title`, `status`, `team_a`, `team_b`, `runs`, `wickets`, `legal_balls`, `innings` |
| `balls` | `id` (BIGSERIAL PK), `match_id` (FK), `seq`, `innings`, `over_num`, `ball_num`, `batter`, `bowler`, `runs`, `extras`, `wicket`, `commentary`, `UNIQUE(match_id, seq)`, index `(match_id, seq)` |
| `predictions` | `id` (BIGSERIAL PK), `match_id`, `user_id`, `innings`, `over_num`, `bucket` (`'0-5' \| '6-10' \| '11+'`), `points`, `UNIQUE(match_id, user_id, innings, over_num)` |
| `chat_messages` | `id` (BIGSERIAL PK), `match_id` (FK), `user_id` (FK), `text`, `created_at` |

---

## 5. API & WebSocket Contract

### REST Endpoints
| Method & Path | Auth | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Health check (`{ "status": "ok" }`) |
| `POST /api/auth/signup` | Public | Register a `fan` user |
| `POST /api/auth/login` | Public | Authenticate and issue JWT |
| `POST /api/auth/logout` | Public | Clear auth cookie |
| `GET /api/matches` | Public | List matches (includes seeded `demo` match) |
| `GET /api/matches/:id/balls?since=` | Public | Fetch balls with `seq > since` |
| `POST /api/matches/:id/predictions` | User | Submit over run-bucket prediction |
| `GET /api/matches/:id/leaderboard` | Public | Match prediction leaderboard |
| `GET /api/matches/:id/chat` | Public | List match chat messages |
| `POST /api/matches/:id/chat` | User | Post chat message (Redis rate-limited) |
| `POST /api/matches/:id/ask` | User | Ask DB-backed match questions |
| `POST /api/matches/:id/simulate` | Admin | Manually trigger one ball delivery |

### WebSocket Events (`/ws?matchId=<id>&since=<seq>`)
- `{ "type": "ball", ...ballRow }` — New or replayed delivery
- `{ "type": "commentary", "seq": <int>, "commentary": "<text>" }` — Async AI/fallback commentary update
- `{ "type": "chat", "message": { ... } }` — Real-time fan chat message

---

## 6. Deployment & Scaling Notes

- **CORS (`FRONTEND_DOMAIN`)**: [`backend/src/server.js`](backend/src/server.js) sets `Access-Control-Allow-Origin` from `process.env.FRONTEND_DOMAIN` (defaulting to `http://localhost:3000`) with `Access-Control-Allow-Credentials: true`. Set `FRONTEND_DOMAIN` to your exact frontend origin (e.g., `https://your-app.vercel.app`, without a trailing slash).
- **Build-Time Frontend Env Vars**: `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` are inlined by Next.js during `next build`; changing them requires rebuilding/redeploying the frontend.
- **Single Backend Instance**: Because the 3-second `demo` simulator loop and the WebSocket `clients` map live in-memory inside `server.js`, run a single backend instance (or add Redis Pub/Sub and a distributed lock before scaling horizontally).
