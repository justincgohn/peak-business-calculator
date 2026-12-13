// URL state. The address names the business type, the county and the map view:
// ?type=<slug>&county=<5-digit FIPS>&view=decline|year. A part at its default
// is left out: the first type in meta.types, no county, the decline view.
// This module is the one owner of the query string. Pure functions.
//
// A county in meta.names is kept even when it is in meta.not_available, so the
// detail can say why it has no data.

export const VIEWS = ["decline", "year"];
export const DEFAULT_VIEW = "decline";

export const defaultType = (meta) => meta.types[0].slug;

// parse(search, meta) -> {type, county, view}. Unknown values fall back.
export function parse(search, meta) {
  const q = new URLSearchParams(search || "");
  const type = meta.types.some((t) => t.slug === q.get("type")) ? q.get("type") : defaultType(meta);
  const asked = q.get("county");
  const county = asked && Object.hasOwn(meta.names, asked) ? asked : null;
  const view = VIEWS.includes(q.get("view")) ? q.get("view") : DEFAULT_VIEW;
  return { type, county, view };
}

// toSearch({type, county, view}, meta) -> "?type=...&county=..." or "".
export function toSearch({ type, county, view }, meta) {
  const p = [];
  if (type && type !== defaultType(meta)) p.push(`type=${type}`);
  if (county) p.push(`county=${county}`);
  if (view && view !== DEFAULT_VIEW) p.push(`view=${view}`);
  return p.length ? `?${p.join("&")}` : "";
}

// The path plus a query.
export function urlFor(location, query) {
  return `${location.pathname}${query}`;
}
