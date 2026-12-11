/*
  The Draco decoder, shared by every 3D view on the site.

  Our models are compressed with Draco, so three.js needs a small decoder to
  unpack them. One decoder is kept for the whole site: moving from one car
  to the next, or from the Explorer to the Showroom, does not start another.
*/

import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACO_DECODER_PATH } from "./config";

let dracoLoader: DRACOLoader | null = null;

/** Gives a model loader the shared decoder. Pass it to `useLoader`. */
export function withDraco(loader: GLTFLoader) {
  dracoLoader ??= new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH);
  loader.setDRACOLoader(dracoLoader);
}
