/*
  Settings shared by everything that loads a 3D model.
*/

/**
 * Where the Draco decoder lives. Our .glb files are compressed with Draco, so
 * the browser needs this small decoder to unpack them. It is served from our
 * own site (public/draco) rather than from another company's server, so the
 * 3D views keep working even if that server is slow or blocked.
 *
 * The files are copied from the three.js package by `npm run models:draco`.
 * Run that again after upgrading three.js.
 */
export const DRACO_DECODER_PATH = "/draco/";

/** Screens narrower than this are treated as phones. */
export const MOBILE_BREAKPOINT = 768;

/**
 * How sharp the 3D picture is drawn, as a multiple of the screen's own pixels.
 * Phones have very dense screens; drawing every pixel would cost a lot of
 * battery for no visible gain, so the limit is lower there.
 */
export const PIXEL_RATIO_LIMIT = { desktop: 2, mobile: 1.5 } as const;
