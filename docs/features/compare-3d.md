# 3D side-by-side compare and radar chart (Phase 15)

Page: `/compare` (the existing comparison, which keeps its list of up to three
cars in the browser). Phase 15 adds two sections above the table of figures,
shown once at least two cars are chosen.

## The shape of the figures (radar chart)

Code: `src/lib/compare/radar.ts` (the numbers), `src/components/compare/CompareRadar.tsx`
(the drawing).

- Four axes: **power, torque, top speed, quickness** (how fast 0 to 100 km/h is).
- Each axis is a **share of the best figure on all of AUTOVÉRA** ("100%" is the
  most powerful car on the site, and so on). Because the yardstick is the whole
  site, a car's shape does not change when you swap the car beside it.
  Quickness is the quickest 0 to 100 time on the site divided by the car's own.
- **A missing figure is never drawn as zero.** An axis is drawn only when every
  compared car has the figure (a listing added in the admin pages may leave one
  empty). The chart names what it left out and why. With fewer than three axes
  left it draws nothing and says so.
- **Not colour alone:** cars differ by colour, line style (solid, dashed,
  dotted) and the shape of the corner marks. The picture has a text
  description, and "Show the figures behind the chart" opens a table of the
  real figures and their shares.
- The figures are the listings' demonstration figures, not verified, and the
  section says so.

### Why size is not on the radar

I first planned "power, speed and size". The listings do not record a car's
size, and only the four cars with a 3D model have measured dimensions (which
are the **model's** size, not necessarily the listed car's: the Porsche model
is a Carrera 4S, the Ferrari wears a body kit). A size axis would be missing
for 40 of 44 cars and almost flat for the other four (4.4 to 4.6 m). So size is
shown where it is known, under each 3D car and at one scale in the 3D view,
and the chart says it is not on the chart. A "Size" field in the admin pages
(a database change, not built) would let the radar include it.

## Side by side in 3D

Code: `src/lib/compare/shared-view.ts` (shared camera and framing, no React or
three.js), `src/components/compare/CompareThreeD.tsx` (the section),
`src/components/three/CompareStage.tsx` + `LazyCompareStage.tsx` (one 3D stage
per car, lazy-loaded).

- **Opt-in.** The section shows how much will be downloaded ("about 4.9 MB of
  models") and loads three.js and the models only when "Show in 3D" is pressed.
  A device without 3D graphics is told so and never downloads the engine.
- **One scale, one camera.** Every car is drawn from the same angle and the
  same distance (set by the biggest car), so a longer car really looks longer.
  Turning one turns them all: drag a picture, use the keyboard (arrow keys turn
  and tilt, plus and minus zoom), or the buttons (Front ¾, Front, Left, Right,
  Rear ¾, Rear, Top, play/pause, zoom in and out, reset).
- **Motion:** the cars turn slowly by themselves, unless the visitor asked for
  less motion. The turning has a pause button, stops while the cars are off
  screen or being dragged, and runs at about 30 pictures a second.
- **No faking.** A car without a model keeps its place: it shows its own photo
  and "No 3D model of this car yet. Only 4 of 44 listings have one." If none of
  the chosen cars has a model the section says so and offers buttons to add the
  cars that do.
- **Honest captions.** Each car says what the model really is ("Shown in 3D:
  Porsche 911 Carrera 4S, not the exact car listed"), repeats the difference
  from the listing, gives the model's size, credits the author and licence, and
  links to the full credit on the car's Explorer page.

## Tests

```bash
npm run check:compare
```

42 checks: the radar's shares (best on the site is 100%, a car twice as slow
scores half, a car's shape does not depend on its neighbours), missing and zero
figures, the shared camera (angles wrap, tilt and zoom stop, listeners are told
once), and the framing distance.

## Not done / limits

- No size axis on the radar (see above).
- No photo mode on the compare view (the Explorer and Configurator have one).
- Tested in the built-in browser only, not on real phones, Safari or Firefox.
- Three canvases mean three graphics contexts; low-end phones may be slow.
  Pausing the turning, or comparing two cars, lightens it.
