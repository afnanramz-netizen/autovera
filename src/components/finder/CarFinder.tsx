"use client";

import { useState } from "react";
import { FinderQuiz } from "@/components/finder/FinderQuiz";
import { FinderResults } from "@/components/finder/FinderResults";
import { Container } from "@/components/ui/Container";
import {
  isComplete,
  readAnswers,
  answersToQuery,
  type Answers,
} from "@/lib/finder/questions";
import {
  replaceLocationSearch,
  useLocationSearch,
} from "@/hooks/useLocationSearch";
import type { Vehicle } from "@/types";

/*
  The Car Finder: the quiz, and the shortlist it ends in.

  The answers live in the web address ("?budget=...&use=..."), nowhere else.
  Nothing is saved in the browser or on the server. A complete address shows
  the shortlist at once, so a result can be bookmarked or sent to someone;
  an empty or incomplete one starts the quiz.
*/
export function CarFinder({ vehicles }: { vehicles: Vehicle[] }) {
  const search = useLocationSearch();
  // True while the visitor is changing answers they already gave.
  const [editing, setEditing] = useState(false);
  // A new key gives the quiz a fresh start (question 1, the given answers).
  const [round, setRound] = useState(0);
  // True once the visitor has finished the quiz here (not opened a link).
  const [finishedHere, setFinishedHere] = useState(false);

  // The address is only known in the browser.
  if (search === null) return <FinderSkeleton />;

  const saved = readAnswers(search);

  if (isComplete(saved) && !editing) {
    return (
      <FinderResults
        vehicles={vehicles}
        answers={saved}
        focusOnShow={finishedHere}
        onChange={() => {
          setRound((value) => value + 1);
          setEditing(true);
        }}
        onRestart={() => {
          replaceLocationSearch("");
          setRound((value) => value + 1);
          setEditing(false);
          setFinishedHere(false);
        }}
      />
    );
  }

  return (
    <FinderQuiz
      key={round}
      initial={saved}
      onFinish={(answers: Answers) => {
        replaceLocationSearch(answersToQuery(answers));
        setEditing(false);
        setFinishedHere(true);
      }}
    />
  );
}

function FinderSkeleton() {
  return (
    <Container className="py-12 md:py-16">
      <div
        aria-busy="true"
        aria-label="Loading the car finder"
        className="mx-auto max-w-3xl animate-pulse"
      >
        <div className="bg-ivory/10 h-3 w-32" />
        <div className="bg-ivory/10 mt-10 h-12 w-3/4" />
        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="bg-ivory/5 h-20" />
          ))}
        </div>
      </div>
    </Container>
  );
}
