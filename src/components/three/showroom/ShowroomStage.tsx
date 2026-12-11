"use client";

/*
  The 3D picture of the Virtual Showroom: the room, its light, the polished
  floor and the cars on their platforms.

  This file imports three.js, which is large. Never import it directly from
  a page: use LazyShowroomStage instead, so three.js is only downloaded when
  a visitor actually enters the showroom.

  What goes where:
  - src/lib/showroom/layout.ts is the floor plan: where everything stands.
  - src/lib/showroom/walk.ts moves the visitor and stops them at walls.
  - src/lib/three/showroom-room.ts builds the room from the floor plan.
  - src/lib/three/showroom-director.ts runs what happens between pictures.
  - This file loads the cars, lays the floor and puts it all on screen.
  - src/components/showroom/VirtualShowroom.tsx is the page around it: the
    buttons, the panels, the loading screen and the error messages.

  The cars are the same files the 3D Explorer and the Configurator use.
  Nothing is copied: a model already fetched by one of those pages is not
  fetched again.
*/

import {
  ContactShadows,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
} from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DoubleSide } from "three";
import type { Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ShowroomCar } from "@/lib/showroom/cars";
import {
  DOORWAY,
  PLATFORM_HEIGHT,
  PLATFORM_RADIUS,
  type Bay,
  type ShowroomLayout,
} from "@/lib/showroom/layout";
import type { ShowroomApi, ShowroomStageProps } from "@/lib/showroom/stage";
import { withDraco } from "@/lib/three/draco";
import {
  createDirector,
  type ShowroomDirector,
} from "@/lib/three/showroom-director";
import { buildRoom, type BayState } from "@/lib/three/showroom-room";
import {
  FLOOR_SLABS,
  floorSlabs,
  fontsReady,
  pageFonts,
} from "@/lib/three/showroom-textures";
import type { QualityLevel } from "@/stores/showroom";
import { GraphicsWatch } from "../GraphicsWatch";
import { ModelErrorBoundary } from "../ModelErrorBoundary";

/** How sharply each quality level draws, as a limit on the screen's own pixels. */
const PIXEL_RATIO: Record<QualityLevel, number> = {
  high: 2,
  balanced: 1.5,
  // A phone's screen is small and dense: one picture point per screen point
  // looks blurred on it, and the extra points cost little. What "low"
  // saves is the floor mirror, which draws every car a second time.
  low: 1.5,
};

/** A press that moved less than this many pixels is a click, not a drag. */
const CLICK_SLOP = 7;

export function ShowroomStage(props: ShowroomStageProps) {
  const { layout, quality, onError } = props;

  return (
    <Canvas
      // "demand" draws a new picture only when something changed. The
      // director asks for pictures while the visitor moves, and stops
      // asking when everything is still.
      frameloop="demand"
      dpr={[1, PIXEL_RATIO[quality]]}
      camera={{
        position: [layout.arrival.x, layout.arrival.y, layout.arrival.z],
        fov: 58,
        near: 0.08,
        far: 160,
      }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      }}
    >
      <GraphicsWatch onLost={onError} />
      <Scene {...props} />
    </Canvas>
  );
}

/* ---------- The room and everything in it ---------- */

function Scene({
  cars,
  layout,
  walker,
  quality,
  reducedMotion,
  selected,
  highlighted,
  onProgress,
  onCarSettled,
  onReady,
  onPick,
  onHover,
  onFocus,
  onSlow,
}: ShowroomStageProps) {
  const getState = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  // The lettering and the plaques are drawn with the page's own fonts, so
  // the room waits a moment for them to be ready.
  const [fonts, setFonts] = useState<ReturnType<typeof pageFonts> | null>(null);
  useEffect(() => {
    let current = true;
    const families = pageFonts();
    void fontsReady(families).then(() => {
      if (current) setFonts(families);
    });
    return () => {
      current = false;
    };
  }, []);

  const room = useMemo(
    () => (fonts ? buildRoom(layout, cars, fonts) : null),
    [layout, cars, fonts],
  );
  useEffect(() => () => room?.dispose(), [room]);

  const director = useMemo(
    () =>
      room
        ? createDirector({ getState, layout, walker, room, onFocus, onSlow })
        : null,
    [getState, layout, walker, room, onFocus, onSlow],
  );

  useEffect(() => {
    director?.setReducedMotion(reducedMotion);
  }, [director, reducedMotion]);

  // Fit the lens when the picture changes shape.
  useEffect(() => {
    director?.resize();
    invalidate();
  }, [director, width, height, invalidate]);

  // Which platform glows, and which turntable turns.
  useEffect(() => {
    if (!director) return;
    director.setSelected(selected);
    director.setBayStates(
      cars.map<BayState>((_, index) =>
        index === selected
          ? "selected"
          : index === highlighted
            ? "focused"
            : "idle",
      ),
    );
    invalidate();
  }, [director, cars, selected, highlighted, invalidate]);

  useEffect(() => {
    room?.setSpotlights(quality !== "low");
    director?.resetTiming();
    invalidate();
  }, [room, director, quality, invalidate]);

  /* ---------- Knowing when everything is in place ---------- */

  const settled = useRef(new Set<number>());
  const [allSettled, setAllSettled] = useState(false);
  const handleSettled = useCallback(
    (index: number, ok: boolean) => {
      onCarSettled(index, ok);
      settled.current.add(index);
      if (settled.current.size >= cars.length) setAllSettled(true);
    },
    [cars.length, onCarSettled],
  );

  useEffect(() => {
    if (!director || !allSettled) return;
    let current = true;
    void director.prepare().then(() => {
      if (!current) return;
      const api: ShowroomApi = {
        wake: () => getState().invalidate(),
        setLights: (level, seconds) => {
          director.setLights(level, seconds);
          getState().invalidate();
        },
        resetTiming: director.resetTiming,
      };
      onReady(api);
    });
    return () => {
      current = false;
    };
  }, [director, allSettled, getState, onReady]);

  useFrame((_, delta) => director?.frame(delta));

  // While developing only: `__showroom` in the browser console lets a test
  // read where the visitor is, move time on by hand and time the drawing.
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || !director) return;
    const host = window as unknown as { __showroom?: unknown };
    host.__showroom = {
      walker,
      layout,
      step: (seconds: number, tick?: number) => {
        director.step(seconds, tick);
        getState().invalidate();
      },
      drawTime: director.drawTime,
      stats: director.stats,
    };
    return () => {
      delete host.__showroom;
    };
  }, [director, walker, layout, getState]);

  return (
    <>
      <color attach="background" args={["#050607"]} />
      <fogExp2 attach="fog" args={["#06070a", 0.0105]} />
      <ShowroomEnvironment />
      {room && director && (
        <>
          <primitive object={room.group} />
          <Floor layout={layout} quality={quality} />
          {cars.map((car, index) => (
            <CarBay
              key={car.slug}
              car={car}
              bay={layout.bays[index]}
              index={index}
              director={director}
              onProgress={onProgress}
              onSettled={handleSettled}
              onPick={onPick}
              onHover={onHover}
            />
          ))}
        </>
      )}
    </>
  );
}

/* ---------- The light the cars reflect ---------- */

/**
 * What a car's paint and glass reflect. It is a small picture of the room's
 * lighting, drawn once: a ring of light overhead, the long ceiling strips,
 * warm light from the slotted wall and the cool evening from the glass.
 * Every car reflects the same picture, which is what gives each one the same
 * clean lines of light along its body. Nothing is downloaded for it.
 */
function ShowroomEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#08090b"]} />
      {/* The ring that hangs over every platform. */}
      <mesh position={[0, 6, 0]} rotation-x={Math.PI / 2}>
        <ringGeometry args={[2.45, 2.95, 96]} />
        <meshBasicMaterial
          color={[7, 7, 7]}
          toneMapped={false}
          side={DoubleSide}
        />
      </mesh>
      {/* The long strips down the room. */}
      {[-4.3, -1.5, 1.5, 4.3].map((x) => (
        <Lightformer
          key={x}
          form="rect"
          intensity={4.6}
          position={[x, 6.4, 0]}
          rotation-x={Math.PI / 2}
          scale={[0.42, 26, 1]}
        />
      ))}
      {/* A soft overall glow from the pale ceiling panel. */}
      <Lightformer
        form="rect"
        intensity={0.55}
        position={[0, 8, 0]}
        rotation-x={Math.PI / 2}
        scale={[11, 26, 1]}
      />
      {/* Warm light from the slotted wall on the right. */}
      <Lightformer
        form="rect"
        color="#ffd9ad"
        intensity={1.5}
        position={[12, 2.8, 0]}
        rotation-y={-Math.PI / 2}
        scale={[26, 3.2, 1]}
      />
      {/* The evening sky through the glass on the left. */}
      <Lightformer
        form="rect"
        color="#8fa3cc"
        intensity={1.25}
        position={[-12, 3, 0]}
        rotation-y={Math.PI / 2}
        scale={[26, 4.5, 1]}
      />
      {/* The lit wall at the far end, and the doorway behind. */}
      <Lightformer
        form="rect"
        color="#ffe6c4"
        intensity={1.6}
        position={[0, 3, -14]}
        scale={[11, 2.4, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.1}
        position={[0, 2.4, 14]}
        rotation-y={Math.PI}
        scale={[7, 2.2, 1]}
      />
    </Environment>
  );
}

/* ---------- The floor ---------- */

/**
 * Dark polished stone. On the higher quality settings it is a soft mirror:
 * the room is drawn a second time, upside down, and blurred into the floor,
 * which is what puts the lights and the cars into it. That second drawing is
 * the most expensive thing in the showroom, so the low setting uses a plain
 * glossy floor instead.
 */
function Floor({
  layout,
  quality,
}: {
  layout: ShowroomLayout;
  quality: QualityLevel;
}) {
  const { room } = layout;
  // Wider than the room: it runs out under the glass as a terrace, and
  // back through the doorway.
  const minX = -room.halfWidth - 11;
  const maxX = room.halfWidth + 0.5;
  const minZ = room.minZ - 0.5;
  const maxZ = room.maxZ + DOORWAY.depth + 0.5;
  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;

  const slabs = useMemo(() => {
    const texture = floorSlabs();
    // One slab is 1.5 metres square.
    texture.repeat.set(
      sizeX / (FLOOR_SLABS * 1.5),
      sizeZ / (FLOOR_SLABS * 1.5),
    );
    return texture;
  }, [sizeX, sizeZ]);
  useEffect(() => () => slabs.dispose(), [slabs]);

  return (
    <mesh
      rotation-x={-Math.PI / 2}
      position={[(minX + maxX) / 2, 0, (minZ + maxZ) / 2]}
    >
      <planeGeometry args={[sizeX, sizeZ]} />
      {quality === "low" ? (
        <meshStandardMaterial
          color="#0b0c0f"
          map={slabs}
          roughness={0.46}
          metalness={0.35}
          envMapIntensity={0.14}
        />
      ) : (
        <MeshReflectorMaterial
          // A new mirror when the quality changes, at its new size.
          key={quality}
          color="#0c0d10"
          map={slabs}
          resolution={quality === "high" ? 1024 : 512}
          mirror={0.82}
          mixBlur={0.85}
          mixStrength={42}
          blur={[260, 90]}
          roughness={0.7}
          metalness={0.5}
          depthScale={0.6}
          minDepthThreshold={0.3}
          maxDepthThreshold={1.3}
        />
      )}
    </mesh>
  );
}

/* ---------- One car on its platform ---------- */

function CarBay({
  car,
  bay,
  index,
  director,
  onProgress,
  onSettled,
  onPick,
  onHover,
}: {
  car: ShowroomCar;
  bay: Bay;
  index: number;
  director: ShowroomDirector;
  onProgress: (index: number, fraction: number) => void;
  onSettled: (index: number, ok: boolean) => void;
  onPick: (index: number) => void;
  onHover: (index: number | null) => void;
}) {
  // A car that cannot be loaded leaves its platform empty. The rest of the
  // showroom carries on, and the page says which car is missing.
  const handleError = useCallback(() => {
    // Forget the failed download, so entering again really tries again.
    useLoader.clear(GLTFLoader, car.path);
    onSettled(index, false);
  }, [car.path, index, onSettled]);

  // The turntable: the director turns it, and with it the car, its shadow
  // and the unseen box that catches clicks.
  const register = useCallback(
    (object: Object3D | null) => director.setTurntable(index, object),
    [director, index],
  );

  const pick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= CLICK_SLOP) onPick(index);
  };
  const over = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHover(index);
  };
  const out = () => onHover(null);

  const { width, height, length } = car.dimensions;

  return (
    <group position={[bay.x, PLATFORM_HEIGHT, bay.z]}>
      <group ref={register}>
        <ModelErrorBoundary onError={handleError} fallback={null}>
          <Suspense fallback={null}>
            <CarModel
              car={car}
              index={index}
              onProgress={onProgress}
              onSettled={onSettled}
            />
          </Suspense>
        </ModelErrorBoundary>
        {/*
          Clicks are caught by a plain box the size of the car, not by the
          car itself. Testing a click against half a million triangles would
          make the mouse stutter; a box costs nothing.
        */}
        <mesh
          position={[0, height / 2, 0]}
          onClick={pick}
          onPointerOver={over}
          onPointerOut={out}
        >
          <boxGeometry args={[width, height, length]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>
      {/* The platform itself can be clicked too. */}
      <mesh
        position={[0, -PLATFORM_HEIGHT / 2, 0]}
        onClick={pick}
        onPointerOver={over}
        onPointerOut={out}
      >
        <cylinderGeometry
          args={[PLATFORM_RADIUS, PLATFORM_RADIUS, PLATFORM_HEIGHT, 24]}
        />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

function CarModel({
  car,
  index,
  onProgress,
  onSettled,
}: {
  car: ShowroomCar;
  index: number;
  onProgress: (index: number, fraction: number) => void;
  onSettled: (index: number, ok: boolean) => void;
}) {
  // Downloads the file and unpacks it. While that happens React shows the
  // Suspense fallback above; if it fails, the error boundary takes over.
  const { scene: loaded } = useLoader(
    GLTFLoader,
    car.path,
    withDraco,
    (event) => onProgress(index, Math.min(1, event.loaded / car.fileBytes)),
  );

  /*
    The showroom gets its own copy of the car's parts, like every 3D page
    (see ExplorerStage.tsx for why). The copy shares the heavy data with the
    original: the shapes, the materials and the textures are not repeated.
    The showroom never changes a car's materials, so the colours a visitor
    chose in the Configurator stay in the Configurator.
  */
  const model = useMemo(() => {
    const copy = loaded.clone(true);
    copy.visible = true;
    return copy;
  }, [loaded]);

  useEffect(() => {
    onProgress(index, 1);
    onSettled(index, true);
  }, [index, onProgress, onSettled]);

  return (
    <>
      <primitive object={model} />
      {/*
        The shadow under the car, drawn once because the car and its shadow
        turn together. A wide soft one, and a darker one where the tyres
        meet the platform.
      */}
      <ContactShadows
        frames={1}
        position={[0, 0.003, 0]}
        scale={6.5}
        far={1.5}
        blur={2.4}
        opacity={0.7}
        resolution={256}
      />
      <ContactShadows
        frames={1}
        position={[0, 0.005, 0]}
        scale={6.5}
        far={0.4}
        blur={0.8}
        opacity={0.62}
        resolution={512}
      />
    </>
  );
}
