import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as data from "../js/data.js";
import { derive, declineClass, yearClass } from "../js/measure.js";

const root = new URL("../", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));

function stubFetch() {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(url);
    try {
      const body = readFileSync(new URL(url, root), "utf8");
      return { ok: true, status: 200, json: async () => JSON.parse(body) };
    } catch {
      return { ok: false, status: 404, json: async () => ({}) };
    }
  };
  return calls;
}

test("loadCore returns meta, national and aliases, once", async () => {
  const calls = stubFetch();
  const core = await data.loadCore();
  assert.equal(core.meta.years.length, 26);
  assert.equal(core.national.years.length, 26);
  assert.equal(core.national.types["book-stores"][0], 12151);
  assert.ok(core.aliases && typeof core.aliases === "object");
  assert.equal(await data.loadCore(), core);
  assert.equal(calls.length, 3);
});

test("loadType is cached per type and a failure is not cached", async () => {
  const calls = stubFetch();
  const a = await data.loadType("book-stores");
  const b = await data.loadType("book-stores");
  assert.equal(a, b);
  assert.deepEqual(a.counties["42029"].c.slice(0, 2), [14, 14]);
  assert.equal(calls.filter((c) => c.includes("types/book-stores")).length, 1);
  await assert.rejects(() => data.loadType("no-such-type"));
  await assert.rejects(() => data.loadType("no-such-type"));
  assert.equal(calls.filter((c) => c.includes("types/no-such-type")).length, 2);
  await assert.rejects(() => data.loadType("../meta"));
});

test("shapes load once", async () => {
  const calls = stubFetch();
  const topo = await data.shapes();
  assert.equal(topo.type, "Topology");
  await data.shapes();
  assert.equal(calls.filter((c) => c.includes("counties.topo.json")).length, 1);
});

test("stored classes match the measure in every type file", () => {
  const meta = read("data/meta.json");
  let checked = 0;
  for (const t of meta.types) {
    const file = read(`data/types/${t.slug}.json`);
    for (const [fips, c] of Object.entries(file.counties)) {
      const d = derive(c.f, c.c);
      assert.equal(c.k, declineClass(d, meta.classes.decline), `${t.slug} ${fips} k`);
      assert.equal(c.ky, yearClass(d, meta.classes.year), `${t.slug} ${fips} ky`);
      checked += 1;
    }
  }
  assert.ok(checked > 13 * 3000, `checked ${checked}`);
});
