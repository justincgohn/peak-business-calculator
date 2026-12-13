// Loads the site's data files from data/ with relative paths.
// meta, national and aliases load at start. A business type's counties load
// when the type is chosen, once. The map shapes load with the map.

const BASE = "data/";

async function getJson(name) {
  const res = await fetch(`${BASE}${name}`);
  if (!res.ok) throw new Error(`Could not load ${name} (${res.status})`);
  return res.json();
}

// A promise cached under a key; a failed fetch is not cached.
function cached(store, key, make) {
  if (!store.has(key)) {
    store.set(
      key,
      make().catch((err) => {
        store.delete(key);
        throw err;
      }),
    );
  }
  return store.get(key);
}

const cache = new Map();
const typeCache = new Map();

// {meta, national, aliases}: meta.json, national.json and aliases.json,
// fetched together. Later calls share the first result.
export function loadCore() {
  return cached(cache, "core", async () => {
    const [meta, national, aliases] = await Promise.all([
      getJson("meta.json"),
      getJson("national.json"),
      getJson("aliases.json"),
    ]);
    return { meta, national, aliases };
  });
}

// One business type's counties, {counties: {"<fips>": {f, c, k, ky}}}.
// Fetched on first call per type and then cached.
export function loadType(slug) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(slug))) return Promise.reject(new Error(`Not a business type: ${slug}`));
  return cached(typeCache, String(slug), () => getJson(`types/${slug}.json`));
}

// County shapes as TopoJSON (objects counties and states, lon/lat).
export function shapes() {
  return cached(cache, "shapes", () => getJson("counties.topo.json"));
}
