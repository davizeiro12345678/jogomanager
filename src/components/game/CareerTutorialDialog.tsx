import { Link } from "@tanstack/react-router";
import { BookOpen, Check, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  TUTORIAL_CHAPTERS,
  parseReviewedTutorialLessons,
  verifiedCareerLessons,
  tutorialProgress,
  type TutorialLesson,
} from "@/game/career-tutorial";
import type { CareerState } from "@/game/types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { tutorialMessages } from "@/i18n/tutorial-messages";
import "./career-tutorial.css";

export default function CareerTutorialDialog({
  open,
  onOpenChange,
  onReturnFocus,
  careerKey,
  career,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReturnFocus?: () => boolean;
  careerKey: string;
  career: CareerState;
}) {
  const { lang } = useT();
  const words = tutorialMessages(lang);
  /** Only some lessons have one. */
  const exercise = (id: string) => (words as Record<string, string>)[`try_${id}`];
  const [onlyPending, setOnlyPending] = useState(false);
  const [reviewed, setReviewed] = useState<Set<string>>(() => new Set());
  const storageKey = `jm.tutorial:${careerKey}`;
  useEffect(() => {
    try {
      // Legacy arrays contain local review marks, never verified career evidence.
      setReviewed(
        parseReviewedTutorialLessons(JSON.parse(localStorage.getItem(storageKey) ?? "[]")),
      );
    } catch {
      setReviewed(new Set());
    }
  }, [storageKey]);
  function save(next: Set<string>) {
    setReviewed(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      /* Session guidance still works. */
    }
  }
  const verified = verifiedCareerLessons(career);
  const progress = tutorialProgress(verified, reviewed);
  const completed = new Set([...verified, ...reviewed]);
  const chapters = TUTORIAL_CHAPTERS.map(({ id, ...chapter }, index) => {
    const lessons: readonly TutorialLesson[] = chapter.lessons;
    const pending = lessons.filter((lesson) => !completed.has(lesson.id));
    return {
      id,
      index,
      completed: lessons.length - pending.length,
      total: lessons.length,
      lessons: onlyPending ? pending : lessons,
    };
  }).filter(({ lessons }) => lessons.length > 0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="career-guide max-h-[85dvh] overscroll-contain sm:max-w-2xl"
        lang={featureMessageLanguage(lang)}
        dir="ltr"
        onCloseAutoFocus={(event) => {
          if (onReturnFocus?.()) event.preventDefault();
        }}
      >
        <DialogTitle className="flex items-center gap-2">
          <BookOpen size={20} aria-hidden />
          {words.heading}
        </DialogTitle>
        <DialogDescription>{words.intro}</DialogDescription>
        <p role="status" className="career-guide-progress text-sm">
          <strong>
            {fillMessage(words.count, { n: progress.completed, total: progress.total })}
          </strong>
          <span>
            {fillMessage(words.split, { done: progress.verified, marked: progress.reviewed })}
          </span>
        </p>
        <Progress
          aria-label={words.progress}
          valueText={fillMessage(words.count, { n: progress.completed, total: progress.total })}
          max={progress.total}
          value={progress.completed}
        />
        {progress.next ? (
          <div className="border-b border-border pb-4">
            <p className="mb-1 text-sm text-muted-foreground">{words.next}</p>
            <h3 className="mb-2 text-base font-semibold">{words[`title_${progress.next.id}`]}</h3>
            <p className="mb-3 text-sm text-muted-foreground">{words[`do_${progress.next.id}`]}</p>
            <Button
              asChild
              className="h-auto whitespace-normal text-start"
              onClick={() => onOpenChange(false)}
            >
              <Link to={progress.next.to}>
                {fillMessage(words.go, { title: words[`title_${progress.next.id}`] })}
              </Link>
            </Button>
          </div>
        ) : (
          <p className="text-sm text-primary">{words.all}</p>
        )}
        <label className="career-guide-filter">
          <input
            type="checkbox"
            checked={onlyPending}
            onChange={(event) => setOnlyPending(event.target.checked)}
          />
          {words.pending}
        </label>
        {chapters.length === 0 && onlyPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            {words.nothing}
          </p>
        ) : null}
        {chapters.map((chapter) => (
          <details
            key={chapter.id}
            open={chapter.lessons.some((lesson) => lesson.id === progress.next?.id)}
            className="career-guide-chapter"
          >
            <summary className="career-guide-chapter-heading">
              <span>
                {chapter.index + 1}. {words[`chapter_${chapter.id}`]}
              </span>
              <span className="career-guide-chapter-count">
                {chapter.completed}/{chapter.total}
              </span>
            </summary>
            <ul className="mt-2 space-y-4 pb-3">
              {chapter.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    {completed.has(lesson.id) ? (
                      <Check size={16} aria-hidden className="text-primary" />
                    ) : null}
                    {words[`title_${lesson.id}`]}
                  </h3>
                  {completed.has(lesson.id) && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {verified.has(lesson.id) ? words.proved : words.marked}
                    </p>
                  )}
                  <p className="mt-1 text-sm text-muted-foreground">{words[`do_${lesson.id}`]}</p>
                  {exercise(lesson.id) ? (
                    <p className="career-guide-exercise mt-2 text-sm">
                      <strong>{words.try}</strong> {exercise(lesson.id)}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      asChild
                      size="sm"
                      className="min-h-11"
                      variant="outline"
                      onClick={() => onOpenChange(false)}
                    >
                      <Link
                        to={lesson.to}
                        aria-label={fillMessage(words.openThis, {
                          title: words[`title_${lesson.id}`],
                        })}
                      >
                        {words.open}
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11"
                      disabled={verified.has(lesson.id)}
                      aria-pressed={reviewed.has(lesson.id)}
                      onClick={() => {
                        const next = new Set(reviewed);
                        if (next.has(lesson.id)) next.delete(lesson.id);
                        else next.add(lesson.id);
                        save(next);
                      }}
                    >
                      {verified.has(lesson.id)
                        ? words.proved
                        : reviewed.has(lesson.id)
                          ? words.unmark
                          : words.mark}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        ))}
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="ghost" size="sm" onClick={() => save(new Set())}>
            <RotateCcw size={16} aria-hidden />
            {words.clear}
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/perguntas-frequentes">{words.faq}</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
