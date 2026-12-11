"use client";

/*
  The 3D stage: a canvas with studio lighting, a camera the visitor can orbit,
  and one car model loaded from a .glb or .gltf file.

  This file imports three.js, which is large. Never import it directly from a
  page: use LazyModelStage instead, so three.js is only downloaded when a 3D
  view is actually shown.
*/

import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Component, Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Object3D } from "three";
import {
  DRACO_DECODER_PATH,
  MOBILE_BREAKPOINT,
  PIXEL_RATIO_LIMIT,
} from "@/lib/three/config";

type Vec3 = [x: number, y: number, z: number];

/** What a parent component can do with the stage once the model has loaded. */
export type StageApi = {
  /** The loaded car. Its parts and materials can be read and changed. */
  model: Object3D;
  /** Ask for one new picture to be drawn, e.g. after changing a colour. */
  redraw: () => void;
  /** Move the camera to a position, looking at a target point. */
  setView: (position: Vec3, target?: Vec3) => void;
  /** What the graphics card was asked to draw for the last picture. */
  renderInfo: () => {
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
  };
  /**
   * Draws the scene `frames` times from slightly different angles and returns
   * the average time one picture takes, in milliseconds. Used for testing.
   */
  measureFrameTime: (frames?: number) => number;
};

type ModelStageProps = {
  /** Public address of the model, e.g. "/models/cars/x/x.glb". */
  path: string;
  /** Called once the model has been downloaded, unpacked and drawn. */
  onReady?: (api: StageApi) => void;
  /** Called if the model cannot be loaded. */
  onError?: (error: Error) => void;
  /** Shown instead of the canvas when loading fails. */
  errorFallback?: ReactNode;
  className?: string;
};

const DEFAULT_CAMERA: Vec3 = [4.2, 1.7, 5.6];
const DEFAULT_TARGET: Vec3 = [0, 0.55, 0];
/** The stage shape the default camera was framed for (width ÷ height). */
const FRAMED_FOR_ASPECT = 1.5;

export function ModelStage({
  path,
  onReady,
  onError,
  errorFallback,
  className,
}: ModelStageProps) {
  const pixelRatioLimit = usePixelRatioLimit();

  return (
    <ModelErrorBoundary key={path} onError={onError} fallback={errorFallback}>
      <Canvas
        className={className}
        // "demand" draws a new picture only when something changed, instead
        // of 60 times a second. A parked car costs no battery this way.
        frameloop="demand"
        dpr={[1, pixelRatioLimit]}
        camera={{ position: DEFAULT_CAMERA, fov: 35, near: 0.05, far: 100 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#0b0c0f"]} />

        {/*
          Studio lighting made of glowing panels. They are drawn once into a
          reflection map, so shiny paint has something to reflect. Nothing is
          downloaded for this.
        */}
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

        <Suspense fallback={null}>
          <LoadedModel path={path} onReady={onReady} />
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

        <FitNarrowScreens />

        <OrbitControls
          makeDefault
          target={DEFAULT_TARGET}
          enablePan={false}
          minDistance={0.3}
          maxDistance={18}
          // Stops the camera from going under the floor.
          maxPolarAngle={Math.PI / 2 - 0.02}
        />
      </Canvas>
    </ModelErrorBoundary>
  );
}

/* ---------- The model itself ---------- */

function LoadedModel({
  path,
  onReady,
}: {
  path: string;
  onReady?: (api: StageApi) => void;
}) {
  // Downloads the file and unpacks it. While that happens React shows the
  // Suspense fallback above; if it fails, the error boundary takes over.
  const { scene: model } = useGLTF(path, DRACO_DECODER_PATH);
  const getState = useThree((state) => state.get);

  useEffect(() => {
    if (!onReady) return;

    const api: StageApi = {
      model,
      redraw: () => getState().invalidate(),
      setView: (position, target = DEFAULT_TARGET) => {
        const { camera, controls, invalidate } = getState();
        camera.position.set(...position);
        const orbit = controls as unknown as {
          target: { set: (x: number, y: number, z: number) => void };
          update: () => void;
        } | null;
        if (orbit) {
          orbit.target.set(...target);
          orbit.update();
        } else {
          camera.lookAt(...target);
        }
        invalidate();
      },
      renderInfo: () => {
        const { render, memory } = getState().gl.info;
        return {
          drawCalls: render.calls,
          triangles: render.triangles,
          geometries: memory.geometries,
          textures: memory.textures,
        };
      },
      measureFrameTime: (frames = 30) => {
        const { gl, scene, camera, invalidate } = getState();
        const context = gl.getContext();
        const pixel = new Uint8Array(4);
        const start = camera.position.clone();
        const radius = Math.hypot(start.x, start.z);
        const angle = Math.atan2(start.x, start.z);
        const draw = (step: number) => {
          const turn = angle + step * 0.05;
          camera.position.set(
            Math.sin(turn) * radius,
            start.y,
            Math.cos(turn) * radius,
          );
          camera.lookAt(...DEFAULT_TARGET);
          gl.render(scene, camera);
          // Reading a pixel back makes the browser wait until the graphics
          // card has really finished, so the timing is honest.
          context.readPixels(
            0,
            0,
            1,
            1,
            context.RGBA,
            context.UNSIGNED_BYTE,
            pixel,
          );
        };
        for (let step = 0; step < 5; step++) draw(step); // warm-up
        const began = performance.now();
        for (let step = 0; step < frames; step++) draw(step);
        const average = (performance.now() - began) / frames;
        camera.position.copy(start);
        camera.lookAt(...DEFAULT_TARGET);
        invalidate();
        return average;
      },
    };

    onReady(api);
  }, [model, onReady, getState]);

  return <primitive object={model} />;
}

/* ---------- Narrow screens ---------- */

/**
 * On a tall, narrow stage (a phone held upright) the car would be cut off at
 * the sides. This steps the camera back until the whole car fits again. It
 * only ever moves the camera away, so it never undoes a visitor's zoom-out.
 */
function FitNarrowScreens() {
  const aspect = useThree((state) => state.size.width / state.size.height);
  const getState = useThree((state) => state.get);

  useEffect(() => {
    const { camera, invalidate } = getState();
    const [tx, ty, tz] = DEFAULT_TARGET;
    const startDistance = Math.hypot(
      DEFAULT_CAMERA[0] - tx,
      DEFAULT_CAMERA[1] - ty,
      DEFAULT_CAMERA[2] - tz,
    );
    const needed = startDistance * Math.max(1, FRAMED_FOR_ASPECT / aspect);
    const offset = [
      camera.position.x - tx,
      camera.position.y - ty,
      camera.position.z - tz,
    ];
    const current = Math.hypot(...offset);
    // Leave close-up views (inside the cabin, a wheel) and wide views alone.
    if (current >= needed || current < startDistance * 0.9) return;
    const scale = needed / current;
    camera.position.set(
      tx + offset[0] * scale,
      ty + offset[1] * scale,
      tz + offset[2] * scale,
    );
    invalidate();
  }, [aspect, getState]);

  return null;
}

/* ---------- Screen sharpness ---------- */

function usePixelRatioLimit() {
  const [limit, setLimit] = useState<number>(PIXEL_RATIO_LIMIT.desktop);

  useEffect(() => {
    const query = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const update = () =>
      setLimit(
        query.matches ? PIXEL_RATIO_LIMIT.mobile : PIXEL_RATIO_LIMIT.desktop,
      );
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return limit;
}

/* ---------- Loading failures ---------- */

type BoundaryProps = {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error) => void;
};

/**
 * Catches a model that fails to load (missing file, damaged file, no WebGL)
 * so the rest of the page keeps working and can say what went wrong.
 */
class ModelErrorBoundary extends Component<
  BoundaryProps,
  { error: Error | null }
> {
  state = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    this.props.onError?.(error);
  }

  render() {
    if (this.state.error) {
      return (
        this.props.fallback ?? (
          <div className="text-muted flex h-full items-center justify-center p-6 text-center text-sm">
            The 3D model could not be loaded.
          </div>
        )
      );
    }
    return this.props.children;
  }
}
