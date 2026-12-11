# 3D model optimisation workflow

How a downloaded car model becomes light enough for a website without losing its looks. The four current models have already been through steps 1 to 6.

## The two rules that never bend

1. **Originals are never overwritten.** The download stays untouched in `models-src/cars/<car>/original/`. Every optimised version is a new file.
2. **Optimised versions live separately.** Web-ready files go in `public/models/cars/<car>/`. Blender working files stay in `models-src/`.

## Budgets

These are the limits a web-ready model should stay inside. `npm run models:check` warns when one is exceeded.

| What           | Desktop budget              | Why                                                         |
| -------------- | --------------------------- | ----------------------------------------------------------- |
| File size      | 3 MB                        | Keeps the wait short on an ordinary connection.             |
| Triangles      | 600,000                     | Above this, weaker graphics cards start to stutter.         |
| Texture size   | 2048 px on the longest side | Larger pictures use a lot of memory for detail nobody sees. |
| Separate parts | About 25                    | Each part is one "draw call"; fewer means smoother.         |

A lighter phone version is recommended on top of this (see step 7). It has not been made yet.

## Steps

### 1. Keep the original

Unpack the download into `models-src/cars/<car>/original/`. Record the author, licence and source page in `CREDITS.txt`.

### 2. Clean up in Blender

Open a **copy** in Blender and save it as `models-src/cars/<car>/<car>-web.blend`.

- Delete what the website will not show: floors, backdrops, hidden duplicate shells, baked shadow planes.
- Fix scale and position: real size in metres, front facing +Z, tyres on the ground at height 0, centred.
- Recalculate surface normals and merge duplicate points.

### 3. Reduce unnecessary geometry

Triangles are the small flat pieces a 3D shape is built from. More triangles mean a smoother shape but more work for the graphics card.

- Reduce hardest where it shows least: tyre tread, brake parts, the underside, grilles, bolts.
- Reduce the painted body least. Reflections on paint reveal every flaw.
- Compare with the original after each reduction. If a curve turns visibly angular, undo and reduce less.

Example from this project: the Ferrari went from 1,460,376 triangles to 579,382, with the painted body reduced by only 15%.

### 4. One part per material, with standard names

Join everything that shares a material into one part, and name materials the way the website expects:

`paint`, `wheel_rim`, `caliper`, `tyre`, `window_glass`, `interior_leather`, and so on.

This keeps the number of parts low (11 to 20 per car here) and lets the future Configurator find the paint, wheels and calipers by name.

**Check for mixed surfaces.** After regrouping, look at every surface up close. A surface that is half one material and half another shows as a jagged patchwork. The Lamborghini's centre console, instrument cluster and steering wheel had exactly this fault. It was fixed by moving the stray triangles into the material of the surface around them.

### 5. Optimise textures

Textures are the pictures wrapped onto a model.

- Resize to the smallest size that still looks sharp: 1024 px is enough for a tyre or a lamp, 512 px for a badge.
- Save as WebP, which is much smaller than PNG or JPEG.
- Replace a texture that is a single flat colour with a plain colour material.
- Remove textures whose own origin is unknown.

### 6. Export with compression

Export from Blender as `.glb` with **Draco** compression switched on. Draco squeezes the geometry to a fraction of its size; the browser unpacks it with the decoder in `public/draco`.

Results in this project:

| Model                     | Original download | Web-ready file |
| ------------------------- | ----------------- | -------------- |
| Porsche 911 Carrera 4S    | 24.2 MB           | 1.82 MB        |
| Lamborghini Huracán coupé | 16.9 MB           | 1.29 MB        |
| Ferrari 488 GTB           | 79.5 MB           | 1.94 MB        |
| Mercedes-AMG GT R         | 6.2 MB            | 1.12 MB        |

### 7. Phone version (recommended, not done yet)

The current files have 346,000 to 579,000 triangles. That is comfortable on a laptop but heavy for a mid-range phone.

The plan: export a second, lighter file per car of roughly 150,000 triangles, saved next to the main one as `<name>-mobile.glb`, and have the viewer choose it on small screens. The main file stays untouched.

This step was not carried out in Phase 4. It needs either more Blender work or an extra command-line tool (`gltf-transform`) that is not installed.

### 8. Verify

1. `npm run models:inspect` to see what the file really contains.
2. Register the model in `src/lib/data/vehicle-models.ts` as untested.
3. Open `/dev/models`, load the model, check every view and every claimed option.
4. Mark it tested, then run `npm run models:check`.

## How the website keeps 3D light

These are already built into the viewer in `src/components/three/`.

- **Nothing 3D loads until it is needed.** The 3D engine (about 287 KB compressed) and the model file are only downloaded when a 3D view appears on screen. The homepage, inventory and detail pages download none of it. This was checked in the browser.
- **Draws only when something changes.** A parked car is drawn once, not 60 times a second, which saves battery.
- **Sharpness is capped.** The picture is drawn at up to 2× screen density on desktop and 1.5× on phones. Phone screens are so dense that more would cost power for no visible gain.
- **Fits narrow screens.** On an upright phone the camera steps back so the whole car stays in view.
- **The shadow is drawn once**, because the car does not move.
- **The decoder is served from our own site**, not from another company's server.
- **Failures are handled.** If a model cannot load, the page says so and keeps working.

## What a visitor downloads for a first 3D view

| Piece                             | Size                    |
| --------------------------------- | ----------------------- |
| 3D engine (once, then cached)     | about 287 KB compressed |
| Draco decoder (once, then cached) | about 73 KB compressed  |
| One car model                     | 1.1 to 1.9 MB           |
| **Total for the first car**       | **about 1.5 to 2.3 MB** |

Each further car adds only its own model file.
