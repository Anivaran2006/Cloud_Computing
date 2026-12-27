"use client";

import { FileText, Printer } from "lucide-react";
import { cloudwise } from "@/config/cloudwise";
import { estimate } from "@/lib/estimate";
import { hourLabel, money } from "@/lib/format";
import type { Scenario } from "@/lib/scenarios";
import "./report.css";

// An SVG keeps the bars sharp in the PDF even when background printing is off.
function DailyTraffic({ traffic }: { traffic: number[] }) {
  const peak = Math.max(...traffic);
  const slot = 672 / traffic.length;
  return (
    <svg viewBox="0 0 672 84" role="img" aria-label="Hourly requests per second">
      <path d="M0 61H672" stroke="#b9c6db" />
      {traffic.map((value, hour) => {
        const height = peak ? (value / peak) * 56 : 0;
        return (
          <g key={hour} transform={`translate(${slot * (hour + 0.5)},0)`}>
            <rect x="-9" y={61 - height} width="18" height={height} rx="2"
              fill={value === peak ? "#224fdb" : "#83a2ef"} />
            {hour % 3 === 0 && <text y="79" textAnchor="middle" fontSize="10" fill="#425670">{hourLabel(hour)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function Report({ scenario }: { scenario: Scenario }) {
  const { workload, name, created_at } = scenario;
  const { recommendation, costs, iaas, paas } = estimate(workload);
  const plans = { IaaS: iaas, PaaS: paas };
  const saved = new Date(created_at).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
  });

  return (
    <>
      <section className="panel mt-5 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <FileText size={18} className="text-blue-600" aria-hidden="true" /> Saved scenario report
          </h2>
          <p className="muted mt-1">Choose “Save as PDF” in the print dialog to keep a copy.</p>
        </div>
        <button type="button" className="btn" onClick={() => window.print()}>
          <Printer size={17} aria-hidden="true" /> Print or save PDF
        </button>
      </section>

      <article className="scenario-report">
        <header>
          <strong>CloudWise</strong>
          <span>Scenario report · Saved {saved}</span>
        </header>
        <h1>{name}</h1>
        <section className="report-advice">
          <h2>{recommendation.deployment} cloud · {recommendation.service}</h2>
          <p>{recommendation.serviceReason} {recommendation.deploymentReason}</p>
        </section>

        <h2>Workload</h2>
        <dl>
          <div><dt>Users</dt><dd>{workload.users.toLocaleString("en-IN")}</dd></div>
          <div><dt>Peak traffic</dt><dd>{Math.max(...workload.traffic)} req/s</dd></div>
          <div><dt>Storage</dt><dd>{workload.storageGB} GB</dd></div>
          <div><dt>Monthly data out</dt><dd>{workload.dataOutGB} GB</dd></div>
        </dl>
        <p>IaaS VM size · {workload.vmSize} &nbsp; / &nbsp; OS control · {workload.osControl ? "required" : "optional"}
          &nbsp; / &nbsp; Campus storage · {workload.campusData ? "required" : "optional"}</p>
        <DailyTraffic traffic={workload.traffic} />

        <h2>Monthly cost comparison</h2>
        <table>
          <thead>
            <tr><th>Option</th><th>Compute</th><th>Storage</th><th>Transfer</th><th>Total</th></tr>
          </thead>
          <tbody>
            {costs.map(row => (
              <tr key={row.id} className={row.id === recommendation.costId ? "report-best" : ""}>
                <td>{row.name}</td><td>{money(row.compute)}</td><td>{money(row.storage)}</td>
                <td>{money(row.transfer)}</td><td><strong>{money(row.total)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>On-demand IaaS and PaaS cover required capacity for {cloudwise.billingDays} identical days.
          Reserved IaaS bills peak capacity for {cloudwise.billingHours} hours at a {cloudwise.reservedDiscount * 100}% discount.</p>

        <h2>Elastic scaling over {cloudwise.hoursPerDay} hours</h2>
        <table>
          <thead>
            <tr><th>Model</th><th>Fixed waste</th><th>Fixed compute</th><th>Elastic compute</th><th>Monthly savings</th></tr>
          </thead>
          <tbody>
            {Object.entries(plans).map(([model, plan]) => (
              <tr key={model}>
                <td>{model}</td><td>{plan.wastePercent}%</td><td>{money(plan.fixedCost)}</td>
                <td>{money(plan.elasticCost)}</td><td><strong>{money(plan.savings)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>Elastic compute bills active instances. A {cloudwise.scaleUpDelay}-hour startup delay can leave too few
          instances to meet the {cloudwise.targetUtilisation * 100}% utilisation target. PaaS scales by up to
          {" "}{cloudwise.paas.step} {cloudwise.paas.step === 1 ? "instance" : "instances"} per hour.</p>
        {Object.entries(plans).map(([model, plan]) => (
          <p key={model}><strong>{model} SLA breaches</strong> · {plan.breachHours.map(hourLabel).join(", ") || "None"}</p>
        ))}
        <footer>All estimates use the fictional ABES Cloud rate card. Amounts are in Indian rupees.</footer>
      </article>
    </>
  );
}
