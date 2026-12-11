/*
  Copies the Draco decoder from the installed three.js package into
  public/draco, where the website serves it from.

  Run it with:   npm run models:draco
  Run it again whenever three.js is upgraded, so the decoder matches.
*/

import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FROM = join(ROOT, "node_modules/three/examples/jsm/libs/draco/gltf");
const TO = join(ROOT, "public/draco");
const FILES = [
  "draco_decoder.js",
  "draco_decoder.wasm",
  "draco_wasm_wrapper.js",
];

mkdirSync(TO, { recursive: true });
for (const file of FILES) {
  copyFileSync(join(FROM, file), join(TO, file));
  const kilobytes = (statSync(join(TO, file)).size / 1024).toFixed(0);
  console.log(`public/draco/${file}  (${kilobytes} KB)`);
}
console.log("Draco decoder copied.");
