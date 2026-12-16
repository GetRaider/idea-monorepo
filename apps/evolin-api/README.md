# Evolin API

Local NestJS API for Evolin. Postgres runs in Docker. The API runs on the host.

```bash
pnpm docker:evolin
pnpm dev:evolin
```

`pnpm docker:evolin` starts Postgres and applies migrations. `pnpm dev:evolin` starts the API and Expo Web. Migrate before opening the app. The API boots without applying migrations; the first query fails until they are applied.

API: `http://localhost:8092`  
Postgres: `postgresql://postgres:password@localhost:5435/evolin`

## Dev account

Set `EVOLIN_DEV_LOGIN=true` and `EVOLIN_DEV_PASSWORD` (8–200 characters) in
`apps/evolin-api/.env.local` or `apps/evolin-api/.env`, then restart the API.
In development, `.env.local` takes precedence over `.env`. Sign in normally with
`dev@evolin.test`, or set `EVOLIN_DEV_EMAIL` before the first seed. As with Todex,
seeding leaves existing accounts untouched; editing the environment does not
change credentials on an already seeded account. The dev account cannot sign in
when the flag is off, and the API rejects the flag in production.

The migration account (`local@evolin.app`) is separate. It retains habits from
before accounts were added and is unavailable in production.
