# 0004. Small cells from 2017

Date: 2026-12-13

## Context

From 2017 the Census Bureau does not publish a county cell with fewer than 3 establishments. The row is absent. A county sum of book stores for 2023 is 4,647 where the U.S. row says 5,629. Before 2017 a county with no row had none.

## Decision

- Before 2017, a county with no row has 0 establishments.
- From 2017, a county with no row has "fewer than 3". It is stored as `null`, never as 0.
- A `null` year is never the peak.
- When the latest year is `null`, the fall uses 2 as the latest value. That is the smallest possible fall, so the page says "at least".
- Charts draw 2017 to 2023 `null` years as a band from 0 to 2, marked "fewer than 3". Indexed charts leave them as gaps in the county line.
- National figures come from the U.S. row, never from a sum of counties. The build prints both and expects the county sum to fall below the U.S. count from 2017.

## Consequences

- A county never shows a false zero from 2017.
- A fall is conservative. It can be larger than the page says, never smaller.
- The page explains the gap between the U.S. row and the county sum.
