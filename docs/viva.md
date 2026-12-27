# CloudWise viva guide

Start with the [architecture diagram](architecture.png). Follow one workload through the app. The browser and the API both call `estimate()`. Only saving or reopening a scenario needs PostgreSQL.

## Walk through the code

Run the commands from the repository root with Node.js 24. Source paths below start in `src/` unless marked otherwise.

| Phase | Files and what to explain | Try it |
| --- | --- | --- |
| 1. Setup | `app/layout.tsx` wraps the pages in `components/Workspace.tsx`. React context holds the current draft while you navigate. | Run `npm ci`, configure [the environment](../README.md#setup-and-api), then run `npm run dev`. |
| 2. Pricing | `config/cloudwise.ts` holds the fictional prices. In `lib/estimate.ts`, `instancesNeeded()` rounds demand up and enforces a minimum of one. | Run `node --import tsx --test tests/estimate.test.ts`. |
| 3. Inputs and rules | `components/Calculator.tsx` loads `lib/templates.ts`. In the engine, `validateWorkload()` checks the values and `recommend()` ranks eligible plans. | Open `/calculator`, enable both switches and apply. Explain private IaaS using `/rules`. |
| 4. Costs and scaling | `components/Dashboard.tsx` shows five totals. `components/Simulator.tsx` plots the result of `simulate()`, which queues new instances for the next hour. | Reload College ERP. Compare `/costs` and `/simulator` using the example below. |
| 5. Saved data | `lib/scenarios.ts` calls Supabase from the server. `saveScenario()` stores inputs, `listScenarios()` filters by a hashed browser token, and `getScenario()` reads one UUID. `components/Library.tsx` recalculates results. | Apply [the schema](../supabase/schema.sql) in Supabase. Save two workloads and open `/compare`. |
| 6. HTTP routes | `app/api/estimate/route.ts` validates JSON before calculation. `app/health/route.ts` reads the roll number and commit from the environment. | Run the PowerShell example below in another terminal. |
| 7. Checks | The root `tests/` folder covers calculations, HTTP responses, simulated Supabase calls and an in-memory PostgreSQL schema. | Run `npm test`, `npm run lint` and `npm run typecheck`. Check the live database separately. |
| 8. Extensions | `components/BreakEven.tsx` compares cash flows using `lib/break-even.ts`. `components/Report.tsx` prints an A4 snapshot. | Compare SaaS with on-premise on `/costs`. Open a saved scenario and choose Save as PDF in the print dialog. |
| 9. Release | The [README](../README.md) explains the target architecture and server variables. | Stop the dev server. Run `npm run build` then `npm start`. Check `/health` again. |

### Check the API against the browser

```powershell
$base = "http://localhost:3000"
Invoke-RestMethod "$base/health"
$body = node -r tsx/cjs -p "JSON.stringify(require('./src/lib/templates').templates['College ERP'])"
$result = Invoke-RestMethod "$base/api/estimate" -Method Post -ContentType "application/json" -Body $body
$result.costs | Format-Table
$result.paas.breachHours
```

The local commit defaults to `local`. On Vercel, compare the reported deployment SHA with the intended GitHub commit.

## Two examples to work out by hand

**College ERP, 800 users.** The peak at 10:00 is 420 requests per second. A PaaS instance supports 150 × 70% = 105 at the target. The peak needs four instances. A medium VM supports 140 at the target, so the same peak needs three VMs.

- Across the day, the required PaaS counts add up to 51 instance-hours. Monthly compute is 51 × ₹6 × 30 = ₹9,180. Add 120 × ₹2 for storage and 80 × ₹5 for transfer. **Public PaaS costs ₹9,820 per month.**
- Reserved IaaS bills all three VMs for the month. Compute is 3 × ₹8 × 720 × 0.60 = ₹10,368. Adding ₹640 gives ₹11,008.
- Four fixed PaaS instances provide 96 instance-hours daily. Unused capacity is (96 − 51) ÷ 96 = **46.88%**.
- At 07:00 demand rises to 146 req/s. The second instance starts serving at 08:00, when demand already requires three. PaaS changes by one instance per hour. The target is missed at **07:00, 08:00, 09:00 and 15:00**.
- The simulator bills 47 active instance-hours per day. Monthly compute savings against fixed capacity are (96 − 47) × ₹6 × 30 = **₹8,820**. Four hours fall below the target, so this cheaper run carries a service risk.

**Small Team, 10 users.** The peak is 15 req/s. One small VM covers every hour, even though several hours have zero traffic. Storage and transfer cost ₹40 + ₹75. Public SaaS costs 10 × ₹150 + ₹115 = **₹1,615**. Reserved IaaS costs ₹1,843. Requiring OS control rules out SaaS and PaaS, so reserved IaaS wins.

## Rehearse a 2 minute 30 second demo

Use fictional workloads. Test Supabase before recording, keep credentials off screen and prepare the API output in a second window.

| Time | On screen | What to say |
| --- | --- | --- |
| 0:00–0:20 | Dashboard → College ERP | “CloudWise helps a startup choose a cloud model and estimate monthly costs. These prices come from the fictional ABES rate card. This example has 800 users.” |
| 0:20–0:40 | Workload calculator | “I can edit each hour independently. Watch how the peak changes when I edit 10:00. I’ll reset it and apply the original workload. OS control and campus storage both affect eligibility.” |
| 0:40–1:00 | Why this setup? → Cost comparison | “Public PaaS is the cheapest eligible plan. Compute costs ₹9,180. Storage and outbound traffic add ₹640. The reserved discount still leaves us paying for three VMs all month.” |
| 1:00–1:30 | Elasticity simulator → PaaS, hover over 07:00 and 08:00 | “Here the blue line shows what we need. The green line shows what is running. Starting an instance takes an hour. At eight the new instance arrives, but traffic has risen again. We save ₹8,820 against fixed capacity while missing the target four times.” |
| 1:30–2:00 | Save College ERP, open its link, select Small Team from the dashboard and save it. Open Compare scenarios. | “Supabase keeps the workload. Anyone with this link can read that scenario. With just ten users, a subscription now wins at ₹1,615 a month.” |
| 2:00–2:30 | API output, `/health`, architecture diagram | “The API uses the same functions as the browser. Health identifies the build. If 800 students use the calculator, their browsers share the work. A burst of saves could strain PostgreSQL first. More serverless functions can accept requests, but database throughput still limits writes.” |

## Practise one small change locally

In `src/config/cloudwise.ts`, temporarily change `storagePerGB` from `2` to `3`. Predict the result first. Each College ERP total rises by ₹120, so PaaS becomes ₹9,940. Scaling stays the same because demand and capacity did not change. Restore `2`, check the dashboard and run `npm test`. Keep the official rate card in the submission.
