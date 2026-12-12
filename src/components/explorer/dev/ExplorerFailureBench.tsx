"use client";

/*
  DEVELOPER TEST BENCH for the 3D Explorer's failure messages.

  The Explorer has to cope when a model cannot be fetched, when the file is
  damaged, and when the browser cannot draw 3D at all. None of that happens
  on a healthy site, so this page makes each one happen on purpose, without
  touching any real model file.

  It is reached at /dev/explorer and only exists while developing.
*/

import type { PhotoCredit } from "@/lib/photo/compose";
import { useState } from "react";
import { VehicleExplorer } from "@/components/explorer/VehicleExplorer";
import { cn } from "@/lib/utils";

type RealModel = {
  name: string;
  path: string;
  fileBytes: number;
  credit: PhotoCredit;
  /** A real, published file that is not a 3D model. */
  notAModelPath: string;
};

type CaseId = "missing" | "damaged" | "no-3d";

const CASES: { id: CaseId; label: string; expect: string }[] = [
  {
    id: "missing",
    label: "Model file missing",
    expect:
      "The address of the model does not exist. Expect “The 3D view could not be loaded” with a Try again button.",
  },
  {
    id: "damaged",
    label: "Model file damaged",
    expect:
      "The address answers, but with a text file instead of a model. Expect the same message as above.",
  },
  {
    id: "no-3d",
    label: "3D graphics switched off",
    expect:
      "The browser is made to refuse 3D. Expect “This browser cannot show 3D”, and no download of the 3D engine or the model. Reload the page to switch 3D back on.",
  },
];

/** Makes this page's browser refuse 3D graphics, until the page is reloaded. */
function switchOff3d() {
  HTMLCanvasElement.prototype.getContext = (() =>
    null) as unknown as HTMLCanvasElement["getContext"];
}

export function ExplorerFailureBench({ model }: { model: RealModel }) {
  const [chosen, setChosen] = useState<CaseId | null>(null);
  /** True once "put the file back" was pressed: the real model is offered. */
  const [repaired, setRepaired] = useState(false);

  function choose(id: CaseId) {
    if (id === "no-3d") switchOff3d();
    setRepaired(false);
    setChosen(id);
  }

  const broken =
    chosen === "missing"
      ? "/models/cars/this-file-does-not-exist.glb"
      : chosen === "damaged"
        ? model.notAModelPath
        : model.path;
  const active = CASES.find((item) => item.id === chosen);

  return (
    <div className="bg-obsidian min-h-svh pt-28">
      <div className="mx-auto max-w-4xl px-6 pb-8">
        <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
          Developer page · not part of the site
        </p>
        <h1 className="text-ivory mt-3 font-serif text-4xl font-light">
          3D Explorer: failure tests
        </h1>
        <p className="text-silver/80 mt-4 max-w-2xl text-sm leading-relaxed">
          Each button opens the real Explorer below and breaks one thing on
          purpose. No model file is changed. The test model is the {model.name}.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {CASES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={chosen === item.id}
              onClick={() => choose(item.id)}
              className={cn(
                "border px-4 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase transition-colors duration-300",
                chosen === item.id
                  ? "border-gold text-gold"
                  : "border-ivory/15 text-silver hover:border-ivory/40",
              )}
            >
              {item.label}
            </button>
          ))}
          {(chosen === "missing" || chosen === "damaged") && (
            <button
              type="button"
              aria-pressed={repaired}
              onClick={() => setRepaired(true)}
              className={cn(
                "border px-4 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase transition-colors duration-300",
                repaired
                  ? "border-gold text-gold"
                  : "border-ivory/15 text-silver hover:border-ivory/40",
              )}
            >
              Put the file back
            </button>
          )}
        </div>

        {active && (
          <p className="text-muted mt-5 max-w-2xl text-xs leading-relaxed">
            {active.expect}
            {repaired &&
              " The real file is back: press Try again in the Explorer and the car should appear."}
          </p>
        )}
      </div>

      {chosen && (
        <VehicleExplorer
          // A fresh Explorer for each test.
          key={chosen}
          name={model.name}
          path={repaired ? model.path : broken}
          fileBytes={model.fileBytes}
          interiorViews={[]}
          difference={null}
          identity={null}
          wheelLabel="Wheel"
          credit={model.credit}
          listing={{ name: "Failure tests", href: "/dev/explorer" }}
        />
      )}
    </div>
  );
}
