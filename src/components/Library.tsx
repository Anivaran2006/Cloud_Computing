"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight, ArrowRightLeft, Check, ChevronRight, CloudOff, Copy,
  FolderOpen, Link2, LoaderCircle, RefreshCw,
} from "lucide-react";
import { estimate } from "@/lib/estimate";
import { hourLabel, money } from "@/lib/format";
import type { Scenario } from "@/lib/scenarios";

function savedDate(scenario: Scenario) {
  return new Date(scenario.created_at).toLocaleString("en-IN", {
    dateStyle: "medium", timeStyle: "short",
  });
}

function summary(scenario: Scenario) {
  const result = estimate(scenario.workload);
  const plan = result.costs.find(cost => cost.id === result.recommendation.costId)!;
  return { ...result, plan, ...scenario };
}

function SavedCard({ scenario }: { scenario: Scenario }) {
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  const { workload, recommendation, plan } = summary(scenario);
  const path = `/scenario/${scenario.id}`;

  async function copyLink() {
    const url = location.origin + path;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setLink(url);
    }
  }

  return (
    <article className="panel flex min-w-0 flex-col p-5">
      <h2 className="text-base font-semibold wrap-anywhere">
        <Link className="hover:underline" href={path}>{scenario.name}</Link>
      </h2>
      <p className="muted mt-1 text-xs">{savedDate(scenario)}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <strong className="text-2xl tracking-tight">{money(plan.total)}</strong>
        <span className="muted">/ month</span>
      </div>
      <p className="mt-1 font-medium text-[#315cff]">{plan.name} · {recommendation.deployment}</p>
      <p className="muted mt-2 mb-5">
        {workload.users.toLocaleString("en-IN")} users · {Math.max(...workload.traffic).toLocaleString("en-IN")} req/s peak
      </p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <button className="btn" onClick={copyLink}>
          {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy link"}
        </button>
        <Link className="flex items-center gap-1 font-semibold text-[#315cff] hover:underline" href={path}>
          Open <ChevronRight size={16} />
        </Link>
      </div>
      {link && <input className="field mt-3" aria-label="Copy this share link" readOnly value={link} onFocus={e => e.target.select()} />}
    </article>
  );
}

function Results({ left, right }: { left: Scenario; right: Scenario }) {
  const [a, b] = [summary(left), summary(right)];
  const [showHours, setShowHours] = useState(false);
  const formatHours = (hours: number[]) => hours.map(hourLabel).join(", ") || "None";
  const row = (label: string, value: (scenario: typeof a) => string) => (
    <tr key={label} className="border-t border-slate-100 align-top">
      <th scope="row" className="muted px-5 py-3 font-medium">{label}</th>
      {[a, b].map(s => <td key={s.id} className="px-5 py-3 tabular-nums">{value(s)}</td>)}
    </tr>
  );
  const section = (title: string) => (
    <tr><th colSpan={3} className="bg-slate-50 px-5 py-3 font-semibold">{title}</th></tr>
  );
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full min-w-[590px] table-fixed text-left">
        <thead>
          <tr className="align-top">
            <th className="px-5 py-5 font-semibold">Recommended plan</th>
            {[a, b].map(s => (
              <th key={s.id} scope="col" className="px-5 py-5 wrap-anywhere">
                <Link href={`/scenario/${s.id}`} className="font-semibold text-[#315cff] hover:underline">
                  {s.name} <ArrowRight size={14} className="inline" />
                </Link>
                <div className="mt-2 text-xl tracking-tight">{money(s.plan.total)} <span className="muted text-xs font-normal">/ mo</span></div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row("Service plan", s => s.plan.name)}
          {row("Deployment", s => s.recommendation.deployment)}
          {section("Workload")}
          {row("Users", s => s.workload.users.toLocaleString("en-IN"))}
          {row("Peak traffic", s => Math.max(...s.workload.traffic).toLocaleString("en-IN") + " req/s")}
          {row("VM size", s => s.workload.vmSize)}
          {row("Storage", s => s.workload.storageGB + " GB")}
          {row("Monthly data out", s => s.workload.dataOutGB + " GB")}
          {row("OS control", s => s.workload.osControl ? "Required" : "Optional")}
          {row("Data on campus", s => s.workload.campusData ? "Required" : "Optional")}
          {section("Monthly costs")}
          {a.costs.map((cost, i) => row(cost.name, s => money(s.costs[i].total)))}
          {section("Elastic scaling")}
          {row("IaaS savings / month", s => money(s.iaas.savings))}
          {row("IaaS breach hours", s => formatHours(s.iaas.breachHours))}
          {row("PaaS savings / month", s => money(s.paas.savings))}
          {row("PaaS breach hours", s => formatHours(s.paas.breachHours))}
          <tr>
            <td colSpan={3} className="border-t border-slate-100">
              <button className="flex w-full items-center gap-1 px-5 py-4 font-semibold text-[#315cff]" aria-expanded={showHours} onClick={() => setShowHours(!showHours)}>
                <ChevronRight size={16} className={showHours ? "rotate-90" : ""} />
                Hourly traffic (req/s)
              </button>
            </td>
          </tr>
          {showHours && a.workload.traffic.map((_, i) => row(hourLabel(i), s => s.workload.traffic[i].toLocaleString("en-IN")))}
        </tbody>
      </table>
    </div>
  );
}

function Comparison({ scenarios }: { scenarios: Scenario[] }) {
  const [shared, setShared] = useState<Scenario[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const options = [...scenarios, ...shared.filter(s => !scenarios.some(saved => saved.id === s.id))];
  const left = options.find(s => s.id === selected[0]) ?? options[0];
  const right = options.find(s => s.id === selected[1]) ?? options.find(s => s.id !== left?.id);

  function choose(side: number, id: string) {
    // Selecting the other column's scenario swaps columns instead of comparing it to itself.
    if (id === (side === 0 ? right?.id : left?.id) && right) {
      setSelected([right.id, left.id]);
    } else {
      setSelected(side === 0 ? [id, right?.id ?? ""] : [left.id, id]);
    }
  }

  async function addLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = String(new FormData(form).get("link")).trim();
    const id = input.match(/^(?:https?:\/\/[^/]+)?\/scenario\/([^/?#]+)\/?(?:[?#].*)?$/i)?.[1] ?? input;
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      setError("Paste a scenario link or the UUID at the end of it.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      // Always read from this app's API, regardless of the link's hostname.
      const response = await fetch(`/api/scenarios/${id}`);
      const data = await response.json();
      if (!response.ok) {
        setError(data.error);
        return;
      }
      const scenario: Scenario = data.scenario;
      if (!options.some(s => s.id === scenario.id)) setShared([...shared, scenario]);
      if (left?.id !== scenario.id) choose(left ? 1 : 0, scenario.id);
      form.reset();
    } catch {
      setError("Could not open that scenario. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="panel space-y-5 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {[left, right].map((scenario, i) => (
            <label className="flex min-w-0 flex-col gap-2 font-semibold" key={i}>
              Scenario {i === 0 ? "A" : "B"}
              <select className="field w-full font-normal" disabled={!scenario || loading} value={scenario?.id ?? ""} onChange={e => choose(i, e.target.value)}>
                {!scenario && <option value="">Save or add a scenario</option>}
                {options.map(s => <option key={s.id} value={s.id}>{s.name} · {savedDate(s)}</option>)}
              </select>
            </label>
          ))}
        </div>
        <form onSubmit={addLink} className="flex flex-col gap-2 sm:flex-row">
          <input className="field min-w-0 flex-1" aria-label="Shared scenario URL or UUID" placeholder="Paste a shared scenario URL or UUID" name="link" required />
          <button className="btn" disabled={loading}>
            {loading ? <LoaderCircle size={16} className="animate-spin" /> : <Link2 size={16} />} Add scenario
          </button>
        </form>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </section>
      {left && right ? <Results left={left} right={right} /> : (
        <p className="muted py-6 text-center">Save two workloads or add shared links to see a side-by-side comparison.</p>
      )}
    </>
  );
}

export function Library({ compare, current }: { compare: boolean; current?: Scenario }) {
  const [saved, setSaved] = useState<Scenario[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/scenarios", { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!response.ok) setError(data.error);
        else setSaved(data.scenarios);
      } catch {
        if (!controller.signal.aborted) setError("Could not load your scenarios. Check your connection and try again.");
      }
    }
    load();
    return () => controller.abort();
  }, [attempt, current?.id]);

  if (error) return (
    <div className="panel flex flex-col items-center gap-4 p-10 text-center" role="alert">
      <CloudOff className="text-slate-400" size={32} />
      <p className="muted max-w-md">{error}</p>
      <button className="btn" onClick={() => { setError(""); setSaved(null); setAttempt(attempt + 1); }}>
        <RefreshCw size={15} /> Retry
      </button>
    </div>
  );
  if (!saved) return (
    <div role="status" className="panel muted flex items-center justify-center gap-2 p-10">
      <LoaderCircle className="animate-spin" size={18} /> Loading scenarios…
    </div>
  );
  const scenarios = current && !saved.some(s => s.id === current.id) ? [current, ...saved] : saved;
  if (compare) return <div className="space-y-5 text-sm"><Comparison scenarios={scenarios} /></div>;
  if (!scenarios.length) return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="mb-2 rounded-2xl bg-blue-50 p-4 text-[#315cff]"><FolderOpen size={28} /></span>
      <h2 className="text-lg font-semibold">No saved scenarios yet</h2>
      <p className="muted mb-3 max-w-sm text-sm">Set up a workload and save it to get a shareable link and compare estimates here.</p>
      <Link href="/calculator" className="btn primary">Set up workload <ArrowRight size={16} /></Link>
    </div>
  );
  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="muted">Keep a copy of your links to open scenarios on another device.</p>
        <Link className="btn" href="/compare"><ArrowRightLeft size={16} /> Compare scenarios</Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {scenarios.map(s => <SavedCard key={s.id} scenario={s} />)}
      </div>
    </div>
  );
}
