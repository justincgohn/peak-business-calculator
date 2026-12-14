# Peak Business Calculator

When did this kind of business peak in this county, and how far below the peak is it now? Thirteen business types, every U.S. county and the nation, 1998 to 2023, from Census County Business Patterns.

Live: https://justincgohn.github.io/peak-business-calculator/

The map has two views: how far each county is below its peak, and the year of the peak. Pick a county to see its count over time, how it compares with the U.S., every business type in that county, and where it ranks. Method and limits are on the [methodology page](site/methodology.html) and in [docs/methodology.md](docs/methodology.md).

This is a rebuild on branch `redesign`. The live site stays the old build until the branch is merged.

## Layout

- `pipeline/pbc/`: the offline Python pipeline. It calls the Census Data API, applies the code concordance, the 2017 small-cell rule and the county changes, and writes `site/data/`. Standard library only.
- `pipeline/tests/`: pipeline tests and small sample replies.
- `shared/measure-cases.json`: cases that both the Python and the JavaScript formulas must match.
- `site/`: the published site. Plain HTML, CSS and ES modules. D3 and topojson-client are copied into `site/vendor/`. There is no build step and nothing loads from another host.
- `site/data/`: the published JSON files. Field detail is in [docs/data-dictionary.md](docs/data-dictionary.md).
- `site/tests/`: browser-side tests, run with Node.
- `docs/`: [specs](docs/specs/), [plans](docs/plans/), [decision records](docs/decisions/), [data sources](docs/data-sources.md), the [data dictionary](docs/data-dictionary.md) and the [methodology](docs/methodology.md).
- `.github/workflows/pages.yml`: publishes `site/`, without `site/tests`, to GitHub Pages.

## Build the data

You need Python 3.12 and [uv](https://docs.astral.sh/uv/).

```
uv run python -m pbc build
```

The command makes about 750 calls to the Census Data API, caches each reply in `~/Library/Caches/peak-business-calculator/`, runs the checks and rewrites `site/data/`. It prints a summary, including the U.S. count and the county sum for each type and year. From 2017 the sum is below the U.S. count. A check that fails stops the build. Raw replies are never committed.

A Census API key is optional. If you have one, set it in the environment for the run:

```
CENSUS_API_KEY=... uv run python -m pbc build
```

The key is read only from that variable. It is never written to a file, a log line or a cache file name.

The build also stops when a county sum is 0 or above the U.S. count for any type and year. From 2017 a county with fewer than 3 has no row, so it adds 0 to the sum.

### A bad cache file

Each reply is cached as `<year>-<variable>-<code>-<level>.json`, for example `2003-NAICS2002-451211-county.json`. The variable is the NAICS name the year uses. A file cached under the older name, without the variable, is renamed on the next build, never fetched again.

If a build fails on one year and code (an error that names a year, a code and "not JSON", or a count that looks wrong), the cached reply may be bad:

1. Find it: `ls ~/Library/Caches/peak-business-calculator/raw/ | grep '^2003-.*-451211-'`, using the year and code from the error.
2. Look at it: `head -c 300 ~/Library/Caches/peak-business-calculator/raw/2003-NAICS2002-451211-county.json`. A good reply starts with `[["ESTAB",`. An empty file is a good reply with no rows.
3. Delete only that file, then run the build again. It fetches that one reply and reads the rest from the cache.

## Test

```
uv run pytest
node --test 'site/tests/*.test.mjs'
```

Node 22 or later is needed for the second command.

## View the site

Serve `site/` with any static server, for example `python3 -m http.server --directory site 8000`, and open http://localhost:8000/.

## Refresh when the Census publishes a new year

The Census adds one County Business Patterns year a year, usually in the spring. The refresh is done by hand and reviewed. There is no scheduled job.

1. Check that the new year's data exists in the [Census Data API](https://api.census.gov/data.html) at `https://api.census.gov/data/<year>/cbp`.
2. **Warning: NAICS 2022.** The 2022 and 2023 files still use NAICS 2017 (`NAICS2017`). The 2024 file will probably move to NAICS 2022, which recodes retail (4481, 451110, 451211, 446110 and 4471). Before adding a year, read its variable list and check every code in `pipeline/pbc/config.py` against the new NAICS version. Add a variable name and a code concordance for any code that changed, and add a note for the change. Do not run the build on the old codes. A code that is missing for a year gives wrong counts, and the build is meant to fail on a national count of 0.
3. Add the year to `config.py` (the years and the variable by year) and update `data_through`.
4. Run `uv run python -m pbc build`. If a county code is new, the build stops and says which. Fix the cause in `config.py` or `geography.py`, never by loosening a check.
5. Read the summary. Compare the U.S. count with the county sum, check the counties that are too few to call or not available, and confirm the class cuts still hold under the rule in decision record 0001.
6. Update any page text or docs that name the last year, including the source line and `docs/methodology.md`.
7. Run both test commands.
8. Check the site in a browser at desktop and phone width, in dark mode and in print.
9. Add a dated entry to `CHANGELOG.md` and commit.

## Rules

- Public data only. No keys, no paid services.
- Every request sends the User-Agent `CRE-data-research-script research@example.org`.
- Nothing on the site loads from another host. No analytics.
- Page text uses plain words and short sentences.
- Raw Census replies stay out of the repository.

By [Justin C Gohn CRE MAI](https://justingohn.com).
