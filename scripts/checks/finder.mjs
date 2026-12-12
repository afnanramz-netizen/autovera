/*
  Tests the Car Finder's rules, without a browser or a database.

      npm run check:finder

  The finder is plain rules (src/lib/finder). These checks feed them every
  possible set of answers and the site's own cars, and say whether the
  answers they give are ones a visitor could trust: in the right order, with
  no invented numbers in the reasons, and never suggesting a sold car.
*/
import "../db/ts-alias.mjs";

const { vehicles } = await import("../../src/lib/data/vehicles.ts");
const questions = await import("../../src/lib/finder/questions.ts");
const rules = await import("../../src/lib/finder/rules.ts");
const { formatPrice } = await import("../../src/lib/format.ts");

const { FINDER_QUESTIONS, readAnswers, answersToQuery, isComplete, rearSeats } =
  questions;
const { rankVehicles, scoreVehicle, MUST_HAVE_CAP, GOOD_FROM, STRONG_FROM } =
  rules;

let failures = 0;
let count = 0;
function check(label, ok, detail = "") {
  count += 1;
  if (!ok) failures += 1;
  console.log(
    `  ${ok ? "ok  " : "FAIL"}  ${label}${!ok && detail ? ` (${detail})` : ""}`,
  );
}

/** Every possible set of answers: 5 x 4 x 3 x 4 x 4 = 960. */
function* everyAnswerSet() {
  const [budget, use, people, style, pace] = FINDER_QUESTIONS.map((q) =>
    q.options.map((o) => o.id),
  );
  for (const b of budget)
    for (const u of use)
      for (const p of people)
        for (const s of style)
          for (const f of pace)
            yield { budget: b, use: u, people: p, style: s, pace: f };
}
const all = [...everyAnswerSet()];
const bySlug = (slug) => vehicles.find((vehicle) => vehicle.slug === slug);
const answers = (overrides) => ({
  budget: "no-limit",
  use: "daily",
  people: "two",
  style: "quiet",
  pace: "comfort",
  ...overrides,
});

console.log("\nThe questions");
check(
  "there are five questions",
  FINDER_QUESTIONS.length === 5,
  String(FINDER_QUESTIONS.length),
);
check(
  "every question has at least two answers, with distinct ids",
  FINDER_QUESTIONS.every(
    (q) =>
      q.options.length >= 2 &&
      new Set(q.options.map((o) => o.id)).size === q.options.length,
  ),
);
check(
  "every answer has a label and a hint",
  FINDER_QUESTIONS.every((q) =>
    q.options.every((o) => o.label.trim() && o.hint.trim()),
  ),
);
check(
  "every question carries a weight above zero",
  FINDER_QUESTIONS.every((q) => q.weight > 0),
);
check(
  "there are 960 possible sets of answers",
  all.length === 960,
  String(all.length),
);

console.log("\nEvery answer against every car");
let badScore = 0;
let badText = 0;
for (const set of all) {
  for (const vehicle of vehicles) {
    const match = scoreVehicle(vehicle, set);
    for (const item of match.criteria) {
      if (!(item.score >= 0 && item.score <= 1)) badScore += 1;
      for (const text of [item.good, item.bad]) {
        if (text && /undefined|NaN|null|\[object/.test(text)) badText += 1;
      }
    }
    if (!(match.total >= 0 && match.total <= 1)) badScore += 1;
  }
}
check(
  `${all.length * vehicles.length} car and answer pairs all score between 0 and 1`,
  badScore === 0,
  `${badScore} out of range`,
);
check(
  "no reason or caution ever says undefined, NaN or null",
  badText === 0,
  `${badText} bad texts`,
);

console.log("\nThe shortlist");
let wrongOrder = 0;
let wrongSize = 0;
let unstable = 0;
for (const set of all) {
  const first = rankVehicles(vehicles, set);
  const second = rankVehicles(vehicles, set);
  if (first.length !== 5) wrongSize += 1;
  if (
    first.map((m) => m.vehicle.slug).join() !==
    second.map((m) => m.vehicle.slug).join()
  )
    unstable += 1;
  for (let index = 1; index < first.length; index++) {
    if (first[index].total > first[index - 1].total) wrongOrder += 1;
  }
}
check("every set of answers gives five cars", wrongSize === 0, `${wrongSize}`);
check(
  "the best car comes first, every time",
  wrongOrder === 0,
  `${wrongOrder}`,
);
check("the same answers always give the same list", unstable === 0);

const sold = {
  ...vehicles[0],
  id: "sold-1",
  slug: "sold-car",
  availability: "Sold",
};
check(
  "a sold car is never suggested",
  rankVehicles([sold, ...vehicles.slice(1, 8)], all[0], 10).every(
    (m) => m.vehicle.slug !== "sold-car",
  ),
);
check(
  "an empty collection gives an empty list, not an error",
  rankVehicles([], all[0]).length === 0,
);

console.log("\nThe budget");
{
  const set = answers({ budget: "to-150k" });
  const top = rankVehicles(vehicles, set);
  check(
    "up to $150,000: the shortlist stays within the budget",
    top.every((m) => m.vehicle.price <= 150_000),
    top.map((m) => m.vehicle.price).join(),
  );
  const bugatti = scoreVehicle(bySlug("bugatti-chiron"), set);
  check(
    "a $3.2 million car is far over a $150,000 budget and cannot be a good match",
    bugatti.total <= MUST_HAVE_CAP && bugatti.label === "Partial match",
    bugatti.total.toFixed(2),
  );
  check(
    "and its caution names the sum it is over by",
    bugatti.cautions.some((text) =>
      text.includes(formatPrice(bySlug("bugatti-chiron").price - 150_000)),
    ),
    bugatti.cautions.join(" | "),
  );
  const rolls = scoreVehicle(
    bySlug("rolls-royce-cullinan"),
    answers({ budget: "150k-300k" }),
  );
  check(
    "a car 30% over the budget scores nothing for it",
    rolls.criteria.find((c) => c.id === "budget").score === 0,
  );
  const near = scoreVehicle(
    bySlug("range-rover-autobiography"),
    answers({ budget: "to-150k" }),
  );
  check(
    "a car inside the budget gets a reason that quotes its demo price",
    near.reasons.some((text) => text.includes("$148,500")),
    near.reasons.join(" | "),
  );
  const rich = rankVehicles(
    vehicles,
    answers({
      budget: "over-600k",
      use: "track",
      style: "dramatic",
      pace: "extreme",
    }),
  );
  check(
    "over $600,000 and track, dramatic, extreme: the shortlist is hypercars",
    rich.slice(0, 4).every((m) => m.vehicle.category === "hypercars"),
    rich.map((m) => m.vehicle.slug).join(),
  );
}

console.log("\nPassengers and seats");
check(
  "a sedan or an SUV has rear seats by its body type",
  rearSeats(bySlug("rolls-royce-ghost")) === "body" &&
    rearSeats(bySlug("range-rover-autobiography")) === "body",
);
check(
  "a coupe whose listing says four-seat or 2+2 is read as having rear seats",
  rearSeats(bySlug("bentley-continental-gt")) === "listing" &&
    rearSeats(bySlug("lexus-lc-500")) === "listing",
);
check(
  "a coupe that says nothing is treated as a two-seater",
  rearSeats(bySlug("porsche-911-gt3-rs")) === "none" &&
    rearSeats(bySlug("mclaren-720s")) === "none",
);
{
  const five = answers({ people: "five" });
  const coupe = scoreVehicle(bySlug("ferrari-488-gtb"), five);
  check(
    "a two-seater cannot be a good match for five people",
    coupe.total <= MUST_HAVE_CAP && coupe.label === "Partial match",
  );
  check(
    "and it says why",
    coupe.cautions.some((text) => /rear seats/.test(text)),
    coupe.cautions.join(" | "),
  );
  const top = rankVehicles(vehicles, five);
  check(
    "for five people the whole shortlist has rear seats by body type",
    top.every((m) => rearSeats(m.vehicle) === "body"),
    top.map((m) => m.vehicle.slug).join(),
  );
  const two = answers({
    people: "two",
    use: "track",
    style: "dramatic",
    pace: "extreme",
  });
  check(
    "for one passenger a two-seater is welcome",
    rankVehicles(vehicles, two).some((m) => rearSeats(m.vehicle) === "none"),
  );
}

console.log("\nSpeed");
{
  const extreme = rankVehicles(
    vehicles,
    answers({ use: "track", style: "dramatic", pace: "extreme" }),
  );
  check(
    "as fast as it gets, for the track: the cars named are inside 3.0 seconds",
    extreme.every((m) => m.vehicle.zeroToHundred <= 3.0),
    extreme.map((m) => m.vehicle.zeroToHundred).join(),
  );
  const torn = rankVehicles(vehicles, answers({ pace: "extreme" }));
  check(
    "answers that pull apart (every day, understated, as fast as it gets) still name every slower car's shortfall",
    torn
      .filter((m) => m.vehicle.zeroToHundred > 3.5)
      .every((m) =>
        m.cautions.some((text) => /slower than your 3\.0 s target/.test(text)),
      ),
    torn.map((m) => m.vehicle.zeroToHundred).join(),
  );
  const slow = scoreVehicle(
    bySlug("range-rover-autobiography"),
    answers({ pace: "extreme" }),
  );
  check(
    "a 5.4 second car is told it is slower than the target",
    slow.cautions.some(
      (text) => text.includes("5.4 s") && text.includes("3.0 s"),
    ),
    slow.cautions.join(" | "),
  );
}

console.log("\nA listing with figures left empty");
{
  const blank = {
    ...bySlug("bmw-m4-competition"),
    id: "blank-1",
    slug: "blank-listing",
    powerHp: null,
    zeroToHundred: null,
    topSpeedKmh: null,
    mileageKm: null,
  };
  let crashed = false;
  let invented = false;
  try {
    for (const set of all) {
      const match = scoreVehicle(blank, set);
      const speed = match.criteria.find((c) => c.id === "pace");
      if (speed.score !== 0.4 || speed.good || speed.bad) invented = true;
    }
  } catch {
    crashed = true;
  }
  check("scoring never fails when a figure is empty", !crashed);
  check(
    "a missing 0–100 time is neither rewarded nor punished, and not mentioned",
    !invented,
  );
}

console.log("\nHow good the answers are");
{
  let strong = 0;
  let good = 0;
  let weak = 0;
  for (const set of all) {
    const best = rankVehicles(vehicles, set)[0].total;
    if (best >= STRONG_FROM) strong += 1;
    else if (best >= GOOD_FROM) good += 1;
    else weak += 1;
  }
  console.log(
    `  info  best car of ${all.length} answer sets: ${strong} strong, ${good} good, ${weak} only partial`,
  );
  check(
    "most sets of answers have a strong or good best car",
    (strong + good) / all.length >= 0.7,
    `${strong + good} of ${all.length}`,
  );
}

console.log("\nAnswers in the web address");
{
  const set = answers({
    budget: "300k-600k",
    use: "track",
    people: "four",
    style: "dramatic",
    pace: "quick",
  });
  const query = answersToQuery(set);
  check(
    "answers survive a round trip through the address",
    JSON.stringify(readAnswers(`?${query}`)) === JSON.stringify(set),
    query,
  );
  check(
    "all 960 sets survive a round trip",
    all.every(
      (s) =>
        JSON.stringify(readAnswers(answersToQuery(s))) === JSON.stringify(s),
    ),
  );
  check(
    "an answer that does not exist is ignored",
    readAnswers("?budget=free&use=daily").budget === undefined &&
      readAnswers("?budget=free&use=daily").use === "daily",
  );
  check(
    "an incomplete address is not a result",
    !isComplete(readAnswers("?budget=no-limit&use=daily")),
  );
  check("a complete address is a result", isComplete(readAnswers(`?${query}`)));
  check(
    "no address at all is not a result",
    !isComplete(readAnswers(null)) && !isComplete(readAnswers("")),
  );
}

console.log(
  failures === 0
    ? `\nAll ${count} finder checks passed.\n`
    : `\n${failures} of ${count} finder checks FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
