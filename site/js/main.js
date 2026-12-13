// Page wiring. Task 7 covers the type picker, the view switch and the map.
// The lede, ranked lists, search and county detail are wired in Tasks 8 and 9.

import { loadCore, loadType, shapes } from "./data.js";
import * as map from "./map.js";

const DEFAULT_TYPE = "bank-branches";
const TITLES = {
  decline: "How far below its peak, by county",
  year: "Year of the peak, by county",
};

const $ = (id) => document.getElementById(id);

function readUrl(slugs) {
  const q = new URLSearchParams(location.search);
  const type = slugs.includes(q.get("type")) ? q.get("type") : DEFAULT_TYPE;
  const view = q.get("view") === "year" ? "year" : "decline";
  return { type, view };
}

function writeUrl(state) {
  const q = new URLSearchParams(location.search);
  if (state.type === DEFAULT_TYPE) q.delete("type");
  else q.set("type", state.type);
  if (state.view === "decline") q.delete("view");
  else q.set("view", state.view);
  const text = q.toString();
  history.replaceState(null, "", text ? `?${text}` : location.pathname);
}

async function start() {
  const status = $("load-status");
  try {
    const { meta } = await loadCore();
    const topo = await shapes();
    const slugs = meta.types.map((t) => t.slug);
    const state = readUrl(slugs);
    const select = $("type-select");
    select.replaceChildren(
      ...meta.types.map((t) => Object.assign(document.createElement("option"), { value: t.slug, textContent: t.label })),
    );
    select.value = state.type;

    const view = map.create($("map"), topo, {
      meta,
      onSelect: (fips) => {
        // Task 9 opens the county detail here.
        view.select(fips);
      },
    });

    const labelOf = (slug) => meta.types.find((t) => t.slug === slug).label;
    async function draw() {
      const typeData = await loadType(state.type);
      view.render(typeData, state.view, labelOf(state.type));
      $("map-title").textContent = TITLES[state.view];
      $("view-decline").setAttribute("aria-pressed", String(state.view === "decline"));
      $("view-year").setAttribute("aria-pressed", String(state.view === "year"));
      writeUrl(state);
    }

    select.addEventListener("change", () => {
      state.type = select.value;
      draw();
    });
    for (const v of ["decline", "year"]) {
      $(`view-${v}`).addEventListener("click", () => {
        if (state.view === v) return;
        state.view = v;
        draw();
      });
    }
    await draw();
    status.textContent = "";
  } catch (err) {
    status.textContent = "The data did not load. Reload the page to try again.";
    console.error(err);
  }
}

start();
