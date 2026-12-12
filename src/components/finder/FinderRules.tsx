import { Container } from "@/components/ui/Container";
import { FINDER_QUESTIONS, SHORT_NAMES } from "@/lib/finder/questions";
import { MUST_HAVE_CAP } from "@/lib/finder/rules";

/*
  "How the finder decides", in plain words.

  The weights are read from the same list the finder uses, so this text can
  never say one thing while the finder does another.
*/
export function FinderRules() {
  const ranked = [...FINDER_QUESTIONS].sort((a, b) => b.weight - a.weight);

  return (
    <Container className="pb-20 md:pb-28">
      <details className="border-ivory/10 group mx-auto max-w-3xl border">
        <summary className="tracking-luxe text-ivory hover:text-gold flex min-h-14 cursor-pointer items-center justify-between gap-4 px-6 text-[0.7rem] font-semibold uppercase transition-colors duration-300">
          How the finder decides
          <span
            aria-hidden
            className="text-gold text-lg leading-none group-open:rotate-45 motion-safe:transition-transform"
          >
            +
          </span>
        </summary>
        <div className="border-ivory/10 text-silver flex flex-col gap-4 border-t px-6 py-6 text-sm leading-relaxed">
          <p>
            There is no artificial intelligence here. Each car gets a score for
            each of your five answers, and the finder averages them. The same
            answers always give the same list.
          </p>
          <p>
            Some answers count for more:{" "}
            {ranked
              .map(
                (question) =>
                  `${SHORT_NAMES[question.id].toLowerCase()} (${question.weight})`,
              )
              .join(", ")}
            . Budget and riders are must-haves: a car far over your budget, or
            with no rear seats when you need them, is held at{" "}
            {Math.round(MUST_HAVE_CAP * 100)} out of 100 at most and never shown
            as a good match.
          </p>
          <ul className="text-muted flex list-disc flex-col gap-2 pl-5">
            <li>
              Budget and speed use the listing&apos;s demonstration price and
              its 0 to 100 km/h time. A car with no time listed is neither
              rewarded nor punished for it.
            </li>
            <li>
              The listings do not record seat counts. The finder reads the body
              type (every sedan and SUV has rear seats) and the listing text
              (&ldquo;2+2&rdquo;, &ldquo;four-seat&rdquo;). A coupe or
              convertible that says neither is treated as a two-seater, so check
              the car&apos;s page before you rely on it.
            </li>
            <li>
              Use and character are judged by the kind of car, not by testing
              it, so those reasons say &ldquo;usually&rdquo;.
            </li>
            <li>
              Cars marked sold are never suggested. Reserved cars and cars
              arriving soon can be, and are labelled.
            </li>
            <li>
              Your answers stay in your browser and in the web address. The site
              does not save them.
            </li>
          </ul>
        </div>
      </details>
    </Container>
  );
}
