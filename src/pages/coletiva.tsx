/**
 * A press conference before the match: up to five questions, three tones for
 * each answer. Every answer moves morale, board, fans and pressure, and the
 * next day's headline comes from the tone that stuck.
 */
import { Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { GameShell } from "@/components/game/GameShell";
import { ManagerPortrait } from "@/components/game/ManagerPortrait";
import { NoClub } from "@/components/game/NoClub";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { recordLegacyInterview, worldFor } from "@/game/career-world";
import { castFor } from "@/game/cast";
import { applyChoiceEffect } from "@/game/choice-effects";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { type PressMessages, pressMessages } from "@/i18n/press-messages";
import { useT } from "@/i18n/provider";
import { type Effect, pressDeck } from "@/pages/press-deck";
import "@/components/game/career-file.css";

const KEYS = ["morale", "approval", "fanApproval", "pressure"] as const;
/** The headline goes into the saved news, which is written in Portuguese. */
const HEADLINES = [
  ["protect", "Treinador banca o time antes do jogo"],
  ["diplomatic", "Treinador prega cautela antes do jogo"],
  ["provoke", "Treinador provoca e incendeia a véspera"],
] as const;

/** The most used tone; the first one used wins a tie. */
const dominant = (tones: number[]) =>
  [...tones].sort(
    (a, b) => tones.filter((t) => t === b).length - tones.filter((t) => t === a).length,
  )[0] ?? 1;

export function PressPage() {
  const { career: ready, settling, update, isLoading } = useCareer();
  const { lang } = useT();
  const words = pressMessages(lang);
  const [answers, setAnswers] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  /** What the answers added up to when they were saved: the deck changes with the career. */
  const [done, setDone] = useState<Effect | null>(null);
  const question = useRef<HTMLHeadingElement>(null);
  // Closing the conference saves the career; the headline stays meanwhile.
  const career = ready ?? settling;
  const deck = useMemo(() => (career ? pressDeck(career, words) : []), [career, words]);
  if (!career) return <NoCareer loading={isLoading} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  const met =
    career.pressRound === career.round ||
    worldFor(career).interviewedAt === `${career.clubId}:${career.season}:${career.round}`;
  const q = deck[step];
  const picked = answers[step];
  const total = answers.reduce<Effect>((sum, tone, i) => {
    const effect = deck[i]?.answers[tone]?.effect ?? {};
    return Object.fromEntries(KEYS.map((key) => [key, (sum[key] ?? 0) + (effect[key] ?? 0)]));
  }, {});

  function next() {
    if (step + 1 < deck.length) {
      setStep(step + 1);
      question.current?.focus();
      return;
    }
    if (!ready || met) return;
    const [stance, headline] = HEADLINES[dominant(answers)]!;
    // A refused save keeps the last question open, so the answer can be sent again.
    if (
      update(
        recordLegacyInterview(applyChoiceEffect(ready, { ...total, headline }), stance, headline),
      )
    )
      setDone(total);
    else toast.error(careerScreenMessages(lang).stillSaving);
  }

  return (
    <GameShell career={career}>
      <div className="file-page max-w-3xl" lang={featureMessageLanguage(lang)} dir="ltr">
        {done ? (
          <>
            <Head
              title={words.after}
              text={fillMessage(words.afterHint, {
                tone: words.tones.split("|")[dominant(answers)]!,
              })}
            />
            <SectionCard>
              <EffectTags effect={done} words={words} />
              <Back words={words} />
            </SectionCard>
          </>
        ) : met || !q ? (
          <>
            <Head title={words.closed} text={met ? words.closedHint : words.none} />
            <Back words={words} />
          </>
        ) : (
          <>
            <div className="flex items-start gap-4">
              <Portrait career={career} />
              <Head
                title={words.title}
                text={fillMessage(words.where, {
                  n: step + 1,
                  total: deck.length,
                  round: career.round,
                })}
              />
            </div>
            <SectionCard>
              <p className="file-note">
                {journalists(career)[q.by]} · {words.outlets.split("|")[q.by]}
              </p>
              <h2 ref={question} tabIndex={-1} className="mb-6 mt-2 text-xl">
                {q.text}
              </h2>
              <ChoiceGroup
                key={q.id}
                label={words.answer}
                options={q.answers.map((answer, tone) => ({
                  value: tone,
                  title: words.tones.split("|")[tone],
                  hint: answer.text,
                }))}
                value={picked}
                // An answer given is on the record: it cannot be taken back.
                locked={picked !== undefined}
                onChange={(tone) => setAnswers([...answers, tone])}
              />
              {picked === undefined ? null : (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <EffectTags effect={q.answers[picked]!.effect} words={words} />
                  <Button type="button" loading={!ready} onClick={next}>
                    {step + 1 < deck.length ? words.next : words.finish}
                  </Button>
                </div>
              )}
            </SectionCard>
          </>
        )}
      </div>
    </GameShell>
  );
}

const cast = (career: CareerState) => castFor(career.clubId, career.season, career.managerName);
const journalists = (career: CareerState) => {
  const { press, scout, commentator } = cast(career);
  return [press.name, scout.name, commentator.name];
};

function Portrait({ career }: { career: CareerState }) {
  return <ManagerPortrait look={cast(career).manager.look} size={56} />;
}

function Head({ title, text }: { title: string; text: string }) {
  return (
    <header className="file-head">
      <h1>{title}</h1>
      <p role="status">{text}</p>
    </header>
  );
}

function Back({ words }: { words: PressMessages }) {
  return (
    <Link to="/dashboard" className={buttonVariants({ className: "mt-4" })}>
      {words.back}
    </Link>
  );
}

function EffectTags({ effect, words }: { effect: Effect; words: PressMessages }) {
  const tone = (key: (typeof KEYS)[number], value: number): Tone =>
    (key === "pressure" ? value < 0 : value > 0) ? "good" : "bad";
  return (
    <div role="status" aria-label={words.effect}>
      <ul className="flex flex-wrap gap-1">
        {KEYS.map((key) => {
          const value = effect[key];
          return value ? (
            <li key={key} className={`file-tag ${toneClass[tone(key, value)]}`}>
              {words[key]} {value > 0 ? `+${value}` : value}
            </li>
          ) : null;
        })}
      </ul>
    </div>
  );
}
