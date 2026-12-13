# 0001. Peak and decline classes

Date: 2026-12-13

## Context

The old build answered one question: which year was the peak. It did not say how far a county is below that peak, and it had only twelve years to look at. The rebuild covers 1998 to 2023.

## Decision

The measure is the count of establishments, from County Business Patterns, for one business type in one county.

- Peak: the year with the highest published count. On a tie, the earliest year. A year with no published count is never the peak.
- Latest: the 2023 count.
- Fall: (Peak - Latest) / Peak x 100. When Latest is "fewer than 3", use 2 and write "at least".
- Too few to call: a peak under 10. Those counties get a chart and a sentence, and stay out of the classes and ranks.
- Ranked lists use counties with a peak of 25 or more, and say so under the list.

Decline classes, first set, cuts 0, 10, 25 and 50 percent: At its peak (fall 0), Near peak (over 0 to 10), Down 10 to 25, Down 25 to 50, Down over 50. A value on a boundary goes to the class nearer 0.

Peak-year classes, first set, cuts 1998, 2005, 2011 and 2017: 1998 or earlier, 1999 to 2005, 2006 to 2011, 2012 to 2017, 2018 to 2023.

Both sets are the first set. They are checked on the first full build against bank branches, book stores and restaurants, in Task 5. A cut moves only if a class holds under 3% or over 60% of counties with a peak of 10 or more, in two or more of those three types. The counts are recorded below when that check is done.

Brick marks at or near peak and the latest peak year. Slate marks the furthest fall and the earliest peak.

## Consequences

- A small county does not get a peak from noise.
- A county can have lost branches and still hold the same deposits. The page says it counts establishments only.
- A fall measured against a "fewer than 3" latest year is a lower bound, and the page says so.

## Confirmed cuts

Not yet checked. Task 5 fills this section.
