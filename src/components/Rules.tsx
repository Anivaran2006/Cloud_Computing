import { Calculator, Cloud, Layers3, ReceiptText, Timer, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cloudwise as config } from "@/config/cloudwise";
import { instancesNeeded } from "@/lib/estimate";
import { money } from "@/lib/format";

const vm = config.iaas.small;
const server = config.onPremise;
const target = config.targetUtilisation * 100;
const discount = config.reservedDiscount * 100;

export function RateCard() {
  const rows = [
    ...Object.entries(config.iaas).map(([size, rate]) => [
      `IaaS · ${size} VM`, `${money(rate.hourly)}/hour`, `${rate.capacity} req/s`,
    ]),
    ["Reserved IaaS", `${discount}% off for ${config.billingHours} hours`, "Same as chosen VM"],
    ["PaaS instance", `${money(config.paas.hourly)}/hour`, `${config.paas.capacity} req/s`],
    ["SaaS", `${money(config.saasPerUser)}/user/month`, "Unlimited"],
    ["On-premise server", `${money(server.purchase)} over ${server.months} months + ${money(server.upkeep)}/month`, `${server.capacity} req/s`],
    ["Storage", `${money(config.storagePerGB)}/GB/month`, "—"],
    ["Data transfer out", `${money(config.transferPerGB)}/GB`, "—"],
  ];
  return (
    <>
      <div className="table-wrap overflow-x-auto">
        <table className="w-full min-w-[500px] text-left">
          <thead>
            <tr><th>Resource</th><th>Price</th><th>Capacity</th></tr>
          </thead>
          <tbody>
            {rows.map(([name, price, capacity]) => (
              <tr key={name}>
                <td className="font-medium">{name}</td>
                <td className="!whitespace-normal">{price}</td>
                <td>{capacity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted mt-4 text-xs leading-5">
        ABES Cloud is fictional. All prices are in Indian rupees. Capacity here is the full rate
        before applying the {target}% utilisation target.
      </p>
    </>
  );
}

function RulePanel({ icon: Icon, title, children }: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <h2 className="mb-5 flex items-center gap-3 text-base font-semibold">
        <span className="rounded-lg bg-[#eef2ff] p-2 text-[#315cff]"><Icon size={19} /></span>
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-6 text-slate-600 [&_strong]:font-semibold [&_strong]:text-slate-900">
        {children}
      </div>
    </section>
  );
}

export function Rules() {
  const perVM = vm.capacity * config.targetUtilisation;
  const requests = Math.floor(perVM) + 1;
  const needed = instancesNeeded(requests, vm.capacity);
  const delay = config.scaleUpDelay;

  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid gap-5 xl:grid-cols-2">
        <RulePanel icon={Layers3} title="Which service fits?">
          <p><strong>Need OS control?</strong> Choose IaaS. You rent virtual machines and manage
            their operating systems. Both on-demand and reserved VMs qualify.</p>
          <p><strong>No OS control?</strong> PaaS also qualifies. You deploy your code and the
            provider runs the platform. If data may leave campus, we also consider SaaS, a ready-made
            app priced per user. Check that it supports the features you need.</p>
          <p><strong>Pick the lowest eligible monthly total.</strong> Ties go to SaaS, then PaaS,
            reserved IaaS and on-demand IaaS. On-premise hardware is a comparison point outside
            the three cloud service models.</p>
        </RulePanel>
        <RulePanel icon={Cloud} title="Where should it run?">
          <p><strong>Public.</strong> If data can leave campus, use a public provider for the
            entire workload.</p>
          <p><strong>Private.</strong> Campus-only data with IaaS means running the virtual
            machines on campus for one organisation.</p>
          <p><strong>Hybrid.</strong> With campus-only data and PaaS, keep records and their
            processing on campus. Only tasks that use no campus data can run on the public
            platform. This assumes those tasks can be separated.</p>
          <p><strong>Community.</strong> Several organisations with common policies share a
            cloud. We don’t select this model because the form cannot establish shared governance.</p>
        </RulePanel>
      </div>

      <RulePanel icon={Calculator} title="From traffic to a monthly estimate">
        <p>Enter a positive whole user count, {config.hoursPerDay} hourly request rates, storage
          and monthly outbound data in GB. Traffic and GB can be zero or fractional. Each numeric
          input is capped at one billion. The API uses small VMs when the size is omitted.</p>
        <div className="rounded-xl bg-[#f3f6ff] px-4 py-3">
          <p className="font-semibold text-[#2445ba]">
            Required instances = max({config.minimumInstances}, round up(requests per second ÷ (capacity × {target}%)))
          </p>
          <p className="mt-1">A small VM handles {perVM} req/s at the target.
            At {requests} req/s we need {needed} VMs. Keeping that rate all month would cost{" "}
            {money(needed * vm.hourly * config.billingHours)} for on-demand compute.</p>
        </div>
        <p><strong>On-demand IaaS and PaaS.</strong> Add the instances required each hour,
          multiply by the hourly price, then repeat the day {config.billingDays} times. We price
          enough capacity to meet the target even if the simulator shows delays.</p>
        <p><strong>Reserved IaaS.</strong> Pay for the peak VM count for all {config.billingHours} hours,
          with a {discount}% discount. <strong>SaaS.</strong> Multiply users by the monthly subscription.
          Traffic does not change its price.</p>
        <p><strong>On-premise.</strong> Size physical servers for the peak at the same target.
          Divide each purchase price by {server.months} months and add monthly power and upkeep
          per server.</p>
        <p><strong>Every total</strong> adds the same storage and outbound charges. We round
          each line to the nearest paise before adding. The rates compare service models. They
          do not price extra campus infrastructure for a private or hybrid setup.</p>
      </RulePanel>

      <RulePanel icon={Timer} title="What happens when traffic changes?">
        <p><strong>Fixed</strong> keeps the day’s highest required count all day.
          <strong> Elastic</strong> starts each day with {config.minimumInstances} active
          instance{config.minimumInstances === 1 ? "" : "s"}. Extra capacity takes {delay} hour{delay === 1 ? "" : "s"} to
          arrive. Pending requests count toward future capacity. We cancel arrivals the workload
          no longer needs.</p>
        <p><strong>IaaS</strong> can start a batch or release surplus VMs immediately on a drop.
          <strong> PaaS</strong> can add or remove at most {config.paas.step} instance per hour.
          Only additions have a startup delay.</p>
        <p><strong>An SLA breach</strong> marks every hour with fewer active instances than
          required. This signals a missed utilisation target. It does not prove that requests
          were lost.</p>
        <p><strong>Fixed waste</strong> is the share of fixed instance-hours above demand.
          Divide fixed minus required instance-hours by fixed instance-hours and multiply by 100.</p>
        <p><strong>Monthly savings</strong> subtract the simulated cost of active instance-hours
          from the cost of fixed peak capacity, using the same hourly rate for {config.billingDays} days.
          Check the breach hours too. Part of the saving can come from running short of capacity.</p>
      </RulePanel>

      <RulePanel icon={ReceiptText} title="ABES Cloud rate card">
        <RateCard />
      </RulePanel>
    </div>
  );
}
