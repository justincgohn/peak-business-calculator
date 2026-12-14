// The source-line rule: every exhibit that shows a number has a source line
// beneath it, in the form "Source: U.S. Census Bureau, County Business
// Patterns, 1998 to YYYY." The static pages, the two exhibit builders
// (detail.js and landing.js) and the live meta.json are checked here. The
// rendered check is done in a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as cite from "../js/cite.js";

const SITE = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, SITE), "utf8");
const meta = JSON.parse(read("data/meta.json"));

const FORM = /^Source: U\.S\. Census Bureau, County Business Patterns, 1998 to \d{4}\.$/;
const EXACT = "Source: U.S. Census Bureau, County Business Patterns, 1998 to 2023.";

// Exhibits with no data: the citation box. Exhibits filled by a script:
// landing.js builds #lists, detail.js builds #detail.
const NO_DATA = ["cite-box"];
const SCRIPTED = ["lists", "detail"];

function exhibits(html) {
  const found = [];
  for (const [, attrs, body] of html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/g)) {
    const cls = (attrs.match(/class="([^"]*)"/) || [, ""])[1].split(/\s+/);
    if (!cls.includes("exhibit") && !cls.includes("detail-exhibit")) continue;
    const id = (attrs.match(/\bid="([^"]*)"/) || [, ""])[1];
    const label = (attrs.match(/aria-labelledby="([^"]*)"/) || [, id])[1];
    const sources = [...body.matchAll(/<p class="source-line"(?: id="([^"]+)")?/g)].map((m) => m[1] || "(static)");
    found.push({ id, label, cls, body, sources });
  }
  return found;
}

test("the source line reads exactly as the brief gives it", () => {
  assert.equal(cite.sourceLine(meta, ["cbp"]), EXACT);
  assert.match(cite.sourceLine(meta, ["cbp"]), FORM);
});

test("index.html: every static data exhibit has one source line", () => {
  const list = exhibits(read("index.html"));
  assert.ok(list.length >= 3, `found only ${list.length} exhibits`);
  for (const ex of list) {
    if (NO_DATA.some((c) => ex.cls.includes(c)) || SCRIPTED.includes(ex.id)) continue;
    assert.equal(ex.sources.length, 1, `exhibit ${ex.label} has ${ex.sources.length} source lines`);
  }
});

test("index.html: a static source line is the exact text or is filled by main.js", () => {
  const main = read("js/main.js");
  for (const m of read("index.html").matchAll(/<p class="source-line"(?: id="([^"]+)")?>([^<]*)<\/p>/g)) {
    if (m[1]) assert.ok(main.includes(`"${m[1]}"`), `no script fills #${m[1]}`);
    else assert.equal(m[2], EXACT);
  }
});

test("index.html: the scripted exhibits are the ones the scripts build", () => {
  const ids = exhibits(read("index.html")).map((ex) => ex.id);
  for (const id of SCRIPTED) assert.ok(ids.includes(id), `no #${id} exhibit`);
});

test("index.html: the cite box holds no chart, table or figure", () => {
  for (const ex of exhibits(read("index.html"))) {
    if (!NO_DATA.some((c) => ex.cls.includes(c))) continue;
    assert.doesNotMatch(ex.body, /chart-box|<table|<dl|<svg/);
  }
});

test("detail.js: every detail exhibit is given a source line", () => {
  const js = read("js/detail.js");
  assert.match(js, /function exhibit\([\s\S]*?class: "source-line"/);
  const made = [...js.matchAll(/(\w+) = exhibit\(/g)].map((m) => m[1]);
  assert.ok(made.length >= 3, `found ${made.length} detail exhibits`);
  assert.match(js, /const source = sourceLine\(meta, \["cbp"\]\)/);
  assert.match(js, /h\("p", \{ class: "source-line", text: source \}\)/);
  const calls = [...js.matchAll(/= exhibit\(([^;]*)\);/g)].map((m) => m[1]);
  for (const c of calls) assert.ok(/\bsource$/.test(c.trim()), `exhibit call without the source: ${c.slice(-40)}`);
});

test("landing.js: the ranked lists carry a source line", () => {
  const js = read("js/landing.js");
  assert.match(js, /h\("p", \{ class: "source-line", text: source \}\)/);
  assert.match(js, /source/);
});

test("methodology.html: it has no exhibit blocks, and each static source line is exact", () => {
  const html = read("methodology.html");
  assert.equal(exhibits(html).length, 0, "methodology.html gained an exhibit: check its source line");
  for (const m of html.matchAll(/<p class="source-line">([^<]*)<\/p>/g)) assert.equal(m[1], EXACT);
  const tables = [...html.matchAll(/<table class="data-table"[\s\S]*?<\/table>\s*<\/div>\s*(<p class="source-line">([^<]*)<\/p>)?/g)];
  const classTables = tables.filter((m) => /<caption>(Down from peak view|Year of the peak view)/.test(m[0]));
  assert.equal(classTables.length, 2, "the two class tables");
  for (const m of classTables) assert.ok(m[2], "a class table has no source line under it");
});

test("every source key named in the scripts exists in meta.json", () => {
  const code = ["js/main.js", "js/detail.js", "js/landing.js"].map(read).join("\n");
  const named = new Set([...code.matchAll(/sourceLine\([^)]*?\[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/"([a-z_]+)"/g)].map((k) => k[1])));
  assert.ok(named.has("cbp"), `found ${[...named]}`);
  for (const k of named) assert.ok(meta.sources[k], `meta.sources has no ${k}`);
});
