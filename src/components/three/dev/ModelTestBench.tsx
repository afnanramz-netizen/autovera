"use client";

/*
  INTERNAL TEST PAGE, development only. It is not part of the showroom and is
  not the 3D Explorer or the Configurator.

  It loads each 3D model through the same loader the future 3D pages will
  use, reports what really arrived, and lets us try every customisation the
  data file claims a model supports. Unsupported options are shown disabled
  with the reason, never faked.
*/

import { useCallback, useEffect, useRef, useState } from "react";
import type { Mesh, MeshPhysicalMaterial, Texture } from "three";
import { LazyModelStage } from "@/components/three/LazyModelStage";
import type { StageApi } from "@/components/three/LazyModelStage";
import type { CustomizationOption, VehicleModel3d } from "@/types";

export type BenchEntry = {
  slug: string;
  listingName: string;
  model: VehicleModel3d;
};

type LoadResult = {
  state: "loading" | "loaded" | "failed";
  error?: string;
  loadMs?: number;
  meshes?: number;
  triangles?: number;
  materials?: string[];
  size?: { length: number; width: number; height: number };
  lowestPoint?: number;
  drawCalls?: number;
  frameMs?: number;
};

type Vec3 = [number, number, number];

const VIEWS: { id: string; label: string; position: Vec3; target?: Vec3 }[] = [
  { id: "front34", label: "Front ¾", position: [4.2, 1.7, 5.6] },
  { id: "front", label: "Front", position: [0, 1.1, 7.6] },
  { id: "side", label: "Side", position: [7.6, 1.1, 0] },
  { id: "rear34", label: "Rear ¾", position: [-4.2, 1.9, -5.6] },
  { id: "top", label: "Top", position: [0, 9.5, 0.01] },
  {
    id: "wheel",
    label: "Front wheel",
    position: [2.6, 0.55, 2.3],
    target: [0.9, 0.35, 1.3],
  },
  {
    id: "interior",
    label: "Inside the cabin",
    position: [0, 0.98, -0.42],
    target: [0, 0.78, 0.6],
  },
];

const PAINTS = [
  ["#b3121a", "Red"],
  ["#0e2f6e", "Blue"],
  ["#e8e8e4", "White"],
  ["#0b0b0c", "Black"],
  ["#f2c200", "Yellow"],
] as const;

const FINISHES = {
  gloss: { metalness: 0.05, roughness: 0.3, clearcoat: 1 },
  metallic: { metalness: 0.85, roughness: 0.38, clearcoat: 1 },
  matte: { metalness: 0.15, roughness: 0.8, clearcoat: 0 },
} as const;

const WHEELS = [
  ["#16171a", "Black"],
  ["#b9bdc2", "Silver"],
  ["#8a6a2e", "Bronze"],
] as const;

const CALIPERS = [
  ["#d81e05", "Red"],
  ["#f2c200", "Yellow"],
  ["#0b4bd6", "Blue"],
  ["#0d0d0d", "Black"],
] as const;

const INTERIORS = [
  ["#733312", "Tan"],
  ["#7a0d12", "Red"],
  ["#d9d2c3", "Cream"],
  ["#101012", "Black"],
] as const;

type Original = {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  roughnessMap: Texture | null;
  metalnessMap: Texture | null;
  sheen: number;
};

export function ModelTestBench({ entries }: { entries: BenchEntry[] }) {
  const [slug, setSlug] = useState(entries[0]?.slug ?? "");
  const [results, setResults] = useState<Record<string, LoadResult>>(() =>
    entries[0] ? { [entries[0].slug]: { state: "loading" } } : {},
  );
  const [applied, setApplied] = useState<string[]>([]);
  const api = useRef<StageApi | null>(null);
  const materials = useRef(new Map<string, MeshPhysicalMaterial>());
  const originals = useRef(new Map<string, Original>());
  const startedAt = useRef(0);

  const entry = entries.find((item) => item.slug === slug);
  const result = results[slug];

  // Start the stopwatch whenever a model is put on the stage.
  useEffect(() => {
    startedAt.current = performance.now();
  }, [slug]);

  function selectModel(next: string) {
    if (next === slug) return;
    api.current = null;
    materials.current = new Map();
    originals.current = new Map();
    setApplied([]);
    setResults((all) =>
      all[next]?.state === "loaded"
        ? all
        : { ...all, [next]: { state: "loading" } },
    );
    setSlug(next);
  }

  const handleReady = useCallback(
    (stage: StageApi) => {
      const loadMs = performance.now() - startedAt.current;
      api.current = stage;
      // Lets the stage be inspected from the browser console while testing.
      (window as unknown as { __stage?: StageApi }).__stage = stage;

      // Count what really arrived after the file was unpacked.
      let meshes = 0;
      let triangles = 0;
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      const found = new Map<string, MeshPhysicalMaterial>();
      stage.model.updateMatrixWorld(true);
      stage.model.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh) return;
        meshes += 1;
        const geometry = mesh.geometry;
        triangles +=
          (geometry.index?.count ?? geometry.attributes.position.count) / 3;
        geometry.computeBoundingBox();
        const box = geometry
          .boundingBox!.clone()
          .applyMatrix4(mesh.matrixWorld);
        box.min.toArray().forEach((v, i) => (min[i] = Math.min(min[i], v)));
        box.max.toArray().forEach((v, i) => (max[i] = Math.max(max[i], v)));
        const material = mesh.material as MeshPhysicalMaterial;
        found.set(material.name, material);
      });
      materials.current = found;
      for (const [name, material] of found) {
        originals.current.set(name, {
          color: `#${material.color.getHexString()}`,
          metalness: material.metalness,
          roughness: material.roughness,
          clearcoat: material.clearcoat ?? 0,
          roughnessMap: material.roughnessMap,
          metalnessMap: material.metalnessMap,
          sheen: material.sheen ?? 0,
        });
      }

      // Wait two pictures so the draw counters describe a finished frame.
      stage.redraw();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const info = stage.renderInfo();
          setResults((all) => ({
            ...all,
            [slug]: {
              state: "loaded",
              // A model that was already loaded once comes from memory.
              loadMs: all[slug]?.loadMs ?? loadMs,
              meshes,
              triangles,
              materials: [...found.keys()].sort(),
              size: {
                width: max[0] - min[0],
                height: max[1] - min[1],
                length: max[2] - min[2],
              },
              lowestPoint: min[1],
              drawCalls: info.drawCalls,
            },
          }));
        }),
      );
    },
    [slug],
  );

  const handleError = useCallback(
    (error: Error) =>
      setResults((all) => ({
        ...all,
        [slug]: { state: "failed", error: error.message },
      })),
    [slug],
  );

  /* ---------- Customisation tests ---------- */

  function change(
    names: readonly string[],
    apply: (material: MeshPhysicalMaterial) => void,
    label: string,
  ) {
    let touched = 0;
    for (const name of names) {
      const material = materials.current.get(name);
      if (!material) continue;
      apply(material);
      material.needsUpdate = true;
      touched += 1;
    }
    api.current?.redraw();
    setApplied((list) => [
      ...list,
      touched > 0 ? label : `${label}: FAILED, material not found`,
    ]);
  }

  const setColor = (names: readonly string[], hex: string, label: string) =>
    change(names, (material) => material.color.set(hex), label);

  function setFinish(name: keyof typeof FINISHES) {
    const finish = FINISHES[name];
    change(
      ["paint"],
      (material) => {
        // A roughness texture would fight the finish, so it is switched off.
        material.roughnessMap = null;
        material.metalnessMap = null;
        material.metalness = finish.metalness;
        material.roughness = finish.roughness;
        material.clearcoat = finish.clearcoat;
      },
      `paint finish → ${name}`,
    );
  }

  function setInteriorFinish(kind: "leather" | "suede") {
    change(
      ["interior_leather"],
      (material) => {
        material.roughness = kind === "leather" ? 0.55 : 1;
        material.sheen = kind === "leather" ? 0 : 1;
        material.sheenRoughness = 0.8;
      },
      `interior finish → ${kind}`,
    );
  }

  function reset() {
    for (const [name, material] of materials.current) {
      const original = originals.current.get(name);
      if (original) restore(material, original);
    }
    api.current?.redraw();
    setApplied([]);
  }

  function measure() {
    if (!api.current) return;
    const frameMs = api.current.measureFrameTime(40);
    setResults((all) => ({ ...all, [slug]: { ...all[slug], frameMs } }));
  }

  if (!entry) {
    return (
      <p className="text-muted p-10 text-sm">
        No vehicle has a 3D model yet. Add one to
        src/lib/data/vehicle-models.ts.
      </p>
    );
  }

  const { customization } = entry.model;
  const ready = result?.state === "loaded";

  return (
    <div className="mx-auto max-w-7xl px-5 pt-28 pb-20 md:px-10">
      <p className="text-gold text-[0.65rem] tracking-[0.2em] uppercase">
        Internal test page · development only
      </p>
      <h1 className="text-ivory mt-2 font-serif text-3xl md:text-4xl">
        3D model test bench
      </h1>
      <p className="text-muted mt-3 max-w-2xl text-sm">
        This page checks that each model loads and which options it really
        supports. It is not the 3D Explorer (that is on each car&rsquo;s own
        page) or the Configurator, which is not built yet.
      </p>

      <div className="mt-8 flex flex-wrap gap-2">
        {entries.map((item) => (
          <button
            key={item.slug}
            type="button"
            data-model={item.slug}
            onClick={() => selectModel(item.slug)}
            className={`border px-4 py-2 text-xs tracking-[0.12em] uppercase transition-colors ${
              item.slug === slug
                ? "border-gold text-gold"
                : "border-ivory/15 text-muted hover:text-ivory"
            }`}
          >
            {item.model.label}
            <span className="ml-2 opacity-60">
              {results[item.slug]?.state ?? "not loaded"}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <div
            className="border-ivory/10 bg-obsidian relative h-[52vh] min-h-80 border"
            data-stage
          >
            <LazyModelStage
              key={entry.slug}
              path={entry.model.path}
              onReady={handleReady}
              onError={handleError}
            />
            {result?.state === "loading" && (
              <p className="text-muted pointer-events-none absolute inset-x-0 bottom-4 text-center text-xs tracking-[0.18em] uppercase">
                Loading model…
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                data-view={view.id}
                disabled={
                  !ready || (view.id === "interior" && !entry.model.hasInterior)
                }
                title={
                  view.id === "interior" && !entry.model.hasInterior
                    ? "This model has no interior"
                    : undefined
                }
                onClick={() => api.current?.setView(view.position, view.target)}
                className="border-ivory/15 text-muted hover:text-ivory border px-3 py-1.5 text-[0.65rem] tracking-[0.12em] uppercase disabled:cursor-not-allowed disabled:opacity-30"
              >
                {view.label}
              </button>
            ))}
          </div>

          <p className="text-muted mt-4 text-xs leading-relaxed">
            3D view shows:{" "}
            <span className="text-ivory">{entry.model.label}</span>
            {!entry.model.matchesListing && (
              <> (the listing is the {entry.listingName})</>
            )}
            . Based on “{entry.model.credit.title}” by{" "}
            <a
              className="underline"
              href={entry.model.credit.authorUrl}
              target="_blank"
              rel="noreferrer"
            >
              {entry.model.credit.author}
            </a>
            ,{" "}
            <a
              className="underline"
              href={entry.model.credit.licenseUrl}
              target="_blank"
              rel="noreferrer"
            >
              {entry.model.credit.license}
            </a>
            , modified for AUTOVÉRA.{" "}
            <a
              className="underline"
              href={entry.model.credit.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Source
            </a>
          </p>
        </div>

        <div className="space-y-6 text-sm">
          <section className="border-ivory/10 bg-card border p-5">
            <h2 className="text-ivory text-xs tracking-[0.18em] uppercase">
              Loading test
            </h2>
            <dl
              className="text-muted mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs"
              data-result={JSON.stringify(result ?? null)}
            >
              <dt>Status</dt>
              <dd className="text-ivory">
                {result?.state ?? "not loaded"}
                {result?.error && `: ${result.error}`}
              </dd>
              <dt>Load time</dt>
              <dd>
                {result?.loadMs ? `${Math.round(result.loadMs)} ms` : "—"}
              </dd>
              <dt>Parts</dt>
              <dd>{result?.meshes ?? "—"}</dd>
              <dt>Triangles</dt>
              <dd>{result?.triangles?.toLocaleString("en-US") ?? "—"}</dd>
              <dt>Size</dt>
              <dd>
                {result?.size
                  ? `${result.size.length.toFixed(2)} × ${result.size.width.toFixed(2)} × ${result.size.height.toFixed(2)} m`
                  : "—"}
              </dd>
              <dt>Draw calls</dt>
              <dd>{result?.drawCalls ?? "—"}</dd>
              <dt>Frame time</dt>
              <dd>
                {result?.frameMs ? `${result.frameMs.toFixed(1)} ms` : "—"}
              </dd>
            </dl>
            <button
              type="button"
              data-action="measure"
              disabled={!ready}
              onClick={measure}
              className="border-ivory/15 text-muted hover:text-ivory mt-4 border px-3 py-1.5 text-[0.65rem] tracking-[0.12em] uppercase disabled:opacity-30"
            >
              Measure drawing speed
            </button>
          </section>

          <section className="border-ivory/10 bg-card border p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-ivory text-xs tracking-[0.18em] uppercase">
                Customisation test
              </h2>
              <button
                type="button"
                data-action="reset"
                disabled={!ready}
                onClick={reset}
                className="text-muted hover:text-ivory text-[0.65rem] tracking-[0.12em] uppercase underline disabled:opacity-30"
              >
                Reset
              </button>
            </div>

            <Option title="Paint colour" option={customization.paintColor}>
              {PAINTS.map(([hex, name]) => (
                <Swatch
                  key={hex}
                  hex={hex}
                  name={name}
                  test="paint"
                  disabled={!ready}
                  onClick={() => setColor(["paint"], hex, `paint → ${name}`)}
                />
              ))}
            </Option>

            <Option title="Paint finish" option={customization.paintFinish}>
              {(Object.keys(FINISHES) as (keyof typeof FINISHES)[]).map(
                (name) => (
                  <Chip
                    key={name}
                    test={`finish-${name}`}
                    disabled={!ready}
                    onClick={() => setFinish(name)}
                  >
                    {name}
                  </Chip>
                ),
              )}
            </Option>

            <Option title="Wheels" option={customization.wheels}>
              {WHEELS.map(([hex, name]) => (
                <Swatch
                  key={hex}
                  hex={hex}
                  name={name}
                  test="wheel"
                  disabled={!ready}
                  onClick={() =>
                    setColor(
                      customization.wheels.materials,
                      hex,
                      `wheels → ${name}`,
                    )
                  }
                />
              ))}
            </Option>

            <Option title="Brake calipers" option={customization.caliperColor}>
              {CALIPERS.map(([hex, name]) => (
                <Swatch
                  key={hex}
                  hex={hex}
                  name={name}
                  test="caliper"
                  disabled={!ready}
                  onClick={() =>
                    setColor(["caliper"], hex, `calipers → ${name}`)
                  }
                />
              ))}
            </Option>

            <Option
              title="Interior colour"
              option={customization.interiorColor}
            >
              {INTERIORS.map(([hex, name]) => (
                <Swatch
                  key={hex}
                  hex={hex}
                  name={name}
                  test="interior"
                  disabled={!ready}
                  onClick={() =>
                    setColor(["interior_leather"], hex, `interior → ${name}`)
                  }
                />
              ))}
            </Option>

            <Option
              title="Interior material"
              option={customization.interiorMaterial}
            >
              {(["leather", "suede"] as const).map((kind) => (
                <Chip
                  key={kind}
                  test={`interior-${kind}`}
                  disabled={!ready}
                  onClick={() => setInteriorFinish(kind)}
                >
                  {kind}
                </Chip>
              ))}
            </Option>

            {applied.length > 0 && (
              <p className="text-muted mt-4 text-[0.7rem]" data-applied>
                Applied: {applied.join(" · ")}
              </p>
            )}
          </section>
        </div>
      </div>

      {result?.materials && (
        <p className="text-muted mt-6 text-xs" data-materials>
          Materials found in the loaded file ({result.materials.length}):{" "}
          {result.materials.join(", ")}
        </p>
      )}
    </div>
  );
}

/* ---------- Small pieces ---------- */

/** Puts a material back to how it was when the model loaded. */
function restore(material: MeshPhysicalMaterial, original: Original) {
  material.color.set(original.color);
  material.metalness = original.metalness;
  material.roughness = original.roughness;
  material.clearcoat = original.clearcoat;
  material.roughnessMap = original.roughnessMap;
  material.metalnessMap = original.metalnessMap;
  material.sheen = original.sheen;
  material.needsUpdate = true;
}

const SUPPORT_STYLE = {
  supported: "text-emerald-400",
  partial: "text-amber-300",
  unsupported: "text-rose-400",
} as const;

function Option({
  title,
  option,
  children,
}: {
  title: string;
  option: CustomizationOption;
  children: React.ReactNode;
}) {
  return (
    <div className="border-ivory/10 mt-4 border-t pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-ivory text-xs">{title}</h3>
        <span
          className={`text-[0.6rem] tracking-[0.14em] uppercase ${SUPPORT_STYLE[option.support]}`}
        >
          {option.support}
        </span>
      </div>
      {option.support !== "unsupported" && (
        <div className="mt-2.5 flex flex-wrap gap-2">{children}</div>
      )}
      <p className="text-muted mt-2 text-[0.7rem] leading-relaxed">
        {option.note}
      </p>
    </div>
  );
}

function Swatch({
  hex,
  name,
  test,
  disabled,
  onClick,
}: {
  hex: string;
  name: string;
  test: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      data-test={`${test}-${name.toLowerCase()}`}
      disabled={disabled}
      onClick={onClick}
      className="border-ivory/30 h-7 w-7 rounded-full border disabled:opacity-30"
      style={{ backgroundColor: hex }}
    />
  );
}

function Chip({
  test,
  disabled,
  onClick,
  children,
}: {
  test: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-test={test}
      disabled={disabled}
      onClick={onClick}
      className="border-ivory/15 text-muted hover:text-ivory border px-3 py-1 text-[0.65rem] tracking-[0.12em] uppercase disabled:opacity-30"
    >
      {children}
    </button>
  );
}
