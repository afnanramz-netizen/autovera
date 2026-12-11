import type { CustomizationOption, VehicleModel3d } from "@/types";

/*
  3D models, keyed by the slug of the vehicle listing they belong to.

  This file is part of the central vehicle data: vehicles.ts attaches each
  record to its vehicle as `vehicle.model3d`. The 3D Explorer
  (/inventory/<slug>/explore) and the 3D Configurator (/configurator/<slug>)
  read everything they show from here: which file to load, what the model
  really is, where the cabin views are, what can be changed, and whom to
  credit.

  Rules for editing it:
  - Every fact here comes from inspecting the real file. Run
    `npm run models:inspect` to see what a model contains and
    `npm run models:check` to confirm this file still matches the models.
  - A new model starts as status "untested" with every "available" flag
    false. Change them only after the model has loaded and been checked in
    the browser on the test page (/dev/models), and write the date of that
    test in `testedOn`.
  - `name` and `differenceFromListing` are what visitors read. When the model
    is not the exact car in the listing, say so plainly: the Explorer must
    never pass one car off as another.
  - "configuratorAvailable" opens the Configurator for the car. The
    Configurator only offers what `customization` marks as supported, and
    only recolours the materials listed there.
  - `originals` holds the model's own colours, copied from the inspection.
    The Configurator starts from them and "Reset" returns to them.
  - Never mark an option "supported", or add an interior view, unless the
    model has the parts for it.
*/

const unsupported = (note: string): CustomizationOption => ({
  support: "unsupported",
  materials: [],
  note,
});

const NO_INTERIOR =
  "This model is exterior only: it has no seats, dashboard or other interior parts, and its windows are opaque.";

// The four wheels are one merged part in every model, and no alternative
// wheel designs have been made, so only the colour and finish can change.
const WHEEL_DESIGN_LIMIT =
  "Wheel colour and finish can be changed. Swapping to a different wheel design is not supported: no alternative wheel models exist, and the four wheels are one merged part.";

const EXTERIOR_ONLY_NOTE =
  "Exterior only: the cabin is not modelled and the windows are opaque.";

export const vehicleModels = {
  "porsche-911-gt3-rs": {
    path: "/models/cars/porsche-911/porsche-911-carrera-4s.glb",
    format: "glb",
    fileBytes: 1910748,
    triangles: 475042,
    label: "911 Carrera 4S",
    name: "Porsche 911 Carrera 4S",
    matchesListing: false,
    differenceFromListing:
      "The listed car is a 911 GT3 RS. We do not have an exact 3D model of it yet, so this view shows a 911 Carrera 4S: the same model line, but a different version with different bodywork.",
    dimensions: { length: 4.379, width: 1.976, height: 1.256 },
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: false,
    interiorViewAvailable: false,
    interiorViews: [],
    customization: {
      paintColor: {
        support: "supported",
        materials: ["paint"],
        note: "The body paint is its own part with a plain colour, so any colour can be applied.",
      },
      paintFinish: {
        support: "supported",
        materials: ["paint"],
        note: "Gloss, metallic and matte are set through the paint's metallic, roughness and clearcoat values. The paint also carries a small roughness texture, which has to be switched off for a matte finish.",
      },
      wheels: {
        support: "partial",
        // Checked in the browser: "wheel_metal" is the spokes AND the brake
        // discs in one part, so recolouring it would paint the discs too.
        materials: ["wheel_rim"],
        note: "Only the inner rim and the hub can be recoloured. The spokes stay bright metal, because in this model they are one part with the brake discs. Swapping to a different wheel design is not supported: no alternative wheel models exist.",
        visitorNote:
          "On this model the colour applies to the inner rim and the hub. The spokes stay bright metal, because they are one part with the brake discs.",
      },
      caliperColor: {
        support: "supported",
        materials: ["caliper"],
        note: "The brake calipers are their own part.",
      },
      interiorColor: unsupported(NO_INTERIOR),
      interiorMaterial: unsupported(NO_INTERIOR),
    },
    originals: {
      paint: { label: "Silver", hex: "#8e8e8d", finish: "metallic" },
      wheels: { label: "Black", hex: "#191919" },
      calipers: { label: "Yellow", hex: "#ffbe00" },
      interior: null,
    },
    credit: {
      title: "(FREE) Porsche 911 Carrera 4S",
      author: "Karol Miklas",
      authorUrl: "https://sketchfab.com/karolmiklas",
      sourceUrl:
        "https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      shareAlike: true,
      changes:
        "Parts regrouped into 14 named pieces, a duplicate body shell and the ground-shadow plane removed, window glass made opaque, the car centred, and the file compressed for the web.",
      creditsPath: "/models/cars/porsche-911/CREDITS.txt",
    },
    notes: [
      "The model is a 911 Carrera 4S. The listing is a 911 GT3 RS, so the 3D view must be labelled as a Carrera 4S.",
      "Exterior only. Never offer an interior view.",
      "Doors, bonnet and boot are not separate parts, so nothing opens. The wheels do not spin.",
    ],
    visitorNotes: [
      EXTERIOR_ONLY_NOTE,
      "Doors, bonnet and boot do not open, and the wheels do not turn.",
    ],
  },

  "lamborghini-huracan-tecnica": {
    path: "/models/cars/lamborghini-huracan/lamborghini-huracan-coupe.glb",
    format: "glb",
    fileBytes: 1354100,
    triangles: 346187,
    label: "Huracán coupé",
    name: "Lamborghini Huracán coupé",
    matchesListing: false,
    differenceFromListing:
      "The listed car is a Huracán Tecnica. We do not have an exact 3D model of it yet, so this view shows the original Huracán coupé, which has different bodywork.",
    dimensions: { length: 4.459, width: 2.222, height: 1.186 },
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: true,
    interiorViewAvailable: true,
    // Positions were set by eye in the browser, from inside the cabin.
    // The steering wheel is on the car's left (+x).
    interiorViews: [
      {
        id: "cabin",
        label: "Cabin",
        description:
          "From between the seats, looking forward over the dashboard.",
        position: [0, 0.98, -0.42],
        lookAt: [0, 0.78, 0.6],
      },
      {
        id: "driver",
        label: "Driver's seat",
        description: "From the driver's seat, looking over the steering wheel.",
        position: [0.36, 0.98, -0.3],
        lookAt: [0.36, 0.8, 0.6],
      },
      {
        id: "console",
        label: "Centre console",
        description: "Looking down at the centre console between the seats.",
        position: [0, 0.95, -0.3],
        lookAt: [0, 0.5, 0.3],
      },
      {
        id: "seats",
        label: "Seats",
        description: "From the dashboard, looking back at the two seats.",
        position: [0, 1.0, 0.42],
        lookAt: [0, 0.62, -0.5],
      },
    ],
    customization: {
      paintColor: {
        support: "supported",
        materials: ["paint"],
        note: "The body paint is its own part with a plain colour, so any colour can be applied.",
      },
      paintFinish: {
        support: "supported",
        materials: ["paint"],
        note: "Gloss, metallic and matte are set through the paint's metallic, roughness and clearcoat values.",
      },
      wheels: {
        support: "partial",
        materials: ["wheel_rim"],
        note: WHEEL_DESIGN_LIMIT,
      },
      caliperColor: {
        support: "supported",
        materials: ["caliper"],
        note: "The brake calipers are their own part.",
      },
      interiorColor: {
        support: "supported",
        materials: ["interior_leather"],
        note: "The leather areas (the seat cushions, backrests and head restraints) are their own part. The dark plastics (dashboard, centre console, steering wheel, door panels) and the metal trim (the shells on the backs of the seats) are separate parts and can be coloured too.",
      },
      interiorMaterial: {
        support: "partial",
        materials: ["interior_leather", "interior_dark", "interior_trim"],
        note: "Only the surface finish can change, for example smooth leather to a matte suede look. Patterned materials such as carbon weave, perforated leather or stitching are not supported, because the model has no texture coordinates to place a pattern. The Configurator does not offer the metal seat-back shells (interior_trim): they can be recoloured, but no camera view shows them.",
        visitorNote:
          "The suede effect changes how the seats catch the light, and shows most on darker colours. The model cannot show a fabric grain, stitching or perforation.",
      },
    },
    originals: {
      paint: { label: "Orange", hex: "#d94a08", finish: "metallic" },
      wheels: { label: "Silver", hex: "#9ea3a8" },
      calipers: { label: "Red", hex: "#e51f05" },
      interior: {
        seats: { label: "Tan", hex: "#733312" },
        cabin: { label: "Black", hex: "#0d0d0d", material: "interior_dark" },
      },
    },
    credit: {
      title: "Lamborghini huracan",
      author: "jkazulyblanco",
      authorUrl: "https://sketchfab.com/jkazulyblanco",
      sourceUrl:
        "https://sketchfab.com/3d-models/lamborghini-huracan-dc5d8c922ada44cc87d4bd4f7d147929",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      shareAlike: false,
      changes:
        "All textures replaced by plain colour materials, parts regrouped into 20 named pieces, interior materials cleaned up, scaled to real size, and the file compressed for the web.",
      creditsPath: "/models/cars/lamborghini-huracan/CREDITS.txt",
    },
    notes: [
      "The model is the original Huracán coupé shape. The listing is a Huracán Tecnica, so the 3D view must be labelled as a Huracán coupé.",
      "The only one of the four models with a real interior. It looks right through the windows, and the seats recolour correctly.",
      "Interior view: checked from inside the cabin in the browser after a material fix in Blender. The dashboard, centre console, instrument cluster, steering wheel and door panels are each one clean dark surface (interior_dark); the earlier patchwork of two materials is gone. It is a plain interior: there are no dials, screens, buttons or air vents, because that detail was in the photo textures that were removed. The metal trim (interior_trim) is now only the shells on the backs of the seats and one small part at the base of each seat.",
      "Doors, bonnet and engine cover are not separate parts, so nothing opens. The wheels do not spin.",
    ],
    visitorNotes: [
      "The cabin is modelled but simplified: it has no dials, screens, buttons or air vents.",
      "Doors, bonnet and engine cover do not open, and the wheels do not turn.",
    ],
  },

  "ferrari-488-gtb": {
    path: "/models/cars/ferrari-488/ferrari-488-gtb.glb",
    format: "glb",
    fileBytes: 2037204,
    triangles: 579382,
    label: "488 GTB with aftermarket body kit",
    name: "Ferrari 488 GTB with aftermarket body kit",
    matchesListing: false,
    differenceFromListing:
      "The listed car is a standard 488 GTB. This 3D model is a 488 GTB wearing an aftermarket body kit that is not a factory fitment: a carbon bonnet, a fixed rear wing, a front splitter and side skirts.",
    dimensions: { length: 4.621, width: 2.247, height: 1.24 },
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: false,
    interiorViewAvailable: false,
    interiorViews: [],
    customization: {
      paintColor: {
        support: "supported",
        materials: ["paint"],
        note: "The body paint is its own part with a plain colour, so any colour can be applied. The carbon bonnet, wing, splitter and skirts are a separate part and keep their own colour.",
        visitorNote:
          "The carbon bonnet, rear wing, front splitter and side skirts keep their own dark finish.",
      },
      paintFinish: {
        support: "supported",
        materials: ["paint"],
        note: "Gloss, metallic and matte are set through the paint's metallic, roughness and clearcoat values.",
      },
      wheels: {
        support: "partial",
        materials: ["wheel_rim"],
        note: WHEEL_DESIGN_LIMIT,
      },
      caliperColor: {
        support: "supported",
        materials: ["caliper"],
        note: "The brake calipers are their own part.",
      },
      interiorColor: unsupported(NO_INTERIOR),
      interiorMaterial: unsupported(NO_INTERIOR),
    },
    originals: {
      paint: { label: "Deep Red", hex: "#890d12", finish: "gloss" },
      wheels: { label: "Dark Grey", hex: "#505050" },
      calipers: { label: "Yellow", hex: "#f8eb03" },
      interior: null,
    },
    credit: {
      title: "Ferrari 488GTB 2015",
      author: "Jayakrishnan Marath",
      authorUrl: "https://sketchfab.com/jayhystic22",
      sourceUrl:
        "https://sketchfab.com/3d-models/ferrari-488gtb-2015-f523b51c1c4a4a8d8b04773aa54efde9",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      shareAlike: false,
      changes:
        "All textures replaced by plain colour materials, the paint changed to a deeper red, detail reduced from 1.46 million to 579,382 triangles, parts regrouped into 19 named pieces, scaled to real size, and the file compressed for the web.",
      creditsPath: "/models/cars/ferrari-488/CREDITS.txt",
    },
    notes: [
      "The model is not a stock 488 GTB: it has a carbon bonnet, a fixed rear wing, a front splitter and side skirts. The 3D view must be labelled as a 488 GTB with aftermarket body kit.",
      "Exterior only. Never offer an interior view.",
      "The carbon parts are a plain dark colour: the model has no texture coordinates, so a carbon weave pattern cannot be shown.",
      "Doors, bonnet and engine cover are not separate parts, so nothing opens. The wheels do not spin.",
    ],
    visitorNotes: [
      EXTERIOR_ONLY_NOTE,
      "The carbon parts are shown in a plain dark finish, without a weave pattern.",
      "Doors, bonnet and engine cover do not open, and the wheels do not turn.",
    ],
  },

  "mercedes-amg-gt-r": {
    path: "/models/cars/mercedes-amg-gt/mercedes-amg-gt-r.glb",
    format: "glb",
    fileBytes: 1173960,
    triangles: 521304,
    label: "AMG GT R",
    name: "Mercedes-AMG GT R",
    matchesListing: true,
    differenceFromListing: null,
    dimensions: { length: 4.551, width: 1.976, height: 1.302 },
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: false,
    interiorViewAvailable: false,
    interiorViews: [],
    customization: {
      paintColor: {
        support: "supported",
        materials: ["paint"],
        note: "The body paint is its own part with a plain colour, so any colour can be applied.",
      },
      paintFinish: {
        support: "supported",
        materials: ["paint"],
        note: "Gloss, metallic and matte are set through the paint's metallic, roughness and clearcoat values.",
      },
      wheels: {
        support: "partial",
        materials: ["wheel_rim"],
        note: WHEEL_DESIGN_LIMIT,
      },
      caliperColor: unsupported(
        "This model has no brake calipers or brake discs behind the wheels.",
      ),
      interiorColor: unsupported(NO_INTERIOR),
      interiorMaterial: unsupported(NO_INTERIOR),
    },
    originals: {
      paint: { label: "Green", hex: "#70bb5a", finish: "metallic" },
      wheels: { label: "Grey", hex: "#7c7c7e" },
      calipers: null,
      interior: null,
    },
    credit: {
      title: "AMG Merc GT",
      author: "KrystofKlestil",
      authorUrl: "https://sketchfab.com/KrystofKlestil",
      sourceUrl:
        "https://sketchfab.com/3d-models/amg-merc-gt-a100d545462848549dfb707764e697a4",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      shareAlike: false,
      changes:
        "Showroom floor removed, a damaged front wheel replaced with a mirror copy, parts regrouped into 11 named pieces with plain colour materials, lamp covers recoloured, turned and scaled to real size, and the file compressed for the web.",
      creditsPath: "/models/cars/mercedes-amg-gt/CREDITS.txt",
    },
    notes: [
      "Exterior only: the cabin is empty and the windows are opaque. Never offer an interior view.",
      "Headlights and tail lights are covers only, with nothing modelled behind them.",
      "There are no brake discs or calipers behind the wheels.",
      "Doors, bonnet and boot are not separate parts, so nothing opens. The wheels do not spin.",
    ],
    visitorNotes: [
      EXTERIOR_ONLY_NOTE,
      "There are no brake discs or calipers behind the wheels, and the lamps are covers with nothing modelled behind them.",
      "Doors, bonnet and boot do not open, and the wheels do not turn.",
    ],
  },
} satisfies Record<string, VehicleModel3d>;

export type VehicleModelSlug = keyof typeof vehicleModels;
