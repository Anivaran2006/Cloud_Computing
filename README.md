# CloudWise

## Project overview

**Aviral Pratap · 2500321540046 · CSE DS-A · Problem 2**

Compare cloud service models, estimate monthly spending and simulate a day of scaling.

## System parameters

ABES Cloud uses a 70% target, one minimum instance, a one-hour delay and 720 billing hours.
Change these values and the fictional prices in [the central rate card](src/config/cloudwise.ts).
The [engine](src/lib/estimate.ts) calculates minimum capacity, checks eligibility, then ranks monthly totals.

## Technical architecture

Next.js and TypeScript serve the user interface and HTTP routes. The architecture targets Vercel and Supabase.

![Architecture diagram](docs/architecture.png)

## Proof of zero cost

No paid plan was started or payment card entered during development. Hosting verification is pending.

## Scaling to 800 users

The estimate can run in each browser. Concurrent saves put pressure on the database first.

## Setup and API

Use Node.js 24. Run `npm ci`, copy `.env.example` to `.env.local`, set `ROLL_NO`, then run `npm run dev`.
Open http://localhost:3000 and check `GET /health` for the roll number, problem and commit.
Set `VERCEL_GIT_COMMIT_SHA` only when simulating a deployed build locally.

Send a workload to `POST /api/estimate` to get five detailed prices, a recommendation and both scaling traces.
Run `npm test` to check the boundary cases and `npm run build` for a production build.

For persistence run [the migration](supabase/schema.sql) in the Supabase SQL editor.
Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` only on the server. Restart Next.js after changes.
Use `POST /api/scenarios` to save a name and workload, `GET /api/scenarios` for this browser’s list,
and `GET /api/scenarios/{id}` for a shared snapshot. Anyone with the UUID can read its data.
The database test uses in-memory PostgreSQL to verify grants and persistence across repeated schema runs.

In the dashboard, select a template, edit the workload, and open the cost comparison or elasticity simulator.
Save two scenarios and open `/compare` to see them together. The [viva guide](docs/viva.md) walks through the code.
See the verified [estimate request](docs/examples/request.json) and [full JSON response](docs/examples/response.json).
Compare cumulative costs on `/costs`. Open a saved scenario, export the report, and choose **Save as PDF**.

## Important links

[Repository](https://github.com/Anivaran2006/Cloud_Computing) · [Local health check](http://localhost:3000/health)

## Declaration of originality and AI tools used

OpenAI Codex assisted with implementation, testing and documentation. Student review is pending.
