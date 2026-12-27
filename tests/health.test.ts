import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../src/app/health/route";

test("health identifies this build without exposing server secrets", async () => {
  const body = await GET().json();
  assert.deepEqual(body, {
    roll_no: process.env.ROLL_NO || null,
    problem: 2,
    commit: process.env.VERCEL_GIT_COMMIT_SHA || "local",
  });
});
