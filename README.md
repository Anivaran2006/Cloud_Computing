# CloudWise

## Project overview

**Aviral Pratap · 2500321540046 · CSE DS-A · Problem 2**

Compare cloud service models, estimate monthly spending and simulate a day of scaling.

## System parameters

ABES Cloud uses a 70% target, one minimum instance, a one-hour delay and 720 billing hours.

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

## Important links

[Repository](https://github.com/Anivaran2006/Cloud_Computing) · [Local health check](http://localhost:3000/health)

## Declaration of originality and AI tools used

OpenAI Codex assisted with implementation, testing and documentation. Student review is pending.
