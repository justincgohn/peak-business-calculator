# Data dictionary

Files in `site/data/`. JSON, UTF-8, written compact. The build writes them with `uv run python -m pbc build`.

## meta.json

| Key | Meaning |
|---|---|
| `generated`, `retrieved` | Date of the build. |
| `years` | 1998 to 2023, 26 values. |
| `first_suppressed` | 2017. From this year a county with no row has fewer than 3 establishments. |
| `types` | Slug, label and NAICS codes by span of years. Codes in one span are added. |
| `classes` | The cuts. `decline` is the fall in percent: 0, 10, 25, 50. `year` is the peak year: 1998, 2005, 2011, 2017. |
| `too_few` | 10. A peak under this is too few to call. |
| `list_floor` | 25. Ranked lists use a peak at or above this. |
| `min_years` | 10. A county needs this many years, or it is not available. |
| `notes` | Code changes that a reader should know about, by type and year. |
| `not_available` | County to reason: `connecticut` or `short_series`. Same for every type. |
| `names` | County to `[name, state]`. |
| `data_through` | 2023. |
| `sources` | Publisher, series and address for the counts and the shapes. |

## national.json

`years` and `types`. Each type is 26 establishment counts from the U.S. row, never a sum of counties. The county sum is lower than the U.S. count in every year, because the U.S. row also holds establishments that are not placed in a county.

## types/<slug>.json

`counties` maps a 5-digit county code to:

| Key | Meaning |
|---|---|
| `f` | First year the county is in the data. |
| `c` | Establishment counts from `f` to 2023. `null` means fewer than 3, published from 2017 on. Before 2017 a county with no row is 0. |
| `k` | Decline class, 0 (at its peak) to 4 (down over 50 percent). `null` when the peak is under 10. |
| `ky` | Peak-year class, 0 (1998 or earlier) to 4 (2018 to 2023). `null` when the peak is under 10. |

Peak, latest and fall are not stored. They are worked out from `c` by the same rules in `pipeline/pbc/measure.py` and `site/js/measure.js`. A test checks the stored classes against them.

Every county in the map that is not in `meta.not_available` is in every type file.

## counties.topo.json, aliases.json

County shapes and name aliases, copied unchanged.
