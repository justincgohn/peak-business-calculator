// The methodology page states figures that come from the data. This test
// reads them from site/data and the pipeline config, and fails until the page
// agrees. It also checks the fixed wording.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DECLINE_LABELS, yearLabels } from "../js/measure.js";
import { TOO_FEW_LABEL, NA_LABEL } from "../js/map.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const html = read("../methodology.html");
const meta = JSON.parse(read("../data/meta.json"));
const config = read("../../pipeline/pbc/config.py");
const text = html
  .replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&")
  .replace(/\s+/g, " ");
const WHOLE = new Intl.NumberFormat("en-US");

test("all 13 business labels and every code appear", () => {
  assert.equal(meta.types.length, 13);
  for (const t of meta.types) {
    assert.ok(text.includes(t.label), `missing label ${t.label}`);
    for (const c of t.codes) for (const n of c.naics) assert.ok(text.includes(n), `missing code ${n} for ${t.slug}`);
  }
});

test("both class label sets and the two other states appear", () => {
  for (const l of [...DECLINE_LABELS, ...yearLabels(meta.data_through), TOO_FEW_LABEL, NA_LABEL]) assert.ok(text.includes(l), `missing: ${l}`);
});

test("the small-cell rule and its year are stated", () => {
  assert.ok(text.includes("fewer than 3"));
  assert.ok(text.includes(String(meta.first_suppressed)));
});

test("every legacy code and name is listed", () => {
  const rows = [...config.matchAll(/"(\d{5})":\s*\("([^"]+)",\s*(\d{4})\)/g)];
  assert.equal(rows.length, 14, "legacy rows read from config.py");
  for (const [, code, name, last] of rows) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const row = new RegExp(`<tr><th scope="row">${code}</th><td>${esc}</td><td class="num">${last}</td></tr>`);
    assert.match(html, row, `row for ${code} ${name} ${last}`);
  }
});

test("the recodes, the county count and the not-available count are written", () => {
  for (const s of ["12025", "12086", "02270", "02158", "46113", "46102", "Broomfield", "planning region"]) assert.ok(text.includes(s), s);
  assert.ok(text.includes(`${WHOLE.format(Object.keys(meta.names).length)} counties`));
  assert.ok(text.includes(`${Object.keys(meta.not_available).length} counties are not available`));
});

test("the limits from the spec are all stated", () => {
  for (const s of [
    "Establishments, not size",
    "March snapshot",
    "Employer establishments only",
    "Small counts from 2017",
    "Code changes",
    "NAICS 2022",
    "never a sum of counties",
  ])
    assert.ok(text.includes(s), `missing: ${s}`);
});

test("the sources are linked and dated, and the byline is exact", () => {
  assert.ok(html.includes(meta.sources.cbp.url));
  assert.ok(html.includes(meta.sources.shapes.url));
  assert.ok(html.includes("https://api.census.gov/data"));
  assert.ok(text.includes("December 13, 2026"));
  assert.ok(html.includes('<p class="byline">By <a href="https://justingohn.com">Justin C Gohn CRE MAI</a></p>'));
});

test("the sentence rules and the citation are covered", () => {
  for (const s of ["two significant figures", "less than 1%", "still at its peak", "its first year in the data", "1998 or earlier", "Cite this view"])
    assert.ok(text.includes(s), `missing: ${s}`);
});

test("no em dash and no firm name", () => {
  assert.ok(!html.includes("—"));
  assert.ok(!new RegExp(["gohn" + "wood", "gohn and" + " company"].join("|"), "i").test(html));
});
