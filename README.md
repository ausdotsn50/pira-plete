# Pira Plete

A fare reference for jeepney and multicab commuters in Tacloban City.

## Status

In development, as a progressive web app.

## Development

Next.js (App Router) with TypeScript and Tailwind CSS, using pnpm.

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000.

## Admin

LTFRB VIII staff or the project team manage routes and fare guides at `/admin`. It needs a PostgreSQL database (Neon in production) named in `DATABASE_URL`, in `.env.local` for development.

```bash
pnpm db:migrate                                   # create the tables
pnpm db:seed                                      # load data/ into the database
ADMIN_PASSWORD='…' pnpm db:admin you@example.com  # add an admin (no self sign-up)
pnpm db:export                                    # write the published data back to data/
```

The commuter app is built from `data/`, not from the database. To update it, run `pnpm db:export`, check `git diff data/`, and commit: published routes go out with their stops and checked line, drafts with their route plan only, and every fare guide. The export checks everything before it writes, so a bad record stops it with `data/` untouched. The database tests run when `TEST_DATABASE_URL` names a database they may empty.

## Data sources

Fares follow the rates published by LTFRB Region VIII and the fare guides posted in vehicles. Rates are recorded with their effective dates. Map data citation to follow.

## Author

Angela Denise Almazan
