import { createHash } from "node:crypto";
import { validateWorkload, type Workload } from "./estimate";

export type Scenario = {
  id: string;
  name: string;
  workload: Workload;
  created_at: string;
};

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Keep the browser's private library token out of database rows and query logs.
function libraryHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function storageConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export function storageError() {
  const error = storageConfigured()
    ? "Could not reach scenario storage. Check the Supabase connection and try again."
    : "Scenario storage is not configured. Set up Supabase to save and open scenarios.";
  return Response.json({ error }, { status: 503 });
}

// Only the server calls Supabase. Select public fields explicitly on reads and writes.
async function query(
  filters: Record<string, string>,
  insert?: { name: string; workload: Workload; owner_hash: string },
): Promise<Scenario[]> {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error("Storage is not configured.");

  const url = new URL("/rest/v1/scenarios", base);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error("Use an HTTPS Supabase project URL.");
  }
  url.search = new URLSearchParams({ select: "id,name,workload,created_at", ...filters }).toString();
  const headers = new Headers({ apikey: key });
  // Local Supabase installations may still use a legacy service_role JWT.
  if (key.startsWith("eyJ")) headers.set("Authorization", `Bearer ${key}`);
  if (insert) {
    headers.set("Content-Type", "application/json");
    headers.set("Prefer", "return=representation");
  }
  const response = await fetch(url, {
    method: insert ? "POST" : "GET",
    headers,
    body: insert ? JSON.stringify(insert) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Supabase query failed.");

  const rows: Scenario[] = await response.json();
  return rows.map(({ id, name, workload, created_at }) => ({
    id, name, workload: validateWorkload(workload), created_at,
  }));
}

export async function saveScenario(token: string, name: string, workload: Workload) {
  const [scenario] = await query({}, { name, workload, owner_hash: libraryHash(token) });
  if (!scenario) throw new Error("Missing saved scenario.");
  return scenario;
}

export function listScenarios(token: string) {
  return query({ owner_hash: `eq.${libraryHash(token)}`, order: "created_at.desc" });
}

export async function getScenario(id: string) {
  if (!uuidPattern.test(id)) return null;
  const [scenario] = await query({ id: `eq.${id}` });
  return scenario ?? null;
}
