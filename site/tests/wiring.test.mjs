// How main.js, state.js, cite.js and detail.js fit together. main.js needs a
// DOM, so these checks read the source. The live behavior is checked in a
// browser (Task 10 report).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const main = read("js/main.js");
const detail = read("js/detail.js");
const html = read("index.html");

test("main reads and writes the address only through state.js", () => {
  assert.match(main, /urlState\.parse\(location\.search, meta\)/);
  assert.match(main, /urlState\.toSearch\(state, meta\)/);
  assert.doesNotMatch(main, /URLSearchParams/);
});

test("user actions push history and the first load replaces it", () => {
  assert.match(main, /history\.pushState\(null, "", urlState\.urlFor\(location, query\(\)\)\)/);
  assert.match(main, /history\.replaceState\(null, "", urlState\.urlFor\(location, query\(\)\)\)/);
  for (const fn of ["onCounty", "closeCounty", "changeType"]) {
    const start = main.indexOf(`function ${fn}(`);
    assert.ok(start > 0, fn);
    assert.match(main.slice(start, start + 700), /pushUrl\(\)/, fn);
  }
  assert.match(main, /state\.view = v;\s*pushUrl\(\);/);
});

test("Back and Forward read the address and write nothing", () => {
  assert.match(main, /addEventListener\("popstate", applyAddress\)/);
  const body = main.slice(main.indexOf("async function applyAddress"), main.indexOf("function showCounty"));
  assert.doesNotMatch(body, /pushUrl|replaceUrl|history\./);
});

test("the picker, view switch, search and map select are wired", () => {
  assert.match(main, /select\.addEventListener\("change"/);
  assert.match(main, /\$\(`view-\$\{v\}`\)\.addEventListener\("click"/);
  assert.match(main, /mountSearch\(/);
  assert.match(main, /map\.create\(/);
  assert.match(main, /onSelect: \(fips\) => onCounty\(fips, \{ zoom: false \}\)/);
});

test("the citation is refreshed on every change and mounted once", () => {
  assert.match(main, /cite\.line\(/);
  assert.equal([...main.matchAll(/cite\.mount\(/g)].length, 1);
  assert.ok([...main.matchAll(/updateCite\(\)/g)].length >= 5);
});

test("Close sends focus to the search box; a table row click keeps focus on the new row", () => {
  const body = main.slice(main.indexOf("function closeCounty"), main.indexOf("// History:"));
  assert.match(body, /search\.input\.focus\(\)/);
  assert.match(main, /onType: \(slug\) => changeType\(slug, \{ focusRow: true \}\)/);
  assert.match(main, /\.type-table \[aria-current\]/);
});

test("the current type's load failure is not swallowed in the detail", () => {
  assert.match(main, /s === state\.type \? loadType\(s\) : loadType\(s\)\.catch\(\(\) => null\)/);
});

test("the too-few note uses meta.too_few like the rest", () => {
  assert.doesNotMatch(detail, /\$\{TOO_FEW\}/);
});

test("no leftover task comment in the page", () => {
  assert.doesNotMatch(html, /Task \d/);
});

test("Back and Forward drop a stale request and never treat a dropped draw as success", () => {
  assert.match(main, /\(await draw\(\)\) === true/);
  const body = main.slice(main.indexOf("async function applyAddress"), main.indexOf("function showCounty"));
  assert.match(body, /const req = \+\+addressId/);
  assert.match(body, /if \(req !== addressId\) return;/);
});

test("popstate is registered before the first draw", () => {
  assert.ok(main.indexOf('addEventListener("popstate"') < main.lastIndexOf("const ok = (await draw()) === true"));
});

test("load failures are announced as alerts", () => {
  assert.ok([...main.matchAll(/role: "alert"|setAttribute\("role", "alert"\)/g)].length >= 3);
});

test("the first load does not overwrite a Back press made while it ran", () => {
  const tail = main.slice(main.indexOf('addEventListener("popstate"'));
  assert.match(tail, /const first = addressId;/);
  assert.match(tail, /const ok = \(await draw\(\)\) === true;/);
  assert.match(tail, /if \(addressId === first\) \{[\s\S]*?showCounty\(state\.county, ok\)[\s\S]*?replaceUrl\(\);[\s\S]*?\}/);
});

test("a draw that finishes on a new type moves an open detail to it", () => {
  assert.match(main, /detailType = state\.type;/);
  const body = main.slice(main.indexOf("async function draw()"), main.indexOf("async function changeType"));
  assert.match(body, /if \(state\.county && detailType && detailType !== state\.type\) openDetail\(\{ focus: false \}\);/);
  const clear = main.slice(main.indexOf("function clearCounty"), main.indexOf("function closeCounty"));
  assert.match(clear, /detailType = null;/);
});

test("a failed Back or Forward clears the detail", () => {
  const body = main.slice(main.indexOf("function showCounty"), main.indexOf('addEventListener("popstate"'));
  assert.match(body, /if \(ok\) openDetail\(\{ focus: false \}\);\s*else hideDetail\(\);/);
  const hide = main.slice(main.indexOf("function hideDetail"));
  assert.match(hide.slice(0, 300), /detailId \+= 1;[\s\S]*detailType = null;[\s\S]*detail\.clear\(\$\("detail"\)\)/);
});
