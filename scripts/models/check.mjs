/*
  Checks that the vehicle data tells the truth about the 3D models.

  Run it with:   npm run models:check

  It re-inspects every model file, then compares src/lib/data/vehicle-models.ts
  against what the files really contain. It fails (and says why) if, for
  example, the data claims a model can change its brake caliper colour but the
  file has no caliper part, or a model is marked ready without being tested.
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
