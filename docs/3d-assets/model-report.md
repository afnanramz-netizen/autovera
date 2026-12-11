# Phase 4 model test report

Tested on 11 December 2026. Four models were provided and all four were tested. No model was invented, and nothing below was assumed: each figure comes from the file inspection ([model-inspection.md](model-inspection.md)) or from loading the model in the browser on the test page (`/dev/models`).

## How the tests were done

- **File inspection:** `npm run models:inspect` reads each `.glb` file directly.
- **Loading test:** each model was loaded in the browser through the same loader the future 3D pages will use. The triangle and part counts reported by the browser after unpacking were compared with the file inspection. They matched for all four.
- **Customisation test:** every option was tried on the real model and looked at, from the camera angle that shows it.
- **Failure test:** a missing file was simulated. The page reported "failed" with the reason and kept working.
- **Data check:** `npm run models:check` passed with 0 failures and 0 warnings. A deliberately false claim (caliper colour on the Mercedes) was correctly rejected.

**Limits of this testing, stated plainly**

- Speed was measured on one computer: an Apple M1 Pro laptop. It was **not** tested on a real phone. A phone-sized screen was simulated on the same laptop, which tests the layout but not a phone's weaker graphics chip.
- Load times were measured with the files on this computer, so they contain no internet delay. Real visitors will wait longer.
- Looks were judged by eye from screenshots.

## Summary

|                          | Porsche        | Lamborghini     | Ferrari                           | Mercedes |
| ------------------------ | -------------- | --------------- | --------------------------------- | -------- |
| 3D view shows            | 911 Carrera 4S | Huracán coupé   | 488 GTB with aftermarket body kit | AMG GT R |
| Site listing             | 911 GT3 RS     | Huracán Tecnica | 488 GTB                           | AMG GT R |
| File size                | 1.82 MB        | 1.29 MB         | 1.94 MB                           | 1.12 MB  |
| Loading status           | Loaded         | Loaded          | Loaded                            | Loaded   |
| Triangles                | 475,042        | 346,187         | 579,382                           | 521,304  |
| Parts / materials        | 14 / 14        | 20 / 20         | 19 / 19                           | 11 / 11  |
| Textures                 | 8 (WebP)       | none            | none                              | none     |
| Paint colour             | Yes            | Yes             | Yes                               | Yes      |
| Metallic and matte paint | Yes            | Yes             | Yes                               | Yes      |
| Wheel colour             | Yes            | Yes             | Yes                               | Yes      |
| Wheel design swap        | **No**         | **No**          | **No**                            | **No**   |
| Brake caliper colour     | Yes            | Yes             | Yes                               | **No**   |
| Interior colour          | **No**         | Yes             | **No**                            | **No**   |
| Interior material        | **No**         | Partly          | **No**                            | **No**   |
| Interior view ready      | No             | Yes, plain      | No                                | No       |

All four share the same placement, confirmed by measurement and by eye: real size in metres, front facing +Z, tyres on the ground at height 0, centred.

**Why no model can swap wheel designs:** in every model the four wheels are one merged part, and no alternative wheel models exist. The colour and finish of the existing wheels can be changed. Offering different wheel designs would need new wheel models made in Blender.

**Why patterned materials are limited:** the Lamborghini, Ferrari and Mercedes have no texture coordinates (the map that tells a picture where to sit on a surface). Plain colours and finishes work. Patterns such as carbon weave, perforated leather or stitching cannot be shown on them.

---

## 1. Porsche 911 Carrera 4S

- **Model name:** `porsche-911-carrera-4s.glb`, attached to the listing `porsche-911-gt3-rs`
- **File size:** 1.82 MB (1,910,748 bytes)
- **Loading status:** Loaded. About 0.5 s on the test laptop.

This is the Carrera 4S model that replaced the plan of a GT3 RS model. The listing stays a 911 GT3 RS, so the 3D view must be labelled "911 Carrera 4S".

**Mesh inspection**

- 14 parts, 475,042 triangles, 291,113 points. No animations.
- Size 4.379 m long, 1.976 m wide, 1.256 m high. Correct scale and orientation.
- Main body: `body_paint` (220,560 triangles). Wheels: `wheels_rim`, `wheels_metal`. Tyres: `tyres`. Calipers: `brake_calipers`. Glass: `glass_windows`. Interior parts: **none**.

**Material inspection**

- 14 materials: `paint`, `wheel_rim`, `wheel_metal`, `caliper`, `tyre`, `window_glass`, `trim_dark`, `trim_metal`, `black`, `lamp_glass`, `lamp_lens`, `lamp_emissive`, `license_plate`, `badge`.
- 8 WebP textures, 512 to 1024 px, about 390 KB in total. Sharp enough at normal viewing distance. The paint carries a small roughness texture.
- The only model with texture coordinates (on paint, tyres, lamps, badge and plate).

**Customisation compatibility**

| Option                   | Result        | Detail                                                                                                      |
| ------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------- |
| Exterior paint colour    | Supported     | Tried red, blue.                                                                                            |
| Metallic and matte paint | Supported     | Tried gloss, metallic, matte. The roughness texture has to be switched off for the finish to apply cleanly. |
| Wheels                   | Partial       | Colour tried (bronze). Design swap not possible.                                                            |
| Brake caliper colour     | Supported     | Tried red.                                                                                                  |
| Interior colour          | Not supported | Exterior only; windows are opaque.                                                                          |
| Interior material        | Not supported | Same reason.                                                                                                |

**Performance issues:** none on the test laptop: about 3 ms to draw one picture, 18 draw calls. 475,042 triangles is heavy for a phone (not measured on one).

**Optimisation recommendations**

- Make a phone version of about 150,000 triangles. The body (220,560) and the dark trim (68,428) hold most of the detail.
- No texture work needed.

---

## 2. Lamborghini Huracán coupé

- **Model name:** `lamborghini-huracan-coupe.glb`, attached to the listing `lamborghini-huracan-tecnica`
- **File size:** 1.29 MB (1,354,100 bytes)
- **Loading status:** Loaded. About 0.4 s on the test laptop.

The model is the original Huracán coupé shape, not a Tecnica, so the 3D view must be labelled "Huracán coupé".

**Mesh inspection**

- 20 parts, 346,187 triangles, 257,254 points. No animations.
- Size 4.459 m long, 2.222 m wide (with mirrors), 1.186 m high. Correct scale and orientation.
- Main body: `body_paint` (only 12,652 triangles: the body panels are simple and slightly uneven up close). Wheels: `wheels_rim`. Tyres: `tyres` (84,480 triangles, a quarter of the whole car). Calipers: `brake_calipers`. Glass: `glass_windows`, see-through. Interior parts: `interior_leather`, `interior_dark`, `interior_trim`. A visible engine: `engine_red`.

**Material inspection**

- 20 materials, all plain colours. No textures and no texture coordinates.
- Glass is 35% opaque, so the cabin is visible from outside.

**Customisation compatibility**

| Option                   | Result    | Detail                                                                                        |
| ------------------------ | --------- | --------------------------------------------------------------------------------------------- |
| Exterior paint colour    | Supported | Tried white.                                                                                  |
| Metallic and matte paint | Supported | Tried matte.                                                                                  |
| Wheels                   | Partial   | Colour tried (black, bronze). Design swap not possible.                                       |
| Brake caliper colour     | Supported | Tried yellow, blue.                                                                           |
| Interior colour          | Supported | Seats tried in red and cream. The door panels are dark plastic and keep their colour.         |
| Interior material        | Partial   | A smooth leather look and a matte suede look both work. Patterned materials are not possible. |

**Defect found in testing, now fixed**

The first test found a patchwork: on the centre console and the instrument cluster, neighbouring triangles alternated between the metal-trim material and the dark-plastic material. From inside the cabin this showed as jagged light and dark shapes. A closer look in Blender found the same fault on the steering wheel (rim, hub and column) and in a few small spots on each door panel.

It was a fault in the model file, left over from replacing the photo textures with plain colours picked triangle by triangle. It was fixed in Blender on 11 December 2026:

- 988 triangles were moved from `interior_trim` to `interior_dark`, so each of these surfaces is now one material. `interior_dark` went from 18,112 to 19,100 triangles and `interior_trim` from 2,152 to 1,164.
- `interior_trim` now holds only whole, separate pieces: the shells on the backs of the two seats and one small part at the base of each seat.
- 8 stray sliver triangles were deleted from `interior_leather` (11,431 to 11,423 triangles). They sat outside the cabin, near the front and rear lamps, and were too thin to see: under 0.002 cm² each. They mattered because they stretched the leather part's bounding box to the whole length of the car (4.13 m), which would mislead any camera that frames itself on that part. The leather part is now 1.16 m wide, 0.75 m high and 0.67 m long: the seats only. The remaining 11,423 seat triangles were compared with the earlier working file and are unchanged.
- Nothing else changed. The other 17 parts are byte for byte the same as in the first export. The car went from 346,195 to 346,187 triangles and the file from 1,349,332 to 1,354,100 bytes. It grew by about 5 KB although triangles were removed: with the strays gone, the compression grid for the seats spans a much smaller box, so the seats are stored more precisely.

**Re-test after the fix (browser, `/dev/models`)**

- "Inside the cabin" shows a clean console, steering wheel and dashboard. The instrument cluster, the steering column and both door panels were also looked at from closer camera positions and are clean.
- As an extra check, the dark plastic was tinted light blue for one look: the dashboard, console, steering wheel and cluster showed as one even surface with no stray patches.
- The exterior views (front ¾, side, rear ¾, top) look the same as before the fix. After the stray triangles were removed, the seats were looked at from inside the cabin: they are intact, smoothly shaded, and still change colour with the interior colour option (tried cream).
- `npm run models:check` passed with 0 failures and 0 warnings.
- Load time and drawing speed were not measured again. The part count and draw calls (24) are unchanged, and the triangle count is 8 lower.

`interiorViewAvailable` is now `true`. What the interior offers, stated plainly: it is clean but plain. The dashboard, console, steering wheel and door panels are simple dark shapes. There are no dials, screens, buttons or air vents, because that detail was in the photo textures that were removed. No interior camera or viewer is built yet.

**Performance issues:** none on the test laptop: about 3 ms per picture, 24 draw calls (the most of the four, still low).

**Optimisation recommendations**

- Simplify the tyre tread: 84,480 triangles is far more than the tyres need.
- A phone version of about 150,000 triangles is easy to reach here, mostly from the tyres and the engine.

---

## 3. Ferrari 488 GTB with aftermarket body kit

- **Model name:** `ferrari-488-gtb.glb`, attached to the listing `ferrari-488-gtb`
- **File size:** 1.94 MB (2,037,204 bytes)
- **Loading status:** Loaded. About 0.4 s on the test laptop.

The model is not a stock 488 GTB: it has a carbon bonnet, a fixed rear wing, a front splitter and side skirts. The 3D view must be labelled "488 GTB with aftermarket body kit".

**Mesh inspection**

- 19 parts, 579,382 triangles, 402,745 points. No animations. The heaviest of the four, close to the 600,000 budget.
- Size 4.621 m long, 2.247 m wide (with mirrors), 1.240 m high (with wing). Correct scale and orientation.
- Main body: `body_paint` (172,285 triangles). Carbon parts: `body_carbon`. Wheels: `wheels_rim`, `wheel_logos`. Tyres: `tyres`. Calipers: `brake_calipers`. Discs: `brake_discs`. Glass: `glass_windows`. Interior parts: **none**.

**Material inspection**

- 19 materials, all plain colours. No textures and no texture coordinates.
- The carbon parts are a plain dark colour. A carbon weave pattern cannot be shown.

**Customisation compatibility**

| Option                   | Result        | Detail                                                                       |
| ------------------------ | ------------- | ---------------------------------------------------------------------------- |
| Exterior paint colour    | Supported     | Tried yellow, black. The carbon parts keep their own colour, as they should. |
| Metallic and matte paint | Supported     | Tried gloss, matte.                                                          |
| Wheels                   | Partial       | Colour tried (silver). Design swap not possible.                             |
| Brake caliper colour     | Supported     | Tried red.                                                                   |
| Interior colour          | Not supported | Exterior only; windows are opaque.                                           |
| Interior material        | Not supported | Same reason.                                                                 |

**Performance issues:** none on the test laptop: 3 to 4 ms per picture, 22 draw calls. It is the heaviest model, so it is the most likely to stutter on a phone (not measured on one).

**Optimisation recommendations**

- First candidate for a phone version. Tyres (61,380), carbon parts (53,509), wheels (48,686), gloss trim (41,668) and dark metal (41,345) can all be reduced before touching the body.

---

## 4. Mercedes-AMG GT R

- **Model name:** `mercedes-amg-gt-r.glb`, attached to the listing `mercedes-amg-gt-r`
- **File size:** 1.12 MB (1,173,960 bytes)
- **Loading status:** Loaded. About 0.4 s on the test laptop.

The model matches its listing, so it needs no special label.

**Mesh inspection**

- 11 parts, 521,304 triangles, 273,367 points. No animations.
- Size 4.551 m long, 1.976 m wide, 1.302 m high. Correct scale and orientation.
- Main body: `body_paint` (200,469 triangles). Wheels: `wheels_rim` (139,258 triangles, more than a quarter of the car). Tyres: `tyres`. Calipers: **none**. Brake discs: **none**. Glass: `glass_windows`. Interior parts: **none**.

**Material inspection**

- 11 materials, all plain colours. No textures and no texture coordinates.
- Headlights and tail lights are covers only, with nothing modelled behind them.

**Customisation compatibility**

| Option                   | Result        | Detail                                                        |
| ------------------------ | ------------- | ------------------------------------------------------------- |
| Exterior paint colour    | Supported     | Tried blue.                                                   |
| Metallic and matte paint | Supported     | Tried metallic, matte.                                        |
| Wheels                   | Partial       | Colour tried (black, silver). Design swap not possible.       |
| Brake caliper colour     | Not supported | The model has no calipers or discs behind the wheels.         |
| Interior colour          | Not supported | Exterior only; the cabin is empty and the windows are opaque. |
| Interior material        | Not supported | Same reason.                                                  |

**Performance issues:** none on the test laptop: 2 to 3 ms per picture, 13 draw calls (the fewest of the four).

**Optimisation recommendations**

- Simplify the wheels: 139,258 triangles is far more than they need and is the easiest saving.
- A phone version of about 150,000 triangles.
- Calipers and discs would have to be modelled in Blender before caliper colour can be offered.

---

## Measurements

Test laptop: Apple M1 Pro. Drawing time is the average of 60 pictures from slowly changing angles.

| Model       | Load time      | Draw time, desktop size | Draw time, phone size | Draw calls |
| ----------- | -------------- | ----------------------- | --------------------- | ---------- |
| Porsche     | 0.43 to 0.53 s | 2.7 to 3.5 ms           | 2.2 ms                | 17 to 18   |
| Lamborghini | 0.41 s         | 2.9 to 3.0 ms           | 1.5 ms                | 23 to 24   |
| Ferrari     | 0.39 to 0.40 s | 3.2 to 4.2 ms           | 2.0 ms                | 21 to 22   |
| Mercedes    | 0.40 to 0.41 s | 2.1 to 2.6 ms           | 2.0 ms                | 12 to 13   |

For comparison, a smooth 60 pictures per second allows 16.7 ms each, so the laptop has plenty to spare. "Phone size" is a 375 × 812 screen simulated on the same laptop; it is not a real phone.

## What is ready and what is not

**Ready:** all four models load, are correctly placed, and are recorded in the vehicle data as tested, with their real customisation options.

**Not ready:**

- At the time of this report there was no Virtual Showroom. (The 3D Explorer was added afterwards in Phase 5, the Configurator in Phase 6, and the Virtual Showroom after that: see the README in this folder.)
- Three models have no interior. The Lamborghini's interior is clean enough to view (see section 2) but plain; Phase 5 added an interior view for it alone.
- No wheel design swap for any car.
- No phone-sized versions of the models.
- No real-phone test.
- `public/images/cars/` is empty: no still images have been made for the 3D views.
