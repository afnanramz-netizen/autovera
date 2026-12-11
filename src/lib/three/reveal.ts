/*
  Two effects the Configurator's studio adds to the car's own materials. Both
  are drawn by the graphics card, inside the material itself, on the real
  model. Nothing here is a picture laid over the car.

  1. The sweep. A new colour or finish does not fade in everywhere at once:
     it spreads over the surface in a growing circle. The material is given
     its new values straight away, and a few extra lines in its drawing
     program paint the old values wherever the circle has not reached yet.

  2. The wheel spin. Our models have no separate wheel objects: all four
     wheels are one merged part per material. So the spin is done per point:
     each point of a wheel is turned around the axle of the wheel it belongs
     to, just before it is drawn. The brake calipers are a different material
     and are left alone, so they stay exactly where they are.

  The model file and the loaded model are never changed. The extra lines are
  added to a copy of each material that appearance.ts makes for the page, and
  that copy is thrown away when the page is left.

  Plain TypeScript, no React.
*/

import { Box3, Color, Matrix4, ShaderChunk, ShaderLib, Vector3 } from "three";
import type { Material, Mesh, Object3D } from "three";

/* ---------- Where the wheels are ---------- */

export type WheelSet = {
  /** The middle of each wheel, in the car's own space. Always four. */
  centres: Vector3[];
  /** The direction of each wheel's axle. All point to the car's left. */
  axles: Vector3[];
  /** The largest wheel's radius, tyre included, in metres. */
  radius: number;
};

/** Parts that turn with a wheel. The names are our models' own (see docs). */
export const SPINS_WITH_WHEEL = /^(tyre|wheel_)/;
/** Parts that sit at a wheel, turning or not. A sweep starts at their hub. */
export const AT_A_WHEEL = /^(tyre|wheel_|caliper|brake_)/;

const scratch = new Vector3();

/**
 * Works out where the four wheels are and which way their axles point, from
 * the tyres. In every model the four tyres are one part named "tyre".
 *
 * A tyre is a ring: it is much thinner along its axle than across. So the
 * direction in which a tyre's points are spread least is its axle. This is
 * measured for each tyre on its own, which also gets a steered or slightly
 * tilted wheel right.
 *
 * Returns null when the model's tyres cannot be told apart. The studio then
 * does without the spin.
 */
export function findWheels(model: Object3D): WheelSet | null {
  model.updateMatrixWorld(true);
  const points: Vector3[] = [];
  model.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    if (mesh.material.name !== "tyre") return;
    const positions = mesh.geometry.getAttribute("position");
    if (!positions) return;
    for (let index = 0; index < positions.count; index++) {
      points.push(
        new Vector3()
          .fromBufferAttribute(positions, index)
          .applyMatrix4(mesh.matrixWorld),
      );
    }
  });
  if (points.length < 400) return null;

  // Four groups: left or right of the car's middle, front or rear.
  const all = new Box3().setFromPoints(points);
  const middle = all.getCenter(new Vector3());
  const groups: Vector3[][] = [[], [], [], []];
  for (const point of points) {
    groups[(point.x > middle.x ? 1 : 0) + (point.z > middle.z ? 2 : 0)].push(
      point,
    );
  }
  if (groups.some((group) => group.length < 100)) return null;

  const centres: Vector3[] = [];
  const axles: Vector3[] = [];
  let radius = 0;
  for (const group of groups) {
    const axle = thinnestDirection(group);
    // Every axle should run across the car. If one does not, the tyres are
    // not what this function expects, and guessing would spin them wrongly.
    if (Math.abs(axle.x) < 0.9) return null;
    if (axle.x < 0) axle.negate();

    // Two directions across the wheel, at right angles to the axle.
    const up = new Vector3(0, 1, 0).addScaledVector(axle, -axle.y).normalize();
    const along = new Vector3().crossVectors(axle, up);
    const low = new Vector3(Infinity, Infinity, Infinity);
    const high = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const point of group) {
      scratch.set(point.dot(axle), point.dot(up), point.dot(along));
      low.min(scratch);
      high.max(scratch);
    }
    centres.push(
      new Vector3()
        .addScaledVector(axle, (low.x + high.x) / 2)
        .addScaledVector(up, (low.y + high.y) / 2)
        .addScaledVector(along, (low.z + high.z) / 2),
    );
    axles.push(axle);
    radius = Math.max(radius, (high.y - low.y) / 2, (high.z - low.z) / 2);
  }
  return { centres, axles, radius };
}

/** The direction in which a cloud of points is spread least. */
function thinnestDirection(points: Vector3[]) {
  const mean = new Vector3();
  for (const point of points) mean.add(point);
  mean.divideScalar(points.length);

  // How the points are spread, as six numbers (a symmetric 3×3 table).
  let xx = 0;
  let xy = 0;
  let xz = 0;
  let yy = 0;
  let yz = 0;
  let zz = 0;
  for (const point of points) {
    const x = point.x - mean.x;
    const y = point.y - mean.y;
    const z = point.z - mean.z;
    xx += x * x;
    xy += x * y;
    xz += x * z;
    yy += y * y;
    yz += y * z;
    zz += z * z;
  }
  /*
    The thinnest direction is the one this table stretches least. Turning
    the table upside down (total minus table) makes it the one stretched
    most, and that one is found by applying the table again and again to a
    first guess: the guess swings round to it.
  */
  const total = xx + yy + zz;
  const direction = new Vector3(1, 0, 0);
  for (let round = 0; round < 60; round++) {
    const { x, y, z } = direction;
    direction
      .set(
        (total - xx) * x - xy * y - xz * z,
        -xy * x + (total - yy) * y - yz * z,
        -xz * x - yz * y + (total - zz) * z,
      )
      .normalize();
  }
  return direction;
}

/* ---------- The extra lines in a material's drawing program ---------- */

export type EffectUniforms = {
  /** 1 while a sweep is under way, 0 otherwise. */
  uRevealOn: { value: number };
  /** 0: the circle grows from `uRevealOrigin`. 1: from the nearest wheel hub. */
  uRevealMode: { value: number };
  uRevealOrigin: { value: Vector3 };
  /** How far the circle has grown, in metres. */
  uRevealRadius: { value: number };
  /** How soft the circle's edge is, in metres. */
  uRevealEdge: { value: number };
  /** The look the surface had before, shown outside the circle. */
  uFromColor: { value: Color };
  uFromRoughness: { value: number };
  uFromMetalness: { value: number };
  uFromClearcoat: { value: number };
  uFromClearcoatRoughness: { value: number };
  uFromSheenColor: { value: Color };
  uFromSheenRoughness: { value: number };
  /** 1 while the wheels turn, 0 otherwise. */
  uSpinOn: { value: number };
  /** How far the wheels have turned, in radians. */
  uSpinAngle: { value: number };
  /** 0 to 1: how fast the wheels are turning right now. */
  uSpinBlur: { value: number };
  /** The wheels, in the space of the part that wears this material. */
  uWheelCentre: { value: Vector3[] };
  uWheelAxle: { value: Vector3[] };
};

const VERTEX_HEAD = /* glsl */ `
uniform float uSpinOn;
uniform float uSpinAngle;
uniform vec3 uWheelCentre[ 4 ];
uniform vec3 uWheelAxle[ 4 ];
varying vec3 vRevealPosition;
varying vec3 vRevealCentre;
varying vec3 vSpinAxle;

// Which of the four wheels a point belongs to: the nearest one.
int studioWheel( vec3 point ) {
	int nearest = 0;
	float best = 1.0e9;
	for ( int index = 0; index < 4; index ++ ) {
		float away = distance( point, uWheelCentre[ index ] );
		if ( away < best ) {
			best = away;
			nearest = index;
		}
	}
	return nearest;
}

// Turns a direction around an axle by an angle.
vec3 studioTurn( vec3 value, vec3 axle, float angle ) {
	float c = cos( angle );
	float s = sin( angle );
	return value * c + cross( axle, value ) * s + axle * dot( axle, value ) * ( 1.0 - c );
}
`;

const VERTEX_NORMAL = /* glsl */ `
int studioIndex = studioWheel( position );
vec3 studioAxle = uWheelAxle[ studioIndex ];
vec3 studioCentre = uWheelCentre[ studioIndex ];
if ( uSpinOn > 0.5 ) {
	objectNormal = studioTurn( objectNormal, studioAxle, uSpinAngle );
	#ifdef USE_TANGENT
		objectTangent = studioTurn( objectTangent, studioAxle, uSpinAngle );
	#endif
}
`;

const VERTEX_POSITION = /* glsl */ `
if ( uSpinOn > 0.5 ) {
	transformed = studioCentre + studioTurn( transformed - studioCentre, studioAxle, uSpinAngle );
}
vRevealPosition = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
vRevealCentre = ( modelMatrix * vec4( studioCentre, 1.0 ) ).xyz;
vSpinAxle = normalize( normalMatrix * studioAxle );
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uRevealOn;
uniform float uRevealMode;
uniform vec3 uRevealOrigin;
uniform float uRevealRadius;
uniform float uRevealEdge;
uniform vec3 uFromColor;
uniform float uFromRoughness;
uniform float uFromMetalness;
uniform float uFromClearcoat;
uniform float uFromClearcoatRoughness;
uniform vec3 uFromSheenColor;
uniform float uFromSheenRoughness;
uniform float uSpinOn;
uniform float uSpinBlur;
varying vec3 vRevealPosition;
varying vec3 vRevealCentre;
varying vec3 vSpinAxle;
`;

/*
  "studioOld" is 1 where the surface still shows its old look and 0 where the
  circle has passed. Everything else mixes between the two looks with it.
*/
const FRAGMENT_START = /* glsl */ `
float studioAway = distance( vRevealPosition, uRevealMode > 0.5 ? vRevealCentre : uRevealOrigin );
float studioOld = uRevealOn * smoothstep( uRevealRadius - uRevealEdge, uRevealRadius, studioAway );
vec4 diffuseColor = vec4( mix( diffuse, uFromColor, studioOld ), opacity );
`;

/*
  A thin line of light rides on the edge of the circle, and a wheel that is
  turning fast is shaded a little flatter, the way spokes blur into a disc.
*/
const FRAGMENT_LIGHT = /* glsl */ `
float studioEdge = uRevealOn * ( 1.0 - smoothstep( 0.0, uRevealEdge, abs( studioAway - uRevealRadius + uRevealEdge * 0.5 ) ) );
totalEmissiveRadiance += mix( vec3( 1.0 ), diffuse, 0.5 ) * studioEdge * 0.16;
if ( uSpinOn > 0.5 ) {
	float studioFacing = dot( normal, vSpinAxle );
	vec3 studioFlat = vSpinAxle * ( studioFacing < 0.0 ? - 1.0 : 1.0 );
	normal = normalize( mix( normal, studioFlat, uSpinBlur * 0.6 * abs( studioFacing ) ) );
}
`;

/** One planned change to the drawing program: find this, put that. */
type Edit = {
  chunk?: keyof typeof ShaderChunk;
  find: string;
  put: string;
};

const VERTEX_EDITS: Edit[] = [
  { find: "#include <common>", put: `#include <common>\n${VERTEX_HEAD}` },
  {
    find: "#include <beginnormal_vertex>",
    put: `#include <beginnormal_vertex>\n${VERTEX_NORMAL}`,
  },
  {
    find: "#include <begin_vertex>",
    put: `#include <begin_vertex>\n${VERTEX_POSITION}`,
  },
];

const FRAGMENT_EDITS: Edit[] = [
  { find: "#include <common>", put: `#include <common>\n${FRAGMENT_HEAD}` },
  {
    find: "vec4 diffuseColor = vec4( diffuse, opacity );",
    put: FRAGMENT_START,
  },
  {
    chunk: "roughnessmap_fragment",
    find: "float roughnessFactor = roughness;",
    put: "float roughnessFactor = mix( roughness, uFromRoughness, studioOld );",
  },
  {
    chunk: "metalnessmap_fragment",
    find: "float metalnessFactor = metalness;",
    put: "float metalnessFactor = mix( metalness, uFromMetalness, studioOld );",
  },
  {
    find: "#include <emissivemap_fragment>",
    put: `#include <emissivemap_fragment>\n${FRAGMENT_LIGHT}`,
  },
  {
    chunk: "lights_physical_fragment",
    find: "material.clearcoat = clearcoat;",
    put: "material.clearcoat = mix( clearcoat, uFromClearcoat, studioOld );",
  },
  {
    chunk: "lights_physical_fragment",
    find: "material.clearcoatRoughness = clearcoatRoughness;",
    put: "material.clearcoatRoughness = mix( clearcoatRoughness, uFromClearcoatRoughness, studioOld );",
  },
  {
    chunk: "lights_physical_fragment",
    find: "material.sheenColor = sheenColor;",
    put: "material.sheenColor = mix( sheenColor, uFromSheenColor, studioOld );",
  },
  {
    chunk: "lights_physical_fragment",
    find: "material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );",
    put: "material.sheenRoughness = clamp( mix( sheenRoughness, uFromSheenRoughness, studioOld ), 0.0001, 1.0 );",
  },
];

/**
 * Applies the planned changes to a drawing program. Returns null if any of
 * them does not fit, which would mean three.js has changed its programs.
 */
function rewrite(source: string, edits: Edit[]) {
  let result = source;
  // A change inside a shared piece: write that piece out in full first.
  const chunks = new Map<string, string>();
  for (const edit of edits) {
    if (!edit.chunk) continue;
    const before = chunks.get(edit.chunk) ?? ShaderChunk[edit.chunk];
    if (!before.includes(edit.find)) return null;
    chunks.set(edit.chunk, before.replace(edit.find, edit.put));
  }
  for (const edit of edits) {
    if (edit.chunk) continue;
    if (!result.includes(edit.find)) return null;
    result = result.replace(edit.find, edit.put);
  }
  for (const [name, text] of chunks) {
    const include = `#include <${name}>`;
    if (!result.includes(include)) return null;
    result = result.replace(include, text);
  }
  return result;
}

/**
 * True when the effects fit this version of three.js. Checked once, against
 * the programs three.js ships. If an upgrade ever changes them, the studio
 * falls back to a plain fade instead of drawing something broken.
 */
export const EFFECTS_SUPPORTED =
  rewrite(ShaderLib.physical.vertexShader, VERTEX_EDITS) !== null &&
  rewrite(ShaderLib.physical.fragmentShader, FRAGMENT_EDITS) !== null;

const noWheels = () => [0, 1, 2, 3].map(() => new Vector3());
const noAxles = () => [0, 1, 2, 3].map(() => new Vector3(1, 0, 0));

/**
 * Adds the sweep and the spin to a material, and returns the dials that
 * drive them. Only ever call this on a copy made for the page, never on a
 * material that belongs to the loaded model.
 *
 * @param mesh   The part that wears the material.
 * @param wheels Where the wheels are, or null for a model without the spin.
 */
export function attachEffects(
  material: Material,
  mesh: Mesh,
  wheels: WheelSet | null,
): EffectUniforms {
  const uniforms: EffectUniforms = {
    uRevealOn: { value: 0 },
    uRevealMode: { value: 0 },
    uRevealOrigin: { value: new Vector3() },
    uRevealRadius: { value: 0 },
    uRevealEdge: { value: 0.2 },
    uFromColor: { value: new Color() },
    uFromRoughness: { value: 1 },
    uFromMetalness: { value: 0 },
    uFromClearcoat: { value: 0 },
    uFromClearcoatRoughness: { value: 0 },
    uFromSheenColor: { value: new Color(0, 0, 0) },
    uFromSheenRoughness: { value: 1 },
    uSpinOn: { value: 0 },
    uSpinAngle: { value: 0 },
    uSpinBlur: { value: 0 },
    uWheelCentre: { value: noWheels() },
    uWheelAxle: { value: noAxles() },
  };

  if (wheels) {
    // The program works in the part's own space, so the wheels are moved
    // into it. (In our models that space is the car's, but a part is free
    // to sit somewhere else.)
    mesh.updateMatrixWorld(true);
    const inward = new Matrix4().copy(mesh.matrixWorld).invert();
    uniforms.uWheelCentre.value = wheels.centres.map((centre) =>
      centre.clone().applyMatrix4(inward),
    );
    uniforms.uWheelAxle.value = wheels.axles.map((axle) =>
      axle.clone().transformDirection(inward),
    );
  }

  material.onBeforeCompile = (program) => {
    const vertex = rewrite(program.vertexShader, VERTEX_EDITS);
    const fragment = rewrite(program.fragmentShader, FRAGMENT_EDITS);
    // Checked up front (EFFECTS_SUPPORTED), so this is belt and braces.
    if (vertex === null || fragment === null) return;
    program.vertexShader = vertex;
    program.fragmentShader = fragment;
    Object.assign(program.uniforms, uniforms);
  };
  // Tells three.js this program differs from the plain one, so the two are
  // never mixed up when it reuses programs.
  material.customProgramCacheKey = () => "autovera-studio-effects";
  material.needsUpdate = true;
  return uniforms;
}
