# AUTOVÉRA 3D assets

Everything about the 3D car models: where they live, how to add one, and how to check one. Written in Phase 4 (3D asset preparation).

The 3D Explorer was built in Phase 5 and the 3D Configurator in Phase 6 (its full-screen studio in Phase 7); both use these models (see "The 3D Explorer" and "The 3D Configurator" at the end of this page). The Virtual Showroom is **not built yet**.

## Where things live

| Folder or file                   | What it holds                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `public/models/cars/<car>/`      | The web-ready model (`.glb`) and its `CREDITS.txt`. Everything in `public/` is published, so only finished, optimised files go here. |
| `public/images/cars/<car>/`      | Pictures for a car's 3D view, such as the still image shown while the model loads. Empty for now.                                    |
| `public/draco/`                  | The Draco decoder: a small helper the browser needs to unpack our compressed models. Copied from three.js by `npm run models:draco`. |
| `models-src/cars/<car>/`         | Original downloads and Blender working files. Never published, never overwritten.                                                    |
| `src/lib/data/vehicle-models.ts` | The facts about each model: file path, test status, what can be customised, credit. Part of the central vehicle data.                |
| `src/components/three/`          | The 3D viewers: `LazyModelStage` (the plain test viewer) and `LazyExplorerStage` (the 3D Explorer's stage).                          |
| `src/app/dev/models/`            | The internal test page. Works only while developing.                                                                                 |
| `scripts/models/`                | The inspection and checking tools.                                                                                                   |

Car folders so far: `porsche-911`, `lamborghini-huracan`, `ferrari-488`, `mercedes-amg-gt`.

## Commands

| Command                  | What it does                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run models:inspect` | Reads every model file and writes [model-inspection.md](model-inspection.md): parts, materials, triangle count, textures, size, position.                   |
| `npm run models:check`   | Compares the vehicle data against the real files and fails if the data claims something a model cannot do. Run it before every commit that touches a model. |
| `npm run models:draco`   | Copies the Draco decoder from three.js into `public/draco`. Run it again after upgrading three.js.                                                          |

To look at the models: start the site with `npm run dev` and open `http://localhost:3100/dev/models`.

## How to provide a new model

1. **Find a model you are allowed to use.** Preferred formats are `.glb` and `.gltf`. Note the author, the licence and the page you downloaded it from. Models taken from commercial games are not allowed, even when the upload page says they are free.
2. **Put the download, untouched, in `models-src/cars/<car>/original/`.** Use a short lowercase folder name, such as `bentley-continental`. This copy is the original and is never edited.
3. **Ask Claude to prepare it.** Preparation happens in Blender and follows [optimization-workflow.md](optimization-workflow.md). The result is saved as a new file in `public/models/cars/<car>/` with a `CREDITS.txt` next to it. The original stays as it was.
4. **Register it** in `src/lib/data/vehicle-models.ts` with `status: "untested"` and every `…Available` flag set to `false`.
5. **Inspect and test it.** Run `npm run models:inspect`, then open the test page and check that it loads, faces the right way and that each claimed option really works.
6. **Only then mark it tested**: set `status: "tested"`, fill in `testedOn`, and switch on the flags the test supports. Run `npm run models:check`.

## Rules

- A model is not "3D-ready" until it has loaded in the browser and passed the checks. The data starts every model as untested.
- Never mark a customisation as supported unless the model has the parts for it. `npm run models:check` enforces this.
- The 3D view must use the model's own label (`model3d.label`), not the listing's name, when the two differ.
- Every model must show its credit and licence wherever it appears on the site.
- Originals are never overwritten. Optimised versions are always separate files.

## The 3D Explorer

Built in Phase 5. Every car has the address `/inventory/<car>/explore`. A car whose model is `tested` and has `explorerAvailable: true` gets the Explorer; any other car gets a plain "no 3D model yet" page.

| File                                          | What it does                                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/app/(shop)/inventory/[slug]/explore/`    | The page. Decides, from the vehicle data alone, whether the car has an Explorer.                           |
| `src/components/explorer/VehicleExplorer.tsx` | The large 3D view and everything floating on it: views, zoom, reset, full screen, loading, error messages. |
| `src/components/explorer/ExplorerDetails.tsx` | The panels below it: what the model really shows, the listing, the credit and licence.                     |
| `src/components/three/ExplorerStage.tsx`      | The 3D picture itself. Downloaded only when an Explorer page is opened.                                    |
| `src/lib/three/explorer-rig.ts`               | The camera: preset views, zoom limits, the glide between views, the cabin look-around.                     |
| `src/lib/three/camera-math.ts`                | The geometry behind it: how far back the camera must stand for the whole car to fit.                       |
| `src/app/dev/explorer/`                       | Internal page that breaks the Explorer on purpose, to test its error messages. Development only.           |

What a model needs in `vehicle-models.ts` for the Explorer:

- `name`: what the model really shows, with the make. The Explorer's title uses this, never the listing's name.
- `differenceFromListing`: required whenever `matchesListing` is `false`. Shown on the page.
- `dimensions`: copied from the inspection. Shown as "measured from the 3D model", not as manufacturer figures.
- `interiorViews`: places inside the cabin, only for a model that really has an interior. Leave empty otherwise and no interior button appears.
- `credit`: author, licence, what we changed, and `shareAlike: true` for a share-alike licence, which makes the page offer our modified file under the same licence.

`npm run models:check` checks all of the above.

## The 3D Configurator

Built in Phase 6, and turned into a full-screen studio in Phase 7. Every car has the address `/configurator/<car>`, and `/configurator` lists the cars that can be configured. A car whose model is `tested` and has `configuratorAvailable: true` gets the Configurator; any other car gets a plain "cannot be configured yet" page.

The Configurator does not have its own 3D engine. Its picture is the Explorer's (`ExplorerStage`): the same model files, the same loader, the same camera rig. It asks that stage for two extras with the `studio` setting: the darker showroom lighting, and the circular reveals and wheel spin.

The page is a studio that fills the screen, with four steps: **01 — Exterior**, **02 — Wheels**, **03 — Interior**, **04 — Summary**. The site's navigation bar and footer step aside for it (`OutsideStudio` in the layout). Only the step buttons, "Next step" and the Summary's "Edit" buttons change the step; choosing an option never does.

| File                                                  | What it does                                                                                                                  |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `src/app/(shop)/configurator/`                        | The two pages: the list of cars, and one car's Configurator.                                                                  |
| `src/lib/configurator/options.ts`                     | Turns a model's record into the list of options and choices, and a visitor's choices into a look, a link and a summary.       |
| `src/lib/configurator/steps.ts`                       | Sorts those options into the four steps, and says where the camera goes for each step.                                        |
| `src/lib/configurator/transitions.ts`                 | Every duration and easing curve of the studio in one place, and the "curtain" that takes the visitor in and out of the cabin. |
| `src/lib/configurator/studio-route.ts`                | Says which addresses open the studio, so the site's navigation knows when to step aside.                                      |
| `src/components/configurator/VehicleConfigurator.tsx` | Owns the open step and the choices, and keeps the choices in step with the web address and the browser's memory.              |
| `src/components/configurator/studio/`                 | The studio's parts: its header, the stage with the car, the car's title, one file per step, and the details layer.            |
| `src/lib/three/appearance.ts`                         | Changes the materials of the loaded model, sweeps or fades between looks, and puts everything back when the page is left.     |
| `src/lib/three/reveal.ts`                             | The circular reveal and the wheel spin, as small additions to three.js's own material program. Also finds the four wheels.    |
| `src/stores/configurator.ts`                          | Remembers the choices in the browser (localStorage): one configuration in progress per car, and the saved ones.               |

How the studio's effects work, and their limits:

- **Circular reveal.** A new colour or finish spreads over the real surface in a circle, from the middle of the picture (or from each wheel's hub). It is drawn by the material itself, so the camera does not move and nothing is swapped for an image.
- **Wheel spin.** A model's four wheels are one merged mesh per material, so they cannot be turned as objects. The spin is done by the material instead: every point of a wheel is turned around its own axle while it is drawn. Brake calipers and discs are different materials and stay still. `findWheels` in `reveal.ts` locates the four wheels from the `tyre` material; a model where that fails still gets the reveal, without the spin.
- **In and out of the cabin.** The camera cannot fly through a closed door, so the picture closes like a camera iris, the camera changes place behind it, and the picture opens again.
- **The car stays clear of the page.** Anything laid over the picture is marked with `data-cover`; the stage measures those areas and the camera frames the car in the space that is left (`setCovered` in `explorer-rig.ts`).
- **Reduced motion.** With the system's "reduce motion" setting on, looks and camera views change at once: no sweep, no spin, no iris.
- The 3D Explorer does not use any of this: it keeps the classic lighting and the plain fade.

What a model needs in `vehicle-models.ts` for the Configurator:

- `customization`: which options the model supports and **which materials each one may recolour**. The Configurator shows a step only if its option is not `unsupported`, and touches only the materials listed. Check in the browser which parts a material really covers before listing it: on the Porsche, `wheel_metal` is the spokes _and_ the brake discs, so only `wheel_rim` is listed.
- `visitorNote` (optional, per option): a limit the visitor should know about, shown under the choices.
- `originals`: the model's own colours with a name for each, copied from the inspection. The Configurator starts from these and "Reset" returns to them. `originals.paint.finish` says which of gloss, metallic or matte the model's own paint is.

Rules the Configurator keeps:

- **Nothing invented.** A model without brake calipers offers no caliper colours; a model without an interior offers nothing in the Interior step. The step and the Summary say what is missing and why. There are no performance upgrades and no option prices in the data, so none are shown.
- **One wheel design per car**: the wheels in its own model. Another design needs a real, matching 3D wheel model first. The place to add it is marked in `options.ts`.
- **Demonstration colours.** The palette in `options.ts` is AUTOVÉRA's own. It is not a manufacturer's paint list and the page says so.
- **Model files stay untouched.** Colours are changed on the loaded materials in the browser only, and restored when the page is left, because the Explorer shares those materials.
- **One loaded file, one list of parts per view.** The loaded file is kept in memory and shared. Each 3D view makes its own copy of the car's list of parts (`loaded.clone(true)` in `ExplorerStage.tsx`), which still shares the shapes, materials and textures. Without it, a car's Explorer and Configurator would switch the car off for each other, because Next.js keeps the page a visitor just left alive but hidden.
- **A colour looks like its swatch.** The bright studio makes a plain colour paler on the car than on a flat swatch, so a chosen colour is deepened on non-metal surfaces (`PALE_CORRECTION` in `appearance.ts`). A near-white metallic colour is held back a little so it does not burn out to flat white (`GLARE_CORRECTION`). The model's own colours are never altered.
- **Saved in the browser only.** There is no backend yet. `SavedConfiguration` in `src/types` is shaped like the table planned for Supabase.

A share link is the page address with the choices in it, for example `/configurator/lamborghini-huracan-tecnica?paint=midnight-blue&finish=matte`. Only changed options appear. Unknown values are ignored and the page says so.

`npm run models:check` also checks that `originals` matches the colours in the model file, and that no material is claimed by two different options.

## Reports

- [model-report.md](model-report.md): the Phase 4 test report for each model.
- [model-inspection.md](model-inspection.md): the full machine-generated inspection.
- [optimization-workflow.md](optimization-workflow.md): how models are made light enough for the web.
