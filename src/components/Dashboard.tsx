"use client";

import Link from "next/link";
import { useState } from "react";
import { Activity, ArrowRight, ArrowUpDown, ChartColumn, ChartSpline, CircleAlert, Cloud, Database, Gauge, Pencil, Sparkles, TrendingDown, Users } from "lucide-react";
import { Area, Bar, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Estimate, Workload } from "@/lib/estimate";
import { hourLabel, money } from "@/lib/format";
import { cloudwise as config } from "@/config/cloudwise";
import { BreakEven } from "./BreakEven";

type Props = { result: Estimate; workload: Workload };

function TrafficChart({ traffic }: { traffic: number[] }) {
  const [bars, setBars] = useState(false);
  const data = traffic.map((requests, hour) => ({ hour: hourLabel(hour), requests }));
  return (
    <section className="panel traffic dash-panel">
      <div className="card-heading">
        <h2>Traffic pattern</h2>
        <div className="chart-switch">
          <button aria-pressed={!bars} aria-label="Line chart" onClick={() => setBars(false)}><ChartSpline size={17} /></button>
          <button aria-pressed={bars} aria-label="Bar chart" onClick={() => setBars(true)}><ChartColumn size={17} /></button>
        </div>
      </div>
      <p className="muted text-[13px]">Requests per second over 24 hours</p>
      <div className="graph">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={data} margin={{ left: -10, right: 18, bottom: 2, top: 10 }}>
            <defs>
              <linearGradient id="blueArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#426aff" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#426aff" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e5eaf3" strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="hour" axisLine={false} tickLine={false} tickMargin={11} minTickGap={14}
              ticks={["00:00","04:00","08:00","12:00","16:00","20:00","23:00"]} tick={{ fill: "#68778e", fontSize: 11 }} />
            <YAxis axisLine={false} tickLine={false} width={51} tickMargin={9} tickCount={6}
              tickFormatter={n => Intl.NumberFormat("en", { notation: "compact" }).format(n)} tick={{ fill: "#68778e", fontSize: 11 }} />
            <Tooltip cursor={bars ? { fill: "#eff4ff" } : { stroke: "#839bff", strokeDasharray: "4 4" }}
              contentStyle={{ borderRadius: 12, fontSize: 13, borderColor: "#e1e7f2" }} />
            {bars ? <Bar name="Traffic" dataKey="requests" unit=" req/s" fill="#3b63f7" radius={[4,4,0,0]} isAnimationActive={false} />
              : <Area name="Traffic" type="monotone" dataKey="requests" unit=" req/s" fill="url(#blueArea)"
                  stroke="#315cfa" strokeWidth={3} activeDot={{ r: 5, strokeWidth: 2 }} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function CostSummary({ result }: Pick<Props, "result">) {
  const sorted = [...result.costs].sort((a,b) => a.total - b.total);
  const max = sorted[sorted.length - 1].total;
  return (
    <section className="panel dash-panel cost-summary">
      <div className="card-heading">
        <h2>Monthly costs</h2>
        <Link className="text-link" href="/costs">Compare <ArrowRight size={15} /></Link>
      </div>
      <div className="bars">
        {sorted.map(cost => {
          const chosen = result.recommendation.costId === cost.id;
          return <div key={cost.id}>
            <div className="flex flex-wrap justify-between items-center gap-x-2 mb-1.5">
              <span>{cost.name} {chosen && <span className="tag">Best fit</span>}</span>
              <strong className="font-semibold">{money(cost.total)}</strong>
            </div>
            <div className="track"><div className={chosen ? "best" : ""} style={{ width: cost.total / max * 100 + "%" }} /></div>
          </div>;
        })}
      </div>
    </section>
  );
}

export function Dashboard({ result, workload, onReason }: Props & { onReason: () => void }) {
  const { recommendation } = result;
  const plan = result.costs.find(cost => cost.id === recommendation.costId)!;
  const isPaaS = recommendation.service === "PaaS";
  const simulation = isPaaS ? result.paas : result.iaas;
  const details = [
    ["Total users", workload.users, "", Users, "blue"],
    ["Peak traffic", Math.max(...workload.traffic), "req/s", Activity, "violet"],
    ["Storage", workload.storageGB, "GB", Database, "green"],
    ["Data transfer", workload.dataOutGB, "GB", ArrowUpDown, "amber"],
  ] as const;
  return (
    <div className="dashboard">
      <section className="recommendation dash-panel">
        <div className="platform-art" />
        <div className="recommendation-content">
          <div className="kicker"><Sparkles size={17} /> Recommended setup</div>
          <div className="service">
            <h2>{recommendation.service}</h2>
            <span><Cloud size={16} />{recommendation.deployment} cloud</span>
          </div>
          <p className="price">{money(plan.total)} <span>/ month</span></p>
          <button onClick={onReason}>Why this setup? <ArrowRight size={16} /></button>
        </div>
      </section>
      <section className="panel dash-panel workload-summary">
        <div className="card-heading">
          <h2>Workload summary</h2>
          <Link href="/calculator" className="text-link"><Pencil size={14} />Edit</Link>
        </div>
        <div className="workload-grid">
          {details.map(([label, value, unit, Icon, color]) => (
            <div key={label} className="detail">
              <div className={"tile " + color}><Icon size={19} /></div>
              <div><p className="muted">{label}</p><strong>{value.toLocaleString("en-IN")} <small>{unit}</small></strong></div>
            </div>
          ))}
        </div>
      </section>
      <TrafficChart traffic={workload.traffic} />
      <CostSummary result={result} />
      <section className="panel dash-panel elasticity">
        <div className="card-heading">
          <h2>Elasticity overview <span className="model-tag">{isPaaS ? "PaaS" : "IaaS"}</span></h2>
          <Link className="text-link" href="/simulator">Open simulator <ArrowRight size={15} /></Link>
        </div>
        <div className="scaling-grid">
          <div><span className="tile green"><TrendingDown size={21} /></span><div><p>Monthly savings</p><strong>{money(simulation.savings)}</strong></div></div>
          <div><span className="tile blue"><Gauge size={21} /></span><div><p>Fixed capacity wasted</p><strong>{simulation.wastePercent}%</strong></div></div>
          <div><span className="tile amber"><CircleAlert size={21} /></span><div><p>SLA breach hours</p><strong>{simulation.breachHours.length} <small>of {config.hoursPerDay}</small></strong></div></div>
        </div>
      </section>
    </div>
  );
}

export function Costs({ result, workload }: Props) {
  const { recommendation, costs } = result;
  const vm = config.iaas[workload.vmSize];
  return (
    <div className="grid gap-5 min-w-0">
      <section className="panel overflow-hidden">
        <div className="card-heading p-6">
          <h2>Monthly breakdown</h2>
          <Link className="text-link" href="/calculator">Edit workload <Pencil size={14} /></Link>
        </div>
        <div className="table-wrap">
          <table className="w-full text-right tabular-nums">
            <thead><tr><th className="text-left">Model</th><th>Compute</th><th>Storage</th><th>Transfer</th><th>Monthly total</th></tr></thead>
            <tbody>
              {costs.map(cost => <tr key={cost.id} className={recommendation.costId === cost.id ? "bg-blue-50" : ""}>
                <td className="text-left font-medium">{cost.name} {recommendation.costId === cost.id && <span className="tag">Best fit</span>}</td>
                <td>{money(cost.compute)}</td><td>{money(cost.storage)}</td><td>{money(cost.transfer)}</td><td className="font-semibold">{money(cost.total)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <p className="p-6 leading-6 muted">{recommendation.serviceReason} {recommendation.deploymentReason}</p>
      </section>
      <BreakEven key={recommendation.costId} result={result} workload={workload} />
      <section className="panel dash-panel leading-6">
        <h2 className="font-semibold mb-3">What’s included</h2>
        <ul className="list-disc pl-5 space-y-2 text-slate-600">
          <li>IaaS uses {workload.vmSize} VMs at {money(vm.hourly)}/hour. Reserve {result.iaas.hours[0].fixed} for the peak and get {config.reservedDiscount * 100}% off for all {config.billingHours} hours.</li>
          <li>On-demand IaaS and PaaS cover ideal requirements for {config.billingDays} identical days. The simulator bills active instances separately so a missed target never improves this comparison.</li>
          <li>SaaS covers {workload.users} users. On-premise includes peak servers amortised over {config.onPremise.months} months plus monthly upkeep.</li>
          <li>Every row includes {workload.storageGB} GB of storage and {workload.dataOutGB} GB of monthly outbound data. Campus deployment uses the same simulated rates.</li>
        </ul>
        <Link href="/rules" className="text-link mt-4">See rates and formulas <ArrowRight size={15} /></Link>
      </section>
    </div>
  );
}
