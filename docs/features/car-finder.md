# Car Finder (Phase 13)

Page: `/finder`. Code: `src/lib/finder` (the rules), `src/components/finder`
(the screens), `src/app/(shop)/finder/page.tsx`.

## What a visitor sees

Five questions, one at a time: budget, use, who rides along, character, speed.
Then a shortlist of up to five cars, best first. Each car shows its demo price,
power and 0 to 100 km/h time, **why it fits** and **what is worth knowing**
(what speaks against it). A "How the finder decides" box on the page explains
the rules in plain words.

The answers live only in the web address (`?budget=…&use=…&people=…&style=…&pace=…`).
A complete address shows the shortlist at once, so a result can be bookmarked or
sent. Nothing is saved in the browser or on the server, and nothing about the
finder needs adding to the Privacy page. "Compare the top 3" is the one thing
that writes anything: it replaces the visitor's comparison list (already
described on the Privacy page) with the first three cars.

## How it decides (no AI)

Each car gets a score from 0 to 1 for each answer; the car's total is the
weighted average. Weights: budget 3, riders 2.5, use 2, speed 2, character 1.5.

- **Budget and riders are must-haves.** A car more than 25% over the budget, or
  with no rear seats when the visitor needs them, is held at 0.55 at most and is
  never labelled a good match.
- Labels: "Strong match" from 0.82, "Good match" from 0.68, otherwise "Partial match".
- **Budget** and **speed** use the listing's demo price and 0 to 100 km/h time.
  A car with no time listed is neither rewarded nor punished.
- **Use** and **character** are judged by the car's category (the listings do not
  record "good for the track"), so those reasons say "usually". "Modern and
  electric" uses the fuel type.
- **Seats are not recorded in the listings.** The finder treats every sedan and
  SUV as having rear seats, reads "2+2", "four-seat", "rear seat" and "four-door"
  in a coupe's or convertible's own text, and treats any other coupe or
  convertible as a two-seater. This is an estimate and the page says so.
  (For example the Ferrari Roma and the Bentley Continental GTC are real
  four-seaters whose listing text does not say so, so they count as two-seaters.)
- Sold cars are never suggested. Reserved cars and cars arriving soon can be,
  and are labelled.
- The same answers always give the same list (ties go to the lower price, then
  the name).

All numbers (weights, thresholds, tables) are in `src/lib/finder/questions.ts`
and `rules.ts`; the "How the finder decides" text reads the weights from there.

## How to test

```bash
npm run check:finder
```

37 checks: all 960 possible sets of answers against every car (scores in range,
no "NaN" or "undefined" in a reason), order, determinism, sold cars, the budget
and seat must-haves, speed, a listing with empty figures, and answers surviving
a trip through the address.

By hand: open `/finder`, answer the five questions (keyboard works: arrow keys
choose, Tab to "Next", Enter), then "Change my answers", "Start again" and
"Compare the top 3".

## Known limits

- Seat counts are estimated (see above). A "Seats" field in the admin pages
  would make this exact; it needs a database change and is not built.
- The finder only knows what the listings say. It does not know a car's range,
  boot space, running costs or reliability, and it does not claim to.
- Prices and figures are demonstration data, as everywhere on the site.
