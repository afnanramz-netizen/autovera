# AUTOVÉRA 3D assets

Everything about the 3D car models: where they live, how to add one, and how to check one. Written in Phase 4 (3D asset preparation).

The 3D Explorer was built in Phase 5 and uses these models (see "The 3D Explorer" at the end of this page). The Configurator and the Virtual Showroom are **not built yet**.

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

## Reports

- [model-report.md](model-report.md): the Phase 4 test report for each model.
- [model-inspection.md](model-inspection.md): the full machine-generated inspection.
- [optimization-workflow.md](optimization-workflow.md): how models are made light enough for the web.
