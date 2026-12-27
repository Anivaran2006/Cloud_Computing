"use client";

import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity, ArrowLeftRight, Bookmark, BookOpen, Calculator as CalculatorIcon, ChartColumn,
  Check, ChevronDown, ChevronRight, CircleHelp, FolderOpen, GraduationCap, LayoutDashboard,
  Link2, Menu, Pencil, X,
} from "lucide-react";
import { estimate, type Workload } from "@/lib/estimate";
import { templates } from "@/lib/templates";
import type { Scenario } from "@/lib/scenarios";
import { Calculator } from "./Calculator";
import { Library } from "./Library";
import { Simulator } from "./Simulator";
import { Rules, RateCard } from "./Rules";
import { Dashboard, Costs } from "./Dashboard";
import { Report } from "./Report";

const pages = {
  dashboard: ["Dashboard", LayoutDashboard, "An overview of your cloud workload and estimated costs."],
  calculator: ["Workload calculator", CalculatorIcon, "Define your requirements and the traffic you expect each hour."],
  costs: ["Cost comparison", ChartColumn, "Compare monthly prices for the same workload across five options."],
  simulator: ["Elasticity simulator", Activity, "See how scaling delays affect capacity, cost and service levels."],
  scenarios: ["Saved scenarios", FolderOpen, "Reopen, share and compare the workloads you saved in this browser."],
  compare: ["Compare scenarios", ArrowLeftRight, "Choose two saved workloads to see how their results differ."],
  rules: ["How we decide", CircleHelp, "The rules, assumptions and prices behind each estimate."],
} as const;

type View = keyof typeof pages;
type Draft = { name: string; workload: Workload; saved?: Scenario };
const initial = { name: "College ERP", workload: templates["College ERP"] };
const Context = createContext<{ draft: Draft; setDraft: (draft: Draft) => void } | null>(null);

// Shared layout keeps unsaved edits when moving between the dashboard and detail pages.
export function Workspace({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(initial);
  return <Context.Provider value={{ draft, setDraft }}>{children}</Context.Provider>;
}

function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} aria-label={title} onCancel={close} className="modal">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button className="icon-btn" aria-label="Close" onClick={close}><X size={19} /></button>
      </div>
      {children}
    </dialog>
  );
}

function SaveForm({ draft, onSave }: { draft: Draft; onSave: (scenario: Scenario) => void }) {
  const [name, setName] = useState(draft.name);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/scenarios", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, workload: draft.workload }),
      });
      const body = await response.json();
      if (!response.ok) setError(body.error);
      else onSave(body.scenario);
    } catch {
      setError("Couldn’t save the scenario. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block font-medium">Scenario name
        <input className="field w-full mt-2" maxLength={80} required value={name} onChange={e => setName(e.target.value)} />
      </label>
      <p className="muted leading-6">Anyone with the link can read this snapshot. Leave out private information.</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button className="btn primary" disabled={busy || !name.trim()}><Bookmark size={16} />{busy ? "Saving…" : "Save scenario"}</button>
    </form>
  );
}

export function Screen({ view, shared }: { view: View; shared?: Scenario }) {
  const router = useRouter();
  const { draft, setDraft } = useContext(Context)!;
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<"save" | "rates" | "share" | "reason" | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNow, setSavedNow] = useState(false);

  useEffect(() => {
    if (shared) setDraft({ name: shared.name, workload: shared.workload, saved: shared });
  }, [shared, setDraft]);

  const current = shared ? { ...shared, saved: shared } : draft;
  const { name, workload, saved } = current;
  const result = estimate(workload);
  const { recommendation } = result;
  const [heading, , subtitle] = pages[view];
  const close = () => { setDialog(null); setCopied(false); setSavedNow(false); };
  const shareLink = saved && typeof window !== "undefined" ? window.location.origin + "/scenario/" + saved.id : "";

  function apply(next: Workload, title: string) {
    setDraft({ name: title, workload: next });
    if (shared || view === "calculator") router.push("/");
  }

  function nav(page: View) {
    const [label, Icon] = pages[page];
    return (
      <Link key={page} href={page === "dashboard" ? "/" : "/" + page} onClick={() => setMenu(false)}
        aria-current={page === view ? "page" : undefined} className="nav-link">
        <Icon size={19} />{label}
      </Link>
    );
  }

  const showActions = view === "dashboard" || view === "costs" || view === "simulator";
  const templateName = Object.entries(templates).find(([, t]) => t === workload)?.[0];

  return (
    <div className="shell" onKeyDown={e => { if (e.key === "Escape") setMenu(false); }}>
      {menu && <button className="backdrop" aria-label="Close navigation" onClick={() => setMenu(false)} />}
      <aside className={"sidebar" + (menu ? " open" : "")}>
        <Link href="/" className="brand" onClick={() => setMenu(false)}><span className="brand-mark" />CloudWise</Link>
        <nav aria-label="Main">
          <p className="nav-caption">Workspace</p>
          {nav("dashboard")}{nav("calculator")}{nav("costs")}{nav("simulator")}
          <p className="nav-caption">Scenarios</p>
          {nav("scenarios")}{nav("compare")}
          <p className="nav-caption">Resources</p>
          {nav("rules")}
          <button className="nav-link" onClick={() => { setMenu(false); setDialog("rates"); }}><BookOpen size={19} />ABES rate card</button>
        </nav>
        <div className="profile">
          <span className="avatar">AP</span>
          <div><strong>Aviral Pratap</strong><div className="muted text-xs mt-1">CSE DS-A</div></div>
        </div>
      </aside>
      <div className="mobile-bar">
        <button aria-expanded={menu} aria-label="Open navigation" className="icon-btn" onClick={() => setMenu(true)}><Menu size={22} /></button>
        <Link className="brand" href="/"><span className="brand-mark" />CloudWise</Link>
      </div>
      <main className="main">
        <header className="page-heading">
          <div className="min-w-0">
            <h1>{shared ? shared.name : heading}</h1>
            <p className="muted">{shared ? "Saved scenario · " + new Date(shared.created_at).toLocaleDateString("en-IN", {timeZone: "Asia/Kolkata"}) : subtitle}</p>
          </div>
          {showActions && (
            <div className="actions">
              {!shared && <label className="btn template">
                <GraduationCap size={19} /><span className="truncate">{name}</span><ChevronDown size={15} />
                <select aria-label="Current workload" value={templateName || ""} onChange={e => {
                  const key = e.target.value;
                  if (key === "edit") router.push("/calculator");
                  else apply(templates[key], key);
                }}>
                  {!templateName && <option value="" disabled>{name} (current)</option>}
                  {Object.keys(templates).map(key => <option key={key}>{key}</option>)}
                  <option value="edit">Edit workload…</option>
                </select>
              </label>}
              {shared && <Link href="/calculator" className="btn"><Pencil size={16} />Edit a copy</Link>}
              {saved ? <button className="btn primary" onClick={() => setDialog("share")}><Link2 size={17} />Share link</button>
                : <button className="btn primary" onClick={() => setDialog("save")}><Bookmark size={17} />Save scenario</button>}
            </div>
          )}
        </header>
        {view === "dashboard" && <Dashboard result={result} workload={workload} onReason={() => setDialog("reason")} />}
        {shared && <Report scenario={shared} />}
        {view === "calculator" && <Calculator name={name} workload={workload} onApply={apply} />}
        {view === "costs" && <Costs result={result} workload={workload} />}
        {view === "simulator" && <Simulator key={name} result={result} workload={workload} />}
        {(view === "scenarios" || view === "compare") && <Library compare={view === "compare"} current={saved} />}
        {view === "rules" && <Rules />}
        <footer>Simulated estimates using the fictional <button onClick={() => setDialog("rates")}>ABES Cloud rate card</button>.</footer>
      </main>
      {dialog === "rates" && <Modal title="ABES Cloud rate card" close={close}><RateCard /></Modal>}
      {dialog === "save" && <Modal title="Save scenario" close={close}>
        <SaveForm draft={current} onSave={scenario => {
          setDraft({ name: scenario.name, workload: scenario.workload, saved: scenario });
          setSavedNow(true);
          setDialog("share");
        }} />
      </Modal>}
      {dialog === "share" && saved && <Modal title={savedNow ? "Scenario saved" : "Share scenario"} close={close}>
        <p className="muted mb-3">Anyone with this link can view the saved workload.</p>
        <input aria-label="Scenario URL" value={shareLink} className="field w-full" readOnly onFocus={e => e.target.select()} />
        <div className="flex flex-wrap gap-3 mt-5">
          <button className="btn primary" onClick={async () => {
            try { await navigator.clipboard.writeText(shareLink); setCopied(true); }
            catch { document.querySelector<HTMLInputElement>('input[aria-label="Scenario URL"]')?.select(); }
          }}>{copied ? <Check size={16} /> : <Link2 size={16} />}{copied ? "Copied" : "Copy link"}</button>
          <Link className="btn" href={"/scenario/" + saved.id} onClick={close}>Open scenario <ChevronRight size={16} /></Link>
        </div>
      </Modal>}
      {dialog === "reason" && <Modal title="Why this setup?" close={close}>
        <h3 className="font-semibold">{recommendation.service} service model</h3>
        <p className="muted mt-2 mb-5 leading-6">{recommendation.serviceReason}</p>
        <h3 className="font-semibold">{recommendation.deployment} cloud</h3>
        <p className="muted mt-2 mb-5 leading-6">{recommendation.deploymentReason}</p>
        <Link className="btn primary" href="/rules">See all rules <ChevronRight size={16} /></Link>
      </Modal>}
    </div>
  );
}
