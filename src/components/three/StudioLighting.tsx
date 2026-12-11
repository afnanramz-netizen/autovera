"use client";

import { Environment, Lightformer } from "@react-three/drei";

/**
 * Studio lighting made of glowing panels: one above the car, one on each
 * side, one in front and one behind. They are drawn once into a reflection
 * map, so shiny paint has something to reflect. Nothing is downloaded for it.
 *
 * Shared by every 3D view, so a car looks the same wherever it is shown.
 */
export function StudioLighting() {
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
