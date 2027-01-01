import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { ClubCreationReview } from "@/components/game/club-creator/ClubCreationReview";
import { ClubStyleSteps } from "@/components/game/club-creator/ClubStyleSteps";
import { KitPreview } from "@/components/game/ClubKitPreview";
import { LeagueField } from "@/components/game/creation-parts";
import { RangeField } from "@/components/game/RangeField";
import { CreationSteps, StepHeading } from "@/components/game/CreationSteps";
import { Crest } from "@/components/game/Crest";
import { ManagerLookFields, ManagerProfileFields } from "@/components/game/ManagerFields";
import { ManagerPortrait } from "@/components/game/ManagerPortrait";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { clearClubStyle, setClubStyle } from "@/game/customStyle";
import {
  createManagerProfile,
  DEFAULT_MANAGER_ATTRIBUTES,
  DEFAULT_MANAGER_LOOK,
} from "@/game/manager-profile";
import type { ManagerAttributes, ManagerLook, ManagerPersonality } from "@/game/types";
import { preloadCareerOpening, useCareerStart } from "@/hooks/useCareerStart";
import { clubCreationMessages } from "@/i18n/club-creation-messages";
import { useSandboxSlot } from "@/hooks/useSandboxSlot";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { managerCreationMessages } from "@/i18n/manager-creation-messages";
import { useT } from "@/i18n/provider";
import { exportClubPortrait } from "@/lib/club-portrait-export";
import { containsProfanity } from "@/lib/moderation";
import { newCareerLeagues } from "@/lib/new-career-catalog";
import {
  clearMyClub,
  clubToBeReplaced,
  DEFAULT_MY_CLUB,
  exportClubPack,
  importClubPack,
  listClubDrafts,
  readMyClub,
  saveClubDraft,
  slugifyClubId,
  writeMyClub,
  type ClubDraft,
  type MyClub,
} from "@/lib/myClub";

const PARTS = [null, "crest", "kit", "home", null, null] as const;
const MANAGER_STEP = 4;
const LAST_STEP = 5;
const PREVIEW_ID = "club-preview";

const FIRST_YEAR = 1850;
const LAST_YEAR = DEFAULT_MY_CLUB.founded;

/** The year stays as it is typed; only a real one reaches the club. */
function YearInput({ value, onChange }: { value: number; onChange: (year: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const valid = (year: number) => Number.isInteger(year) && year >= FIRST_YEAR && year <= LAST_YEAR;
  return (
    <Input
      type="number"
      inputMode="numeric"
      min={FIRST_YEAR}
      max={LAST_YEAR}
      value={typed ?? value}
      onChange={(event) => {
        setTyped(event.target.value);
        if (valid(Number(event.target.value))) onChange(Number(event.target.value));
      }}
      onBlur={() => setTyped(null)}
    />
  );
}

const FreePlayBand = lazy(() => import("@/features/sandbox/FreePlayBand"));

export function NewClubPage() {
  const freePlay = useSandboxSlot();
  const navigate = useNavigate();
  const { lang } = useT();
  const text = clubCreationMessages(lang);
  const managerText = managerCreationMessages(lang);
  const opening = useCareerStart();
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [manager, setManager] = useState("");
  const [managerAge, setManagerAge] = useState(38);
  const [managerLook, setManagerLook] = useState<ManagerLook>({ ...DEFAULT_MANAGER_LOOK });
  const [managerPersonality, setManagerPersonality] = useState<ManagerPersonality>("motivador");
  const [managerReputation, setManagerReputation] = useState(3);
  const [managerAttrs, setManagerAttrs] = useState<ManagerAttributes>({
    ...DEFAULT_MANAGER_ATTRIBUTES,
  });
  const [club, setClub] = useState<MyClub>(() => ({ ...DEFAULT_MY_CLUB, id: "my-clube" }));
  const change = (patch: Partial<MyClub>) => setClub((current) => ({ ...current, ...patch }));

  const [draftKey, setDraftKey] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ClubDraft[]>([]);
  const [note, setNote] = useState("");
  const [existing, setExisting] = useState<MyClub | null>(null);
  const [removed, setRemoved] = useState(false);
  const removedNote = useRef<HTMLDivElement>(null);
  // The pressed button left with the notice; the answer takes the keyboard.
  useEffect(() => {
    if (removed) removedNote.current?.focus();
  }, [removed]);

  useEffect(() => {
    setDrafts(listClubDrafts());
    setExisting(readMyClub());
  }, []);

  const clubName = club.name.trim() || text.fallbackName;
  const managerName = manager.trim() || managerText.fallbackName;
  const managerLine = `${managerName} · ${managerText[managerPersonality]} · ${fillMessage(managerText.stars, { n: managerReputation })}`;
  const preview = useMemo(() => {
    // The crest is drawn from the style registered for its club, so the choices
    // are registered under an id that belongs to this preview only.
    setClubStyle(PREVIEW_ID, { crest: { ...club.crest, founded: club.founded } });
    return {
      id: PREVIEW_ID,
      name: clubName,
      short: club.short || clubName.slice(0, 2).toUpperCase(),
      league: club.leagueId,
      primary: club.primary,
      secondary: club.secondary,
      strength: club.strength,
    };
  }, [club, clubName]);
  useEffect(() => () => clearClubStyle(PREVIEW_ID), []);
  /** What a new career finds: the open one's own club and competitions stay behind. */
  const leagues = newCareerLeagues();
  /** The club that would lose its place in the chosen league. */
  const victim = clubToBeReplaced(club.leagueId, undefined, leagues);
  const blocked = [manager, club.name, club.short].some((value) => containsProfanity(value));

  function normalized(): MyClub {
    // Who leaves the league is decided again: a copy may go to another one.
    const { replaced: _, ...rest } = club;
    return {
      ...rest,
      id: slugifyClubId(club.name || "clube"),
      name: clubName,
      short: (club.short.trim() || clubName.slice(0, 3)).toUpperCase().slice(0, 4),
      crest: { ...club.crest, founded: club.founded },
      kit: { ...club.kit, base: club.primary, detail: club.secondary },
    };
  }

  function go(next: number) {
    if (next === LAST_STEP) preloadCareerOpening();
    setFurthest((current) => Math.max(current, next));
    setStep(next);
  }

  function saveDraft() {
    let draft: ClubDraft;
    try {
      draft = saveClubDraft(normalized(), draftKey ?? undefined);
    } catch {
      setNote(text.draftFailed);
      return;
    }
    setDraftKey(draft.key);
    setDrafts(listClubDrafts());
    setNote(fillMessage(text.draftSaved, { n: draft.version }));
  }

  /** A whole club arrives at once, so every step of it can be visited. */
  function openClub(next: MyClub, message: string) {
    setClub({ ...next });
    setFurthest((current) => Math.max(current, MANAGER_STEP));
    setStep(0);
    setNote(fillMessage(message, { club: next.name || text.noName }));
  }

  function exportPack() {
    const url = URL.createObjectURL(
      new Blob([exportClubPack(normalized())], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugifyClubId(club.name || "clube")}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importPack(file: File) {
    const parsed = importClubPack(await file.text());
    if (!parsed) return setNote(text.importFailed);
    // Another club: saving it must not write over the draft that was open.
    setDraftKey(null);
    openClub(parsed, text.imported);
  }

  async function finish() {
    if (blocked) return;
    const finalClub = normalized();
    const profile = createManagerProfile({
      name: managerName,
      country: finalClub.leagueId,
      age: managerAge,
      favClub: finalClub.id,
      look: managerLook,
      personality: managerPersonality,
      reputation: managerReputation,
      attrs: managerAttrs,
    });
    const started = await opening.start(({ initCareer, startWorldForNewCareer }) => {
      // The new club lives in the new career's own world; other saves keep theirs.
      startWorldForNewCareer(finalClub.id);
      const createdClub = writeMyClub(finalClub);
      const career = initCareer(finalClub.leagueId, finalClub.id, profile.name, profile);
      return { ...career, createdClub };
    });
    if (started) void navigate({ to: "/club" });
  }

  const [title, hint] = (
    [
      [text.clubTitle, text.clubHint],
      [text.crestTitle, text.crestHint],
      [text.kitTitle, text.kitHint],
      [text.homeTitle, text.homeHint],
      [text.managerTitle, text.managerHint],
      [text.reviewTitle, text.reviewHint],
    ] as const
  )[step]!;
  const part = PARTS[step];
  // The account did not confirm the career that is there: only it can answer.
  const unconfirmed =
    blocked || step < LAST_STEP
      ? null
      : opening.offline
        ? managerText.offline
        : opening.status === "error"
          ? managerText.unconfirmed
          : null;
  const problem = blocked
    ? text.blocked
    : step < LAST_STEP
      ? null
      : (unconfirmed ??
        (opening.failure === "replace"
          ? managerText.failedReplace
          : opening.failure === "create"
            ? managerText.failedCreate
            : opening.failure
              ? managerText.failedPrepare
              : null));

  return (
    <main className="creation" lang={featureMessageLanguage(lang)} dir="ltr">
      {freePlay ? (
        <Suspense fallback={null}>
          <FreePlayBand />
        </Suspense>
      ) : null}
      <Link to="/new" className="creation-link">
        <ArrowLeft size={16} aria-hidden="true" />
        {text.back}
      </Link>
      <div className="creation-head">
        <h1>{text.title}</h1>
        <p>{text.intro}</p>
      </div>

      {existing ? (
        <Alert className="mb-6 items-center">
          <Crest
            club={{
              id: existing.id,
              name: existing.name,
              short: existing.short,
              league: existing.leagueId,
              primary: existing.primary,
              secondary: existing.secondary,
              strength: existing.strength,
            }}
            size={36}
            detail="simple"
          />
          <AlertContent>
            <p>
              {existing.replaced
                ? fillMessage(text.existingReplaced, {
                    club: existing.name,
                    replaced: existing.replaced.name,
                  })
                : fillMessage(text.existing, { club: existing.name })}
            </p>
          </AlertContent>
          <Button
            variant="outline"
            onClick={() => {
              setDraftKey(null);
              openClub(existing, text.draftLoaded);
            }}
          >
            {text.editCopy}
          </Button>
          <AskFirst
            label={text.remove}
            question={fillMessage(text.removeAsk, { club: existing.name })}
            yes={text.removeYes}
            no={text.removeNo}
            onYes={() => {
              clearMyClub();
              setExisting(null);
              setRemoved(true);
            }}
          />
        </Alert>
      ) : removed ? (
        <Alert ref={removedNote} tabIndex={-1} variant="success" className="mb-6">
          <AlertContent>{text.removed}</AlertContent>
        </Alert>
      ) : null}

      <CreationSteps
        labels={[
          text.stepClub,
          text.stepCrest,
          text.stepKit,
          text.stepHome,
          text.stepManager,
          text.stepReview,
        ]}
        current={step}
        furthest={furthest}
        disabled={opening.starting}
        onSelect={setStep}
      />
      <div className="creation-layout">
        <section className="creation-editor" aria-busy={opening.starting}>
          <StepHeading step={step} total={6} title={title} hint={hint} />
          <fieldset className="creation-fields" disabled={opening.starting}>
            {step === 0 ? (
              <>
                <Field label={text.name}>
                  <Input
                    value={club.name}
                    maxLength={40}
                    placeholder={text.namePlaceholder}
                    onChange={(event) => change({ name: event.target.value })}
                  />
                </Field>
                <div className="creation-pair">
                  <Field label={text.short} hint={text.shortHint}>
                    <Input
                      value={club.short}
                      maxLength={4}
                      placeholder="ATL"
                      onChange={(event) => change({ short: event.target.value.toUpperCase() })}
                    />
                  </Field>
                  <Field label={text.founded}>
                    <YearInput value={club.founded} onChange={(founded) => change({ founded })} />
                  </Field>
                  <Field label={text.city}>
                    <Input
                      value={club.city}
                      placeholder={text.cityPlaceholder}
                      onChange={(event) => change({ city: event.target.value })}
                    />
                  </Field>
                  <Field label={text.country}>
                    <Input
                      value={club.country}
                      onChange={(event) => change({ country: event.target.value })}
                    />
                  </Field>
                </div>
                <LeagueField
                  label={text.league}
                  {...(victim ? { hint: fillMessage(text.victim, { club: victim.name }) } : {})}
                  leagues={leagues}
                  value={club.leagueId}
                  onValueChange={(leagueId) => change({ leagueId })}
                />
                <RangeField
                  label={text.strength}
                  text={String(club.strength)}
                  min={58}
                  max={84}
                  value={club.strength}
                  onChange={(strength) => change({ strength })}
                />
              </>
            ) : null}
            {part ? <ClubStyleSteps part={part} club={club} text={text} onChange={change} /> : null}
            {step === MANAGER_STEP ? (
              <>
                <Field label={text.managerName}>
                  <Input
                    value={manager}
                    maxLength={48}
                    autoComplete="nickname"
                    placeholder={managerText.namePlaceholder}
                    onChange={(event) => setManager(event.target.value)}
                  />
                </Field>
                <RangeField
                  label={managerText.age}
                  text={fillMessage(managerText.years, { n: managerAge })}
                  min={20}
                  max={75}
                  value={managerAge}
                  onChange={setManagerAge}
                />
                <ManagerLookFields
                  text={managerText}
                  look={managerLook}
                  onChange={setManagerLook}
                />
                <ManagerProfileFields
                  text={managerText}
                  personality={managerPersonality}
                  onPersonality={setManagerPersonality}
                  reputation={managerReputation}
                  onReputation={setManagerReputation}
                  attrs={managerAttrs}
                  onAttrs={setManagerAttrs}
                  budget={false}
                />
              </>
            ) : null}
            {step === LAST_STEP ? (
              <ClubCreationReview
                club={{ ...club, name: clubName }}
                manager={managerLine}
                text={text}
                onEdit={setStep}
              />
            ) : null}
          </fieldset>
          <div className="creation-actions">
            {step === LAST_STEP && opening.hasCareer ? (
              <label className="creation-check">
                <input
                  type="checkbox"
                  checked={opening.replace}
                  disabled={opening.starting}
                  onChange={(event) => opening.setReplace(event.target.checked)}
                />
                {managerText.replace}
              </label>
            ) : null}
            {problem ? (
              <p role="alert" className="creation-problem">
                {problem}{" "}
                {unconfirmed ? (
                  <Button variant="link" onClick={() => void opening.retry()}>
                    {managerText.retry}
                  </Button>
                ) : null}
              </p>
            ) : null}
            <Button
              variant="ghost"
              disabled={step === 0 || opening.starting}
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft aria-hidden="true" />
              {managerText.back}
            </Button>
            {step < LAST_STEP ? (
              <Button
                size="lg"
                className="creation-next"
                disabled={!club.name.trim() || blocked}
                onClick={() => go(step + 1)}
              >
                {managerText.next}
                <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <Button
                size="lg"
                className="creation-next"
                disabled={!opening.starting && (blocked || !opening.allowed)}
                loading={opening.starting}
                onClick={() => void finish()}
              >
                {opening.starting ? managerText.preparing : text.found}
              </Button>
            )}
          </div>
        </section>

        <aside
          className="creation-file"
          aria-label={text.file}
          style={{ ["--file-colour" as string]: club.primary }}
        >
          <div className="flex items-center justify-between gap-4">
            <Crest club={preview} size={88} detail="full" />
            <KitPreview
              club={{ ...club, kit: { ...club.kit, base: club.primary, detail: club.secondary } }}
              label={text.kitPreview}
            />
          </div>
          <div>
            <h2>{clubName}</h2>
            <p>{[club.city, club.country].filter(Boolean).join(" · ")}</p>
            <p>{fillMessage(text.since, { n: club.founded })}</p>
          </div>
          <dl className="creation-file-facts">
            <div>
              <dt>{text.stadium}</dt>
              <dd>
                {club.stadium.name}
                <br />
                {fillMessage(text.seats, {
                  n: club.stadium.capacity.toLocaleString(featureMessageLanguage(lang)),
                })}
              </dd>
            </div>
            <div>
              <dt>{text.strengthShort}</dt>
              <dd>{club.strength}</dd>
            </div>
            <div>
              <dt>
                {text.manager}
                <br />
                <span className="text-foreground">{managerName}</span>
              </dt>
              <dd>
                <ManagerPortrait look={managerLook} size={48} accent={club.primary} />
              </dd>
            </div>
          </dl>

          <section className="grid gap-2" aria-label={text.tools}>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="flex-auto" onClick={saveDraft}>
                {text.saveDraft}
              </Button>
              <label
                className={buttonVariants({
                  variant: "outline",
                  className: "flex-auto focus-within:outline-2 focus-within:outline-ring",
                })}
              >
                {text.importPack}
                <input
                  type="file"
                  accept="application/json"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void importPack(file);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
              <Button variant="ghost" className="flex-auto" onClick={exportPack}>
                {text.exportPack}
              </Button>
              <Button
                variant="ghost"
                className="flex-auto"
                onClick={() => exportClubPortrait(normalized())}
              >
                {text.portrait}
              </Button>
            </div>
            <p role="status">{note}</p>
            {drafts.length > 0 ? (
              <>
                <h3 className="font-sans text-sm font-semibold">{text.drafts}</h3>
                <ul className="grid gap-1">
                  {drafts.map((draft) => (
                    <li key={draft.key}>
                      <Button
                        variant="ghost"
                        className="w-full justify-between"
                        onClick={() => {
                          setDraftKey(draft.key);
                          openClub(draft.club, text.draftLoaded);
                        }}
                      >
                        <span className="truncate">{draft.club.name || text.noName}</span>
                        <span className="text-muted-foreground">
                          {fillMessage(text.version, { n: draft.version })}
                        </span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        </aside>
      </div>
    </main>
  );
}
