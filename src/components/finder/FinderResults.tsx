"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { GitCompareArrows, Minus, Check, RotateCcw } from "lucide-react";
import { AvailabilityBadge } from "@/components/vehicles/AvailabilityBadge";
import { CompareButton } from "@/components/vehicles/CompareButton";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { vehicleName } from "@/lib/data/vehicles";
import { formatPrice } from "@/lib/format";
import {
  FINDER_QUESTIONS,
  SHORT_NAMES,
  getOption,
  type Answers,
} from "@/lib/finder/questions";
import { GOOD_FROM, rankVehicles, type Match } from "@/lib/finder/rules";
import {
  accelerationFigure,
  figureText,
  powerFigure,
} from "@/lib/vehicles/figures";
import { useCompare } from "@/stores/compare";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types";

/*
  The shortlist: the cars that fit the answers best, each with the reasons
  for it (taken from the same rules that ranked it) and anything that speaks
  against it. Prices and figures are the site's demonstration data.
*/
export function FinderResults({
  vehicles,
  answers,
  focusOnShow,
  onChange,
  onRestart,
}: {
  vehicles: Vehicle[];
  answers: Answers;
  /** True when the visitor has just finished the quiz (not a shared link). */
  focusOnShow: boolean;
  onChange: () => void;
  onRestart: () => void;
}) {
  const router = useRouter();
  const matches = useMemo(
    () => rankVehicles(vehicles, answers),
    [vehicles, answers],
  );
  const top = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const clear = useCompare((state) => state.clear);
  const add = useCompare((state) => state.add);

  useEffect(() => {
    if (!focusOnShow) return;
    // Show the shortlist from its top, under the site's header, and let a
    // screen reader read its heading. The focus must not scroll again.
    top.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [focusOnShow]);

  const weak = matches.length > 0 && matches[0].total < GOOD_FROM;

  const compareTopThree = () => {
    clear();
    for (const match of matches.slice(0, 3)) add(match.vehicle.id);
    router.push("/compare");
  };

  return (
    <Container className="py-12 md:py-16">
      <div
        ref={top}
        className="flex scroll-mt-24 flex-wrap items-end justify-between gap-x-10 gap-y-6"
      >
        <div className="max-w-2xl">
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-ivory font-serif text-4xl leading-tight font-light outline-none md:text-5xl"
          >
            Your <em className="text-gold">shortlist</em>
          </h2>
          <p className="text-muted mt-4 text-sm leading-relaxed">
            {matches.length === 0
              ? "There are no cars to suggest right now."
              : weak
                ? "No car fits all five answers well. These are the closest; change an answer to widen the search."
                : `The ${matches.length} cars that fit your answers best, best first.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={onChange}>
            Change my answers
          </Button>
          <Button type="button" variant="ghost" onClick={onRestart}>
            <RotateCcw className="size-4" strokeWidth={1.8} />
            Start again
          </Button>
        </div>
      </div>

      {/* The answers the list is built from. */}
      <dl className="border-ivory/10 mt-10 grid gap-px border sm:grid-cols-2 lg:grid-cols-5">
        {FINDER_QUESTIONS.map((question) => (
          <div
            key={question.id}
            className="bg-card px-5 py-4 sm:max-lg:last:col-span-2"
          >
            <dt className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
              {SHORT_NAMES[question.id]}
            </dt>
            <dd className="text-ivory mt-1.5 text-sm leading-snug">
              {getOption(question.id, answers[question.id])?.label}
            </dd>
          </div>
        ))}
      </dl>

      {matches.length > 0 && (
        <>
          <ol className="mt-10 flex flex-col gap-6">
            {matches.map((match, index) => (
              <li key={match.vehicle.id}>
                <ResultCard match={match} rank={index + 1} />
              </li>
            ))}
          </ol>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
            {matches.length > 1 && (
              <Button type="button" onClick={compareTopThree}>
                <GitCompareArrows className="size-4" strokeWidth={1.8} />
                Compare the top {Math.min(3, matches.length)}
              </Button>
            )}
            <p className="text-muted max-w-md text-xs leading-relaxed">
              This replaces the cars in your comparison list. Your answers are
              in the web address, so you can bookmark this page or send it to
              someone.
            </p>
          </div>
        </>
      )}

      <p className="text-muted mt-10 max-w-2xl text-xs leading-relaxed">
        Prices and figures come from the site&apos;s demonstration listings. No
        car shown here is for sale.
      </p>
    </Container>
  );
}

function ResultCard({ match, rank }: { match: Match; rank: number }) {
  const { vehicle } = match;
  const name = vehicleName(vehicle);
  const cover = vehicle.images[0];

  return (
    <article className="bg-card grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="relative aspect-[4/3] md:aspect-auto md:min-h-72">
        {cover && (
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            sizes="(min-width: 1024px) 26rem, (min-width: 768px) 20rem, 100vw"
            className="object-cover"
          />
        )}
        <span className="tracking-luxe bg-obsidian/60 text-ivory absolute top-4 left-4 px-3 py-2 font-serif text-lg backdrop-blur-md">
          {String(rank).padStart(2, "0")}
        </span>
      </div>

      <div className="flex flex-col p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span
            className={cn(
              "tracking-luxe border px-3 py-1.5 text-[0.65rem] font-semibold uppercase",
              match.label === "Strong match"
                ? "border-gold text-gold"
                : "border-ivory/25 text-silver",
            )}
          >
            {match.label}
          </span>
          {vehicle.availability !== "Available" && (
            <AvailabilityBadge status={vehicle.availability} />
          )}
        </div>

        <p className="tracking-luxe text-gold mt-5 text-[0.65rem] font-semibold uppercase">
          {vehicle.brand} · {vehicle.year}
        </p>
        <h3 className="text-ivory mt-2 font-serif text-3xl leading-tight font-light">
          <Link
            href={`/inventory/${vehicle.slug}`}
            className="hover:text-gold transition-colors duration-300"
          >
            {vehicle.model}
          </Link>
        </h3>

        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          <Figure label="Demo price" value={formatPrice(vehicle.price)} />
          <Figure label="Power" value={figureText(powerFigure(vehicle))} />
          <Figure
            label="0–100 km/h"
            value={figureText(accelerationFigure(vehicle))}
          />
        </dl>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          {match.reasons.length > 0 && (
            <div>
              <h4 className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
                Why it fits
              </h4>
              <ul className="mt-3 flex flex-col gap-2">
                {match.reasons.map((reason) => (
                  <li
                    key={reason}
                    className="text-silver flex gap-2.5 text-sm leading-snug"
                  >
                    <Check
                      aria-hidden
                      className="text-gold mt-0.5 size-4 shrink-0"
                      strokeWidth={1.8}
                    />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {match.cautions.length > 0 && (
            <div>
              <h4 className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
                Worth knowing
              </h4>
              <ul className="mt-3 flex flex-col gap-2">
                {match.cautions.map((caution) => (
                  <li
                    key={caution}
                    className="text-muted flex gap-2.5 text-sm leading-snug"
                  >
                    <Minus
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0"
                      strokeWidth={1.8}
                    />
                    {caution}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-8">
          <Button
            href={`/inventory/${vehicle.slug}`}
            variant="outline"
            aria-label={`View details: ${name}`}
          >
            View details
          </Button>
          <CompareButton id={vehicle.id} name={name} />
        </div>
      </div>
    </article>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
        {label}
      </dt>
      <dd className="text-ivory mt-1 font-serif text-xl">{value}</dd>
    </div>
  );
}
