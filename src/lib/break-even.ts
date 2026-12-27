import { cloudwise } from "../config/cloudwise";
import { instancesNeeded, type Cost, type Workload } from "./estimate";

// Compare cash paid, so month zero includes the entire server purchase.
export function breakEven(workload: Workload, cloudPlan: Cost) {
  if (cloudPlan.id === "onPremise") throw new Error("Choose a cloud plan for comparison.");
  const server = cloudwise.onPremise;
  const servers = instancesNeeded(Math.max(...workload.traffic), server.capacity);
  const upfront = servers * server.purchase;
  const upkeep = servers * server.upkeep;

  // Use integer paise so a tie stays a tie when monthly GB fees have decimals.
  const cloudMonthly = Math.round(cloudPlan.total * 100);
  const localMonthly = Math.round((upkeep + cloudPlan.storage + cloudPlan.transfer) * 100);
  const points = Array.from({ length: server.months + 1 }, (_, month) => ({
    month,
    cloud: (month * cloudMonthly) / 100,
    onPremise: (upfront * 100 + month * localMonthly) / 100,
  }));
  const firstCheaperMonth = points.find(point => point.onPremise < point.cloud)?.month ?? null;
  return { servers, upfront, upkeep, points, firstCheaperMonth };
}
