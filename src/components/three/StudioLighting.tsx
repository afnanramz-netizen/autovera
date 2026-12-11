"use client";

import { Environment, Lightformer } from "@react-three/drei";

/**
 * Studio lighting made of glowing panels: one above the car, one on each
 * side, one in front and one behind. They are drawn once into a reflection
 * map, so shiny paint has something to reflect. Nothing is downloaded for it.
 *
 * "classic" is shared by the 3D Explorer and the test bench, so a car looks
 * the same in both. "studio" is the Configurator's own light: see
 * ShowroomLighting below.
 */
export function StudioLighting({
  look = "classic",
}: {
  look?: "classic" | "studio";
}) {
  if (look === "studio") return <ShowroomLighting />;
  return (
    <>
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#101216"]} />
        <Lightformer
          form="rect"
          intensity={5}
          position={[0, 6, 0]}
          rotation-x={Math.PI / 2}
          scale={[9, 9, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[-7, 2, 0]}
          rotation-y={Math.PI / 2}
          scale={[14, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[7, 2, 0]}
          rotation-y={-Math.PI / 2}
          scale={[14, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2}
          position={[0, 2.5, 9]}
          rotation-y={Math.PI}
          scale={[9, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[0, 2.5, -9]}
          scale={[9, 3, 1]}
        />
      </Environment>
      <ambientLight intensity={0.25} />
    </>
  );
}

/**
 * The Configurator's light. The same idea, shaped like a photo studio for
 * cars:
 * - one large soft panel overhead, a little dimmer, so the roof and bonnet
 *   glow without burning out;
 * - two long, narrow strips high at the sides. They are what draws the long
 *   clean line of light along a car's shoulder;
 * - a low panel in front, a brighter one behind to pick out the car's edge
 *   against the dark, and a dim wash near the floor to lift the sills.
 * The room itself is darker than the classic one, which deepens the paint.
 */
function ShowroomLighting() {
  return (
    <>
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#0a0b0d"]} />
        <Lightformer
          form="rect"
          intensity={4.2}
          position={[0, 6.5, 0]}
          rotation-x={Math.PI / 2}
          scale={[7, 11, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3.4}
          position={[-6.5, 3.4, 0]}
          rotation-y={Math.PI / 2}
          scale={[16, 0.9, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3.4}
          position={[6.5, 3.4, 0]}
          rotation-y={-Math.PI / 2}
          scale={[16, 0.9, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-7.5, 0.9, 0]}
          rotation-y={Math.PI / 2}
          scale={[14, 1.4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[7.5, 0.9, 0]}
          rotation-y={-Math.PI / 2}
          scale={[14, 1.4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[0, 2.2, 9.5]}
          rotation-y={Math.PI}
          scale={[8, 2.4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.6}
          position={[0, 3.2, -9.5]}
          scale={[10, 2.2, 1]}
        />
      </Environment>
      <ambientLight intensity={0.22} />
    </>
  );
}
