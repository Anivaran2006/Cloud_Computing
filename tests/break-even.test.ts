import assert from "node:assert/strict";
import test from "node:test";
import { cloudwise } from "../src/config/cloudwise";
import { breakEven } from "../src/lib/break-even";
import { estimate, type Workload } from "../src/lib/estimate";

function compare(users: number, peak = 0) {
  const workload: Workload = {
    users, traffic: Array(cloudwise.hoursPerDay).fill(0),
    storageGB: 0.175, dataOutGB: 0.03,
    vmSize: "small", osControl: false, campusData: false,
  };
  workload.traffic[8] = peak;
  const plan = estimate(workload).costs.find(cost => cost.id === "saas")!;
  return breakEven(workload, plan);
}

test("break-even counts the upfront purchase, monthly upkeep and the same GB fees on both sides", () => {
  const { points, firstCheaperMonth } = compare(100);
  assert.deepEqual(points[0], { month: 0, cloud: 0, onPremise: 240000 });
  assert.deepEqual(points[1], { month: 1, cloud: 15000.5, onPremise: 243000.5 });
  assert.equal(points[20].cloud, points[20].onPremise);
  assert.equal(firstCheaperMonth, 21);
});

test("include a crossing at the last month, never extrapolate beyond the hardware lifetime", () => {
  assert.equal(compare(65).firstCheaperMonth, cloudwise.onPremise.months);
  assert.equal(compare(64).firstCheaperMonth, null);
  assert.equal(compare(1).firstCheaperMonth, null);
  assert.equal(compare(1).points.length, cloudwise.onPremise.months + 1);
});

test("a single peak can double the server purchase and prevent break-even", () => {
  assert.equal(compare(100, 280).servers, 1);
  const result = compare(100, 281);
  assert.equal(result.servers, 2);
  assert.equal(result.upfront, 480000);
  assert.equal(result.upkeep, 6000);
  assert.equal(result.firstCheaperMonth, null);
});

test("maximum supported user and traffic counts produce finite totals", () => {
  assert.equal(compare(1e9).firstCheaperMonth, 1);
  const result = compare(1e9, 1e9);
  assert(result.points.every(row => Number.isFinite(row.onPremise) && Number.isFinite(row.cloud)));
  assert.equal(result.firstCheaperMonth, 7);
});
