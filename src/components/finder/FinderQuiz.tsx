"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { FINDER_QUESTIONS, type Answers } from "@/lib/finder/questions";
import { cn } from "@/lib/utils";

/*
  The five questions, one at a time.

  Choosing an answer never moves on by itself: the visitor presses "Next".
  That keeps the quiz calm for someone using a keyboard or a screen reader,
  and lets anyone change their mind. When the question changes, the focus
  moves to its heading so a screen reader reads the new question out.
*/
export function FinderQuiz({
  initial,
  onFinish,
}: {
  /** Answers to start from, e.g. when the visitor chose "Change my answers". */
  initial: Partial<Answers>;
  onFinish: (answers: Answers) => void;
}) {
  const [answers, setAnswers] = useState<Partial<Answers>>(initial);
  const [step, setStep] = useState(0);
  const headingId = useId();
  const top = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const total = FINDER_QUESTIONS.length;
  const question = FINDER_QUESTIONS[step];
  const chosen = answers[question.id];
  const last = step === total - 1;

  useEffect(() => {
    // Not on the first render: the page has only just opened.
    if (!moved.current) return;
    // Bring the new question into view under the site's header, then let a
    // screen reader read it. The focus must not scroll the page again.
    top.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (next: number) => {
    moved.current = true;
    setStep(next);
  };

  const next = () => {
    if (!chosen) return;
    if (!last) return go(step + 1);
    // Every question has an answer by now.
    onFinish(answers as Answers);
  };

  return (
    <Container className="py-12 md:py-16">
      <div ref={top} className="mx-auto max-w-3xl scroll-mt-24">
        {/* Where the visitor is. The bar is decoration; the words say it. */}
        <p
          className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase"
          aria-live="polite"
        >
          Question {step + 1} of {total}
        </p>
        <div aria-hidden className="mt-4 flex gap-1.5">
          {FINDER_QUESTIONS.map((item, index) => (
            <span
              key={item.id}
              className={cn(
                "h-0.5 flex-1 transition-colors duration-500",
                index <= step ? "bg-gold" : "bg-ivory/15",
              )}
            />
          ))}
        </div>

        <h2
          id={headingId}
          ref={heading}
          tabIndex={-1}
          className="text-ivory mt-10 font-serif text-4xl leading-tight font-light outline-none md:text-5xl"
        >
          {question.title}
        </h2>
        <p className="text-muted mt-4 max-w-xl text-sm leading-relaxed">
          {question.note}
        </p>

        <div
          role="radiogroup"
          aria-labelledby={headingId}
          className="mt-10 grid gap-3 sm:grid-cols-2"
        >
          {question.options.map((option) => (
            <label
              key={`${question.id}-${option.id}`}
              className={cn(
                "group border-ivory/15 bg-card hover:border-gold/60 has-checked:border-gold has-checked:bg-gold/10 has-focus-visible:outline-gold relative flex min-h-20 cursor-pointer items-center justify-between gap-4 border px-5 py-4 transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-offset-2",
                // An odd last card sits alone, so let it span the row.
                question.options.length % 2 === 1 &&
                  option.id ===
                    question.options[question.options.length - 1].id &&
                  "sm:col-span-2",
              )}
            >
              <input
                type="radio"
                name={question.id}
                value={option.id}
                checked={chosen === option.id}
                onChange={() =>
                  setAnswers((current) => ({
                    ...current,
                    [question.id]: option.id,
                  }))
                }
                className="sr-only"
              />
              <span className="flex flex-col gap-1">
                <span className="text-ivory font-serif text-xl leading-snug">
                  {option.label}
                </span>
                <span className="text-muted text-xs leading-relaxed">
                  {option.hint}
                </span>
              </span>
              <span
                aria-hidden
                className="border-ivory/30 group-has-checked:border-gold group-has-checked:bg-gold size-4 shrink-0 rounded-full border transition-colors duration-300"
              />
            </label>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => go(step - 1)}
            disabled={step === 0}
          >
            <ArrowLeft className="size-4" strokeWidth={1.8} />
            Back
          </Button>
          <Button type="button" onClick={next} disabled={!chosen}>
            {last ? "Show my cars" : "Next"}
            <ArrowRight className="size-4" strokeWidth={1.8} />
          </Button>
        </div>
      </div>
    </Container>
  );
}
