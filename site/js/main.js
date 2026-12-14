// Page wiring: the type picker, the view switch, the map, the arrival lede,
// the national chart, the ranked lists and the county search.
// A county picked in search, on the map or in a list opens the county detail.

import { loadCore, loadType, shapes } from "./data.js";
import * as map from "./map.js";
import * as lineChart from "./charts/history.js";
import { ledeFor, drawLists, mountSearch } from "./landing.js";
import { derive } from "./measure.js";
import * as detail from "./detail.js";
import * as cite from "./cite.js";
import * as urlState from "./state.js";
import { labelFor } from "./search.js";

const TITLES = {
  decline: "How far below its peak, by county",
  year: "Year of the peak, by county",
};

const $ = (id) => document.getElementById(id);

async function start() {
  const status = $("load-status");
  try {
    const { meta, national, aliases } = await loadCore();
    const topo = await shapes();
    const slugs = meta.types.map((t) => t.slug);
    const state = urlState.parse(location.search, meta);
    const select = $("type-select");
    select.replaceChildren(
      ...meta.types.map((t) => Object.assign(document.createElement("option"), { value: t.slug, textContent: t.label })),
    );
    select.value = state.type;

    // The detail needs every type's counties for its table. They load once
    // each, only when a county is opened. A newer open drops an older one.
    let detailId = 0;
    // The type the detail on screen was drawn for, or null when none is.
    let detailType = null;
    async function openDetail({ focus = true, focusRow = false } = {}) {
      const id = ++detailId;
      const fips = state.county;
      if (!fips) return;
      const box = $("detail");
      try {
        // The current type must load, or the failure reaches the catch below.
        // Another type that fails leaves a blank row in the table.
        const loaded = await Promise.all(slugs.map((s) => (s === state.type ? loadType(s) : loadType(s).catch(() => null))));
        if (id !== detailId || state.county !== fips) return;
        const allTypes = Object.fromEntries(slugs.map((s, i) => [s, loaded[i]]));
        const heading = detail.render(box, {
          fips,
          slug: state.type,
          meta,
          national,
          typeData: allTypes[state.type],
          allTypes,
          onType: (slug) => changeType(slug, { focusRow: true }),
          onClose: () => closeCounty(),
        });
        detailType = state.type;
        if (focus) {
          heading.focus({ preventScroll: true });
          const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
          box.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
        } else if (focusRow) {
          const row = box.querySelector(".type-table [aria-current]");
          if (row) row.focus({ preventScroll: true });
        }
      } catch (err) {
        if (id !== detailId) return;
        box.hidden = false;
        box.replaceChildren(Object.assign(document.createElement("p"), { className: "state-note", role: "alert", textContent: "The county detail did not load. Pick the county again, or reload the page." }));
        console.error(err);
      }
    }

    // A county was picked: in search, on the map or in a list.
    function onCounty(fips, { zoom = true } = {}) {
      if (!Object.hasOwn(meta.names, fips)) return;
      state.county = fips;
      view.select(fips);
      if (zoom) view.zoomTo(fips);
      pushUrl();
      updateCite();
      openDetail();
    }

    // Show no county. Used by Close and by Back to an address with no county.
    function clearCounty() {
      state.county = null;
      view.select(null);
      hideDetail();
      search.setValue("");
      updateCite();
    }

    // Drop any detail on screen or on its way.
    function hideDetail() {
      detailId += 1;
      detailType = null;
      detail.clear($("detail"));
    }

    function closeCounty() {
      clearCounty();
      pushUrl();
      search.input.focus();
    }

    // History: a user action adds an entry, the first load and a bad address
    // replace the entry, and Back and Forward write nothing.
    const query = () => urlState.toSearch(state, meta);
    function pushUrl() {
      if (query() !== location.search) history.pushState(null, "", urlState.urlFor(location, query()));
    }
    function replaceUrl() {
      if (query() !== location.search) history.replaceState(null, "", urlState.urlFor(location, query()));
    }

    function updateCite() {
      const fips = state.county;
      const name = fips ? labelFor({ name: meta.names[fips][0], state: meta.names[fips][1] }) : "United States";
      $("cite-text").textContent = cite.line({ type: state.type, label: typeOf(state.type).label, fips, name, view: state.view }, meta);
    }

    const view = map.create($("map"), topo, { meta, onSelect: (fips) => onCounty(fips, { zoom: false }) });
    const search = mountSearch($("search-input"), { names: meta.names, aliases, onSelect: (fips) => onCounty(fips) });

    const typeOf = (slug) => meta.types.find((t) => t.slug === slug);
    const source = cite.sourceLine(meta, ["cbp"]);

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
        $("lede").textContent = ledeFor(meta, national, typeData, state.type);
        drawNational(state.type);
        drawLists($("lists"), { typeData, meta, source, onSelect: (fips) => onCounty(fips) });
        $("view-decline").setAttribute("aria-pressed", String(state.view === "decline"));
        $("view-year").setAttribute("aria-pressed", String(state.view === "year"));
        updateCite();
        status.setAttribute("role", "status");
        status.textContent = "";
        // A view click during a type load drops the type change's own draw,
        // so the detail would stay on the old type. Move it here.
        if (state.county && detailType && detailType !== state.type) openDetail({ focus: false });
        return true;
      } catch (err) {
        if (id !== drawId) return false;
        status.setAttribute("role", "alert");
        status.textContent = "The data for that business type did not load. Choose it again, or reload the page.";
        console.error(err);
        return false;
      }
      return false;
    }

    async function changeType(slug, { focusRow = false } = {}) {
      if (slug === state.type) return;
      state.type = slug;
      select.value = slug;
      pushUrl();
      const ok = await draw();
      if (ok && state.county) openDetail({ focus: false, focusRow });
    }
    select.addEventListener("change", () => changeType(select.value));
    for (const v of ["decline", "year"]) {
      $(`view-${v}`).addEventListener("click", () => {
        if (state.view === v) return;
        state.view = v;
        pushUrl();
        draw();
      });
    }
    // Back and Forward: read the address, change what differs, write nothing.
    let addressId = 0;
    async function applyAddress() {
      const req = ++addressId;
      const next = urlState.parse(location.search, meta);
      const typeChanged = next.type !== state.type;
      const viewChanged = next.view !== state.view;
      state.type = next.type;
      state.view = next.view;
      select.value = state.type;
      let ok = true;
      if (typeChanged || viewChanged) ok = (await draw()) === true;
      if (req !== addressId) return;
      if (next.county !== state.county || (typeChanged && next.county)) {
        if (next.county) showCounty(next.county, ok);
        else clearCounty();
      }
      updateCite();
    }

    function showCounty(fips, ok = true) {
      state.county = fips;
      view.select(fips);
      view.zoomTo(fips);
      const [name, st] = meta.names[fips];
      search.setValue(`${name}, ${st}`);
      if (ok) openDetail({ focus: false });
      else hideDetail();
    }

    addEventListener("popstate", applyAddress);

    // A county in the address is opened only after the type's data has drawn.
    // A Back press during this first load runs applyAddress, which owns the
    // county and the address from then on. Then the first load writes nothing.
    const first = addressId;
    const ok = (await draw()) === true;
    if (addressId === first) {
      if (state.county) showCounty(state.county, ok);
      replaceUrl();
    }
    updateCite();
    cite.mount({ textEl: $("cite-text"), copyButton: $("cite-copy"), printButton: $("print"), statusEl: $("cite-status") });
  } catch (err) {
    status.setAttribute("role", "alert");
    status.textContent = "The data did not load. Reload the page to try again.";
    console.error(err);
  }
}

start();
