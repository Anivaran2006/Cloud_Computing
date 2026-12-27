import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { uuidPattern } from "../src/lib/scenarios";
import { templates } from "../src/lib/templates";

test("PostgreSQL keeps saved workloads across schema runs and enforces access rules", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = await readFile("supabase/schema.sql", "utf8");
  // A fresh in-memory database needs the roles Supabase normally provides.
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(schema);
  await db.exec("set role service_role");

  const workload = templates["College ERP"];
  const insert = (name: string, data = workload, owner = "a".repeat(64)) =>
    db.query<{ id: string }>(
      "insert into scenarios (name, workload, owner_hash) values ($1, $2, $3) returning id",
      [name, JSON.stringify(data), owner],
    );
  const { id } = (await insert("ERP")).rows[0];
  assert.match(id, uuidPattern);
  await db.exec("reset role");
  await db.exec(schema);
  const security = await db.query<{ relrowsecurity: boolean }>(
    "select relrowsecurity from pg_class where oid = 'scenarios'::regclass",
  );
  assert.equal(security.rows[0].relrowsecurity, true);
  await db.exec("set role service_role");
  const saved = await db.query("select name, workload from scenarios where id = $1", [id]);
  assert.deepEqual(saved.rows, [{ name: "ERP", workload }]);

  const invalidRow = { code: "23514" };
  await assert.rejects(insert(" "), invalidRow);
  await assert.rejects(insert("Short day", { ...workload, traffic: [1] }), invalidRow);
  await assert.rejects(insert("Bad owner", workload, "short"), invalidRow);
  const denied = { code: "42501" };
  await assert.rejects(db.exec("update scenarios set name = 'Edited'"), denied);
  await assert.rejects(db.exec("delete from scenarios"), denied);
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(db.query("select * from scenarios"), denied);
    await assert.rejects(insert("Unauthorized"), denied);
  }
});
