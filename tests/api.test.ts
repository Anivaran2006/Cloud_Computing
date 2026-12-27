import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../src/app/api/estimate/route";
import { estimate } from "../src/lib/estimate";
import { templates } from "../src/lib/templates";

function post(body: string, type = "application/json") {
  return POST(new Request("http://localhost/api/estimate", {
    method: "POST", headers: { "Content-Type": type }, body,
  }));
}

test("the HTTP API and the dashboard agree for every template", async () => {
  for (const workload of Object.values(templates)) {
    const response = await post(JSON.stringify(workload));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), estimate(workload));
  }
});

test("invalid JSON, incomplete data and unsupported content types are rejected", async () => {
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("{}")).status, 400);
  assert.equal((await post("{}", "text/plain")).status, 415);
});
