"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { cloudwise } from "@/config/cloudwise";
import { validateWorkload, type Workload } from "@/lib/estimate";
import { hourLabel } from "@/lib/format";
import { templates } from "@/lib/templates";

type Props = {
  workload: Workload;
  name: string;
  onApply: (next: Workload, name: string) => void;
};

// Strings let a user clear a field while editing without turning it into zero.
function editable(workload: Workload, name: string) {
  return {
    ...workload, name,
    users: String(workload.users),
    storageGB: String(workload.storageGB),
    dataOutGB: String(workload.dataOutGB),
    traffic: workload.traffic.map(String),
  };
}

const quantities = [
  ["users", "Number of users"],
  ["storageGB", "Storage (GB)"],
  ["dataOutGB", "Monthly data out (GB)"],
] as const;

const requirements = [
  ["osControl", "Require OS-level control", "Install system software or manage the operating system."],
  ["campusData", "Keep data on campus", "Store and process sensitive data within campus boundaries."],
] as const;

export function Calculator({ workload, name, onApply }: Props) {
  const [draft, setDraft] = useState(() => editable(workload, name));
  const [error, setError] = useState("");
  const [activeHour, setActiveHour] = useState<number | null>(null);

  function update(fields: Partial<typeof draft>) {
    setDraft({ ...draft, ...fields });
    setError("");
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.name.trim()) return setError("Enter a name for this workload.");
    try {
      const next = validateWorkload({
        ...draft,
        users: Number(draft.users),
        storageGB: Number(draft.storageGB),
        dataOutGB: Number(draft.dataOutGB),
        traffic: draft.traffic.map(Number),
      });
      onApply(next, draft.name.trim());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Check your workload values.");
    }
  }

  const traffic = draft.traffic.map(value => Math.max(0, Number(value)));
  const peak = Math.max(...traffic);

  return (
    <form onSubmit={apply} className="space-y-5 text-sm">
      <section className="panel p-5 sm:p-6" aria-labelledby="details">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="details" className="text-lg font-semibold">Workload details</h2>
          <select aria-label="Load a workload template" className="field min-w-0 sm:max-w-55" value=""
            onChange={event => {
              const key = event.target.value;
              if (key) update(editable(templates[key], key));
            }}>
            <option value="" disabled>Load a template</option>
            {Object.keys(templates).map(key => <option key={key}>{key}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid min-w-0 gap-2 font-medium sm:col-span-2">
            Workload name
            <input className="field min-w-0" required maxLength={80} pattern=".*\S.*"
              title="Enter a workload name" value={draft.name}
              onChange={event => update({ name: event.target.value })} />
          </label>
          {quantities.map(([field, label]) => (
            <label key={field} className="grid min-w-0 gap-2 font-medium">
              {label}
              <input className="field min-w-0" required type="number" min={field === "users" ? 1 : 0}
                step={field === "users" ? 1 : "any"} value={draft[field]}
                onChange={event => update({ [field]: event.target.value })} />
            </label>
          ))}
          <label className="grid min-w-0 gap-2 font-medium">
            IaaS VM size
            <select className="field min-w-0" value={draft.vmSize}
              onChange={event => update({ vmSize: event.target.value as Workload["vmSize"] })}>
              {Object.entries(cloudwise.iaas).map(([size, vm]) => (
                <option key={size} value={size}>
                  {size[0].toUpperCase() + size.slice(1)} · {vm.capacity} req/s · ₹{vm.hourly}/h
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-6 grid gap-5 border-t border-slate-200 pt-5 md:grid-cols-2 md:gap-8">
          {requirements.map(([key, title, hint]) => (
            <label key={key} className="relative flex cursor-pointer items-start justify-between gap-4">
              <span>
                <span className="font-medium">{title}</span>
                <span className="muted mt-1 block text-[13px] leading-5">{hint}</span>
              </span>
              <input className="peer absolute right-0 top-0.5 h-6 w-11 cursor-pointer opacity-0" type="checkbox" role="switch"
                checked={draft[key]} onChange={event => update({ [key]: event.target.checked })} />
              <span aria-hidden="true" className="mt-0.5 h-6 w-11 shrink-0 rounded-full bg-slate-300 p-1
                after:block after:size-4 after:rounded-full after:bg-white after:shadow-sm
                peer-checked:bg-[#315cff] peer-checked:after:translate-x-5
                peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600 peer-focus-visible:ring-offset-2" />
            </label>
          ))}
        </div>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="traffic">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="traffic" className="text-lg font-semibold">24-hour traffic</h2>
            <p className="muted mt-1">Enter average requests per second for each hour.</p>
          </div>
          <p className="text-sm font-medium text-[#315cff] tabular-nums">
            {activeHour === null
              ? "Peak " + peak.toLocaleString("en-IN")
              : hourLabel(activeHour) + " · " + traffic[activeHour].toLocaleString("en-IN")} req/s
          </p>
        </div>
        <div aria-hidden="true" className="my-5">
          <div className="flex h-24 items-end gap-1 border-b border-slate-200 sm:gap-2">
            {traffic.map((value, hour) => (
              <label key={hour} htmlFor={"hour-" + hour}
                className="flex h-full min-w-0 flex-1 cursor-pointer items-end"
                onMouseEnter={() => setActiveHour(hour)} onMouseLeave={() => setActiveHour(null)}>
                <span className={`w-full rounded-t-sm ${hour === activeHour || (peak && value === peak)
                  ? "bg-[#315cff]" : "bg-[#a7beff]"}`}
                  style={{ height: peak ? (100 * value / peak) + "%" : 0 }} />
              </label>
            ))}
          </div>
          <div className="muted mt-2 flex justify-between text-xs tabular-nums">
            {[0, 6, 12, 18, 23].map(hour => <span key={hour}>{hourLabel(hour)}</span>)}
          </div>
        </div>
        <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-12">
          {draft.traffic.map((value, hour) => (
            <label key={hour} className="grid min-w-0 gap-1.5 text-center">
              <span className="muted text-xs tabular-nums">{hourLabel(hour)}</span>
              <input id={"hour-" + hour} type="number" required min={0} step="any"
                aria-label={hourLabel(hour) + " requests per second"} value={value}
                className="field min-w-0 px-1! text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                onFocus={() => setActiveHour(hour)} onBlur={() => setActiveHour(null)}
                onChange={event => {
                  const values = [...draft.traffic];
                  values[hour] = event.target.value;
                  update({ traffic: values });
                }} />
            </label>
          ))}
        </div>
      </section>
      {error && <p role="alert" className="font-medium text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className="btn" onClick={() => update(editable(workload, name))}>
          <RotateCcw size={16} aria-hidden="true" /> Reset
        </button>
        <button type="submit" className="btn primary">
          Apply workload <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
