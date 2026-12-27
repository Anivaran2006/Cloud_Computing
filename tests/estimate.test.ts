import assert from "node:assert/strict";
import test from "node:test";
import { cloudwise as config } from "../src/config/cloudwise";
import { estimate, instancesNeeded, validateWorkload, type Workload } from "../src/lib/estimate";

const flat = (rate: number): number[] => Array(config.hoursPerDay).fill(rate);
const sample: Workload = {
  users: 10,
  traffic: flat(0),
  storageGB: 17.5,
  dataOutGB: 10.25,
  osControl: false,
  campusData: false,
  vmSize: "small",
};

test("minimum and inclusive 70% capacity boundaries hold for every instance size", () => {
  for (const { capacity } of [...Object.values(config.iaas), config.paas]) {
    const threshold = capacity * config.targetUtilisation;
    assert.equal(instancesNeeded(0, capacity), config.minimumInstances);
    assert.equal(instancesNeeded(threshold, capacity), 1);
    assert.equal(instancesNeeded(threshold + 0.01, capacity), 2);
    assert.equal(instancesNeeded(threshold * 3, capacity), 3);
  }
});

test("a zero-traffic day still incurs minimum compute plus monthly storage and transfer", () => {
  const { costs, iaas, paas } = estimate(sample);
  // An independent calculation from the published ABES rate card.
  assert.deepEqual(costs.map((row) => row.compute), [2880, 1728, 4320, 1500, 9666.67]);
  assert.deepEqual(costs.map((row) => row.total), [2966.25, 1814.25, 4406.25, 1586.25, 9752.92]);
  for (const row of costs) {
    assert.equal(row.storage, 35);
    assert.equal(row.transfer, 51.25);
  }
  for (const simulation of [iaas, paas]) {
    assert.equal(simulation.hours.length, config.hoursPerDay);
    assert(simulation.hours.every((hour) => hour.active === 1 && hour.fixed === 1));
    assert.deepEqual(simulation.breachHours, []);
    assert.equal(simulation.wastePercent, 0);
    assert.equal(simulation.savings, 0);
  }
});

test("fractional GB charges round to the nearest paise before adding the line items", () => {
  const { costs } = estimate({ ...sample, storageGB: 0.5025, dataOutGB: 0.201 });
  assert.equal(costs[0].storage, 1.01);
  assert.equal(costs[0].transfer, 1.01);
  assert.equal(costs[0].total, 2882.02);
});

test("reserve peak VMs at a 40% discount for all 720 hours even for a one-hour peak", () => {
  const traffic = flat(0);
  traffic[23] = 300;
  const { costs, iaas } = estimate({ ...sample, traffic });
  assert.equal(costs[0].compute, (23 + 5) * 4 * 30);
  assert.equal(costs[1].compute, 5 * 4 * 720 * 0.6);
  assert.equal(costs[2].compute, (23 + 3) * 6 * 30);
  assert.equal(costs[4].compute, 19333.33); // two servers, rounding once
  assert.deepEqual(iaas.breachHours, [23]);
  assert.equal(iaas.hours[23].active, 1);
});

test("all VM sizes use their own capacity and price while PaaS stays unchanged", () => {
  for (const vmSize of Object.keys(config.iaas) as Workload["vmSize"][]) {
    const { hourly, capacity } = config.iaas[vmSize];
    const { iaas, costs } = estimate({ ...sample, traffic: flat(281), vmSize });
    const fixed = instancesNeeded(281, capacity);
    assert.equal(iaas.hours[0].fixed, fixed);
    assert.equal(costs[0].compute, fixed * hourly * config.billingHours);
    assert.equal(costs[1].compute, costs[0].compute * (1 - config.reservedDiscount));
    assert.equal(costs[2].compute, 3 * config.paas.hourly * config.billingHours);
    assert.deepEqual(iaas.breachHours, [0]);
  }
});

test("IaaS waits one hour, activates a batch, then scales down immediately", () => {
  const traffic = flat(0);
  traffic.fill(420, 1, 5);
  const { iaas } = estimate({ ...sample, traffic });
  assert.deepEqual(iaas.hours.slice(0, 6).map((h) => h.active), [1, 1, 6, 6, 6, 1]);
  assert.deepEqual(iaas.breachHours, [1]);
  assert.equal(iaas.wastePercent, 69.44); // 100 unused out of 144 fixed instance-hours
  assert.equal(iaas.idealCost, 44 * 4 * 30);
  assert.equal(iaas.elasticCost, 39 * 4 * 30);
  assert.equal(iaas.savings, (144 - 39) * 4 * 30);
});

test("PaaS changes one instance at a time in both directions and records every miss", () => {
  const traffic = flat(0);
  traffic.fill(420, 1, 5);
  const { paas } = estimate({ ...sample, traffic });
  assert.deepEqual(paas.hours.slice(0, 8).map((h) => h.active), [1, 1, 2, 3, 4, 3, 2, 1]);
  assert.deepEqual(paas.breachHours, [1, 2, 3]);
  assert.equal(paas.elasticCost, 33 * 6 * 30);
  assert.equal(paas.idealCost, 36 * 6 * 30);
});

test("a spike that ends before boot completes cancels unneeded arrivals", () => {
  const traffic = flat(0);
  traffic[4] = 200;
  traffic[6] = 71;
  const { iaas, paas } = estimate({ ...sample, traffic });
  assert.deepEqual(iaas.breachHours, [4, 6]); // 71 exceeds the target, even if below raw capacity.
  assert.deepEqual(paas.breachHours, [4]);
  assert(iaas.hours.every((h) => h.active === config.minimumInstances));
});

test("recommendations apply eligibility before price and prefer SaaS on ties", () => {
  const traffic = flat(90);
  traffic[7] = 210;
  const workload = { ...sample, users: 30, traffic };
  const open = estimate(workload);
  assert.equal(open.costs[2].total, open.costs[3].total);
  assert.equal(open.recommendation.service, "SaaS");
  assert.equal(open.recommendation.deployment, "Public");
  const campus = estimate({ ...workload, campusData: true }).recommendation;
  assert.equal(campus.service, "PaaS");
  assert.equal(campus.deployment, "Hybrid");
  const os = estimate({ ...workload, users: 1, osControl: true, campusData: true }).recommendation;
  assert.equal(os.service, "IaaS");
  assert.equal(os.costId, "reserved");
  assert.equal(os.deployment, "Private");
  assert.equal(estimate({ ...sample, users: 100, traffic: flat(0).fill(300, 1, 2) }).recommendation.costId, "onDemand");
});

test("validateWorkload requires exactly 24 finite non-negative hourly values", () => {
  for (const traffic of [null, "24", flat(0).slice(1), [...flat(0), 0], Array(24),
    flat(-1), flat(NaN), flat(Infinity), flat(0).fill(-0.01, 23)]) {
    assert.throws(() => validateWorkload({ ...sample, traffic }), /traffic/i);
  }
});

test("reject invalid fields without coercion, default an omitted VM, discard unknown keys", () => {
  for (const input of [null, [], 1, {}, ...[
    { users: 0 }, { users: 1.5 }, { users: "10" }, { users: 1e20 },
    { storageGB: -1 }, { dataOutGB: "0" }, { dataOutGB: null },
    { osControl: 1 }, { campusData: "false" }, { vmSize: "toString" }, { vmSize: null },
  ].map((changes) => ({ ...sample, ...changes }))]) {
    assert.throws(() => validateWorkload(input));
  }
  assert.deepEqual(validateWorkload({ ...sample, vmSize: undefined, extra: "ignore" }), sample);
});
