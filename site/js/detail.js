// The county detail, in the order of spec 6.4: the headline and rank
// sentences, the key figures, the count over time, the county against the
// U.S., every type in the county, and where the county ranks.
//
// Pure helpers (summary, keyFigures, typeRows, chartNotes, countySeries) are
// tested in tests/detail.test.mjs. render() needs a DOM and the d3 global.
//
// Nothing here keeps the selection or writes URLs. The type table calls
// ctx.onType(slug) and the close button calls ctx.onClose().

import * as format from "./format.js";
import * as rules from "./rules.js";
import { derive, rank, TOO_FEW } from "./measure.js";
import { sourceLine } from "./cite.js";
import { labelFor } from "./search.js";
import { h } from "./landing.js";
import * as lineChart from "./charts/history.js";
import * as indexed from "./charts/indexed.js";
import * as strip from "./charts/rank.js";

const SMALL_CELL = "From 2017, counts under 3 are not published by county.";

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Pure helpers ----------

function placeOf(meta, fips) {
  const n = meta.names && Object.hasOwn(meta.names, fips) ? meta.names[fips] : null;
  return n ? labelFor({ name: n[0], state: n[1] }) : String(fips);
}

/**
 * The text of the detail for one county and type, DOM-free.
 * Returns {available, name, place, headline, rank, zero, tooFew, county, d}.
 * A county in meta.not_available (or with no row) is not available, and its
 * headline says why.
 */
export function summary({ fips, slug, meta, typeData }) {
  const place = placeOf(meta, fips);
  const name = meta.names && Object.hasOwn(meta.names, fips) ? meta.names[fips][0] : place;
  const reason = meta.not_available && Object.hasOwn(meta.not_available, fips) ? meta.not_available[fips] : null;
  const county = typeData && typeData.counties && Object.hasOwn(typeData.counties, fips) ? typeData.counties[fips] : null;
  if (reason || !county) {
    return { available: false, name, place, headline: rules.notAvailable(reason), rank: "", zero: false, tooFew: false, county: null, d: null };
  }
  const type = meta.types.find((t) => t.slug === slug);
  const label = type ? type.label : slug;
  const through = meta.data_through;
  const d = derive(county.f, county.c);
  const headline = rules.countyHeadline(label, place, county.f, d, through, county.c);
  const zero = d.peak === 0;
  const tooFew = !zero && d.tooFew;
  let sentence = "";
  if (!zero && !tooFew && d.fall > 0) {
    const falls = [...strip.rankValues(typeData, meta.too_few ?? TOO_FEW).values()];
    const r = rank(d.fall, falls);
    sentence = r ? rules.rankSentence(r.pct) : "";
  }
  return { available: true, name, place, headline, rank: sentence, zero, tooFew, county, d };
}

// "60% fewer", "At least 95% fewer", "12% more", "No change". `x` is the
// change in percent, negative for fewer. A lower bound is "At least".
function changeText(x, atLeast) {
  if (!isNum(x)) return "Not applicable";
  if (atLeast && x >= 0) return "Not known";
  const lead = atLeast ? "At least " : "";
  if (x === 0) return "No change";
  const body = x < 0 ? `${format.pct(-x)} fewer` : `${format.pct(x)} more`;
  return cap(`${lead}${body}`);
}

function fromPeak(d) {
  if (d.fall === null) return "Not applicable";
  if (d.fall <= 0) return "At peak";
  return changeText(-d.fall, d.atLeast);
}

/**
 * The key figures: [{label, value}] for Peak year, Peak, the last year,
 * Change from peak and Change since the first year. `first` is the county's
 * first year, `d` the result of derive() and `through` the last year.
 */
export function keyFigures(first, d, through) {
  return [
    { label: "Peak year", value: d.peakYear === null ? "None" : String(d.peakYear) },
    { label: "Peak", value: format.count(d.peak) },
    { label: String(through), value: d.latest === null ? "Fewer than 3" : format.count(d.latest) },
    { label: "Change from peak", value: fromPeak(d) },
    { label: `Since ${first}`, value: changeText(d.changeFirst, d.atLeast) },
  ];
}

// The peak year as a table cell: "2009", "1998 or earlier", "2002, first year".
function peakCell(first, d) {
  if (d.peakYear === null) return "None";
  if (d.peakYear === first) return first <= 1998 ? `${first} or earlier` : `${first}, first year`;
  return String(d.peakYear);
}

/**
 * One row for each business type, in meta order: {slug, label, peakPhrase,
 * peak, latest, change}, all text. allTypes: {slug: typeData}. A type with no
 * data for the county reads "Not available".
 */
export function typeRows(fips, meta, allTypes) {
  return meta.types.map((t) => {
    const td = allTypes && allTypes[t.slug];
    const c = td && td.counties && Object.hasOwn(td.counties, fips) ? td.counties[fips] : null;
    if (!c) return { slug: t.slug, label: t.label, peakPhrase: "Not available", peak: "Not available", latest: "Not available", change: "Not available" };
    const d = derive(c.f, c.c);
    return {
      slug: t.slug,
      label: t.label,
      peakPhrase: peakCell(c.f, d),
      peak: format.count(d.peak),
      latest: d.latest === null ? "Fewer than 3" : format.count(d.latest),
      change: fromPeak(d),
    };
  });
}

// The notes drawn on the count chart: the type's code changes and the 2017
// rule. Notes for one year are joined into one.
export function chartNotes(meta, slug) {
  const byYear = new Map();
  const add = (year, note) => byYear.set(year, byYear.has(year) ? `${byYear.get(year)} ${note}` : note);
  for (const n of meta.notes || []) if (n.type === slug) add(n.year, n.note);
  add(meta.first_suppressed || 2017, SMALL_CELL);
  return [...byYear.entries()].sort((a, b) => a[0] - b[0]).map(([year, note]) => ({ year, note }));
}

// A county's counts laid on the full run of years; before its first year the
// value is null.
export function countySeries(years, first, c) {
  return years.map((y) => {
    const v = c[y - first];
    return y < first || v === undefined ? null : v;
  });
}

// ---------- DOM ----------

function figure(label, value) {
  return h("div", { class: "figure" }, h("dt", { text: label }), h("dd", {}, h("div", { class: "figure-value num", text: value })));
}

function swatch(cls, text) {
  return h("li", {}, h("span", { class: `key-swatch ${cls}`, "aria-hidden": "true" }), text);
}

function exhibit(id, title, dek, source) {
  const t = h("h3", { class: "exhibit-title", id: `${id}-title`, text: title });
  const box = h("div", { class: "chart-box" });
  const section = h("section", { class: "detail-exhibit", "aria-labelledby": `${id}-title` }, t);
  if (dek) section.append(h("p", { class: "dek", text: dek }));
  return { section, box, source: h("p", { class: "source-line", text: source }) };
}

/**
 * render(el, {fips, slug, meta, national, typeData, allTypes, onType, onClose})
 * Draws the detail for one county and type into el and shows it.
 */
export function render(el, ctx) {
  const { fips, slug, meta, national, typeData, allTypes } = ctx;
  const years = meta.years;
  const through = meta.data_through || years[years.length - 1];
  const source = sourceLine(meta, ["cbp"]);
  const s = summary({ fips, slug, meta, typeData });
  const type = meta.types.find((t) => t.slug === slug);
  const label = type ? type.label : slug;

  el.hidden = false;
  el.classList.add("detail");
  el.setAttribute("aria-labelledby", "detail-title");

  const close = h("button", { type: "button", class: "button detail-close no-print", text: "Close" });
  close.addEventListener("click", () => ctx.onClose && ctx.onClose());
  const heading = h("h2", { class: "exhibit-title detail-name", id: "detail-title", tabindex: "-1", text: s.place });
  const head = h("div", { class: "detail-head" }, h("div", {}, h("p", { class: "detail-kicker", text: "County" }), heading), close);
  const text = h("div", { class: "detail-text" }, h("p", { class: "detail-headline", text: s.headline }));
  if (s.rank) text.append(h("p", { class: "detail-rank", text: s.rank }));
  const parts = [head, text];
  const draws = [];

  if (s.available && !s.zero) {
    const d = s.d;
    const first = s.county.f;
    const figs = h("dl", { class: "figures detail-figures" }, ...keyFigures(first, d, through).map((f) => figure(f.label, f.value)));
    parts.push(figs, h("p", { class: "source-line", text: source }));

    const values = countySeries(years, first, s.county.c);
    const peakAt = d.peakYear === null ? "" : ` The peak is marked: ${format.count(d.peak)} in ${d.peakYear}.`;
    const count = exhibit("detail-count", `${label} in ${s.name}, ${first} to ${through}`, `Establishments counted each year.${first > years[0] ? ` This county is in the data from ${first}.` : ""} Years with fewer than 3 are shaded.`, source);
    draws.push(() =>
      lineChart.draw(count.box, {
        years,
        series: [{ label: s.name, values }],
        peakYear: d.peakYear,
        bandFrom: meta.first_suppressed,
        notes: chartNotes(meta, slug),
        label: `Line chart of ${label} in ${s.place}, ${years[0]} to ${through}. ${s.headline}${peakAt}`,
      }, { animate: false }),
    );
    count.section.append(count.box, count.source);
    parts.push(count.section);

    const nat = (national.types && national.types[slug]) || [];
    const vs = exhibit("detail-vs", `${s.name} and the U.S., each indexed to 100 at its own peak`, "Each line is its count divided by its own highest count, times 100, so a line at 100 is at its peak. The two can be compared by shape, not by size.", source);
    const key = h("ul", { class: "chart-key", "aria-hidden": "true" }, swatch("line-county", s.place), swatch("line-us", "U.S."));
    draws.push(() =>
      indexed.draw(vs.box, {
        years,
        county: { label: s.name, values },
        national: { label: "U.S.", values: nat.map((v) => (isNum(v) && v > 0 ? v : null)) },
        notes: [],
        label: `Line chart of ${label} in ${s.place} and in the U.S., each indexed to 100 at its own peak, ${years[0]} to ${through}.`,
      }, { animate: false }),
    );
    vs.section.append(key, vs.box, vs.source);
    parts.push(vs.section);
  }

  // Every type in this county.
  const rows = s.available ? typeRows(fips, meta, allTypes) : [];
  const tableX = exhibit("detail-types", `Every kind of business in ${s.name}`, `Peak year, peak count, the ${through} count and the change from the peak. Choose a row to show that kind of business.`, source);
  const head2 = h("tr", {}, h("th", { scope: "col", text: "Kind of business" }), h("th", { scope: "col", text: "Peak year" }), h("th", { scope: "col", class: "num", text: "Peak" }), h("th", { scope: "col", class: "num", text: String(through) }), h("th", { scope: "col", class: "num", text: "Change" }));
  const body = rows.map((r) => {
    const b = h("button", { type: "button", class: "table-place", "data-slug": r.slug, text: r.label });
    if (r.slug === slug) b.setAttribute("aria-current", "true");
    const tr = h("tr", r.slug === slug ? { class: "is-current" } : {}, h("th", { scope: "row" }, b), h("td", { text: r.peakPhrase }), h("td", { class: "num", text: r.peak }), h("td", { class: "num", text: r.latest }), h("td", { class: "num", text: r.change }));
    return tr;
  });
  const table = h("table", { class: "data-table type-table" }, h("caption", { class: "visually-hidden", text: `Every kind of business in ${s.place}` }), h("thead", {}, head2), h("tbody", {}, ...body));
  table.addEventListener("click", (event) => {
    const b = event.target.closest(".table-place");
    if (b && ctx.onType) ctx.onType(b.dataset.slug);
  });
  tableX.box.className = "table-scroll";
  tableX.box.append(table);
  tableX.section.append(tableX.box, tableX.source);
  if (s.available) parts.push(tableX.section);

  // Where it ranks.
  if (s.available && !s.zero) {
    const rankX = exhibit("detail-rank", "Where it ranks", "", source);
    if (s.tooFew) {
      rankX.section.append(h("p", { class: "state-note", text: `Counties with fewer than ${meta.too_few ?? TOO_FEW} at their peak are not ranked.` }), rankX.source);
    } else {
      const values = strip.rankValues(typeData, meta.too_few ?? TOO_FEW);
      const fall = values.get(fips);
      const fallText = fall <= 0 ? "at its peak" : `${s.d.atLeast ? "at least " : ""}${format.pct(fall)} fewer`;
      rankX.section.append(
        h("p", { class: "dek", text: `Each dot is one of ${format.count(values.size)} counties with at least ${meta.too_few ?? TOO_FEW} at their peak, placed by how far its count has fallen from the peak. Left is at its peak. Right is down 100%.` }),
        rankX.box,
        rankX.source,
      );
      draws.push(() =>
        strip.draw(rankX.box, {
          values,
          key: fips,
          text: `${s.name}: ${fall <= 0 ? "at peak" : format.pct(fall)}`,
          label: `Strip chart of the fall from the peak for ${values.size} counties. ${s.name} is ${fallText}.`,
        }, { animate: false }),
      );
    }
    parts.push(rankX.section);
  }

  el.replaceChildren(...parts);
  for (const run of draws) run();
  return heading;
}

// Close the detail.
export function clear(el) {
  el.hidden = true;
  el.replaceChildren();
}
