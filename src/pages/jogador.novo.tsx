import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { lazy, Suspense, useMemo, useRef, useState } from "react";

import { AthleteAppearanceFields } from "@/components/game/athlete/AthleteAppearanceFields";
import { Chips, LeagueField } from "@/components/game/creation-parts";
import { RangeField } from "@/components/game/RangeField";
import { CreationSteps, StepHeading } from "@/components/game/CreationSteps";
import { Crest } from "@/components/game/Crest";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { LEAGUES } from "@/game/data/leagues";
import {
  athleteAppearanceFromLegacy,
  defaultAthleteAppearance,
  legacyAppearanceFromAthleteAppearance,
  type AthleteAppearanceV1,
} from "@/game/player-career/appearance";
import { createAthlete, rngFrom } from "@/game/player-career/engine";
import { nicknameFrom } from "@/game/player-career/nickname";
import type {
  Appearance,
  AthletePersonality,
  BodyBuild,
  CareerOrigin,
  PlayerCareerState,
  PlayerPosition,
} from "@/game/player-career/types";
import { useAthlete } from "@/hooks/useAthlete";
import { athleteCreationMessages } from "@/i18n/athlete-creation-messages";
import { athleteMessages } from "@/i18n/athlete-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { AthleteAway } from "@/features/sandbox/AthleteAway";
import { useSandboxSlot } from "@/hooks/useSandboxSlot";
import { useT } from "@/i18n/provider";
import { markCareerCreatedThisSession } from "@/lib/career-analytics-id";
import { leagueCountry } from "@/lib/league-options";
import "@/components/game/athlete.css";

const Route = getRouteApi("/jogador/novo");

const AthleteHero3D = lazy(() =>
  import("@/components/game/players/AthleteHero3D").then((module) => ({
    default: module.AthleteHero3D,
  })),
);

/** Stored in the save in Portuguese; the list shows them in the reader's language. */
const NATIONS = [
  "Brasil",
  "Argentina",
  "Portugal",
  "Uruguai",
  "Colômbia",
  "Espanha",
  "Inglaterra",
  "França",
  "Itália",
  "Alemanha",
  "Estados Unidos",
  "México",
];
const POSITIONS: PlayerPosition[] = ["GOL", "ZAG", "LAT", "VOL", "MEI", "PON", "ATA"];
const BUILDS: BodyBuild[] = ["leve", "atletico", "forte"];
const ORIGINS: CareerOrigin[] = ["base", "peneira", "varzea"];
const PERSONALITIES: AthletePersonality[] = ["profissional", "ambicioso", "leal", "temperamental"];
/** A squad needs at least this many clubs for a season to make sense. */
const MIN_CLUBS = 6;
const LAST_STEP = 2;

export function CreateAthletePage() {
  return useSandboxSlot() ? <AthleteAway /> : <NewAthlete />;
}

function NewAthlete() {
  const { slot } = Route.useSearch();
  const { lang } = useT();
  const text = athleteCreationMessages(lang);
  const { state: existing, commit } = useAthlete(slot);
  // The athlete created here fills the slot at once; the page is already leaving.
  const [created, setCreated] = useState(false);
  if (existing === null || created)
    return (
      <CreateAthlete
        onCreate={(state) => {
          setCreated(true);
          return commit(state);
        }}
      />
    );
  return (
    <main className="creation" lang={featureMessageLanguage(lang)} dir="ltr">
      <h1 className="sr-only">{text.title}</h1>
      <StatePanel
        state={
          existing === undefined
            ? { kind: "loading", label: text.checking }
            : {
                kind: "empty",
                title: text.taken,
                hint: fillMessage(text.takenHint, { name: existing.nickname, n: slot }),
                action: (
                  <Button asChild>
                    <Link to="/jogador">{text.back}</Link>
                  </Button>
                ),
              }
        }
      />
    </main>
  );
}

/** `onCreate` is false when this device could not store the athlete. */
function CreateAthlete({ onCreate }: { onCreate: (state: PlayerCareerState) => boolean }) {
  const { slot } = Route.useSearch();
  const slotId = slot as 1 | 2 | 3;
  const navigate = useNavigate();
  const { lang } = useT();
  const text = athleteCreationMessages(lang);
  const athlete = athleteMessages(lang);
  const sent = useRef(false);
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [nameMissing, setNameMissing] = useState(false);
  const [notStored, setNotStored] = useState(false);

  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [nation, setNation] = useState("Brasil");
  const [hometown, setHometown] = useState("");
  const [position, setPosition] = useState<PlayerPosition>("ATA");
  const [foot, setFoot] = useState<"direito" | "esquerdo">("direito");
  const [heightCm, setHeight] = useState(180);
  const [build, setBuild] = useState<BodyBuild>("atletico");
  const [personality, setPersonality] = useState<AthletePersonality>("profissional");
  const [origin, setOrigin] = useState<CareerOrigin>("base");
  const [leagueId, setLeagueId] = useState(LEAGUES[0]?.id ?? "");
  const [clubId, setClubId] = useState(LEAGUES[0]?.clubs[0]?.id ?? "");
  const [shirtText, setShirtText] = useState("9");
  const shirt = Math.max(1, Math.min(99, Math.trunc(Number(shirtText)) || 1));
  const [show3d, setShow3d] = useState(false);
  const [appearanceV1, setAppearanceV1] = useState<AthleteAppearanceV1>(() =>
    athleteAppearanceFromLegacy(
      { skin: 2, hair: 1, hairColor: 0, beard: 0, boots: 0 },
      defaultAthleteAppearance(`new-athlete-${slotId}`, "FW", "normal"),
    ),
  );
  const { skin, hair, hairColor, beard } = legacyAppearanceFromAthleteAppearance(appearanceV1);
  const look = useMemo<Appearance>(
    () => ({ skin, hair, hairColor, beard, boots: 0 }),
    [skin, hair, hairColor, beard],
  );
  const changeLook = (patch: Partial<Appearance>) =>
    setAppearanceV1((previous) =>
      athleteAppearanceFromLegacy(
        { ...legacyAppearanceFromAthleteAppearance(previous), ...patch },
        previous,
      ),
    );

  const league = LEAGUES.find((item) => item.id === leagueId) ?? LEAGUES[0];
  const clubPool = useMemo(() => {
    if (!league) return [];
    const sorted = [...league.clubs].sort((a, b) => a.strength - b.strength);
    if (origin === "peneira") {
      const random = rngFrom(`${name}|${leagueId}|peneira`);
      const weak = sorted.slice(0, Math.max(3, Math.ceil(sorted.length / 2)));
      const pick = new Set<number>();
      while (pick.size < Math.min(3, weak.length)) pick.add(Math.floor(random() * weak.length));
      return weak.filter((_, index) => pick.has(index));
    }
    if (origin === "varzea") return sorted.slice(0, Math.min(4, sorted.length));
    return league.clubs;
  }, [league, origin, name, leagueId]);
  const club = clubPool.find((item) => item.id === clubId) ?? clubPool[0];

  const preview = useMemo(
    () => ({
      seed: `preview-${name || "novo"}-${Object.values(look).join("-")}`,
      nickname: nickname.trim() || nicknameFrom(name) || "ATLETA",
      clubId: club?.id ?? "fla",
      position,
      shirtNumber: shirt,
      heightCm,
      weightKg: Math.round(
        (heightCm - 100) * (build === "forte" ? 0.98 : build === "leve" ? 0.82 : 0.9),
      ),
      build,
      appearance: look,
    }),
    [name, nickname, club?.id, position, shirt, heightCm, build, look],
  );

  function go(next: number) {
    // The name is the only thing nobody can choose for the player.
    if (next > 0 && name.trim().length < 2) {
      setNameMissing(true);
      setStep(0);
      return;
    }
    setNameMissing(false);
    setFurthest((current) => Math.max(current, next));
    setStep(next);
  }

  function submit() {
    if (!club) return;
    if (name.trim().length < 2) return go(LAST_STEP);
    // Pressed again while the panel loads: only the way there is tried again.
    if (sent.current) return void navigate({ to: "/jogador/painel", search: { slot } });
    const stored = onCreate(
      createAthlete({
        slot: slotId,
        name,
        nickname,
        nation,
        hometown,
        position,
        foot,
        heightCm,
        build,
        personality,
        origin,
        clubId: club.id,
        appearance: look,
        appearanceV1,
        shirtNumber: shirt,
      }),
    );
    setNotStored(!stored);
    if (!stored) return;
    sent.current = true;
    markCareerCreatedThisSession("player", `slot-${slotId}`);
    void navigate({ to: "/jogador/painel", search: { slot } });
  }

  const [title, hint] = (
    [
      [text.whoTitle, text.whoHint],
      [text.pathTitle, text.pathHint],
      [text.lookTitle, text.lookHint],
    ] as const
  )[step]!;

  return (
    <main className="creation" lang={featureMessageLanguage(lang)} dir="ltr">
      <Link to="/jogador" className="creation-link">
        <ArrowLeft size={16} aria-hidden="true" />
        {text.back}
      </Link>
      <div className="creation-head">
        <h1>{text.title}</h1>
        <p>{text.intro}</p>
      </div>
      <CreationSteps
        labels={[text.stepWho, text.stepPath, text.stepLook]}
        current={step}
        furthest={furthest}
        onSelect={go}
      />
      <div className="creation-layout">
        <section className="creation-editor">
          <StepHeading step={step} total={3} title={title} hint={hint} />
          <div className="creation-fields">
            {step === 0 ? (
              <>
                <div className="creation-pair">
                  <Field
                    label={text.name}
                    error={nameMissing && name.trim().length < 2 ? text.nameMissing : undefined}
                  >
                    <Input
                      value={name}
                      maxLength={40}
                      placeholder={text.namePlaceholder}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </Field>
                  <Field label={text.nickname}>
                    <Input
                      value={nickname}
                      maxLength={16}
                      placeholder={text.nicknamePlaceholder}
                      onChange={(event) => setNickname(event.target.value)}
                    />
                  </Field>
                  <Field label={text.nation}>
                    <NativeSelect
                      value={nation}
                      onChange={(event) => setNation(event.target.value)}
                    >
                      {NATIONS.map((country) => (
                        <option key={country} value={country}>
                          {leagueCountry({ country }, lang)}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field label={text.hometown}>
                    <Input
                      value={hometown}
                      maxLength={40}
                      onChange={(event) => setHometown(event.target.value)}
                    />
                  </Field>
                </div>
                <Chips
                  label={text.position}
                  value={position}
                  onChange={setPosition}
                  options={POSITIONS.map((id) => ({ id, label: athlete[`pos_${id}`] }))}
                />
                <Chips
                  label={text.foot}
                  value={foot}
                  onChange={setFoot}
                  options={(["direito", "esquerdo"] as const).map((id) => ({
                    id,
                    label: text[`foot_${id}`],
                  }))}
                />
                <Chips
                  label={text.build}
                  value={build}
                  onChange={setBuild}
                  options={BUILDS.map((id) => ({ id, label: text[`build_${id}`] }))}
                />
                <RangeField
                  label={text.height}
                  text={`${heightCm} cm`}
                  min={160}
                  max={200}
                  value={heightCm}
                  onChange={setHeight}
                />
              </>
            ) : null}
            {step === 1 ? (
              <>
                <Chips
                  label={text.personality}
                  value={personality}
                  onChange={setPersonality}
                  options={PERSONALITIES.map((id) => ({
                    id,
                    label: text[`per_${id}`],
                    hint: text[`per_${id}Hint`],
                  }))}
                />
                <Chips
                  label={text.origin}
                  value={origin}
                  onChange={setOrigin}
                  options={ORIGINS.map((id) => ({
                    id,
                    label: text[`origin_${id}`],
                    hint: text[`origin_${id}Hint`],
                  }))}
                />
                <LeagueField
                  label={text.league}
                  // Read here: leagues of the editor and the catalogue arrive later.
                  leagues={LEAGUES.filter((league) => league.clubs.length >= MIN_CLUBS)}
                  value={leagueId}
                  onValueChange={(id) => {
                    setLeagueId(id);
                    setClubId("");
                  }}
                />
                <Chips
                  label={text.club}
                  value={club?.id ?? null}
                  onChange={setClubId}
                  options={clubPool.map((item) => ({
                    id: item.id,
                    label: item.name,
                    icon: <Crest club={item} size={28} />,
                  }))}
                />
              </>
            ) : null}
            {step === LAST_STEP ? (
              <>
                {show3d ? (
                  <Suspense
                    fallback={
                      <div className="athlete-3d-preview grid place-items-center" role="status">
                        {athlete.loading3d}
                      </div>
                    }
                  >
                    <AthleteHero3D athlete={preview} className="athlete-3d-preview" />
                  </Suspense>
                ) : (
                  <Button
                    variant="outline"
                    className="justify-self-start"
                    onClick={() => setShow3d(true)}
                  >
                    {athlete.see3d}
                  </Button>
                )}
                <AthleteAppearanceFields look={look} text={text} onChange={changeLook} />
                <Field label={text.number} className="max-w-48">
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99}
                    value={shirtText}
                    onChange={(event) => setShirtText(event.target.value)}
                    onBlur={() => setShirtText(String(shirt))}
                  />
                </Field>
              </>
            ) : null}
          </div>
          <div className="creation-actions">
            {notStored ? (
              <p role="alert" className="creation-problem">
                {text.notStored}
              </p>
            ) : null}
            <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
              <ArrowLeft aria-hidden="true" />
              {text.previous}
            </Button>
            {step < LAST_STEP ? (
              <Button size="lg" className="creation-next" onClick={() => go(step + 1)}>
                {text.next}
                <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <Button size="lg" className="creation-next" disabled={!club} onClick={submit}>
                {text.start}
              </Button>
            )}
          </div>
        </section>

        <aside
          className="creation-file"
          aria-label={text.file}
          style={{ ["--file-colour" as string]: club?.primary }}
        >
          <div className="flex items-center gap-3">
            {club ? <Crest club={club} size={48} /> : null}
            <div className="min-w-0">
              <h2>{nickname.trim() || name.trim() || text.unnamed}</h2>
              <p>{fillMessage(athlete.shirt, { n: shirt })}</p>
            </div>
          </div>
          <dl className="creation-file-facts">
            {[
              [text.position, athlete[`pos_${position}`]],
              [text.nation, leagueCountry({ country: nation }, lang)],
              [text.height, `${heightCm} cm`],
              [text.foot, text[`foot_${foot}`]],
              [text.build, text[`build_${build}`]],
              [text.personality, text[`per_${personality}`]],
              [text.origin, text[`origin_${origin}`]],
              [text.club, club?.name ?? "—"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p>{fillMessage(text.slot, { n: slot })}</p>
        </aside>
      </div>
    </main>
  );
}
