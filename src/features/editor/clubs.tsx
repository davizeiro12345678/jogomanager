import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { KitPreview } from "@/components/game/ClubKitPreview";
import { AskFirst } from "@/components/game/AskFirst";
import { ClubStyleSteps } from "@/components/game/club-creator/ClubStyleSteps";
import { Chips } from "@/components/game/creation-parts";
import { RangeField } from "@/components/game/RangeField";
import { Crest } from "@/components/game/Crest";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  clearClubStyle,
  crestStyleFor,
  fansStyleFor,
  kitStyleFor,
  setClubStyle,
  stadiumStyleFor,
} from "@/game/customStyle";
import { CLUBS } from "@/game/data/leagues";
import { REAL_KITS } from "@/game/real-kits";
import type { Club } from "@/game/types";
import { clubCreationMessages } from "@/i18n/club-creation-messages";
import { editorMessages } from "@/i18n/custom-data-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { removeClub, upsertClub, type ClubOverride } from "@/lib/customData";
import { DEFAULT_MY_CLUB, type MyClub } from "@/lib/myClub";
import { ClubPicker, ImageField, Note } from "./fields";
import { applyEdit, pickFor, type ClubPick, type EditorNote, type EditorTabProps } from "./shared";

const PARTS = ["name", "crest", "kit", "home"] as const;
/** Each club draws under an id of its own, so closing one never clears another. */
const previewId = (clubId: string) => `editor-preview-${clubId}`;
type Style = Pick<MyClub, "crest" | "kit" | "stadium" | "fans">;

export default function ClubsTab({ data, onChange }: EditorTabProps) {
  const text = editorMessages(useT().lang);
  const [pick, setPick] = useState(() => pickFor());
  const [note, setNote] = useState<EditorNote>(null);
  /** Goes up when a club returns to the original, so its form starts again. */
  const [version, setVersion] = useState(0);
  const club = CLUBS[pick.clubId];
  const changed = Object.values(data.clubs).filter(({ id }) => CLUBS[id]);
  function open(next: ClubPick) {
    setPick(next);
    setNote(null);
  }
  function done(saved: boolean, message: string) {
    setNote({ ok: saved, text: saved ? message : text.noSpace });
    onChange();
  }
  return (
    <div className="grid gap-6">
      <ClubPicker pick={pick} onChange={open} />
      {changed.length ? (
        <Chips
          label={text.changedClubs}
          value={pick.clubId}
          options={changed.map(({ id, name }) => ({ id, label: name }))}
          onChange={(id) => open(pickFor(id))}
        />
      ) : null}
      {club ? (
        <ClubForm
          key={`${club.id}-${version}`}
          club={club}
          saved={data.clubs[club.id]}
          note={note}
          onSave={(next) =>
            done(
              applyEdit(() => upsertClub(next)),
              fillMessage(text.clubSaved, { name: next.name }),
            )
          }
          onRestore={() => {
            const saved = applyEdit(() => removeClub(club.id));
            done(saved, fillMessage(text.restored, { name: CLUBS[club.id]?.name ?? club.name }));
            setVersion(version + 1);
          }}
        />
      ) : null}
    </div>
  );
}

/** What a part is completed with once the person starts to change it. */
function startingStyle(club: Club, stadium: string): Style {
  const { primary, secondary } = club;
  return {
    crest: { ...DEFAULT_MY_CLUB.crest, founded: club.founded ?? 1990 },
    kit: {
      pattern: "stripes",
      base: primary,
      detail: secondary,
      shorts: secondary,
      socks: primary,
      awayBase: secondary,
      awayDetail: primary,
    },
    stadium: { ...DEFAULT_MY_CLUB.stadium, name: `${stadium} ${club.short}`, capacity: 40000 },
    fans: { ...DEFAULT_MY_CLUB.fans, flagA: primary, flagB: secondary },
  };
}

/** Choices the game made by itself are left unmarked instead of guessed. */
const UNMARKED = {
  crest: { shape: undefined, pattern: undefined, emblem: undefined },
  kit: { pattern: undefined },
  stadium: { roof: undefined },
  fans: { size: undefined, chant: undefined },
};

const fill = <T extends object>(base: T, chosen: T): T =>
  Object.fromEntries(
    Object.entries(base).map(([key, value]) => [key, chosen[key as keyof T] ?? value]),
  ) as T;

function ClubForm({
  club,
  saved,
  note,
  onSave,
  onRestore,
}: {
  club: Club;
  saved: ClubOverride | undefined;
  note: EditorNote;
  onSave: (next: ClubOverride) => void;
  onRestore: () => void;
}) {
  const { lang } = useT();
  const text = editorMessages(lang);
  const words = clubCreationMessages(lang);
  const [part, setPart] = useState<(typeof PARTS)[number]>("name");
  const [nameless, setNameless] = useState(false);
  // Only what the person touches is stored: renaming a club must not give it a
  // generic crest, shirt and stadium.
  const [form, setForm] = useState<ClubOverride>(
    () =>
      saved ?? {
        id: club.id,
        name: club.name,
        short: club.short,
        primary: club.primary,
        secondary: club.secondary,
      },
  );
  const [{ start, known }] = useState(() => ({
    start: startingStyle(club, words.stadium),
    known: {
      crest: crestStyleFor(club.id),
      kit: kitStyleFor(club.id) ?? REAL_KITS[club.id],
      stadium: stadiumStyleFor(club.id),
      fans: fansStyleFor(club.id),
    },
  }));
  const kit = form.kit ?? known.kit;
  const stadium = form.stadium ?? known.stadium;
  const strength = form.force ?? club.strength;
  const shown = {
    ...DEFAULT_MY_CLUB,
    ...form,
    strength,
    crest: form.crest ?? known.crest ?? { ...start.crest, ...UNMARKED.crest },
    kit: kit ?? { ...start.kit, ...UNMARKED.kit },
    stadium: stadium ?? { ...start.stadium, ...UNMARKED.stadium },
    fans: form.fans ?? known.fans ?? { ...start.fans, ...UNMARKED.fans },
  } as MyClub;

  function change(patch: Partial<MyClub>) {
    const next: ClubOverride = { ...form, ...patch };
    if (patch.crest) next.crest = fill(start.crest, patch.crest);
    if (patch.stadium) next.stadium = fill(start.stadium, patch.stadium);
    if (patch.fans) next.fans = fill(start.fans, patch.fans);
    if (patch.kit) next.kit = fill(start.kit, patch.kit);
    // The two club colours are also the colours of the shirt.
    else if (kit && patch.primary) next.kit = { ...kit, base: patch.primary };
    else if (kit && patch.secondary) next.kit = { ...kit, detail: patch.secondary };
    setForm(next);
  }

  const preview = useMemo(() => {
    // A drawn crest is read from the style registered for its club, so the one
    // being drawn is registered under an id that belongs to this preview only.
    if (form.crest) setClubStyle(previewId(club.id), { crest: form.crest });
    return {
      id: form.crest ? previewId(club.id) : club.id,
      name: form.name || club.name,
      short: form.short || club.short,
      league: club.league,
      primary: form.primary,
      secondary: form.secondary,
      strength,
    };
  }, [club, form, strength]);
  useEffect(() => () => clearClubStyle(previewId(club.id)), [club.id]);

  function save() {
    const name = form.name.trim();
    setNameless(!name);
    if (!name) return setPart("name");
    onSave({
      ...form,
      name,
      short: (form.short.trim() || name.slice(0, 3)).toUpperCase().slice(0, 4),
    });
  }

  return (
    <div className="creation-layout">
      <section className="creation-editor" aria-label={club.name}>
        <div className="creation-fields">
          <Chips
            label={text.clubPart}
            value={part}
            options={PARTS.map((id) => ({ id, label: text[`clubPart_${id}`] }))}
            onChange={setPart}
          />
          <p className="creation-note">{text.clubKeep}</p>
          {part === "name" ? (
            <>
              <div className="creation-pair">
                <Field label={words.name} error={nameless ? text.needsClubName : undefined}>
                  <Input
                    value={form.name}
                    maxLength={40}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                </Field>
                <Field label={words.short} hint={words.shortHint}>
                  <Input
                    value={form.short}
                    maxLength={4}
                    onChange={(event) =>
                      setForm({ ...form, short: event.target.value.toUpperCase() })
                    }
                  />
                </Field>
              </div>
              <RangeField
                label={text.strength}
                text={String(strength)}
                min={35}
                max={99}
                value={strength}
                onChange={(force) => setForm({ ...form, force })}
              />
            </>
          ) : (
            <ClubStyleSteps part={part} club={shown} text={words} onChange={change} />
          )}
          {part === "crest" ? (
            <ImageField
              label={text.badge}
              hint={text.badgeHint}
              size={128}
              value={form.badge}
              // Reading the file takes a moment; what changed meanwhile stays.
              onChange={(badge) =>
                setForm(({ badge: _old, ...rest }) => (badge ? { ...rest, badge } : rest))
              }
            />
          ) : null}
        </div>
        <div className="creation-actions">
          {/* Beside the button that was pressed: the form is longer than a phone. */}
          <Note note={note} />
          {saved ? (
            <AskFirst
              icon={<RotateCcw aria-hidden="true" />}
              label={text.restore}
              question={fillMessage(text.restoreAsk, { name: club.name })}
              yes={text.restoreYes}
              no={text.cancel}
              onYes={onRestore}
            />
          ) : null}
          <Button className="creation-next" onClick={save}>
            {text.saveClub}
          </Button>
        </div>
      </section>
      <aside
        className="creation-file"
        aria-label={words.file}
        style={{ ["--file-colour" as string]: form.primary }}
      >
        <div className="flex items-center justify-between gap-4">
          {form.badge ? (
            <img src={form.badge} alt="" className="size-20 rounded-lg object-contain" />
          ) : (
            <Crest club={preview} size={80} detail="full" />
          )}
          {kit ? <KitPreview club={shown} label={words.kitPreview} /> : null}
        </div>
        <h2>{preview.name}</h2>
        <dl className="creation-file-facts">
          <div>
            <dt>{words.strengthShort}</dt>
            <dd>{strength}</dd>
          </div>
          {stadium ? (
            <div>
              <dt>{words.stadium}</dt>
              <dd>{stadium.name}</dd>
            </div>
          ) : null}
        </dl>
      </aside>
    </div>
  );
}
