# Data sources

## County Business Patterns

Publisher: U.S. Census Bureau. Series: County Business Patterns (CBP).
Page: https://www.census.gov/programs-surveys/cbp.html

We read the Census Data API at `https://api.census.gov/data/<year>/cbp`. We
ask for one measure, `ESTAB` (establishments). We do not ask for employment
or size classes.

### Calls

For each year, each NAICS code that year needs, and each level, one call:

- County: `get=ESTAB&for=county:*&<VAR>=<code>`
- U.S.: `get=ESTAB&for=us:*&<VAR>=<code>`

The reply is JSON. The first row is the header. County rows end with the
`state` and `county` columns. The U.S. row ends with `us` set to `1`.

Each reply is cached by year, NAICS variable, code and level, for example
`1998-NAICS1997-7221-county.json`, under `~/Library/Caches/peak-business-calculator/`.
Raw replies are never committed.

### Variable by year

| Years | Variable |
|---|---|
| 1998 to 2002 | `NAICS1997` |
| 2003 to 2007 | `NAICS2002` |
| 2008 to 2011 | `NAICS2007` |
| 2012 to 2016 | `NAICS2012` |
| 2017 to 2023 | `NAICS2017` |

### Rules the reader applies

- In 1998 to 2007 the API returns codes padded on the right with spaces.
  The reader strips them.
- Rows with county code `999` are statewide totals of unassigned
  establishments. They are skipped. The exception is the District of
  Columbia, its own only county: the 1998 to 2003 files list it only as
  `11999`, which the reader takes as `11001`.
- A duplicate state and county in one reply fails the build.
- An empty reply (HTTP 204) to a county call means no county has a row. The
  reader returns no counties. An empty reply to a U.S. call fails the build.
- From 2017 the Census withholds small counts. A county with no row has
  fewer than 3 establishments. Before 2017 a county with no row has 0.
- The optional `CENSUS_API_KEY` is added to the URL as `&key=` only when it
  is set. It is never written to a file, a log line or a cache name.

### Retrieval date

Not yet retrieved. The first full build records the date here.
