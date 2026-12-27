import { cloudwise as config } from "../config/cloudwise";

export type VmSize = keyof typeof config.iaas;
export type Workload = {
  users: number;
  traffic: number[];
  storageGB: number;
  dataOutGB: number;
  osControl: boolean;
  campusData: boolean;
  vmSize: VmSize;
};

export type CostId = "onDemand" | "reserved" | "paas" | "saas" | "onPremise";
export type Cost = {
  id: CostId;
  name: string;
  compute: number;
  storage: number;
  transfer: number;
  total: number;
};

export type Recommendation = {
  service: "IaaS" | "PaaS" | "SaaS";
  deployment: "Public" | "Private" | "Hybrid" | "Community";
  serviceReason: string;
  deploymentReason: string;
  costId: CostId;
};

// A bound also prevents valid JSON numbers from overflowing a monthly total.
const maxInput = 1_000_000_000;

function quantity(input: unknown, field: string): number {
  if (typeof input !== "number" || !Number.isFinite(input) || input < 0 || input > maxInput) {
    throw new Error(`${field} must be a number between 0 and ${maxInput}.`);
  }
  return input;
}

// Return just the fields we use. The UI, API and saved workloads share this contract.
export function validateWorkload(input: unknown): Workload {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Provide a workload as a JSON object.");
  }
  const data = input as Record<string, unknown>;
  const { users } = data;
  if (typeof users !== "number" || !Number.isInteger(users) || users < 1 || users > maxInput) {
    throw new Error(`Enter a whole number of users between 1 and ${maxInput}.`);
  }
  if (!Array.isArray(data.traffic) || data.traffic.length !== config.hoursPerDay) {
    throw new Error(`Enter exactly ${config.hoursPerDay} hourly traffic values.`);
  }
  const traffic = Array.from(data.traffic, (value, hour) =>
    quantity(value, `Traffic at ${hour}:00`),
  );
  if (typeof data.osControl !== "boolean" || typeof data.campusData !== "boolean") {
    throw new Error("Set osControl and campusData to true or false.");
  }
  const vmSize = data.vmSize === undefined ? "small" : data.vmSize;
  if (vmSize !== "small" && vmSize !== "medium" && vmSize !== "large") {
    throw new Error("Choose small, medium or large for vmSize.");
  }
  return {
    users,
    traffic,
    storageGB: quantity(data.storageGB, "Storage (GB)"),
    dataOutGB: quantity(data.dataOutGB, "Data out (GB)"),
    osControl: data.osControl,
    campusData: data.campusData,
    vmSize,
  };
}

export function instancesNeeded(requests: number, capacity: number) {
  const target = capacity * config.targetUtilisation;
  return Math.max(config.minimumInstances, Math.ceil(requests / target));
}

function round(value: number) {
  // Correct small floating-point errors at half-paise boundaries, e.g. ₹1.005.
  return Math.round((value + value * Number.EPSILON) * 100) / 100;
}

type Instance = { capacity: number; hourly: number; step?: number };

function simulate(traffic: number[], instance: Instance) {
  const requiredByHour = traffic.map((r) => instancesNeeded(r, instance.capacity));
  const fixed = Math.max(...requiredByHour);
  const step = instance.step ?? Infinity; // IaaS can add a whole batch.
  let active = config.minimumInstances;
  const pending = Array<number>(config.scaleUpDelay).fill(0);

  const hours = requiredByHour.map((required, hour) => {
    // Request only missing instances, including those already starting up.
    const starting = pending.reduce((sum, count) => sum + count, 0);
    const missing = Math.max(0, required - active - starting);
    pending.push(Math.min(step, missing));
    const ready = pending.shift() ?? 0;

    // Cancel unneeded arrivals. Scale-down has no delay, but PaaS still moves by one.
    active = required < active
      ? Math.max(required, active - step)
      : Math.min(required, active + ready);

    return {
      hour, requests: traffic[hour], required, active, fixed,
      breach: active < required, // Misses the target. Does not imply dropped requests.
    };
  });

  const fixedHours = fixed * config.hoursPerDay;
  const requiredHours = hours.reduce((sum, h) => sum + h.required, 0);
  const activeHours = hours.reduce((sum, h) => sum + h.active, 0);
  const monthlyCost = (dailyHours: number) => round(dailyHours * instance.hourly * config.billingDays);
  const fixedCost = monthlyCost(fixedHours);
  const elasticCost = monthlyCost(activeHours);
  return {
    hours,
    breachHours: hours.filter((h) => h.breach).map((h) => h.hour),
    fixedCost,
    elasticCost,
    idealCost: monthlyCost(requiredHours),
    wastePercent: round(100 * (fixedHours - requiredHours) / fixedHours),
    savings: round(fixedCost - elasticCost),
  };
}

export type Simulation = ReturnType<typeof simulate>;

function recommend(workload: Workload, costs: Cost[]): Recommendation {
  const { osControl, campusData } = workload;
  // Rank a copy of eligible options. Earlier entries win when prices tie.
  const eligible: CostId[] = ["reserved", "onDemand"];
  if (!osControl) eligible.unshift("paas");
  if (!osControl && !campusData) eligible.unshift("saas");
  const choices = eligible.map((id) => costs.find((row) => row.id === id)!);
  const best = choices.reduce((a, b) => a.total <= b.total ? a : b);
  const service = best.id === "saas" ? "SaaS" : best.id === "paas" ? "PaaS" : "IaaS";
  const constraint = osControl
    ? "Only IaaS gives you OS control."
    : campusData
      ? "Campus data rules exclude hosted SaaS. You don’t need OS control."
      : "You don’t need OS control or campus storage.";
  const deployment = !campusData ? "Public" : service === "PaaS" ? "Hybrid" : "Private";
  const deploymentReason = {
    Public: "Your data can leave campus, so a public provider can host the whole workload.",
    Private: "Keep the VMs and their data on campus in a private cloud.",
    Hybrid: "Keep data and processing on campus. Use public PaaS only for stateless tasks without campus data.",
  }[deployment];
  return {
    service,
    deployment,
    costId: best.id,
    serviceReason: `${constraint} ${best.name} has the lowest eligible estimate at ₹${best.total.toLocaleString("en-IN")}/month.`,
    deploymentReason,
  };
}

export function estimate(workload: Workload) {
  const vm = config.iaas[workload.vmSize];
  const iaas = simulate(workload.traffic, vm);
  const paas = simulate(workload.traffic, config.paas);
  const peakVMs = iaas.hours[0].fixed;
  const server = config.onPremise;
  const servers = instancesNeeded(Math.max(...workload.traffic), server.capacity);

  // Charge every model the same storage and outbound rates. Round each line once.
  const storage = round(workload.storageGB * config.storagePerGB);
  const transfer = round(workload.dataOutGB * config.transferPerGB);
  function price(id: CostId, name: string, amount: number): Cost {
    const compute = round(amount);
    return { id, name, compute, storage, transfer, total: round(compute + storage + transfer) };
  }

  // Compare capacity that actually meets the target. Delayed scaling is a separate simulation.
  const costs = [
    price("onDemand", "On-demand IaaS", iaas.idealCost),
    price("reserved", "Reserved IaaS", peakVMs * vm.hourly * config.billingHours * (1 - config.reservedDiscount)),
    price("paas", "PaaS", paas.idealCost),
    price("saas", "SaaS", workload.users * config.saasPerUser),
    price("onPremise", "On-premise", servers * (server.purchase / server.months + server.upkeep)),
  ];
  return { costs, recommendation: recommend(workload, costs), iaas, paas };
}

export type Estimate = ReturnType<typeof estimate>;
