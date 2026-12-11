import type { CustomizationOption, VehicleModel3d } from "@/types";

/*
  3D models, keyed by the slug of the vehicle listing they belong to.

  This file is part of the central vehicle data: vehicles.ts attaches each
  record to its vehicle as `vehicle.model3d`.

  Rules for editing it:
  - Every fact here comes from inspecting the real file. Run
    `npm run models:inspect` to see what a model contains and
    `npm run models:check` to confirm this file still matches the models.
  - A new model starts as status "untested" with every "available" flag
    false. Change them only after the model has loaded and been checked in
    the browser on the test page (/dev/models), and write the date of that
    test in `testedOn`.
  - "explorerAvailable" and "configuratorAvailable" describe the model, not
    the website: the 3D Explorer and Configurator pages are not built yet and
    still say "Coming soon".
  - Never mark an option "supported" unless the model has the parts for it.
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

export const vehicleModels = {
  "porsche-911-gt3-rs": {
    path: "/models/cars/porsche-911/porsche-911-carrera-4s.glb",
    format: "glb",
    fileBytes: 1910748,
    triangles: 475042,
    label: "911 Carrera 4S",
    matchesListing: false,
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: false,
    interiorViewAvailable: false,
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
        materials: ["wheel_rim", "wheel_metal"],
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
    credit: {
      title: "(FREE) Porsche 911 Carrera 4S",
      author: "Karol Miklas",
      authorUrl: "https://sketchfab.com/karolmiklas",
      sourceUrl:
        "https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    notes: [
      "The model is a 911 Carrera 4S. The listing is a 911 GT3 RS, so the 3D view must be labelled as a Carrera 4S.",
      "Exterior only. Never offer an interior view.",
      "Doors, bonnet and boot are not separate parts, so nothing opens. The wheels do not spin.",
    ],
  },

  "lamborghini-huracan-tecnica": {
    path: "/models/cars/lamborghini-huracan/lamborghini-huracan-coupe.glb",
    format: "glb",
    fileBytes: 1354100,
    triangles: 346187,
    label: "Huracán coupé",
    matchesListing: false,
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: true,
    interiorViewAvailable: true,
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
        note: "Only the surface finish can change, for example smooth leather to a matte suede look. Patterned materials such as carbon weave, perforated leather or stitching are not supported, because the model has no texture coordinates to place a pattern.",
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
    },
    notes: [
      "The model is the original Huracán coupé shape. The listing is a Huracán Tecnica, so the 3D view must be labelled as a Huracán coupé.",
      "The only one of the four models with a real interior. It looks right through the windows, and the seats recolour correctly.",
      "Interior view: checked from inside the cabin in the browser after a material fix in Blender. The dashboard, centre console, instrument cluster, steering wheel and door panels are each one clean dark surface (interior_dark); the earlier patchwork of two materials is gone. It is a plain interior: there are no dials, screens, buttons or air vents, because that detail was in the photo textures that were removed. The metal trim (interior_trim) is now only the shells on the backs of the seats and one small part at the base of each seat.",
      "Doors, bonnet and engine cover are not separate parts, so nothing opens. The wheels do not spin.",
    ],
  },

  "ferrari-488-gtb": {
    path: "/models/cars/ferrari-488/ferrari-488-gtb.glb",
    format: "glb",
    fileBytes: 2037204,
    triangles: 579382,
    label: "488 GTB with aftermarket body kit",
    matchesListing: false,
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: false,
    interiorViewAvailable: false,
    customization: {
      paintColor: {
        support: "supported",
        materials: ["paint"],
        note: "The body paint is its own part with a plain colour, so any colour can be applied. The carbon bonnet, wing, splitter and skirts are a separate part and keep their own colour.",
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
    credit: {
      title: "Ferrari 488GTB 2015",
      author: "Jayakrishnan Marath",
      authorUrl: "https://sketchfab.com/jayhystic22",
      sourceUrl:
        "https://sketchfab.com/3d-models/ferrari-488gtb-2015-f523b51c1c4a4a8d8b04773aa54efde9",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    },
    notes: [
      "The model is not a stock 488 GTB: it has a carbon bonnet, a fixed rear wing, a front splitter and side skirts. The 3D view must be labelled as a 488 GTB with aftermarket body kit.",
      "Exterior only. Never offer an interior view.",
      "The carbon parts are a plain dark colour: the model has no texture coordinates, so a carbon weave pattern cannot be shown.",
      "Doors, bonnet and engine cover are not separate parts, so nothing opens. The wheels do not spin.",
    ],
  },

  "mercedes-amg-gt-r": {
    path: "/models/cars/mercedes-amg-gt/mercedes-amg-gt-r.glb",
    format: "glb",
    fileBytes: 1173960,
    triangles: 521304,
    label: "AMG GT R",
    matchesListing: true,
    status: "tested",
    testedOn: "2026-12-11",
    explorerAvailable: true,
    configuratorAvailable: true,
    hasInterior: false,
    interiorViewAvailable: false,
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
    credit: {
      title: "AMG Merc GT",
      author: "KrystofKlestil",
      authorUrl: "https://sketchfab.com/KrystofKlestil",
      sourceUrl:
        "https://sketchfab.com/3d-models/amg-merc-gt-a100d545462848549dfb707764e697a4",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    },
    notes: [
      "Exterior only: the cabin is empty and the windows are opaque. Never offer an interior view.",
      "Headlights and tail lights are covers only, with nothing modelled behind them.",
      "There are no brake discs or calipers behind the wheels.",
      "Doors, bonnet and boot are not separate parts, so nothing opens. The wheels do not spin.",
    ],
  },
} satisfies Record<string, VehicleModel3d>;

export type VehicleModelSlug = keyof typeof vehicleModels;
