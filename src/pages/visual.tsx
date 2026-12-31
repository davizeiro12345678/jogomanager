/**
 * /visual: how the 3D looks and how much it asks of the device. Everything is
 * kept on the device and never changes a result.
 */
import { ChevronDown, CircleCheck, RotateCcw } from "lucide-react";
import { lazy, type ReactNode, Suspense, useEffect, useId, useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { CeremonyOptions } from "@/components/game/CeremonyOptions";
import { Chips } from "@/components/game/creation-parts";
import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { GraphicsPresets } from "@/components/game/GraphicsPresets";
import { RangeField } from "@/components/game/RangeField";
import { setWebgpuEnabled, webgpuEnabled } from "@/components/game/renderer";
import { SkeletonRows } from "@/components/game/screen-kit";
import type { MowPattern } from "@/components/game/stadium/textures/grass";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { MOW_PREVIEW } from "@/features/visual/mow-preview";
import { CLUBS } from "@/game/data/leagues";
import { leagueClubIds } from "@/game/league-clubs";
import {
  activeGraphicsPreset,
  graphicsPresetPatch,
  untouchedGraphics,
} from "@/game/graphics-presets";
import {
  resetVisual,
  setClubVisual,
  setVisual,
  useVisual,
  type VisualSettings,
} from "@/game/visual-settings";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { graphicsPresetMessages } from "@/i18n/graphics-preset-messages";
import { useT } from "@/i18n/provider";
import { visualSectionsMessages } from "@/i18n/visual-sections-messages";
import { visualSettingsMessages, type VisualSettingsText } from "@/i18n/visual-settings-messages";
import "@/components/game/career-file.css";

const PlayerStudio = lazy(() => import("@/components/game/players/PlayerStudio"));
const CinematicStudio = lazy(() => import("@/components/game/cinematic/CinematicStudio"));

const MOW_PATTERNS = Object.keys(MOW_PREVIEW) as MowPattern[];
/** Smallest and largest value of each slider; 1 is the game as it was drawn. */
const SLIDERS = {
  grassDensity: [0, 1.5],
  crowdDensity: [0.2, 1.5],
  resolutionScale: [0.6, 1.2],
  particles: [0, 1.5],
  postIntensity: [0.2, 1.4],
  grassWear: [0, 1],
} as const;
const STEP = 0.05;

/** A block that starts closed. `onDemand` builds what is inside only while it is open. */
function Fold({
  title,
  hint,
  onDemand = false,
  children,
}: {
  title: string;
  hint: string;
  onDemand?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className="file-more" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <span className="min-w-0 flex-1">
          <strong>{title}</strong>
          <small>{hint}</small>
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {onDemand && !open ? null : children}
    </details>
  );
}

/** The studios are taller than the screen: a full screen of wait keeps what
 * comes below from jumping when they arrive. */
function Studio({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh">
          <SkeletonRows rows={5} label={label} />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div>
      <label className="creation-check">
        <input
          type="checkbox"
          aria-describedby={id}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      <p id={id} className="creation-note">
        {hint}
      </p>
    </div>
  );
}

export function VisualPage() {
  const { lang } = useT();
  const text = visualSettingsMessages(lang);
  const blocks = visualSectionsMessages(lang);
  const presets = graphicsPresetMessages(lang);
  const { career: ready, settling } = useCareer();
  const career = ready ?? settling;
  const v = useVisual();
  const preset = activeGraphicsPreset(v);
  const [gpu, setGpu] = useState(false);
  useEffect(() => setGpu(webgpuEnabled()), []);
  const [wasReset, setWasReset] = useState(false);

  const studioClub = career?.clubId ?? "fla";
  // The division as it is in this career, after who went up and down.
  const clubs = career ? leagueClubIds(career).flatMap((id) => CLUBS[id] ?? []) : [];
  const percent = new Intl.NumberFormat(featureMessageLanguage(lang), {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const auto = { id: "auto" as const, label: text.auto };
  /** The choices of one family, named by the texts that start with its prefix. */
  const named = <const T extends string>(prefix: string, ids: readonly T[]) =>
    ids.map((id) => ({ id, label: text[`${prefix}_${id}` as keyof VisualSettingsText] }));

  function change(patch: Partial<VisualSettings>) {
    setVisual(patch);
    setWasReset(false);
  }
  function changeFrames(target: string) {
    if (target === "120") change(graphicsPresetPatch("performance120"));
    // Holding 60 is the governor's work, so it has to be on.
    else if (target === "60") change({ frameTarget: 60, adaptive: true });
    else change({ frameTarget: "auto" });
  }
  const slider = (key: keyof typeof SLIDERS, hint: string) => (
    <RangeField
      key={key}
      label={text[key]}
      description={hint}
      text={percent.format(v[key])}
      min={SLIDERS[key][0]}
      max={SLIDERS[key][1]}
      step={STEP}
      value={v[key]}
      onChange={(value) =>
        change({
          [key]: value,
          ...(key === "resolutionScale" ? { frameTarget: "auto" as const } : {}),
        })
      }
    />
  );
  const tint = percent.format(Math.abs(v.grassTint));

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{text.title}</h1>
          <p>
            {preset
              ? fillMessage(blocks.now, { name: presets[preset] })
              : untouchedGraphics(v)
                ? blocks.nowAuto
                : blocks.nowCustom}
          </p>
        </header>

        <GraphicsPresets />
        <CeremonyOptions />

        <Fold title={blocks.fine} hint={blocks.fineHint}>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Chips
              label={text.level}
              value={v.quality}
              onChange={(quality) => change({ quality, frameTarget: "auto" })}
              options={[auto, ...named("quality", ["baixa", "media", "alta", "cinema"])]}
            />
            <Chips
              label={text.frames}
              value={String(v.frameTarget)}
              onChange={changeFrames}
              options={[
                { id: "auto", label: text.auto },
                { id: "60", label: text.frames60 },
                { id: "120", label: text.frames120 },
              ]}
            />
            <Chips
              label={text.textures}
              value={v.textureDetail}
              onChange={(textureDetail) => change({ textureDetail })}
              options={named("quality", ["baixa", "media", "alta"])}
            />
            <Chips
              label={text.players}
              value={v.playerDetail}
              onChange={(playerDetail) => change({ playerDetail })}
              options={named("players", ["simples", "padrao", "detalhado"])}
            />
            <Chips
              label={text.shadows}
              value={v.shadows}
              onChange={(shadows) => change({ shadows })}
              options={[auto, ...named("shadows", ["ligadas", "desligadas"])]}
            />
            {slider("grassDensity", text.grassDensityHint)}
            {slider("crowdDensity", text.crowdDensityHint)}
            {slider(
              "resolutionScale",
              v.frameTarget === 120 ? text.resolutionScale120 : text.resolutionScaleHint,
            )}
            {slider("particles", text.particlesHint)}
            <Toggle
              label={text.postFx}
              hint={text.postFxHint}
              checked={v.postFx}
              onChange={(postFx) => change({ postFx })}
            />
            {v.postFx ? slider("postIntensity", text.postIntensityHint) : null}
            <Toggle
              label={text.adaptive}
              hint={text.adaptiveHint}
              checked={v.adaptive}
              onChange={(adaptive) => change({ adaptive, frameTarget: "auto" })}
            />
            <Toggle
              label={text.showFps}
              hint={text.showFpsHint}
              checked={v.showFps}
              onChange={(showFps) => change({ showFps })}
            />
            <Toggle
              label={text.gpu}
              hint={text.gpuHint}
              checked={gpu}
              onChange={(on) => {
                setWebgpuEnabled(on);
                setGpu(on);
              }}
            />
          </div>
        </Fold>

        <Fold title={blocks.world} hint={blocks.worldHint}>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Chips
              label={text.weather}
              value={v.weather}
              onChange={(weather) => change({ weather })}
              options={[auto, ...named("weather", ["seco", "molhado", "chuva", "neve"])]}
            />
            <Chips
              label={text.time}
              value={v.time}
              onChange={(time) => change({ time })}
              options={[auto, ...named("time", ["dia", "entardecer", "noite"])]}
            />
            <RangeField
              label={text.wind}
              description={v.wind === "auto" ? text.windAuto : text.windFixed}
              text={v.wind === "auto" ? text.auto : percent.format(v.wind)}
              min={0}
              max={1}
              step={STEP}
              value={v.wind === "auto" ? 0.5 : v.wind}
              onChange={(wind) => change({ wind })}
            />
            {v.wind === "auto" ? null : (
              <Button
                variant="outline"
                className="justify-self-start"
                onClick={() => change({ wind: "auto" })}
              >
                {text.windReset}
              </Button>
            )}
            <Chips
              label={text.mow}
              value={v.mow}
              onChange={(mow) => change({ mow })}
              options={[auto, ...named("mow", MOW_PATTERNS)]}
            />
            <div
              aria-hidden="true"
              className="h-16 rounded-lg border border-border"
              style={{ backgroundImage: MOW_PREVIEW[v.mow === "auto" ? "stripes" : v.mow] }}
            />
            <RangeField
              label={text.grassTint}
              text={
                v.grassTint === 0
                  ? text.tintNone
                  : fillMessage(v.grassTint < 0 ? text.tintLighter : text.tintDarker, {
                      n: tint,
                    })
              }
              min={-1}
              max={1}
              step={STEP}
              value={v.grassTint}
              onChange={(grassTint) => change({ grassTint })}
            />
            {slider("grassWear", text.grassWearHint)}
            <Field label={text.sponsors} hint={text.sponsorsHint}>
              <Input
                key={v.sponsors.join(",")}
                defaultValue={v.sponsors.join(", ")}
                placeholder="nike.com, spotify.com"
                onBlur={(event) => {
                  const sponsors = event.target.value
                    .split(",")
                    .map((site) => site.trim())
                    .filter(Boolean)
                    .slice(0, 8);
                  if (sponsors.join() !== v.sponsors.join()) change({ sponsors });
                }}
              />
            </Field>
          </div>
        </Fold>

        {clubs.length ? (
          <Fold title={blocks.byClub} hint={blocks.byClubHint} onDemand>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {clubs.map((club) => (
                <li key={club.id} className="flex items-end gap-3">
                  <Crest club={club} size={44} detail="simple" />
                  <Field label={club.name} className="flex-1">
                    <NativeSelect
                      value={v.byClub[club.id]?.mow ?? ""}
                      onChange={(event) => {
                        const mow = event.target.value as MowPattern | "";
                        setClubVisual(club.id, mow ? { mow } : null);
                        setWasReset(false);
                      }}
                    >
                      <option value="">{text.auto}</option>
                      {named("mow", MOW_PATTERNS).map(({ id, label }) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                </li>
              ))}
            </ul>
          </Fold>
        ) : null}

        <Fold title={blocks.athletes} hint={blocks.athletesHint} onDemand>
          <Studio label={text.loadingAthletes}>
            <PlayerStudio clubId={studioClub} />
          </Studio>
        </Fold>
        <Fold title={blocks.scenes} hint={blocks.scenesHint} onDemand>
          <Studio label={text.loadingScenes}>
            <CinematicStudio clubId={studioClub} />
          </Studio>
        </Fold>

        <div className="mt-6 grid justify-items-start gap-4">
          <AskFirst
            icon={<RotateCcw aria-hidden="true" />}
            label={text.reset}
            variant="outline"
            question={text.resetAsk}
            yes={text.resetYes}
            no={text.cancel}
            onYes={() => {
              resetVisual();
              setWasReset(true);
            }}
          />
          {wasReset ? (
            <Alert variant="success">
              <CircleCheck aria-hidden="true" />
              <AlertContent>{text.resetDone}</AlertContent>
            </Alert>
          ) : null}
        </div>
      </div>
    </GameShell>
  );
}
