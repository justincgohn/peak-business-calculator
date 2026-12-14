// The county map: two views (decline from the peak, year of the peak), a
// scale, hover labels, click to select, zoom by buttons or pinch.
//
// The pure helpers (fillClass, cssClass, hoverText, scaleEntries) are tested
// in tests/map.test.mjs. create() needs the d3 and topojson globals from
// vendor/.
//
// Selection and URLs are not kept here. select() and zoomTo() only draw; the
// page decides what is selected.

import { derive, declineClass, yearClass, DECLINE_LABELS, yearLabels } from "./measure.js";
import { count, pct } from "./format.js";

const W = 975;
const H = 610;
const MAX_ZOOM = 8;
const MINUS = "−";
const HATCH_ID = "na-hatch";
const FIRST_YEAR = 1998;

export const TOO_FEW_LABEL = "Too few to call";
export const NA_LABEL = "Not available";

// "c0" to "c4" for a classed county, "few" for a peak under 10, "na" for a
// county with no entry in the type file. `view` is "decline" or "year".
export function fillClass(entry, view, meta) {
  if (!entry) return "na";
  const d = derive(entry.f, entry.c);
  const k = view === "year" ? yearClass(d, meta.classes.year) : declineClass(d, meta.classes.decline);
  return k === null ? "few" : `c${k}`;
}

// The css class (base.css) for a fillClass result in a view.
export function cssClass(cls, view) {
  if (cls === "few") return "cls-few";
  if (cls === "na") return "na";
  return `cls-${view === "year" ? "y" : "d"}${cls.slice(1)}`;
}

function nameOf(fips, meta) {
  const n = meta.names && meta.names[fips];
  return n ? `${n[0]}, ${n[1]}` : "";
}

// One line for the hover label. `typeLabel` is kept for callers that want it
// in the sentence; the label already shows under the picker.
export function hoverText(fips, entry, meta, typeLabel) {
  const name = nameOf(fips, meta);
  const lead = name ? `${name}. ` : "";
  if (!entry) return `${lead}${NA_LABEL}.`;
  const d = derive(entry.f, entry.c);
  if (d.tooFew) return `${lead}${TOO_FEW_LABEL}: peak of ${d.peak}.`;
  let peak;
  if (d.peakYear === entry.f) {
    peak = entry.f <= FIRST_YEAR ? `${d.peakYear} or earlier` : `${d.peakYear}, first year in the data`;
  } else {
    peak = String(d.peakYear);
  }
  const through = meta.data_through;
  const latest = d.latest === null ? "fewer than 3" : count(d.latest);
  let change;
  if (d.fall <= 0) change = "At its peak.";
  else change = `Down ${d.atLeast ? "at least " : ""}${pct(d.fall)}.`;
  return `${lead}Peak ${peak}: ${count(d.peak)}. ${through}: ${latest}. ${change}`;
}

// The scale for a view: five classes, then "Too few to call" and "Not
// available". Each is {label, cls} where cls is a fillClass value.
export function scaleEntries(view, meta) {
  const labels = view === "year" ? yearLabels(meta.data_through) : DECLINE_LABELS;
  return [
    ...labels.map((label, i) => ({ label, cls: `c${i}` })),
    { label: TOO_FEW_LABEL, cls: "few" },
    { label: NA_LABEL, cls: "na" },
  ];
}

// ---------- DOM ----------

const reduceMotion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
function motionMs() {
  return reduceMotion && reduceMotion.matches ? 0 : 250;
}

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

// The scale title for a view. The last year comes from meta.data_through.
export function scaleTitleFor(view, meta) {
  if (view === "year") return "Year of the peak";
  return `How far below its peak, ${meta.data_through} against the highest year`;
}

// Draw the map in `el`. `shapes` is counties.topo.json. Options:
//   meta                  meta.json
//   onSelect(fips)        a county was clicked or tapped
//   onHover(fips|null)    the pointer entered or left a county
// Returns {render(typeData, view, typeLabel), select(fips), zoomTo(fips)}.
export function create(el, shapes, opts) {
  const { d3, topojson } = globalThis;
  const meta = opts.meta;
  let rows = {};
  let view = "decline";
  let typeLabel = "";
  let selected = null;

  const features = topojson.feature(shapes, shapes.objects.counties).features;
  const byId = new Map(features.map((f) => [String(f.id), f]));
  const projection = d3.geoAlbersUsa().fitSize([W, H], { type: "FeatureCollection", features });
  const path = d3.geoPath(projection);

  const box = h("div", { class: "map-box" });
  const label = h("div", { class: "map-label", "aria-hidden": "true" });
  label.hidden = true;

  const zoomIn = h("button", { type: "button", class: "map-zoom-button", "aria-label": "Zoom in", text: "+" });
  const zoomOut = h("button", { type: "button", class: "map-zoom-button", "aria-label": "Zoom out", text: MINUS });
  const zoomReset = h("button", { type: "button", class: "map-zoom-button map-zoom-reset", text: "Reset" });
  zoomReset.setAttribute("aria-label", "Reset zoom");
  const zoomBar = h("div", { class: "map-zoom no-print", role: "group", "aria-label": "Map zoom" }, zoomIn, zoomOut, zoomReset);

  const scaleTitle = h("p", { class: "map-scale-title" });
  const classList = h("ol", { class: "map-classes" });
  const keys = h("ul", { class: "map-keys" });
  const scale = h(
    "div",
    { class: "map-scale" },
    scaleTitle,
    h("div", { class: "map-scale-row" }, h("div", { class: "map-classes-wrap" }, classList), keys),
  );
  const stage = h("div", { class: "map-stage" }, box);
  el.replaceChildren(stage, scale);

  const svg = d3
    .select(box)
    .append("svg")
    .attr("viewBox", `0 0 ${W} ${H}`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .attr("role", "img");

  const pattern = svg
    .append("defs")
    .append("pattern")
    .attr("id", HATCH_ID)
    .attr("patternUnits", "userSpaceOnUse")
    .attr("patternTransform", "rotate(45)");
  const hatchBg = pattern.append("rect").attr("class", "map-hatch-bg");
  const hatchLine = pattern.append("line").attr("class", "map-hatch-line");

  const g = svg.append("g");
  const countyPaths = g
    .append("g")
    .attr("class", "map-counties")
    .selectAll("path")
    .data(features)
    .join("path")
    .attr("class", "map-county")
    .attr("d", path);
  g.append("path")
    .attr("class", "map-states")
    .attr("d", path(topojson.mesh(shapes, shapes.objects.states, (a, b) => a !== b)));
  g.append("path")
    .attr("class", "map-nation")
    .attr("d", path(topojson.mesh(shapes, shapes.objects.states, (a, b) => a === b)));
  const selectPath = g.append("path").attr("class", "map-selected");
  const hoverPath = g.append("path").attr("class", "map-hover");

  // The hatch lives in map units, so it is resized to keep about 5 screen
  // pixels between lines at any width and zoom.
  let zoomK = 1;
  function updateHatch() {
    const px = box.clientWidth / W || 1;
    const u = 1 / (px * zoomK);
    const size = 5 * u;
    pattern.attr("width", size).attr("height", size);
    hatchBg.attr("width", size).attr("height", size);
    hatchLine.attr("x1", size / 2).attr("x2", size / 2).attr("y1", 0).attr("y2", size).attr("stroke-width", 1.1 * u);
  }
  const resizer = typeof ResizeObserver === "function" ? new ResizeObserver(updateHatch) : null;
  if (resizer) resizer.observe(box);

  // ---------- Fill and scale ----------
  function render(typeData, nextView, nextLabel) {
    rows = (typeData && typeData.counties) || {};
    view = nextView === "year" ? "year" : "decline";
    typeLabel = nextLabel || typeLabel;
    const tally = { c0: 0, c1: 0, c2: 0, c3: 0, c4: 0, few: 0, na: 0 };
    countyPaths.each(function (f) {
      const cls = fillClass(rows[String(f.id)], view, meta);
      tally[cls] += 1;
      this.setAttribute("class", `map-county ${cssClass(cls, view)}`);
      this.style.fill = cls === "na" ? `url(#${HATCH_ID})` : "";
    });
    const entries = scaleEntries(view, meta);
    const parts = entries.map((e) => `${tally[e.cls]} ${e.label.toLowerCase()}`);
    svg.attr("aria-label", `Map of ${features.length} counties, ${typeLabel.toLowerCase()}. ${scaleTitleFor(view, meta)}. ${parts.join(", ")}.`);
    scaleTitle.textContent = scaleTitleFor(view, meta);
    classList.replaceChildren(
      ...entries.slice(0, 5).map((e) => {
        const bar = h("span", { class: `map-class-bar ${cssClass(e.cls, view).replace("cls-", "bar-")}`, "aria-hidden": "true" });
        return h("li", { class: "map-class" }, bar, h("span", { class: "map-class-name", text: e.label }));
      }),
    );
    classList.setAttribute("aria-label", scaleTitleFor(view, meta));
    keys.replaceChildren(
      h("li", { class: "map-key" }, h("span", { class: "swatch few", "aria-hidden": "true" }), TOO_FEW_LABEL),
      h("li", { class: "map-key" }, h("span", { class: "swatch na", "aria-hidden": "true" }), NA_LABEL),
    );
    if (hovered) showLabel(hovered, lastPoint);
  }

  // ---------- Hover and select ----------
  let hovered = null;
  let lastPoint = [0, 0];

  function showLabel(f, [x, y]) {
    const key = String(f.id);
    label.replaceChildren(h("span", { text: hoverText(key, rows[key], meta, typeLabel) }));
    label.hidden = false;
    const bw = box.clientWidth;
    const lw = label.offsetWidth;
    const lh = label.offsetHeight;
    let left = x + 14;
    if (left + lw > bw) left = Math.max(0, x - 14 - lw);
    let top = y - lh - 10;
    if (top < 0) top = y + 16;
    label.style.left = `${left}px`;
    label.style.top = `${top}px`;
  }

  function pointIn(event) {
    const r = box.getBoundingClientRect();
    return [event.clientX - r.left, event.clientY - r.top];
  }

  function enter(event, f) {
    if (hovered !== f) {
      hovered = f;
      hoverPath.attr("d", path(f));
      if (opts.onHover) opts.onHover(String(f.id));
    }
    lastPoint = pointIn(event);
    showLabel(f, lastPoint);
  }

  function leave() {
    if (!hovered) return;
    hovered = null;
    hoverPath.attr("d", null);
    label.hidden = true;
    if (opts.onHover) opts.onHover(null);
  }

  // Mouse and pen show the label on hover. Touch fires pointerenter just
  // before pointerdown, so touch is handled in pointerdown alone: a tap opens
  // the label and a second tap on the same county closes it.
  countyPaths
    .on("pointerenter", (event, f) => {
      if (event.pointerType !== "touch") enter(event, f);
    })
    .on("pointermove", (event, f) => {
      lastPoint = pointIn(event);
      if (hovered === f) showLabel(f, lastPoint);
    })
    .on("pointerdown", (event, f) => {
      if (event.pointerType !== "touch") return;
      if (hovered === f && !label.hidden) leave();
      else enter(event, f);
    })
    .on("pointerleave", (event) => {
      if (event.pointerType === "mouse") leave();
    })
    .on("click", (event, f) => {
      if (opts.onSelect) opts.onSelect(String(f.id));
    });
  box.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") leave();
  });
  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    if (!(event.target instanceof Element) || !event.target.closest(".map-county")) leave();
  });
  box.addEventListener("pointercancel", (event) => {
    if (event.pointerType === "touch") leave();
  });

  // ---------- Zoom ----------
  // Buttons and pinch only. The scroll wheel, double click and double tap are
  // left to the page. At full view a one-finger touchmove is stopped before
  // d3 sees it, so the page scrolls.
  const zoom = d3
    .zoom()
    .scaleExtent([1, MAX_ZOOM])
    .extent([[0, 0], [W, H]])
    .translateExtent([[0, 0], [W, H]])
    .filter((event) => {
      if (event.type === "wheel" || event.type === "dblclick") return false;
      return !event.ctrlKey && !event.button;
    })
    .on("zoom", (event) => {
      zoomK = event.transform.k;
      g.attr("transform", event.transform);
      if (event.sourceEvent && event.sourceEvent.type === "touchmove") leave();
      box.classList.toggle("is-zoomed", zoomK > 1);
      updateHatch();
    });
  svg.call(zoom).on("dblclick.zoom", null);
  box.addEventListener(
    "touchmove",
    (event) => {
      if (zoomK <= 1 && event.touches.length < 2) event.stopPropagation();
    },
    { capture: true, passive: true },
  );

  const zoomBy = (factor) => svg.transition().duration(motionMs()).call(zoom.scaleBy, factor);
  zoomIn.addEventListener("click", () => zoomBy(1.6));
  zoomOut.addEventListener("click", () => zoomBy(1 / 1.6));
  zoomReset.addEventListener("click", () => svg.transition().duration(motionMs()).call(zoom.transform, d3.zoomIdentity));
  box.append(label);
  stage.append(zoomBar);

  // ---------- Public ----------
  // Outline one county, or clear the outline with null.
  function select(fips) {
    const f = fips == null ? null : byId.get(String(fips));
    selected = f ? String(fips) : null;
    selectPath.attr("d", f ? path(f) : null);
  }

  // Zoom in on one county, to at most MAX_ZOOM and at least the current view.
  function zoomTo(fips) {
    const f = fips == null ? null : byId.get(String(fips));
    if (!f) return;
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    const k = Math.max(1, Math.min(MAX_ZOOM, 0.25 / Math.max((x1 - x0) / W, (y1 - y0) / H)));
    const t = d3.zoomIdentity
      .translate(W / 2, H / 2)
      .scale(k)
      .translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    svg.transition().duration(motionMs()).call(zoom.transform, t);
  }

  updateHatch();
  return { render, select, zoomTo, get selected() { return selected; } };
}
