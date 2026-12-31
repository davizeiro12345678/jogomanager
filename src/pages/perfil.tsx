import { Link } from "@tanstack/react-router";
import { Download, Upload } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from "react";

import { ClubHonoursPanel } from "@/components/game/ClubHeritagePanel";
import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { ManagerPortrait } from "@/components/game/ManagerPortrait";
import { EmptyState, SectionCard, SkeletonRows } from "@/components/game/screen-kit";
import { GuestCloudPrompt } from "@/components/GuestCloudPrompt";
import { PasskeySettings } from "@/components/PasskeySettings";
import { AccountNotice } from "@/components/security/AccountNotice";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { ErrorPanel } from "@/components/ui/content-state";
import { HudBar } from "@/components/ui/hud";
import { ActivityRanking } from "@/features/activity/ActivityRanking";
import { AdMetricsPanel } from "@/features/ads/AdMetricsPanel";
import { SidebarAd } from "@/features/ads/AdZones";
import { ACHIEVEMENTS, careerMilestones } from "@/game/achievements";
import { exportCareerFile, importCareerFile } from "@/game/contracts/career-transfer";
import { isStaleSave } from "@/lib/career-progress";
import { isSandboxSlot } from "@/lib/career-slot";
import { openCreatedClub } from "@/lib/created-club";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import { DEFAULT_MANAGER_LOOK } from "@/game/manager-profile";
import type { CareerState, ManagerSpell } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { achievementsMessages, type AchievementsText } from "@/i18n/achievements-messages";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { profileMessages, type ProfileText } from "@/i18n/profile-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

const BringGuestCareer = lazy(() =>
  import("@/components/game/BringGuestCareer").then((m) => ({ default: m.BringGuestCareer })),
);
const AuthenticatorSettings = lazy(() =>
  import("@/components/security/AuthenticatorSettings").then((m) => ({
    default: m.AuthenticatorSettings,
  })),
);
const PhoneMFASettings = lazy(() =>
  import("@/components/security/PhoneMFASettings").then((m) => ({ default: m.PhoneMFASettings })),
);
const VerifiedPhoneSettings = lazy(() =>
  import("@/components/security/VerifiedPhoneSettings").then((m) => ({
    default: m.VerifiedPhoneSettings,
  })),
);

/** The saved career keeps these notes in Portuguese; only what is shown changes. */
const SPELL_NOTES: Record<string, keyof ProfileText> = {
  Contratado: "hired",
  "Saiu do clube": "left",
  "Pediu demissão": "resigned",
  Demitido: "sacked",
};

const GRID = "grid items-start gap-4 md:grid-cols-2 [&>*]:mt-0";
const LIST = "divide-y divide-border";
/** How many matches a career keeps (career-round.ts); older ones are dropped. */
const LOG_LIMIT = 400;

/** Of the account, not of the career: they are here with or without one. */
function AccountSecurity() {
  return (
    <>
      <PasskeySettings />
      <Suspense fallback={null}>
        <AuthenticatorSettings />
        {import.meta.env.VITE_PHONE_AUTH_ENABLED === "true" && <VerifiedPhoneSettings />}
        {import.meta.env.VITE_PHONE_MFA_ENABLED === "true" && <PhoneMFASettings />}
      </Suspense>
    </>
  );
}

export function Perfil() {
  const { lang } = useT();
  const text = profileMessages(lang);
  const copy = careerScreenMessages(lang);
  const feats = achievementsMessages(lang);
  const {
    career: ready,
    settling,
    update,
    create,
    signedIn,
    isLoading,
    status,
    retry,
  } = useCareer();
  // Opening a copy saves it: the page stays in place until that save lands.
  const career = ready ?? settling;
  const importRef = useRef<HTMLInputElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  /** A copy already read, waiting for the player to say that it may take this career's place. */
  const [copyFile, setCopyFile] = useState<CareerState | null>(null);
  const copyAsk = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (copyFile) copyAsk.current?.focus();
  }, [copyFile]);
  const [transfer, setTransfer] = useState<keyof ProfileText | "">("");
  // Once here, the settings stay while the career is read again: coming back
  // from the authenticator app must find the code that app just scanned.
  const [answered, setAnswered] = useState(false);
  if (!isLoading && !answered) setAnswered(true);

  if (!career)
    return (
      <main
        className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-2 px-4 py-8"
        lang={featureMessageLanguage(lang)}
        dir="ltr"
      >
        <h1 className="sr-only">{text.title}</h1>
        {isLoading ? (
          <SkeletonRows label={copy.loadingCareer} />
        ) : (
          <>
            {status === "error" || status === "offline" ? (
              <ErrorPanel
                title={text.unread}
                hint={text.unreadHint}
                retryLabel={text.retry}
                onRetry={() => void retry()}
              />
            ) : (
              <EmptyState
                title={text.empty}
                hint={text.emptyHint}
                action={
                  <Link to="/new" className={buttonVariants()}>
                    {copy.createCareer}
                  </Link>
                }
              />
            )}
            {signedIn && status === "empty" && !isSandboxSlot() ? (
              <Suspense fallback={null}>
                <BringGuestCareer create={create} retry={retry} />
              </Suspense>
            ) : null}
            <Link to="/" className={buttonVariants({ variant: "ghost" })}>
              {copy.backToGame}
            </Link>
          </>
        )}
        {signedIn && answered ? <AccountSecurity /> : null}
      </main>
    );

  const club = CLUBS[career.clubId];
  const manager = career.manager;
  const log = career.matchLog ?? [];
  const wins = log.filter((match) => match.gf > match.ga).length;
  const draws = log.filter((match) => match.gf === match.ga).length;
  const goals = (side: "gf" | "ga") => log.reduce((sum, match) => sum + match[side], 0);
  const unlocked = career.achievements ?? [];
  const spells: ManagerSpell[] = career.managerHistory?.length
    ? career.managerHistory
    : [{ clubId: career.clubId, from: career.season, to: null, note: "" }];

  const exportCopy = () => {
    const blob = new Blob([exportCareerFile(career)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `carreira-${career.managerName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pfm3d.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setTransfer("ok_exported");
  };
  const importCopy = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setCopyFile(null);
    try {
      const read = importCareerFile(await file.text());
      // The account keeps whichever went further, so an older copy would only seem to open.
      // Free play never goes there, and this copy is the only one it has.
      if (signedIn && !isSandboxSlot() && isStaleSave(career, read)) setTransfer("importOld");
      else {
        setTransfer("");
        setCopyFile(read);
      }
    } catch {
      setTransfer("err_import");
    } finally {
      input.value = "";
    }
  };
  /** The question leaves with its buttons, so the one that asked takes the focus. */
  const closeCopy = () => {
    setCopyFile(null);
    importButton.current?.focus();
  };
  const openCopy = async (copyRead: CareerState) => {
    closeCopy();
    let goBack: (() => void) | undefined;
    try {
      goBack = (await import("@/lib/world")).rememberWorld();
      // A club founded on another device has to exist here before any page draws it.
      const imported = await openCreatedClub(copyRead);
      const accepted = update(imported);
      // This career stays open, so its own club has to come back.
      if (!accepted) goBack();
      setTransfer(accepted ? "ok_imported" : "importBusy");
    } catch {
      goBack?.();
      setTransfer("err_import");
    }
  };

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <GuestCloudPrompt next="/perfil" compact />
        <header className="file-head mt-6 flex flex-wrap items-center gap-4">
          <ManagerPortrait look={manager?.look ?? DEFAULT_MANAGER_LOOK} size={96} />
          <div className="min-w-0 flex-1 basis-48">
            <h1>{career.managerName}</h1>
            <p>
              {fillMessage(text.where, {
                club: club?.name ?? text.noClub,
                season: career.season,
                round: career.round,
              })}
            </p>
            {manager ? (
              <p>{fillMessage(text.about, { age: manager.age, reputation: manager.reputation })}</p>
            ) : null}
          </div>
          {/* On a phone the crest is already in the bar above. */}
          {club ? (
            <div className="max-sm:hidden">
              <Crest club={club} size={64} />
            </div>
          ) : null}
        </header>

        {log.length >= LOG_LIMIT ? (
          <p className="file-note mb-3">{fillMessage(text.lastGames, { n: LOG_LIMIT })}</p>
        ) : null}
        <div className="file-ledger">
          <LedgerEntry label={text.games} value={log.length} />
          <LedgerEntry label={text.wins} value={wins} />
          <LedgerEntry label={text.draws} value={draws} />
          <LedgerEntry label={text.losses} value={log.length - wins - draws} />
          <LedgerEntry
            label={text.winRate}
            value={`${log.length ? Math.round((wins / log.length) * 100) : 0}%`}
          />
          <LedgerEntry label={text.goalsFor} value={goals("gf")} />
          <LedgerEntry label={text.goalsAgainst} value={goals("ga")} />
          <LedgerEntry label={text.trophies} value={career.trophies.length} />
        </div>

        <div className="file-stack">
          <div className={GRID}>
            <SectionCard title={text.progress}>
              <ul className="grid gap-3">
                {careerMilestones(career)
                  .slice(0, 4)
                  .map(({ id, value, target }) => (
                    <li key={id}>
                      <HudBar
                        label={fillMessage(text.progressRow, {
                          label: feats[`m_${id}` as keyof AchievementsText],
                          value,
                          target,
                        })}
                        value={(value / Math.max(1, target)) * 100}
                      />
                    </li>
                  ))}
              </ul>
            </SectionCard>

            <SectionCard title={text.board}>
              <div className="grid gap-3">
                <HudBar label={text.approval} value={career.approval} />
                <HudBar label={text.fans} value={career.fanApproval} />
                <HudBar
                  label={text.pressure}
                  value={career.pressure}
                  tone={career.pressure > 60 ? "bad" : career.pressure > 35 ? "warn" : "good"}
                />
                <p className="text-sm text-muted-foreground">
                  {fillMessage(text.budget, {
                    money: formatMoney(career.finances.budget, 1, lang),
                  })}
                </p>
              </div>
            </SectionCard>

            <SectionCard title={text.clubs}>
              <ul className={LIST}>
                {spells.map((spell, index) => {
                  const managed = CLUBS[spell.clubId];
                  const note = SPELL_NOTES[spell.note];
                  return (
                    <li
                      key={`${spell.clubId}-${spell.from}-${index}`}
                      className="flex items-center gap-3 py-3"
                    >
                      {managed ? <Crest club={managed} size={32} /> : null}
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="font-semibold">{managed?.name ?? spell.clubId}</p>
                        <p className="text-muted-foreground">
                          {fillMessage(spell.to ? text.period : text.since, {
                            from: spell.from,
                            to: spell.to ?? "",
                          })}
                        </p>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {note ? text[note] : spell.note}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>

            <SectionCard
              title={text.achievements}
              action={
                <Link to="/conquistas" className={buttonVariants({ variant: "link" })}>
                  {fillMessage(text.achievementCount, {
                    n: unlocked.length,
                    total: ACHIEVEMENTS.length,
                  })}
                </Link>
              }
              state={
                unlocked.length
                  ? undefined
                  : { kind: "empty", title: text.noAchievements, hint: text.noAchievementsHint }
              }
            >
              <ul className={LIST}>
                {unlocked
                  .slice(-5)
                  .filter((id) => `a_${id}` in feats)
                  .map((id) => (
                    <li key={id} className="py-3 text-sm">
                      <p className="font-semibold">{feats[`a_${id}` as keyof AchievementsText]}</p>
                      <p className="text-muted-foreground">
                        {feats[`a_${id}_how` as keyof AchievementsText]}
                      </p>
                    </li>
                  ))}
              </ul>
            </SectionCard>

            <SectionCard
              title={text.trophies}
              state={
                career.trophies.length
                  ? undefined
                  : { kind: "empty", title: text.noTrophies, hint: text.noTrophiesHint }
              }
            >
              <ul className={LIST}>
                {career.trophies.map((trophy, index) => (
                  <li key={`${trophy.name}-${index}`} className="py-3 text-sm">
                    {fillMessage(text.trophyRow, { name: trophy.name, season: trophy.season })}
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard title={text.copy}>
              <div className="grid gap-4">
                <p className="text-sm text-muted-foreground">{text.copyHint}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={exportCopy}>
                    <Download aria-hidden="true" /> {text.export}
                  </Button>
                  <Button
                    ref={importButton}
                    type="button"
                    variant="outline"
                    onClick={() => importRef.current?.click()}
                  >
                    <Upload aria-hidden="true" /> {text.import}
                  </Button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    aria-label={copy.chooseCareerFile}
                    hidden
                    onChange={importCopy}
                  />
                </div>
                {copyFile ? (
                  <div
                    ref={copyAsk}
                    tabIndex={-1}
                    role="group"
                    aria-labelledby="copy-question"
                    className="grid gap-2 rounded-lg border border-border p-4"
                  >
                    <p id="copy-question" className="text-sm font-semibold">
                      {text.importAsk}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {fillMessage(text.importWhat, {
                        name: copyFile.managerName,
                        club:
                          // A founded club stays in the save after its coach takes another job.
                          (copyFile.createdClub?.id === copyFile.clubId
                            ? copyFile.createdClub.name
                            : CLUBS[copyFile.clubId]?.name) ?? text.noClub,
                        season: copyFile.season,
                        round: copyFile.round,
                      })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => void openCopy(copyFile)}
                      >
                        {text.importYes}
                      </Button>
                      <Button type="button" variant="outline" onClick={closeCopy}>
                        {text.importNo}
                      </Button>
                    </div>
                  </div>
                ) : null}
                <AccountNotice text={text} name={transfer} />
                <p className="text-sm text-muted-foreground">{text.settings}</p>
                <div className="flex flex-wrap gap-2">
                  {career.sacked ? null : (
                    <Link to="/pre-jogo" className={buttonVariants({ variant: "ghost" })}>
                      {text.openMatch}
                    </Link>
                  )}
                  <Link to="/visual" className={buttonVariants({ variant: "ghost" })}>
                    {text.visual}
                  </Link>
                </div>
              </div>
            </SectionCard>
          </div>

          {signedIn ? (
            <div className={GRID}>
              <AccountSecurity />
            </div>
          ) : null}

          <div className={GRID}>
            <ClubHonoursPanel clubId={career.clubId} className="md:col-span-2" />
            {career.sandbox ? null : <ActivityRanking career={career} signedIn={signedIn} />}
            <SidebarAd context="profile" />
            <AdMetricsPanel />
          </div>
        </div>
      </div>
    </GameShell>
  );
}
