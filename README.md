# Collab Task Manager ✨

> A production-grade task management API. Node.js, Express, TypeScript, PostgreSQL, Redis — with auth, caching, and all the unsexy reliability work that separates a tutorial project from a real backend.

**🌐 Live:** https://collab-task-manager-fqgu.onrender.com

---

## The vibe

Most task-manager tutorials stop at CRUD. This one keeps going: Redis caching with graceful degradation, rate limiting, security headers, structured errors, and clean shutdowns. It's built to be demoed, broken, and talked about in interviews.

## Features

- 🔐 JWT auth — register/login, bcrypt hashing, 15-minute access tokens
- 📁 Projects with ownership — users only ever see their own
- ✅ Full task CRUD with status (`TODO` / `IN_PROGRESS` / `DONE`) and priority (`LOW` / `MEDIUM` / `HIGH`)
- 🔍 Filtering, pagination, and title validation (whitespace-only titles get rejected, as they should)
- ⚡ Redis caching on task lists — 60s TTL, SCAN-based invalidation
- 🛡️ Best-effort cache — Redis can die and the API won't even flinch
- 🚦 Rate limiting (stricter on auth routes — brute force says hi, we say no)
- 🧱 Security headers via helmet, CORS locked to a single origin
- 🧯 Centralized error handling (Prisma `P2002` → 409, `P2025` → 404, malformed JSON → 400)
- 🌙 Graceful shutdown — SIGTERM drains connections, disconnects Redis + Prisma

## Tech stack

| Layer      | Choice                        |
|------------|-------------------------------|
| Runtime    | Node.js 22                    |
| Framework  | Express 5 + TypeScript        |
| Database   | PostgreSQL 16 (Prisma ORM)    |
| Cache      | Redis 7                       |
| Auth       | JWT + bcryptjs                |
| Hardening  | helmet, cors, express-rate-limit |

## How a request flows

```
Client → helmet → cors → rate limiter → express.json()
  → auth middleware (JWT) → router → controller (validation + ownership check)
  → service → [Redis cache?] → Prisma → PostgreSQL
  → centralized error handler → structured JSON response
```

## The Redis story (the interesting part)

Task lists are cached per project + filters + pagination:

```
tasks:project:<id>:page:<p>:limit:<l>:status:<s>:priority:<pr>   (TTL 60s)
```

- **Read:** try Redis → hit? return it. Miss? query Postgres, cache the result.
- **Write:** mutate Postgres first, then invalidate every cached list key for the project via `SCAN` (never `KEYS` — that blocks the Redis event loop in production).
- **The philosophy:** the cache is a performance layer, not the source of truth. Every Redis operation is wrapped in try/catch — if Redis goes down, reads fall through to Postgres and writes still succeed. Worst case is 60 seconds of stale data. Never a failed user request.

## API reference

Base URL: `/api/v1`. Authenticated routes need `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint         | Auth   | Body                              | Notes                        |
|--------|------------------|--------|-----------------------------------|------------------------------|
| POST   | `/auth/register` | —      | `{email, password, name?}`        | `201`; `409` if email taken  |
| POST   | `/auth/login`    | —      | `{email, password}`               | `200`; token at `data.token` |
| GET    | `/auth/me`       | Bearer | —                                 | `200`                        |

### Projects

| Method | Endpoint        | Auth   | Notes                          |
|--------|-----------------|--------|--------------------------------|
| POST   | `/projects/`    | Bearer | `{name, description?}` → `201` |
| GET    | `/projects/`    | Bearer | Your projects only             |
| GET    | `/projects/:id` | Bearer | `404` if it isn't yours        |

### Tasks

| Method | Endpoint                              | Auth   | Notes                                    |
|--------|---------------------------------------|--------|------------------------------------------|
| POST   | `/projects/:projectId/tasks`          | Bearer | `{title, description?}` → `201`          |
| GET    | `/projects/:projectId/tasks`          | Bearer | `?page&limit&status&priority`            |
| GET    | `/projects/:projectId/tasks/:taskId`  | Bearer | `404` if missing                         |
| PATCH  | `/projects/:projectId/tasks/:taskId`  | Bearer | Partial update                           |
| DELETE | `/projects/:projectId/tasks/:taskId`  | Bearer | `200`                                    |

All errors look like `{ "success": false, "message": "..." }`. No stack traces leak to clients. Ever.

## Run it locally

**Prereqs:** Node 22, Docker, PowerShell.

```powershell
# 1. Start Postgres + Redis
docker compose up -d

# 2. Install dependencies
npm install

# 3. Copy .env.example to .env and fill in your values

# 4. Run migrations
npx prisma migrate deploy

# 5. Go
npm run dev        # watch mode
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm run build      # tsc → dist/
```

`docker-compose.yml` runs PostgreSQL 16 (host port `55432`) and Redis 7 (host port `6379`).

## Deploy your own (free tier)

This API runs live on 100% free infrastructure:

| Piece      | Service               | Free tier                              |
|------------|-----------------------|----------------------------------------|
| API        | [Render](https://render.com)     | 750 hrs/mo, sleeps after 15 min idle   |
| PostgreSQL | [Neon](https://neon.com)         | Serverless Postgres, scales to zero    |
| Redis      | [Upstash](https://upstash.com)   | 500K commands/mo                       |

The repo ships a `render.yaml` blueprint: the build generates the Prisma client, compiles TypeScript, and runs migrations; you only fill in `DATABASE_URL`, `REDIS_URL`, and JWT secrets. Two gotchas we learned the hard way:

1. `NODE_ENV=production` makes `npm install` skip devDependencies — so the build command uses `npm install --include=dev`, otherwise `tsc` has nothing to compile with.
2. Behind Render's proxy, Express needs `app.set("trust proxy", 1)` or rate limiting sees every user as one IP.

## Project structure

```
src/
├── app.ts                  # middleware stack: helmet → cors → limiter → routes
├── server.ts               # startup + graceful shutdown
├── config/                 # env, prisma client, redis client
├── middleware/             # JWT auth, centralized error handler, 404
├── routes/                 # /api/v1 router
├── modules/
│   ├── auth/               # register, login, me
│   ├── health/             # liveness probe
│   ├── users/
│   ├── projects/
│   └── tasks/              # CRUD + Redis caching layer
└── utils/                  # AppError (status-coded errors)
prisma/                      # schema + migrations
public/                      # frontend (served by Express)
```

## Interview cheat sheet

Things this project lets you talk about with a straight face:

- **"Why SCAN instead of KEYS?"** — `KEYS` blocks the Redis event loop; `SCAN` iterates with a cursor. Production-safe invalidation.
- **"What happens when Redis dies mid-request?"** — reads degrade to Postgres, writes succeed and log the cache failure. The cache is best-effort by design; staleness is bounded by the 60s TTL.
- **"Why rate-limit auth harder?"** — login endpoints are the brute-force surface. 20 req/15min there vs 100 elsewhere.
- **"Why trust proxy?"** — behind Render's proxy, `req.ip` would be the proxy's IP without it, and every user would share a single rate-limit bucket.
- **"How do you handle Prisma errors?"** — centralized middleware maps `P2002` → 409 and `P2025` → 404 instead of leaking 500s.
- **"Walk me through a task-list request."** — route → auth → controller validation + ownership check → service builds cache key → Redis → Postgres on miss → cache with TTL → structured response.

---

Built as a backend-learning project. PRs and questions welcome.
