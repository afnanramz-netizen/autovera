/*
  Checks that the vehicle data tells the truth about the 3D models.

  Run it with:   npm run models:check

  It re-inspects every model file, then compares src/lib/data/vehicle-models.ts
  against what the files really contain. It fails (and says why) if, for
  example, the data claims a model can change its brake caliper colour but the
  file has no caliper part, a model is marked ready without being tested, or
  the "original" colours the Configurator starts from are not the file's own.
*/

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
// Node reads this TypeScript file directly; it only contains data.
import { vehicleModels } from "../../src/lib/data/vehicle-models.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/* Budgets: the limits a web-ready model should stay inside. */
const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 MB download
const MAX_TRIANGLES = 600_000;
const MAX_TEXTURE_SIDE = 2048; // pixels

// Re-run the inspector so we always compare against the files as they are now.
execFileSync(process.execPath, [join(ROOT, "scripts/models/inspect.mjs")], {
  stdio: "ignore",
});
const inspection = JSON.parse(
  readFileSync(join(ROOT, "docs/3d-assets/model-inspection.json"), "utf8"),
);
const vehiclesSource = readFileSync(
  join(ROOT, "src/lib/data/vehicles.ts"),
  "utf8",
);

let failures = 0;
let warnings = 0;
const fail = (message) => {
  failures += 1;
  console.log(`    FAIL  ${message}`);
};
const warn = (message) => {
  warnings += 1;
  console.log(`    warn  ${message}`);
};
const pass = (message) => console.log(`    ok    ${message}`);

for (const failure of inspection.failures) {
  console.log(`\n${failure.file}`);
  fail(`the file could not be read: ${failure.error}`);
}

const registered = new Set();

for (const [slug, model] of Object.entries(vehicleModels)) {
  console.log(`\n${slug}  →  ${model.path}`);
  registered.add(model.path);

  if (!vehiclesSource.includes(`slug: "${slug}"`)) {
    fail(`no vehicle with the slug "${slug}" exists in vehicles.ts`);
  }
  if (!vehiclesSource.includes(`model3d: vehicleModels["${slug}"]`)) {
    fail(`vehicles.ts does not attach this model to the "${slug}" listing`);
  }

  const file = join(ROOT, "public", model.path);
  if (!existsSync(file)) {
    fail("the model file does not exist");
    continue;
  }
  const facts = inspection.models.find((item) => item.url === model.path);
  if (!facts) {
    fail("the inspector produced no report for this file");
    continue;
  }

  /* The recorded facts match the file. */
  const bytes = statSync(file).size;
  if (model.fileBytes !== bytes) {
    fail(`fileBytes says ${model.fileBytes} but the file is ${bytes} bytes`);
  }
  if (model.triangles !== facts.triangles) {
    fail(
      `triangles says ${model.triangles} but the file has ${facts.triangles}`,
    );
  }
  if (!existsSync(join(dirname(file), "CREDITS.txt"))) {
    fail(
      "CREDITS.txt is missing next to the model (the licence requires credit)",
    );
  }
  if (
    !model.credit.author ||
    !model.credit.license ||
    !model.credit.sourceUrl
  ) {
    fail("the credit is incomplete");
  }

  /* The file is fit for the web. */
  if (!facts.dracoCompressed) warn("geometry is not Draco-compressed");
  if (bytes > MAX_FILE_BYTES) {
    warn(`file is ${(bytes / 1048576).toFixed(2)} MB, over the 3 MB budget`);
  }
  if (facts.triangles > MAX_TRIANGLES) {
    warn(`${facts.triangles} triangles, over the ${MAX_TRIANGLES} budget`);
  }
  for (const image of facts.images) {
    if (image.size && Math.max(...image.size) > MAX_TEXTURE_SIDE) {
      warn(
        `texture ${image.name} is ${image.size.join("×")}, over ${MAX_TEXTURE_SIDE}px`,
      );
    }
  }
  for (const [check, ok] of Object.entries(facts.checks)) {
    if (!ok) fail(`placement check failed: ${check}`);
  }

  /* Every claimed option is backed by a real part of the model. */
  const names = new Set(facts.materials.map((material) => material.name));
  for (const [option, claim] of Object.entries(model.customization)) {
    const missing = claim.materials.filter((name) => !names.has(name));
    if (missing.length > 0) {
      fail(
        `${option} names materials the file does not have: ${missing.join(", ")}`,
      );
    }
    if (claim.support === "unsupported" && claim.materials.length > 0) {
      fail(`${option} is "unsupported" but still lists materials`);
    }
    if (claim.support !== "unsupported" && claim.materials.length === 0) {
      fail(`${option} is "${claim.support}" but lists no material to change`);
    }
  }
  const { customization } = model;
  const hasInteriorParts = (facts.parts.interior ?? []).length > 0;
  if (model.hasInterior !== hasInteriorParts) {
    fail(
      `hasInterior is ${model.hasInterior} but the file ${hasInteriorParts ? "has" : "has no"} interior materials`,
    );
  }
  if (!model.hasInterior) {
    for (const option of ["interiorColor", "interiorMaterial"]) {
      if (customization[option].support !== "unsupported") {
        fail(`${option} must be "unsupported": the model has no interior`);
      }
    }
    if (model.interiorViewAvailable) {
      fail("interiorViewAvailable is true but the model has no interior");
    }
  }
  if (
    !names.has("caliper") &&
    customization.caliperColor.support !== "unsupported"
  ) {
    fail(
      'caliperColor must be "unsupported": the file has no caliper material',
    );
  }
  if (
    !names.has("paint") &&
    customization.paintColor.support !== "unsupported"
  ) {
    fail('paintColor must be "unsupported": the file has no paint material');
  }

  /* The Configurator starts from the model's real colours. */
  const colourOf = (name) =>
    facts.materials.find((material) => material.name === name)?.colour;
  const { originals } = model;
  const expectColour = (what, materials, original) => {
    if (!original) return;
    if (!original.label) fail(`originals.${what} has no label`);
    for (const name of materials) {
      const real = colourOf(name);
      if (real && real.toLowerCase() !== original.hex.toLowerCase()) {
        fail(
          `originals.${what} says ${original.hex} but the material "${name}" is ${real} in the file`,
        );
      }
    }
  };
  expectColour("paint", customization.paintColor.materials, originals.paint);
  expectColour("wheels", customization.wheels.materials, originals.wheels);
  expectColour(
    "calipers",
    customization.caliperColor.materials,
    originals.calipers,
  );
  if (!["gloss", "metallic", "matte"].includes(originals.paint.finish)) {
    fail("originals.paint.finish must be gloss, metallic or matte");
  }
  if (
    Boolean(originals.calipers) !==
    (customization.caliperColor.support !== "unsupported")
  ) {
    fail(
      "originals.calipers must be given exactly when caliperColor is supported",
    );
  }
  if (Boolean(originals.interior) !== model.hasInterior) {
    fail(
      "originals.interior must be given exactly when the model has an interior",
    );
  }
  if (originals.interior) {
    const { seats, cabin } = originals.interior;
    expectColour(
      "interior.seats",
      customization.interiorColor.materials,
      seats,
    );
    if (!names.has(cabin.material)) {
      fail(
        `originals.interior.cabin names a material the file does not have: ${cabin.material}`,
      );
    }
    expectColour("interior.cabin", [cabin.material], cabin);
  }
  // A colour change must never spill onto another part of the car.
  const claimedBy = new Map();
  for (const [option, claim] of Object.entries(customization)) {
    for (const name of claim.materials) {
      const group = option.startsWith("paint")
        ? "paint"
        : option.startsWith("interior")
          ? "interior"
          : option;
      const other = claimedBy.get(name);
      if (other && other !== group) {
        fail(`the material "${name}" is claimed by both ${other} and ${group}`);
      }
      claimedBy.set(name, group);
    }
  }

  /* What the 3D Explorer tells visitors is true. */
  if (!model.name) {
    fail("name is empty: the Explorer needs the real name of the model");
  }
  if (!model.matchesListing && !model.differenceFromListing) {
    fail(
      "the model is not the listed car, but differenceFromListing does not say how it differs",
    );
  }
  if (model.matchesListing && model.differenceFromListing) {
    fail("matchesListing is true but differenceFromListing describes one");
  }
  for (const side of ["length", "width", "height"]) {
    const claimed = model.dimensions[side];
    const measured = facts.dimensions[side];
    if (Math.abs(claimed - measured) > 0.001) {
      fail(
        `dimensions.${side} says ${claimed} m but the file measures ${measured.toFixed(3)} m`,
      );
    }
  }
  if (model.interiorViewAvailable && model.interiorViews.length === 0) {
    fail("interiorViewAvailable is true but no interior view is defined");
  }
  if (!model.interiorViewAvailable && model.interiorViews.length > 0) {
    fail("interior views are defined but interiorViewAvailable is false");
  }
  const viewIds = new Set();
  for (const view of model.interiorViews) {
    if (viewIds.has(view.id)) fail(`interior view "${view.id}" appears twice`);
    viewIds.add(view.id);
    // The eye has to be inside the car, or it is not an interior view.
    const [x, y, z] = view.position;
    const inside =
      Math.abs(x) < facts.dimensions.width / 2 &&
      Math.abs(z) < facts.dimensions.length / 2 &&
      y > 0 &&
      y < facts.dimensions.height;
    if (!inside) fail(`interior view "${view.id}" is not inside the car`);
  }
  if (!model.credit.changes) {
    fail("credit.changes is empty: the licence asks us to say what we changed");
  }
  if (!existsSync(join(ROOT, "public", model.credit.creditsPath))) {
    fail(`credit.creditsPath points to a file that does not exist`);
  }
  if (/\bSA\b/.test(model.credit.license) !== model.credit.shareAlike) {
    fail(
      `credit.shareAlike is ${model.credit.shareAlike} but the licence is ${model.credit.license}`,
    );
  }
  if (
    !model.hasInterior &&
    !model.visitorNotes.some((note) => /exterior only/i.test(note))
  ) {
    fail("visitorNotes must tell visitors that the model is exterior only");
  }

  /* Nothing is called ready before it has been tested. */
  const tested = model.status === "tested" && Boolean(model.testedOn);
  if (model.status === "tested" && !model.testedOn) {
    fail('status is "tested" but testedOn has no date');
  }
  for (const flag of [
    "explorerAvailable",
    "configuratorAvailable",
    "interiorViewAvailable",
  ]) {
    if (model[flag] && !tested) {
      fail(`${flag} is true but the model has not been tested`);
    }
  }

  if (failures === 0) {
    pass(
      `${(bytes / 1048576).toFixed(2)} MB, ${facts.triangles.toLocaleString("en-US")} triangles, status "${model.status}"`,
    );
  }
}

/* Model files nobody has registered are untested by definition. */
for (const facts of inspection.models) {
  if (!registered.has(facts.url)) {
    console.log(`\n${facts.file}`);
    warn(
      "this file is not in vehicle-models.ts, so the site treats it as untested and will not use it",
    );
  }
}

console.log(
  `\n${Object.keys(vehicleModels).length} models checked: ${failures} failures, ${warnings} warnings.`,
);
process.exit(failures > 0 ? 1 : 0);
