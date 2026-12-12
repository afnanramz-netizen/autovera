/*
  Tests the comparison's radar chart numbers and the shared 3D camera,
  without a browser or a database.

      npm run check:compare

  The radar must never draw a missing figure as zero, never let a car's shape
  depend on the car beside it, and say what it left out. The shared camera
  must keep every compared car at one angle and one distance, because that is
  what makes their sizes comparable.
*/
import "../db/ts-alias.mjs";

const { vehicles } = await import("../../src/lib/data/vehicles.ts");
const radar = await import("../../src/lib/compare/radar.ts");
const sharedView = await import("../../src/lib/compare/shared-view.ts");
const { EXTERIOR_VIEWS } = await import("../../src/lib/explorer/views.ts");

const { buildRadar } = radar;
const {
  createSharedView,
  frameDistance,
  sizeText,
  wrapAngle,
  poseOf,
  HOME_POSE,
  ELEVATION_RANGE,
  ZOOM_RANGE,
} = sharedView;

let failures = 0;
let count = 0;
function check(label, ok, detail = "") {
  count += 1;
  if (!ok) failures += 1;
  console.log(
    `  ${ok ? "ok  " : "FAIL"}  ${label}${!ok && detail ? ` (${detail})` : ""}`,
  );
}

const modelled = vehicles.filter(
  (vehicle) => vehicle.model3d?.status === "tested",
);
const near = (a, b) => Math.abs(a - b) < 1e-9;

console.log("\nRadar: figures from the real listings");
{
  check(
    "four cars have a tested 3D model",
    modelled.length === 4,
    `${modelled.length}`,
  );
  const chart = buildRadar(modelled.slice(0, 3), vehicles);
  check(
    "the four standard axes are drawn when every car has the figures",
    chart.axes.map((a) => a.id).join() === "power,torque,top-speed,quickness",
    chart.axes.map((a) => a.id).join(),
  );
  check("it is drawable", chart.drawable);
  check(
    "every share is between 0 and 1",
    chart.series.every((s) => s.values.every((v) => v > 0 && v <= 1)),
  );
  check(
    "each car has one share and one figure per axis",
    chart.series.every(
      (s) =>
        s.values.length === chart.axes.length &&
        s.figures.length === chart.axes.length,
    ),
  );
  check("nothing is left out", chart.left.length === 0);

  const strongest = [...vehicles].sort((a, b) => b.powerHp - a.powerHp)[0];
  const alone = buildRadar([strongest, modelled[0]], vehicles);
  check(
    "the most powerful car on the site reaches 100% on power",
    near(alone.series[0].values[0], 1),
    `${alone.series[0].values[0]}`,
  );
  const quickest = vehicles
    .filter((v) => v.zeroToHundred > 0)
    .sort((a, b) => a.zeroToHundred - b.zeroToHundred)[0];
  const q = buildRadar([quickest, modelled[0]], vehicles);
  const qi = q.axes.findIndex((a) => a.id === "quickness");
  check(
    "the quickest car on the site reaches 100% on quickness",
    near(q.series[0].values[qi], 1),
  );
  check(
    "a slower car scores less on quickness",
    q.series[1].values[qi] < 1 || quickest.id === modelled[0].id,
  );
  check(
    "the chart says what 100% means",
    chart.axes.every((a) => a.full.length > 2 && a.how.length > 20),
  );

  const [a, b, c] = modelled;
  const withB = buildRadar([a, b], vehicles).series[0].values;
  const withC = buildRadar([a, c], vehicles).series[0].values;
  check(
    "a car's shape does not change with the car beside it",
    JSON.stringify(withB) === JSON.stringify(withC),
  );
  check(
    "a car's figures are the listing's own",
    buildRadar([a, b], vehicles).series[0].figures[0].startsWith(
      `${a.powerHp.toLocaleString("en-US")} hp`,
    ),
    buildRadar([a, b], vehicles).series[0].figures[0],
  );
}

console.log("\nRadar: missing figures are never drawn as zero");
{
  const [a, b] = modelled;
  const gap = { ...b, id: "gap", torqueNm: undefined };
  const chart = buildRadar([a, gap], vehicles);
  check(
    "an axis one car has no figure for is left out",
    !chart.axes.some((x) => x.id === "torque"),
  );
  check(
    "what was left out is named, with the car",
    chart.left.some((x) => x.label === "Torque" && x.why.includes(b.model)),
    JSON.stringify(chart.left),
  );
  check(
    "the remaining axes are still drawn",
    chart.axes.length === 3 && chart.drawable,
  );

  const none = buildRadar(
    [a, { ...b, id: "gap2", zeroToHundred: null, topSpeedKmh: null }],
    vehicles,
  );
  check(
    "with fewer than three axes nothing is drawn",
    !none.drawable && none.axes.length === 2,
    `${none.axes.length}`,
  );
  const zero = buildRadar(
    [a, { ...b, id: "gap3", zeroToHundred: 0 }],
    vehicles,
  );
  check(
    "a figure of 0 counts as not listed, not as the best",
    !zero.axes.some((x) => x.id === "quickness"),
  );
  check(
    "one car alone is not a comparison",
    !buildRadar([a], vehicles).drawable,
  );
  check(
    "no cars gives an empty, undrawable chart",
    !buildRadar([], vehicles).drawable,
  );

  const slow = { ...b, id: "slow", zeroToHundred: quickestTime() * 2 };
  const half = buildRadar([slow, a], vehicles);
  const qi = half.axes.findIndex((x) => x.id === "quickness");
  check(
    "a car twice as slow as the quickest scores half",
    near(half.series[0].values[qi], 0.5),
    `${half.series[0].values[qi]}`,
  );
  function quickestTime() {
    return Math.min(
      ...vehicles.map((v) => v.zeroToHundred).filter((v) => v > 0),
    );
  }
}

console.log("\nShared camera");
{
  const view = createSharedView();
  let calls = 0;
  const stop = view.subscribe(() => (calls += 1));
  check(
    "it starts at the Explorer's home view",
    JSON.stringify(view.get()) === JSON.stringify(HOME_POSE),
  );
  view.turn(10);
  check(
    "turning changes the angle and tells the listeners once",
    near(view.get().azimuth, HOME_POSE.azimuth + 10) && calls === 1,
  );
  view.turn(0);
  view.set({ azimuth: view.get().azimuth });
  check("a change that changes nothing tells nobody", calls === 1);
  view.set({ azimuth: 170 });
  view.turn(20);
  check(
    "turning past the back comes round to the front",
    near(view.get().azimuth, -170),
    `${view.get().azimuth}`,
  );
  check(
    "wrapAngle keeps angles between -180 and 180",
    [0, 180, -180, 540, -540, 725].every(
      (d) => wrapAngle(d) > -180 && wrapAngle(d) <= 180,
    ),
  );
  view.tilt(500);
  check(
    "tilting stops at the top",
    view.get().elevation === ELEVATION_RANGE.max,
  );
  view.tilt(-500);
  check(
    "tilting stops above the floor",
    view.get().elevation === ELEVATION_RANGE.min,
  );
  view.zoomBy(100);
  check("zooming in stops", view.get().zoom === ZOOM_RANGE.max);
  view.zoomBy(0.0001);
  check("zooming out stops", view.get().zoom === ZOOM_RANGE.min);
  stop();
  view.turn(5);
  check(
    "a listener that stopped hears nothing more",
    calls > 0 &&
      (() => {
        const before = calls;
        view.turn(5);
        return calls === before;
      })(),
  );

  const second = createSharedView();
  let heard = 0;
  second.subscribe(() => (heard += 1));
  second.subscribe(() => (heard += 1));
  second.turn(1);
  check("every car's stage hears every change", heard === 2);

  check(
    "every named view has a pose",
    EXTERIOR_VIEWS.every(
      (v) =>
        poseOf(v.id).azimuth === v.azimuth &&
        poseOf(v.id).elevation === v.elevation,
    ),
  );
}

console.log("\nSize and framing");
{
  const sizes = modelled.map((v) => v.model3d.dimensions);
  check(
    "every modelled car has measured dimensions",
    sizes.every((s) => s && s.length > 3 && s.width > 1.4 && s.height > 0.8),
  );
  const together = frameDistance(sizes, 30, 4 / 3);
  const longest = frameDistance(
    [sizes.sort((a, b) => b.length - a.length)[0]],
    30,
    4 / 3,
  );
  check(
    "the distance is the same for the whole set, set by the biggest car",
    together >= longest - 1e-9 && together > 0,
  );
  check(
    "a narrower picture needs the camera further away",
    frameDistance(sizes, 30, 0.8) > together,
  );
  check(
    "a wider picture lets it come closer",
    frameDistance(sizes, 30, 2) < together,
  );
  check(
    "a wider lens lets it come closer",
    frameDistance(sizes, 45, 4 / 3) < together,
  );
  check(
    "a bigger car needs more room",
    frameDistance([{ length: 6, width: 2.4, height: 1.6 }], 30, 4 / 3) >
      frameDistance([{ length: 4, width: 1.8, height: 1.3 }], 30, 4 / 3),
  );
  check("no cars needs no distance", frameDistance([], 30, 1.3) === 0);
  check(
    "a very thin picture does not give an infinite distance",
    Number.isFinite(frameDistance(sizes, 30, 0)),
  );
  check(
    "sizes are written in metres to two places",
    sizeText({ length: 4.621, width: 2.247, height: 1.24 }) ===
      "4.62 × 2.25 × 1.24 m",
    sizeText({ length: 4.621, width: 2.247, height: 1.24 }),
  );
  check(
    "the camera stays outside the cars",
    together > Math.max(...sizes.map((s) => s.length)),
  );
}

console.log(
  failures === 0
    ? `\nAll ${count} compare checks passed.\n`
    : `\n${failures} of ${count} compare checks FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
