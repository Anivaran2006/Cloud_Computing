import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { GET as list, POST as save } from "../src/app/api/scenarios/route";
import { GET as open } from "../src/app/api/scenarios/[id]/route";
import type { Workload } from "../src/lib/estimate";

const endpoint = "https://cloudwise.example/api/scenarios";
const workload: Workload = {
  users: 800, traffic: Array(24).fill(100), storageGB: 50, dataOutGB: 10,
  osControl: false, campusData: true, vmSize: "small",
};

function post(body: unknown, cookie = "") {
  return save(new NextRequest(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
  }));
}

function read(id: string) {
  return open(new Request(`${endpoint}/${id}`), { params: Promise.resolve({ id }) });
}

// These route tests never depend on or use the developer's real cloud credentials.
beforeEach(() => {
  process.env.SUPABASE_URL = "https://database.example";
  process.env.SUPABASE_SECRET_KEY = crypto.randomUUID();
});

test("saving returns a shareable snapshot and a private browser library", async (t) => {
  const id = crypto.randomUUID();
  const created_at = "2026-01-01T00:00:00Z";
  let row: { owner_hash: string } | undefined;
  const db = t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    assert.equal(url.pathname, "/rest/v1/scenarios");
    assert.equal(url.searchParams.get("select"), "id,name,workload,created_at");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("apikey"), process.env.SUPABASE_SECRET_KEY);
    if (init.method === "POST") {
      assert.equal(headers.get("prefer"), "return=representation");
      row = { ...JSON.parse(String(init.body)), id, created_at };
    } else if (url.searchParams.has("id")) {
      if (url.searchParams.get("id") !== `eq.${id}`) return Response.json([]);
    } else {
      assert.equal(url.searchParams.get("order"), "created_at.desc");
      if (url.searchParams.get("owner_hash") !== `eq.${row?.owner_hash}`) return Response.json([]);
    }
    return Response.json([row]);
  });

  const result = await post({ name: "  ERP  ", workload, owner_hash: "ignored" });
  assert.equal(result.status, 201);
  const expected = { id, name: "ERP", created_at, workload };
  assert.deepEqual(await result.json(), { scenario: expected });
  const setCookie = result.headers.get("set-cookie")!;
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Secure/i);
  const cookie = setCookie.split(";")[0];
  assert.match(row!.owner_hash, /^[a-f0-9]{64}$/);
  assert.ok(!cookie.includes(row!.owner_hash));

  const mine = await list(new NextRequest(endpoint, { headers: { cookie } }));
  assert.deepEqual(await mine.json(), { scenarios: [expected] });
  const otherCookie = `cloudwise_library=${crypto.randomUUID()}`;
  const other = await list(new NextRequest(endpoint, { headers: { cookie: otherCookie } }));
  assert.deepEqual(await other.json(), { scenarios: [] });
  assert.deepEqual(await (await read(id)).json(), { scenario: expected });
  assert.equal((await read(crypto.randomUUID())).status, 404);
  assert.equal(db.mock.callCount(), 5);
});

test("invalid input and missing library cookies never query the database", async (t) => {
  const db = t.mock.method(globalThis, "fetch", async () => Response.json([]));
  assert.equal((await post(null)).status, 400);
  assert.equal((await post({ name: "  ", workload })).status, 400);
  assert.equal((await post({ name: "x".repeat(81), workload })).status, 400);
  assert.equal((await post({ name: "ERP", workload: { ...workload, traffic: [1] } })).status, 400);
  assert.equal((await read("bad-id")).status, 404);
  assert.deepEqual(await (await list(new NextRequest(endpoint))).json(), { scenarios: [] });
  assert.equal(db.mock.callCount(), 0);
});

test("configuration and upstream errors stay actionable without exposing private details", async (t) => {
  const db = t.mock.method(globalThis, "fetch", async () => new Response("private details", { status: 500 }));
  const failure = await post({ name: "ERP", workload });
  assert.equal(failure.status, 503);
  assert.doesNotMatch(await failure.text(), /private details/);
  process.env.SUPABASE_URL = "http://database.example";
  assert.equal((await read(crypto.randomUUID())).status, 503);
  assert.equal(db.mock.callCount(), 1);
  delete process.env.SUPABASE_SECRET_KEY;
  const unconfigured = await list(new NextRequest(endpoint));
  assert.equal(unconfigured.status, 503);
  assert.match((await unconfigured.json()).error, /not configured/);
});
