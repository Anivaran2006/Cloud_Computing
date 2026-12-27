"use client";

import { useState } from "react";
import {
  CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { cloudwise } from "@/config/cloudwise";
import { breakEven } from "@/lib/break-even";
import type { Estimate, Workload } from "@/lib/estimate";
import { money } from "@/lib/format";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function BreakEven({ result, workload }: { result: Estimate; workload: Workload }) {
  const [selection, setSelection] = useState("");
  const plans = result.costs.filter(cost => cost.id !== "onPremise");
  const selectedId = selection || result.recommendation.costId;
  const plan = plans.find(cost => cost.id === selectedId) ?? plans[0];
  const { points, servers, firstCheaperMonth, upfront, upkeep } = breakEven(workload, plan);
  const months = cloudwise.onPremise.months;
  const last = points[months];

  return (
    <section className="panel dash-panel">
      <div className="card-heading">
        <div>
          <h2>Break-even analysis</h2>
          <p className="muted mt-1 text-[13px]">Cumulative spending over {months} months</p>
        </div>
        <select className="field max-w-full" aria-label="Compare on-premise with a cloud plan"
          value={plan.id} onChange={event => setSelection(event.target.value)}>
          {plans.map(cost => (
            <option key={cost.id} value={cost.id}>
              {cost.name}{cost.id === result.recommendation.costId ? " (best fit)" : ""}
            </option>
          ))}
        </select>
      </div>
      <p role="status" className="mt-5 rounded-lg bg-[#eff4ff] px-4 py-3 text-sm font-medium text-[#2445ba]">
        {firstCheaperMonth === null
          ? `On-premise never costs less than ${plan.name} within ${months} months.`
          : `On-premise first costs less than ${plan.name} in month ${firstCheaperMonth}.`}
      </p>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        <span className="muted">At month {months}</span>
        <span className="flex flex-wrap items-center gap-2">
          <i className="h-[3px] w-4 rounded bg-[#315cff]" />{plan.name}
          <strong className="font-semibold wrap-anywhere">{money(last.cloud)}</strong>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <i className="h-[3px] w-4 rounded bg-[#0daf89]" />On-premise
          <strong className="font-semibold wrap-anywhere">{money(last.onPremise)}</strong>
        </span>
      </div>
      <div className="mt-4 h-60 sm:h-72">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={points} margin={{ left: 0, right: 10, top: 10, bottom: 0 }}
            title="Cumulative cost in rupees by month">
            <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" />
            <XAxis dataKey="month" type="number" domain={[0, months]} tickLine={false} axisLine={false}
              tick={{ fill: "#68778e", fontSize: 11 }} tickMargin={8} minTickGap={12}
              ticks={points.filter(p => p.month % 3 === 0 || p.month === months).map(p => p.month)} />
            <YAxis tickFormatter={value => "₹" + compact.format(value)} tickLine={false} axisLine={false}
              tick={{ fill: "#68778e", fontSize: 11 }} width={58} />
            <Tooltip labelFormatter={value => value === 0 ? "Upfront" : `Month ${value}`}
              formatter={value => money(Number(value))} cursor={{ stroke: "#94a3b8", strokeDasharray: "4 4" }}
              contentStyle={{ maxWidth: 210, whiteSpace: "normal", borderRadius: 12, fontSize: 12, borderColor: "#e1e7f2" }} />
            {firstCheaperMonth !== null && (
              <ReferenceLine x={firstCheaperMonth} stroke="#0b876b" strokeDasharray="5 4" />
            )}
            <Line dataKey="cloud" name={plan.name} stroke="#315cff" strokeWidth={2.5} dot={false}
              activeDot={{ r: 4 }} isAnimationActive={false} />
            <Line dataKey="onPremise" name="On-premise" stroke="#0daf89" strokeWidth={2.5} dot={false}
              activeDot={{ r: 4 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="muted mt-4 border-t border-slate-100 pt-4 text-[13px] leading-5 wrap-anywhere">
        Month 0 includes {money(upfront)} for {servers.toLocaleString("en-IN")} server{servers === 1 ? "" : "s"}.
        {" "}Upkeep adds {money(upkeep)} per month. Both options include the same storage and transfer fees.
        {" "}We hold usage and prices constant and count the first month-end when owning costs strictly less.
      </p>
    </section>
  );
}
