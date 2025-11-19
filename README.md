
# MNCareProtect - Render-ready Project (Intermediate)

This repo is ready to deploy to Render (or run locally).
It uses PostgreSQL in production when `DATABASE_URL` is provided (Render Postgres add-on).
If `DATABASE_URL` is not set, it falls back to a local SQLite DB for quick testing.

## Deploy to Render (quick)
1. Push this repo to GitHub.
2. On Render: Choose **New → Web Service** and connect your GitHub repo.
3. Build command:
```
npm install
npm run build
```
4. Start command:
```
npm start
```
5. Add a Postgres instance in Render (Managed Database) or provide a DATABASE_URL if you have one.
6. Set the `NODE_ENV` environment variable to `production` in Render service settings (optional).

## Local run (for testing)
1. `npm install`
2. `npm run build`
3. `npm start`
4. Open http://localhost:10000

## Notes
- API endpoints: `/api/facilities`, `/api/cnas`, `/api/incidents`, `/api/score/facility/:id`
- For production, create a Render Postgres database and set the `DATABASE_URL` environment variable.
- This is a starter; add authentication, input validation, and security before production.
