// Page wiring: the type picker, the view switch, the map, the arrival lede,
// the national chart, the ranked lists and the county search.
// A county picked in search, on the map or in a list opens the county detail.

import { loadCore, loadType, shapes } from "./data.js";
import * as map from "./map.js";
import * as lineChart from "./charts/history.js";
import { sourceLine } from "./cite.js";
import { ledeFor, drawLists, mountSearch } from "./landing.js";
import { derive } from "./measure.js";
import * as detail from "./detail.js";

const DEFAULT_TYPE = "bank-branches";
const TITLES = {
  decline: "How far below its peak, by county",
  year: "Year of the peak, by county",
};

const $ = (id) => document.getElementById(id);

function readUrl(slugs, names) {
  const q = new URLSearchParams(location.search);
  const county = Object.hasOwn(names, q.get("county")) ? q.get("county") : null;
  const type = slugs.includes(q.get("type")) ? q.get("type") : DEFAULT_TYPE;
  const view = q.get("view") === "year" ? "year" : "decline";
  return { type, view, county };
}

function writeUrl(state) {
  const q = new URLSearchParams(location.search);
  if (state.type === DEFAULT_TYPE) q.delete("type");
  else q.set("type", state.type);
  if (state.view === "decline") q.delete("view");
  else q.set("view", state.view);
  if (state.county) q.set("county", state.county);
  else q.delete("county");
  const text = q.toString();
  history.replaceState(null, "", text ? `?${text}` : location.pathname);
}

async function start() {
  const status = $("load-status");
  try {
    const { meta, national, aliases } = await loadCore();
    const topo = await shapes();
    const slugs = meta.types.map((t) => t.slug);
    const state = readUrl(slugs, meta.names);
    const select = $("type-select");
    select.replaceChildren(
      ...meta.types.map((t) => Object.assign(document.createElement("option"), { value: t.slug, textContent: t.label })),
    );
    select.value = state.type;

    // The detail needs every type's counties for its table. They load once
    // each, only when a county is opened. A newer open drops an older one.
    let detailId = 0;
    async function openDetail({ focus = true } = {}) {
      const id = ++detailId;
      const fips = state.county;
      if (!fips) return;
      const box = $("detail");
      try {
        const loaded = await Promise.all(slugs.map((s) => loadType(s).catch(() => null)));
        if (id !== detailId || state.county !== fips) return;
        const allTypes = Object.fromEntries(slugs.map((s, i) => [s, loaded[i]]));
        const heading = detail.render(box, {
          fips,
          slug: state.type,
          meta,
          national,
          typeData: allTypes[state.type],
          allTypes,
          onType: (slug) => changeType(slug),
          onClose: () => closeCounty(),
        });
        if (focus) {
          heading.focus({ preventScroll: true });
          const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
          box.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
        }
      } catch (err) {
        if (id !== detailId) return;
        box.hidden = false;
        box.replaceChildren(Object.assign(document.createElement("p"), { className: "state-note", textContent: "The county detail did not load. Pick the county again, or reload the page." }));
        console.error(err);
      }
    }

    // A county was picked: in search, on the map or in a list.
    function onCounty(fips, { zoom = true } = {}) {
      if (!Object.hasOwn(meta.names, fips)) return;
      state.county = fips;
      view.select(fips);
      if (zoom) view.zoomTo(fips);
      writeUrl(state);
      openDetail();
    }

    function closeCounty() {
      detailId += 1;
      state.county = null;
      view.select(null);
      detail.clear($("detail"));
      search.setValue("");
      writeUrl(state);
    }

    const view = map.create($("map"), topo, { meta, onSelect: (fips) => onCounty(fips, { zoom: false }) });
    const search = mountSearch($("search-input"), { names: meta.names, aliases, onSelect: (fips) => onCounty(fips) });

    const typeOf = (slug) => meta.types.find((t) => t.slug === slug);
    const source = sourceLine(meta, ["cbp"]);

    function drawNational(slug) {
      const t = typeOf(slug);
      const raw = national.types[slug] || [];
      const values = raw.map((v) => (typeof v === "number" && v > 0 ? v : null));
      const d = derive(national.years[0], values);
      $("national-title").textContent = `${t.label} in the U.S., ${national.years[0]} to ${national.years[national.years.length - 1]}`;
      $("national-source").textContent = source;
      lineChart.draw($("national-chart"), {
        years: national.years,
        series: [{ label: "U.S.", values }],
        peakYear: d.peakYear,
        bandFrom: null,
        notes: meta.notes.filter((n) => n.type === slug).map((n) => ({ year: n.year, note: n.note })),
        label: $("lede").textContent,
      });
    }

    // Two quick changes can finish out of order. Each draw takes a number and
    // a result is dropped when a newer draw has started.
    let drawId = 0;
    async function draw() {
      const id = ++drawId;
      try {
        const typeData = await loadType(state.type);
        if (id !== drawId) return;
        view.render(typeData, state.view, typeOf(state.type).label);
        $("map-title").textContent = TITLES[state.view];
        $("view-decline").setAttribute("aria-pressed", String(state.view === "decline"));
        $("view-year").setAttribute("aria-pressed", String(state.view === "year"));
        $("lede").textContent = ledeFor(meta, national, typeData, state.type);
        drawNational(state.type);
        drawLists($("lists"), { typeData, meta, source, onSelect: (fips) => onCounty(fips) });
        writeUrl(state);
        status.textContent = "";
        return true;
      } catch (err) {
        if (id !== drawId) return false;
        status.textContent = "The data for that business type did not load. Choose it again, or reload the page.";
        console.error(err);
        return false;
      }
      return false;
    }

    async function changeType(slug) {
      state.type = slug;
      select.value = slug;
      const ok = await draw();
      if (ok && state.county) openDetail({ focus: false });
    }
    select.addEventListener("change", () => changeType(select.value));
    for (const v of ["decline", "year"]) {
      $(`view-${v}`).addEventListener("click", () => {
        if (state.view === v) return;
        state.view = v;
        draw();
      });
    }
    // A county in the address is opened only after the type's data has drawn.
    const ok = await draw();
    if (ok && state.county) {
      view.select(state.county);
      view.zoomTo(state.county);
      const [name, st] = meta.names[state.county];
      search.setValue(`${name}, ${st}`);
      openDetail({ focus: false });
    }
  } catch (err) {
    status.textContent = "The data did not load. Reload the page to try again.";
    console.error(err);
  }
}

start();
