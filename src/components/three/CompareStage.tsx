"use client";

/*
  One car in the side-by-side 3D comparison.

  Every compared car gets its own stage like this one, and all of them follow
  the same SharedView: one angle, one tilt, one zoom, and one camera distance
  worked out for the biggest car in the set. Turn one and they all turn; and
  because the distance is the same, a longer car really does look longer.

  This file imports three.js, which is large. Never import it directly from a
  page: use LazyCompareStage, so three.js is only downloaded when the visitor
  asks for the 3D view.
*/

import { ContactShadows, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect } from "react";
import type { ReactNode } from "react";
import { Vector3 } from "three";
import { usePixelRatioLimit } from "@/hooks/usePixelRatioLimit";
import {
  frameDistance,
  type SharedView,
  type Size,
} from "@/lib/compare/shared-view";
import { DRACO_DECODER_PATH } from "@/lib/three/config";
import { directionFrom } from "@/lib/three/camera-math";
import { ModelErrorBoundary } from "./ModelErrorBoundary";
import { StudioLighting } from "./StudioLighting";

const FIELD_OF_VIEW = 30;
/** Every car is looked at from the same spot above the floor. */
const TARGET = new Vector3(0, 0.45, 0);

type CompareStageProps = {
  /** Public address of the model, e.g. "/models/cars/x/x.glb". */
  path: string;
  /** The camera all the cars share. */
  view: SharedView;
  /** The measured size of every car in the comparison, this one included. */
  sizes: readonly Size[];
  /** Called once this car has been downloaded, unpacked and drawn. */
  onReady?: () => void;
  /** Called if this car cannot be loaded. */
  onError?: (error: Error) => void;
  /** Shown instead of the canvas when loading fails. */
  errorFallback?: ReactNode;
  className?: string;
};

export function CompareStage({
  path,
  view,
  sizes,
  onReady,
  onError,
  errorFallback,
  className,
}: CompareStageProps) {
  const pixelRatioLimit = usePixelRatioLimit();

  return (
    <ModelErrorBoundary key={path} onError={onError} fallback={errorFallback}>
      <Canvas
        className={className}
        // Draws a new picture only when the shared camera moves.
        frameloop="demand"
        dpr={[1, pixelRatioLimit]}
        camera={{
          position: [6, 2, 8],
          fov: FIELD_OF_VIEW,
          near: 0.1,
          far: 100,
        }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#0b0c0f"]} />
        <StudioLighting />

        <Suspense fallback={null}>
          <Car path={path} onReady={onReady} />
          {/* A soft shadow under the car, drawn once because the car is still. */}
          <ContactShadows
            frames={1}
            position={[0, 0.001, 0]}
            scale={9}
            far={1.6}
            blur={2.4}
            opacity={0.75}
            resolution={512}
          />
        </Suspense>

        <SharedCamera view={view} sizes={sizes} />
      </Canvas>
    </ModelErrorBoundary>
  );
}

function Car({ path, onReady }: { path: string; onReady?: () => void }) {
  // Downloads the file and unpacks it. While that happens React shows the
  // Suspense fallback above; if it fails, the error boundary takes over.
  const { scene: model } = useGLTF(path, DRACO_DECODER_PATH);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    invalidate();
    onReady?.();
  }, [model, invalidate, onReady]);

  return <primitive object={model} />;
}

/** Puts this stage's camera where the shared view says, before every picture. */
function SharedCamera({
  view,
  sizes,
}: {
  view: SharedView;
  sizes: readonly Size[];
}) {
  const invalidate = useThree((state) => state.invalidate);
  const aspect = useThree((state) => state.size.width / state.size.height);

  // A new angle, tilt or zoom asks for one new picture.
  useEffect(() => view.subscribe(invalidate), [view, invalidate]);
  // A new shape of picture or a new set of cars does too.
  const sizeKey = sizes.map((s) => `${s.length}/${s.width}/${s.height}`).join();
  useEffect(() => invalidate(), [aspect, sizeKey, invalidate]);

  useFrame(({ camera }) => {
    const { azimuth, elevation, zoom } = view.get();
    const distance = frameDistance(sizes, FIELD_OF_VIEW, aspect) / zoom;
    camera.position
      .copy(directionFrom(azimuth, elevation))
      .multiplyScalar(distance)
      .add(TARGET);
    camera.lookAt(TARGET);
  });

  return null;
}
