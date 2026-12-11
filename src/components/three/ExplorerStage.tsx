"use client";

/*
  The 3D picture of the Vehicle Explorer: one car under studio lights, with a
  camera the visitor can turn, zoom and send to set views.

  This file imports three.js, which is large. Never import it directly from a
  page: use LazyExplorerStage instead, so three.js is only downloaded when the
  Explorer is actually opened.

  What goes where:
  - This file loads the model and draws it.
  - src/lib/three/explorer-rig.ts decides where the camera is.
  - src/lib/three/appearance.ts changes colours and finishes, when the
    Configurator asks for it. In the Configurator's studio it also sweeps
    the new look over the car and spins the wheels (src/lib/three/reveal.ts).
  - src/components/explorer/VehicleExplorer.tsx is the page around it: the
    buttons, the loading bar and the error message.
*/

import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo } from "react";
import { CanvasTexture } from "three";
import type { Vector3 } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { usePixelRatioLimit } from "@/hooks/usePixelRatioLimit";
import type { ExplorerStageProps, ModelAppearance } from "@/lib/explorer/views";
import { createAppearance } from "@/lib/three/appearance";
import { DRACO_DECODER_PATH } from "@/lib/three/config";
import { createExplorerRig, EXTERIOR_FOV } from "@/lib/three/explorer-rig";
import { ModelErrorBoundary } from "./ModelErrorBoundary";
import { StudioLighting } from "./StudioLighting";

/*
  Our models are compressed with Draco. One decoder is shared by every model,
  so moving from one car to the next does not start a new one.
*/
let dracoLoader: DRACOLoader | null = null;
function withDraco(loader: GLTFLoader) {
  dracoLoader ??= new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH);
  loader.setDRACOLoader(dracoLoader);
}

/** The look of a car nobody has changed: exactly as in its file. */
const AS_MODELLED: ModelAppearance = {};

export function ExplorerStage(props: ExplorerStageProps) {
  const { path, onError } = props;
  const pixelRatioLimit = usePixelRatioLimit();

  const handleError = useCallback(
    (error: Error) => {
      // Forget the failed download, so "Try again" really tries again.
      useLoader.clear(GLTFLoader, path);
      onError(error);
    },
    [path, onError],
  );

  return (
    <ModelErrorBoundary onError={handleError} fallback={null}>
      <Canvas
        // "demand" draws a new picture only when something changed, instead
        // of 60 times a second. A parked car costs no battery this way.
        frameloop="demand"
        dpr={[1, pixelRatioLimit]}
        camera={{
          position: [4.2, 1.7, 5.6],
          fov: EXTERIOR_FOV,
          near: 0.05,
          far: 100,
        }}
        // "alpha" leaves the picture see-through around the car, so the
        // page's own dark backdrop shows behind it.
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
      >
        <StudioLighting look={props.studio ? "studio" : "classic"} />
        <GraphicsWatch onLost={handleError} />
        <Suspense fallback={null}>
          <Scene {...props} />
        </Suspense>
      </Canvas>
    </ModelErrorBoundary>
  );
}

/* ---------- The car and its camera ---------- */

function Scene({
  path,
  fileBytes,
  interiorViews,
  covered,
  appearance = AS_MODELLED,
  studio,
  reducedMotion,
  onProgress,
  onReady,
  onViewChange,
  onInteract,
}: ExplorerStageProps) {
  // Downloads the file and unpacks it. While that happens React shows the
  // Suspense fallback above; if it fails, the error boundary takes over.
  const { scene: loaded } = useLoader(GLTFLoader, path, withDraco, (event) =>
    onProgress(Math.min(1, event.loaded / fileBytes)),
  );

  /*
    This view gets its own copy of the car's parts.

    The loaded file is kept in memory and shared by every 3D page. Next.js
    also keeps the page a visitor just left alive, hidden, for the Back
    button, and a hidden 3D view switches its objects off. Two pages sharing
    one set of objects (a car's Configurator and its Explorer) would
    therefore switch the car off for each other. The copy is cheap: it only
    repeats the list of parts, and still shares the heavy data (the shapes,
    the materials and the textures).
  */
  const model = useMemo(() => {
    const copy = loaded.clone(true);
    // The shared original may itself be switched off at this moment, by a
    // hidden page that draws it directly (the development test bench).
    copy.visible = true;
    return copy;
  }, [loaded]);

  const getState = useThree((state) => state.get);
  const canvas = useThree((state) => state.gl.domElement);
  const controls = useThree((state) => state.controls);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  const inStudio = studio !== undefined;
  const rig = useMemo(
    () =>
      createExplorerRig({
        getState,
        model,
        interiorViews,
        onViewChange,
        onInteract,
        studio: inStudio,
      }),
    [getState, model, interiorViews, onViewChange, onInteract, inStudio],
  );

  useEffect(() => {
    rig.setReducedMotion(reducedMotion);
  }, [rig, reducedMotion]);

  // Declared before "begin" below, so the very first view is framed with it.
  const coveredLeft = covered.left ?? 0;
  const coveredRight = covered.right ?? 0;
  useEffect(() => {
    rig.setCovered(covered.top, covered.bottom, coveredLeft, coveredRight);
  }, [rig, covered.top, covered.bottom, coveredLeft, coveredRight]);

  // Start once the orbit controls below have registered themselves.
  useEffect(() => {
    if (!controls) return;
    return rig.begin(canvas, onReady);
  }, [rig, controls, canvas, onReady]);

  // Re-frame the car when the picture changes shape.
  useEffect(() => {
    rig.resize();
  }, [rig, width, height]);

  /*
    Colours and finishes. The loaded model is kept in memory and shared with
    the other 3D pages, so when this page is left every material is put back
    exactly as the file has it.
  */
  const look = useMemo(
    () =>
      createAppearance(
        model,
        () => getState().invalidate(),
        // The studio's sweeps start in the middle of the picture, so they
        // need to know where the camera is and what it looks at.
        inStudio
          ? () => {
              const { camera, controls } = getState();
              const orbit = controls as unknown as { target: Vector3 } | null;
              return {
                position: camera.position,
                target: orbit?.target ?? camera.position,
              };
            }
          : undefined,
      ),
    [model, getState, inStudio],
  );
  useEffect(() => () => look.restore(), [look]);
  // Declared before the look is first set, so the parts are ready for it.
  const studioMaterials = studio?.materials;
  useEffect(() => {
    if (studioMaterials) look.prepare(studioMaterials);
  }, [look, studioMaterials]);
  useEffect(() => {
    look.set(appearance, { animate: !reducedMotion });
  }, [look, appearance, reducedMotion]);

  useFrame((_, delta) => {
    rig.frame(delta);
    look.frame(delta);
  });

  // While developing only: `__explorerDrawTime()` in the browser console
  // reports how many milliseconds one picture of the car takes to draw, and
  // `__explorerLook()` lists the materials the Configurator has changed.
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const host = window as unknown as {
      __explorerDrawTime?: (frames?: number) => number;
      __explorerLook?: typeof look.report;
      __explorerEffects?: typeof look.effects;
      __explorerHoldSpin?: typeof look.holdSpin;
    };
    host.__explorerLook = look.report;
    host.__explorerEffects = look.effects;
    host.__explorerHoldSpin = look.holdSpin;
    host.__explorerDrawTime = (frames = 30) => {
      const { gl, scene, camera } = getState();
      const context = gl.getContext();
      const pixel = new Uint8Array(4);
      const draw = () => {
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
      for (let warmUp = 0; warmUp < 5; warmUp++) draw();
      const began = performance.now();
      for (let frame = 0; frame < frames; frame++) draw();
      return (performance.now() - began) / frames;
    };
    return () => {
      delete host.__explorerDrawTime;
      delete host.__explorerLook;
      delete host.__explorerEffects;
      delete host.__explorerHoldSpin;
    };
  }, [getState, look]);

  return (
    <>
      <primitive object={model} />
      <ShowroomFloor />
      {/* A soft shadow under the car, drawn once because the car is still. */}
      {inStudio ? (
        <>
          {/* The studio: a wide, soft shadow, and a darker one where the
              tyres meet the floor. Together they sit the car on the ground. */}
          <ContactShadows
            frames={1}
            position={[0, 0.001, 0]}
            scale={11}
            far={1.7}
            blur={3}
            opacity={0.62}
            resolution={512}
          />
          <ContactShadows
            frames={1}
            position={[0, 0.002, 0]}
            scale={8}
            far={0.42}
            blur={0.85}
            opacity={0.6}
            resolution={512}
          />
        </>
      ) : (
        <ContactShadows
          frames={1}
          position={[0, 0.001, 0]}
          scale={9}
          far={1.6}
          blur={2.4}
          opacity={0.75}
          resolution={512}
        />
      )}
      {/*
        Dragging to rotate. Zooming and moving sideways are switched off
        here: the rig does the zooming itself, so that it can be eased and
        limited, and the camera always circles the car.
      */}
      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.09}
        onStart={rig.handleStart}
        onChange={rig.handleChange}
      />
    </>
  );
}

/* ---------- The floor ---------- */

/**
 * A faint pool of light on the floor around the car. It gives the eye a
 * ground to stand on, so the car does not look as if it floats.
 */
function ShowroomFloor() {
  const glow = useMemo(() => {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (context) {
      const half = size / 2;
      const gradient = context.createRadialGradient(
        half,
        half,
        0,
        half,
        half,
        half,
      );
      gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
      gradient.addColorStop(0.4, "rgba(255, 255, 255, 0.42)");
      gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, size, size);
    }
    return new CanvasTexture(canvas);
  }, []);

  useEffect(() => () => glow.dispose(), [glow]);

  return (
    <mesh rotation-x={-Math.PI / 2} renderOrder={-1}>
      <planeGeometry args={[22, 22]} />
      <meshBasicMaterial
        map={glow}
        color="#aeb7c8"
        transparent
        opacity={0.1}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/* ---------- Graphics failures ---------- */

/**
 * A browser can take the graphics card away from a page, for example when
 * the device runs low on memory. The picture would freeze; this reports it
 * instead, so the page can offer to load the view again.
 */
function GraphicsWatch({ onLost }: { onLost: (error: Error) => void }) {
  const canvas = useThree((state) => state.gl.domElement);

  useEffect(() => {
    const report = (event: Event) => {
      event.preventDefault();
      onLost(new Error("The browser stopped the 3D graphics."));
    };
    canvas.addEventListener("webglcontextlost", report);
    return () => canvas.removeEventListener("webglcontextlost", report);
  }, [canvas, onLost]);

  return null;
}
