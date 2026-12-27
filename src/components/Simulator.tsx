"use client";

import { useState } from "react";
import { CircleCheck, ClockAlert, Coins, Layers3 } from "lucide-react";
import {
  CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { cloudwise as config } from "@/config/cloudwise";
import type { Estimate, Simulation, Workload } from "@/lib/estimate";
import { hourLabel, money } from "@/lib/format";

type Hour = Simulation["hours"][number];
const plans = { iaas: "IaaS", paas: "PaaS" };
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function HourTooltip({ active, payload }: { active?: boolean; payload?: { payload: Hour }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-6 tabular-nums shadow-lg">
      <div className="font-semibold">{hourLabel(row.hour)} – {hourLabel(row.hour + 1)}</div>
      <div className="muted">{row.requests.toLocaleString("en-IN")} req/s</div>
      <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-6 border-t border-slate-100 pt-1 [&_dd]:text-right [&_dd]:font-semibold">
        <dt className="text-[#315cff]">Required</dt><dd>{row.required}</dd>
        <dt className="text-teal-700">Active</dt><dd>{row.active}</dd>
        <dt>Fixed peak</dt><dd>{row.fixed}</dd>
      </dl>
      {row.breach && <div className="font-medium text-rose-700">Short by {row.required - row.active}</div>}
    </div>
  );
}

function InstanceChart({ hours }: { hours: Hour[] }) {
  // Close the final step at midnight so the last hour has its full width.
  const points = [...hours, hours[hours.length - 1]].map((row, time) => ({ ...row, time }));
  const peak = hours[0].fixed;
  return (
    <div className="h-64 sm:h-72">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={points} margin={{ top: 8, bottom: 0, left: 0, right: 12 }}
          title="Hourly instances required, active and fixed at peak">
          <CartesianGrid stroke="#e2e8f0" vertical={false} strokeDasharray="4 4" />
          <XAxis dataKey="time" type="number" domain={[0, config.hoursPerDay]} tickFormatter={hourLabel}
            ticks={points.filter(p => p.time % 3 === 0).map(p => p.time)}
            stroke="#64748b" tickLine={false} axisLine={false} fontSize={11} tickMargin={10} minTickGap={12} />
          <YAxis allowDecimals={false} domain={[0, Math.ceil(peak * 1.12)]} tickFormatter={compact.format}
            stroke="#64748b" tickLine={false} axisLine={false} fontSize={11} width={peak < 1000 ? 32 : 48} />
          <Tooltip content={<HourTooltip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
          <Line dataKey="fixed" stroke="#94a3b8" strokeWidth={2} strokeDasharray="6 5"
            dot={false} activeDot={false} isAnimationActive={false} />
          <Line type="stepAfter" dataKey="required" stroke="#315cff" strokeWidth={3.5}
            dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          <Line type="stepAfter" dataKey="active" stroke="#14b8a6" strokeWidth={2.25}
            dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          {hours.filter(h => h.breach).map(h => (
            <ReferenceDot key={h.hour} x={h.hour} y={h.required} r={4.5} fill="#ef4444" stroke="white" strokeWidth={1.5} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Simulator({ result, workload }: { result: Estimate; workload: Workload }) {
  const [plan, setPlan] = useState<keyof typeof plans>(result.recommendation.service === "PaaS" ? "paas" : "iaas");
  const sim = result[plan];
  const { hours, breachHours } = sim;
  const rate = plan === "iaas" ? config.iaas[workload.vmSize] : config.paas;
  const unit = plan === "iaas" ? `${workload.vmSize} VM` : "app instance";
  const missed = breachHours.length > 0;

  return (
    <div className="min-w-0 space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Simulated service" className="inline-flex rounded-xl bg-slate-200/70 p-1">
          {(["iaas", "paas"] as const).map(key => (
            <button key={key} type="button" aria-pressed={plan === key} onClick={() => setPlan(key)}
              className={`cursor-pointer rounded-lg px-6 py-2 font-semibold ${plan === key
                ? "bg-white text-[#315cff] shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
              {plans[key]}
            </button>
          ))}
        </div>
        <p className="muted text-[13px]">
          {money(rate.hourly)}/hour per {unit} · {rate.capacity * config.targetUtilisation} req/s at target
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3" aria-live="polite">
        <section className="panel min-w-0 p-5">
          <h2 className="flex items-center gap-2 font-medium"><Layers3 size={17} className="text-[#315cff]" />Unused fixed capacity</h2>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{sim.wastePercent}%</p>
          <p className="muted mt-1 text-xs leading-5">Waste across {(hours[0].fixed * hours.length).toLocaleString("en-IN")} fixed instance-hours</p>
        </section>
        <section className="panel min-w-0 p-5">
          <h2 className="flex items-center gap-2 font-medium"><Coins size={17} className="text-teal-600" />Monthly savings</h2>
          <p className="mt-3 text-2xl font-semibold tracking-tight wrap-anywhere">{money(sim.savings)}</p>
          <p className="muted mt-1 text-xs leading-5 wrap-anywhere">
            {money(sim.fixedCost)} fixed · {money(sim.elasticCost)} elastic
          </p>
        </section>
        <section className="panel min-w-0 p-5">
          <h2 className="flex items-center gap-2 font-medium">
            {missed ? <ClockAlert size={17} className="text-red-500" /> : <CircleCheck size={17} className="text-teal-600" />}
            SLA breach hours
          </h2>
          <p className="mt-3 text-2xl font-semibold tracking-tight">
            {breachHours.length} <span className="muted text-base font-medium">/ {hours.length}</span>
          </p>
          <p className="muted mt-1 text-xs leading-5">Hours below required capacity</p>
        </section>
      </div>

      <section className="panel min-w-0 p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Instances over {hours.length} hours</h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 [&>span]:flex [&>span]:items-center [&>span]:gap-1.5">
            <span><i className="h-[3px] w-4 rounded bg-[#315cff]" />Required</span>
            <span><i className="h-[3px] w-4 rounded bg-[#14b8a6]" />Active</span>
            <span><i className="w-4 border-t-2 border-dashed border-slate-400" />Fixed peak</span>
            <span><i className="size-2 rounded-full bg-red-500" />SLA breach</span>
          </div>
        </div>
        <InstanceChart hours={hours} />
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5">
          {missed ? (
            <>
              <h3 className="mr-1 font-medium">Breach hours</h3>
              {breachHours.map(hour => (
                <span key={hour} className="rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700 tabular-nums">
                  {hourLabel(hour)}
                </span>
              ))}
            </>
          ) : <p className="flex items-center gap-2 font-medium text-teal-700"><CircleCheck size={16} />Capacity met the target all day.</p>}
        </div>
        <p className="muted mt-3 text-[13px] leading-5">
          Each day starts with {config.minimumInstances} active instance{config.minimumInstances === 1 ? "" : "s"}.
          {" "}New capacity takes {config.scaleUpDelay} hour{config.scaleUpDelay === 1 ? "" : "s"} to arrive.
          {" "}{plan === "iaas" ? "IaaS can start a batch and release surplus VMs immediately."
            : `PaaS adds or releases up to ${config.paas.step} instance per hour.`}
          {" "}An hour breaches the SLA when too few instances are active to keep utilisation at or below {config.targetUtilisation * 100}%.
        </p>
      </section>

      <section className="panel min-w-0 overflow-hidden">
        <div className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Hourly breakdown</h2>
          <p className="muted mt-1 text-[13px] leading-5">
            Savings compare fixed and active compute over {config.billingDays} days.
            {missed && " Running short during a breach can inflate savings."}
            {" "}Meeting demand exactly would cost {money(sim.idealCost)} in monthly compute.
          </p>
        </div>
        <div className="table-wrap max-h-[460px] overflow-auto">
          <table className="w-full min-w-[580px] text-left tabular-nums">
            <thead className="sticky top-0 bg-slate-50">
              <tr><th>Hour</th><th>Req/s</th><th>Required</th><th>Active</th><th>Fixed</th><th>SLA</th></tr>
            </thead>
            <tbody>
              {hours.map(row => (
                <tr key={row.hour} className={row.breach ? "bg-red-50/50" : ""}>
                  <td className="font-medium">{hourLabel(row.hour)}</td>
                  <td>{row.requests.toLocaleString("en-IN")}</td>
                  <td>{row.required}</td><td>{row.active}</td><td>{row.fixed}</td>
                  <td className={row.breach ? "font-medium text-red-700" : "text-teal-700"}>
                    {row.breach ? "Breach" : "Met"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
