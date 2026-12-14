// The arrival view: the national lede, the ranked lists and the county search.
//
// Pure helpers (topLists, shareBelowPeak, ledeFor) are tested in
// tests/landing.test.mjs. drawLists() and mountSearch() need a DOM.
//
// Nothing here keeps the selection or writes URLs. A pick in the search or a
// click on a list row calls onSelect(fips); the page decides the rest.

import * as format from "./format.js";
import * as measure from "./measure.js";
import { nationalLede, peakPhrase } from "./rules.js";
import { buildIndex, find, labelFor } from "./search.js";

// Counties in each ranked list.
export const LIST_SIZE = 10;
// The most search results shown at once.
export const SEARCH_LIMIT = 40;

const byFips = (a, b) => (a.fips < b.fips ? -1 : a.fips > b.fips ? 1 : 0);

// The counties with a peak of `list_floor` (25) or more, as rows
// {fips, label, first, peak, peakYear, latest, fall, atLeast}.
function listRows(typeData, meta) {
  const floor = meta.list_floor ?? measure.LIST_FLOOR;
  const rows = [];
  for (const [fips, c] of Object.entries((typeData && typeData.counties) || {})) {
    const d = measure.derive(c.f, c.c);
    if (d.fall === null || d.peak < floor) continue;
    const n = meta.names && meta.names[fips];
    rows.push({
      fips,
      label: n ? labelFor({ name: n[0], state: n[1] }) : fips,
      first: c.f,
      peak: d.peak,
      peakYear: d.peakYear,
      latest: d.latest,
      fall: d.fall,
      atLeast: d.atLeast,
    });
  }
  return rows;
}

// {fell, held}, up to n counties each. `fell` is by fall, largest first, ties
// by FIPS. `held` keeps only falls of 10 or less (at or near the peak), by
// fall, smallest first, then larger peak first, then FIPS. It can be empty.
export function topLists(typeData, meta, n = LIST_SIZE) {
  const rows = listRows(typeData, meta);
  const near = (meta.classes && meta.classes.decline && meta.classes.decline[1]) ?? measure.DECLINE_CUTS[1];
  const fell = [...rows].sort((a, b) => b.fall - a.fall || byFips(a, b)).slice(0, n);
  const held = rows
    .filter((r) => r.fall <= near)
    .sort((a, b) => a.fall - b.fall || b.peak - a.peak || byFips(a, b))
    .slice(0, n);
  return { fell, held };
}

// Of the counties with a peak of 10 or more, how many have a latest count
// below the peak: {below, of, pct} with pct a whole percent. Null when there
// are none. A "fewer than 3" latest counts as 2.
export function shareBelowPeak(typeData) {
  let below = 0;
  let of = 0;
  for (const c of Object.values((typeData && typeData.counties) || {})) {
    const d = measure.derive(c.f, c.c);
    if (d.tooFew) continue;
    of += 1;
    if (d.latestFloor < d.peak) below += 1;
  }
  if (!of) return null;
  return { below, of, pct: Math.floor((below * 100) / of + 0.5) };
}

// The national lede for a business type.
export function ledeFor(meta, national, typeData, slug) {
  const t = meta.types.find((x) => x.slug === slug);
  const share = shareBelowPeak(typeData);
  return nationalLede(t.label, national.years, national.types[slug] || [], share && share.pct);
}

// ---------- DOM ----------

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

function fallText(r) {
  if (r.fall <= 0) return "At peak";
  return `${r.atLeast ? "at least " : ""}${format.pct(r.fall)}`;
}

function list(title, rows, id, onSelect) {
  const head = h(
    "div",
    { class: "rank-head", "aria-hidden": "true" },
    h("span", { class: "rank-head-name", text: "County" }),
    h("span", { class: "rank-head-value", text: "Peak year" }),
    h("span", { class: "rank-head-per", text: "Fall" }),
  );
  const items = rows.map((r, i) => {
    const fall = Math.max(0, Math.min(100, r.fall));
    const fill = h("span", { class: "rank-bar-fill fall" });
    fill.style.width = `${fall}%`;
    const peakText = `${r.peakYear}`;
    const button = h(
      "button",
      { type: "button", class: "rank-row rank-row-pbc", "data-fips": r.fips },
      h("span", { class: "rank-num num", text: String(i + 1) }),
      h("span", { class: "rank-name", text: r.label }),
      h("span", { class: "rank-bar", "aria-hidden": "true" }, fill),
      h("span", { class: "rank-value num", text: peakText }),
      h("span", { class: "rank-per num", text: fallText(r) }),
    );
    button.setAttribute(
      "aria-label",
      `${r.label}: peaked ${peakPhrase(r.first, r.peakYear)}, ${format.count(r.peak)} establishments, ${r.fall <= 0 ? "at its peak" : `${fallText(r)} fewer`}`,
    );
    return h("li", {}, button);
  });
  const ol = h("ol", { class: "rank-list", "aria-labelledby": id }, ...items);
  ol.addEventListener("click", (event) => {
    const button = event.target.closest(".rank-row");
    if (button && onSelect) onSelect(button.dataset.fips);
  });
  const col = h("div", { class: "rank-col" }, h("h3", { class: "rank-title", id, text: title }));
  if (rows.length) col.append(head, ol);
  else col.append(h("p", { class: "state-note", text: "No county qualifies." }));
  return col;
}

// Draw the two ranked lists in `section`.
export function drawLists(section, { typeData, meta, source, onSelect }) {
  const floor = meta.list_floor ?? measure.LIST_FLOOR;
  const { fell, held } = topLists(typeData, meta);
  section.replaceChildren(
    h("h2", { class: "exhibit-title", id: "lists-title", text: "Counties that fell furthest, and counties that held" }),
    h("p", { class: "dek", text: `Counties with at least ${floor} at their peak. Fall is the drop from the peak to ${meta.data_through}.` }),
    h(
      "div",
      { class: "rank-grid exhibit-body" },
      list("Fell furthest from peak", fell, "rank-fell", onSelect),
      list("Still at or near peak", held, "rank-held", onSelect),
    ),
    h("p", { class: "state-note", text: `Counties with at least ${floor} at their peak.` }),
    h("p", { class: "source-line", text: source }),
  );
}

let comboCount = 0;

// Turn a text input into a combobox over every county. Arrow keys move
// through the list, Enter picks, Escape closes the list or clears the box.
export function mountSearch(input, { names, aliases, onSelect }) {
  const index = buildIndex(names, aliases);
  const id = `county-results-${++comboCount}`;
  const listbox = h("ul", { class: "search-results", id, role: "listbox", "aria-label": "Matching counties" });
  const note = h("p", { class: "search-note" });
  const popup = h("div", { class: "search-popup" }, listbox, note);
  popup.hidden = true;
  const status = h("p", { class: "visually-hidden", role: "status", "aria-live": "polite" });
  const wrap = h("div", { class: "search-wrap" });
  input.replaceWith(wrap);
  wrap.append(input, popup, status);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", id);
  input.setAttribute("aria-expanded", "false");

  let results = [];
  let active = -1;

  function close() {
    popup.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }

  function setActive(i) {
    active = i;
    const items = listbox.querySelectorAll("[role=option]");
    items.forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
    if (i >= 0 && items[i]) {
      input.setAttribute("aria-activedescendant", items[i].id);
      items[i].scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function update() {
    const found = find(index, input.value, SEARCH_LIMIT + 1);
    const more = found.length > SEARCH_LIMIT;
    results = found.slice(0, SEARCH_LIMIT);
    active = -1;
    if (!input.value.trim()) {
      listbox.replaceChildren();
      status.textContent = "";
      close();
      return;
    }
    listbox.replaceChildren(
      ...results.map((r, i) =>
        h(
          "li",
          { id: `${id}-${i}`, role: "option", "aria-selected": "false", class: "search-option", "data-index": String(i) },
          h("span", { class: "search-option-label", text: r.label }),
        ),
      ),
    );
    listbox.hidden = !results.length;
    note.textContent = !results.length
      ? "No county matches."
      : more
        ? `Showing the first ${SEARCH_LIMIT}. Type more to narrow the list.`
        : "";
    note.hidden = !note.textContent;
    popup.hidden = false;
    input.setAttribute("aria-expanded", "true");
    input.removeAttribute("aria-activedescendant");
    const n = results.length;
    status.textContent =
      n === 0 ? "No matches." : `${n}${more ? " or more" : ""} ${n === 1 ? "match" : "matches"}. Use the arrow keys to choose.`;
  }

  function pick(i) {
    const r = results[i];
    if (!r) return;
    input.value = r.label;
    close();
    status.textContent = `${r.label} selected.`;
    if (onSelect) onSelect(r.fips);
  }

  input.addEventListener("input", update);
  input.addEventListener("keydown", (event) => {
    const openNow = !popup.hidden;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!openNow) update();
      if (results.length) setActive(active < results.length - 1 ? active + 1 : 0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!openNow) update();
      if (results.length) setActive(active > 0 ? active - 1 : results.length - 1);
    } else if (event.key === "Enter") {
      if (openNow && results.length) {
        event.preventDefault();
        pick(active >= 0 ? active : 0);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (openNow) close();
      else {
        input.value = "";
        listbox.replaceChildren();
        status.textContent = "";
      }
    } else if (event.key === "Home" || event.key === "End") {
      if (openNow && active >= 0 && results.length) {
        event.preventDefault();
        setActive(event.key === "Home" ? 0 : results.length - 1);
      }
    }
  });
  // mousedown keeps focus in the box, so the list does not close before the click.
  listbox.addEventListener("mousedown", (event) => event.preventDefault());
  listbox.addEventListener("click", (event) => {
    const li = event.target.closest(".search-option");
    if (li) pick(Number(li.dataset.index));
  });
  input.addEventListener("blur", () => close());
  input.addEventListener("focus", () => {
    if (input.value.trim() && popup.hidden) update();
  });

  return { close, input, setValue: (text) => { input.value = text; } };
}
