import { useState } from "react";

import { PlayerPortrait } from "@/components/game/PlayerPortrait";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PERSONALITIES } from "@/game/attributes";
import { CLUBS } from "@/game/data/leagues";
import type { Personality, Position } from "@/game/types";
import { editorMessages } from "@/i18n/custom-data-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { removePlayer, upsertPlayer, type CustomPlayer } from "@/lib/customData";
import { ClubPicker, EditorForm, Entry, EntryList, ImageField, Note } from "./fields";
import { clampNumber, pickFor, type EditorNote, type EditorTabProps } from "./shared";

const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];
const REQUIRED = {
  age: { min: 15, max: 44, step: 1 },
  ovr: { min: 35, max: 99, step: 1 },
  contractYears: { min: 1, max: 6, step: 1 },
  wage: { min: 0, max: 1000, step: 0.05 },
  value: { min: 0, max: 10000, step: 0.5 },
};
const ATTRIBUTE = { min: 35, max: 99, step: 1 };
/** Left blank, the game works these out from the overall level. */
const OPTIONAL = {
  number: { min: 1, max: 99, step: 1 },
  potential: { min: 0, max: 99, step: 1 },
  pace: ATTRIBUTE,
  shooting: ATTRIBUTE,
  passing: ATTRIBUTE,
  defending: ATTRIBUTE,
  physical: ATTRIBUTE,
};
type NumberKey = keyof typeof REQUIRED | keyof typeof OPTIONAL;
const keysOf = <T extends object>(source: T) => Object.keys(source) as (keyof T)[];

function newPlayer(): CustomPlayer {
  const { clubId } = pickFor();
  return {
    id: `custom-${clubId}-${Date.now().toString(36)}`,
    clubId,
    name: "",
    pos: "MF",
    age: 24,
    ovr: 70,
    contractYears: 3,
    wage: 0.2,
    value: 5,
  };
}

function Portrait({ player, size }: { player: CustomPlayer; size: number }) {
  const { primary, secondary } = CLUBS[player.clubId] ?? {};
  return (
    <PlayerPortrait
      player={{ number: 1, ...player }}
      size={size}
      {...(primary && secondary ? { primary, secondary } : {})}
    />
  );
}

export default function PlayersTab({ data, onChange }: EditorTabProps) {
  const text = editorMessages(useT().lang);
  /** `null` right after a form is closed; `undefined` before any was opened. */
  const [editing, setEditing] = useState<CustomPlayer | null>();
  const [note, setNote] = useState<EditorNote>(null);
  function open(player: CustomPlayer) {
    setEditing(player);
    setNote(null);
  }
  function done(saved: boolean, message: string, name: string) {
    setNote({ ok: saved, text: saved ? fillMessage(message, { name }) : text.noSpace });
    onChange();
  }
  if (editing)
    return (
      <PlayerForm
        player={editing}
        onCancel={() => setEditing(null)}
        onSave={(player) => {
          const saved = upsertPlayer(player);
          if (saved) {
            done(saved, text.playerSaved, player.name);
            setEditing(null);
          }
          return saved;
        }}
      />
    );
  return (
    <div className="grid gap-4">
      <Note note={note} />
      <EntryList
        title={text.playersTitle}
        hint={text.playersHint}
        empty={text.playersEmpty}
        emptyHint={text.playersEmptyHint}
        create={text.newPlayer}
        onCreate={() => open(newPlayer())}
        returned={editing === null}
      >
        {data.players.map((player) => (
          <Entry
            key={player.id}
            picture={<Portrait player={player} size={48} />}
            name={player.name}
            detail={fillMessage(text.playerLine, {
              pos: text[`pos_${player.pos}`],
              club: CLUBS[player.clubId]?.name ?? player.clubId,
              ovr: player.ovr,
              age: player.age,
            })}
            question={fillMessage(text.playerRemoveAsk, { name: player.name })}
            onEdit={() => open(player)}
            onRemove={() => done(removePlayer(player.id), text.playerRemoved, player.name)}
          />
        ))}
      </EntryList>
    </div>
  );
}

function PlayerForm({
  player,
  onSave,
  onCancel,
}: {
  player: CustomPlayer;
  /** Says whether it was stored; if not, the form stays with what was typed. */
  onSave: (player: CustomPlayer) => boolean;
  onCancel: () => void;
}) {
  const { lang } = useT();
  const text = editorMessages(lang);
  const [pick, setPick] = useState(() => pickFor(player.clubId));
  const [photo, setPhoto] = useState(player.photo);
  const [problem, setProblem] = useState<string | null>(null);

  function submit(read: (field: string) => string) {
    const name = read("name");
    if (!name) return setProblem(text.needsPlayerName);
    const next: CustomPlayer = {
      ...player,
      name,
      clubId: pick.clubId,
      pos: read("pos") as Position,
    };
    for (const key of keysOf(REQUIRED))
      next[key] = clampNumber(read(key), REQUIRED[key], player[key]);
    for (const key of keysOf(OPTIONAL)) {
      const typed = clampNumber(read(key), OPTIONAL[key], Number.NaN);
      if (Number.isNaN(typed)) delete next[key];
      else next[key] = typed;
    }
    delete next.nationality;
    delete next.personality;
    delete next.photo;
    if (read("nationality")) next.nationality = read("nationality");
    if (read("personality")) next.personality = read("personality") as Personality;
    if (photo) next.photo = photo;
    if (!onSave(next)) setProblem(text.noSpace);
  }

  const number = (key: NumberKey) => {
    const { min, max, step } = { ...REQUIRED, ...OPTIONAL }[key];
    return (
      <Field
        key={key}
        label={text[key]}
        hint={fillMessage(text.between, {
          min,
          max: max.toLocaleString(featureMessageLanguage(lang)),
        })}
      >
        <Input
          type="number"
          name={key}
          inputMode={step < 1 ? "decimal" : "numeric"}
          min={min}
          max={max}
          step={step}
          defaultValue={player[key]}
        />
      </Field>
    );
  };

  return (
    <EditorForm
      title={player.name ? fillMessage(text.editOne, { name: player.name }) : text.newPlayer}
      save={text.savePlayer}
      problem={problem}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <div className="creation-pair">
        <Field label={text.name}>
          <Input
            name="name"
            maxLength={60}
            defaultValue={player.name}
            aria-invalid={problem === text.needsPlayerName}
          />
        </Field>
        <Field label={text.position}>
          <NativeSelect name="pos" defaultValue={player.pos}>
            {POSITIONS.map((pos) => (
              <option key={pos} value={pos}>
                {text[`pos_${pos}`]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <ClubPicker pick={pick} onChange={setPick} />
      <div className="creation-pair">{keysOf(REQUIRED).map(number)}</div>
      <ImageField label={text.photo} size={160} value={photo} onChange={setPhoto} />
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
          {text.more}
        </summary>
        <p className="creation-note mb-4">{text.moreHint}</p>
        <div className="creation-pair">
          <Field label={text.nationality}>
            <Input name="nationality" maxLength={60} defaultValue={player.nationality} />
          </Field>
          <Field label={text.personality}>
            <NativeSelect name="personality" defaultValue={player.personality ?? ""}>
              <option value="">{text.personalityAuto}</option>
              {PERSONALITIES.map((id) => (
                <option key={id} value={id}>
                  {text[`per_${id}`]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {keysOf(OPTIONAL).map(number)}
        </div>
      </details>
    </EditorForm>
  );
}
