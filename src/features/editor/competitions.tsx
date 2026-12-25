import { X } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { LeagueField } from "@/components/game/creation-parts";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CLUBS, getLeague, LEAGUES } from "@/game/data/leagues";
import { editorMessages } from "@/i18n/custom-data-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import {
  removeCompetition,
  upsertCompetition,
  type CompetitionFormat,
  type CustomCompetition,
} from "@/lib/customData";
import { EditorForm, Entry, EntryList, Note } from "./fields";
import { applyEdit, clampNumber, type EditorNote, type EditorTabProps } from "./shared";

const FORMATS: CompetitionFormat[] = ["pontos-corridos", "mata-mata", "grupos-mata-mata"];
const PLACES = { min: 0, max: 6, step: 1 };

const newCompetition = (): CustomCompetition => ({
  id: `comp-${Date.now().toString(36)}`,
  name: "",
  country: "Brasil",
  clubIds: [],
  format: "pontos-corridos",
  relegated: 4,
  continentalSlots: 2,
});

export default function CompetitionsTab({ data, onChange }: EditorTabProps) {
  const text = editorMessages(useT().lang);
  /** `null` right after a form is closed; `undefined` before any was opened. */
  const [editing, setEditing] = useState<CustomCompetition | null>();
  const [note, setNote] = useState<EditorNote>(null);
  function open(competition: CustomCompetition) {
    setEditing(competition);
    setNote(null);
  }
  function done(saved: boolean, message: string, name: string) {
    setNote({ ok: saved, text: saved ? fillMessage(message, { name }) : text.noSpace });
    onChange();
  }
  if (editing)
    return (
      <CompetitionForm
        competition={editing}
        onCancel={() => setEditing(null)}
        onSave={(next) => {
          const saved = applyEdit(() => upsertCompetition(next));
          if (saved) {
            done(saved, text.competitionSaved, next.name);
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
        title={text.competitionsTitle}
        hint={text.competitionsHint}
        empty={text.competitionsEmpty}
        emptyHint={text.competitionsHint}
        create={text.newCompetition}
        onCreate={() => open(newCompetition())}
        returned={editing === null}
      >
        {data.competitions.map((competition) => (
          <Entry
            key={competition.id}
            name={competition.name}
            detail={fillMessage(text.competitionLine, {
              format: text[`format_${competition.format}`],
              country: competition.country,
              n: competition.clubIds.length,
            })}
            question={fillMessage(text.competitionRemoveAsk, { name: competition.name })}
            onEdit={() => open(competition)}
            onRemove={() =>
              done(
                applyEdit(() => removeCompetition(competition.id)),
                text.competitionRemoved,
                competition.name,
              )
            }
          />
        ))}
      </EntryList>
    </div>
  );
}

function CompetitionForm({
  competition,
  onSave,
  onCancel,
}: {
  competition: CustomCompetition;
  /** Says whether it was stored; if not, the form stays with what was typed. */
  onSave: (next: CustomCompetition) => boolean;
  onCancel: () => void;
}) {
  const text = editorMessages(useT().lang);
  const label = useId();
  // Clubs come from the game's own leagues, not from another custom one.
  const leagues = useMemo(() => LEAGUES.filter(({ id }) => !id.startsWith("custom-")), []);
  const [leagueId, setLeagueId] = useState(leagues[0]!.id);
  const [clubIds, setClubIds] = useState(competition.clubIds);
  const [problem, setProblem] = useState<string | null>(null);
  const { clubs } = getLeague(leagueId);
  const toggle = (id: string) =>
    setClubIds(clubIds.includes(id) ? clubIds.filter((other) => other !== id) : [...clubIds, id]);

  function submit(read: (field: string) => string) {
    const name = read("name");
    if (!name) return setProblem(text.needsCompetitionName);
    if (clubIds.length < 2) return setProblem(text.needsClubs);
    const saved = onSave({
      ...competition,
      name,
      country: read("country"),
      format: read("format") as CompetitionFormat,
      relegated: clampNumber(read("relegated"), PLACES, competition.relegated),
      continentalSlots: clampNumber(read("continentalSlots"), PLACES, competition.continentalSlots),
      clubIds,
    });
    if (!saved) setProblem(text.noSpace);
  }

  return (
    <EditorForm
      title={
        competition.name
          ? fillMessage(text.editOne, { name: competition.name })
          : text.newCompetition
      }
      save={text.saveCompetition}
      problem={problem}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <div className="creation-pair">
        <Field label={text.competitionName}>
          <Input
            name="name"
            maxLength={60}
            defaultValue={competition.name}
            aria-invalid={problem === text.needsCompetitionName}
          />
        </Field>
        <Field label={text.country}>
          <Input name="country" maxLength={60} defaultValue={competition.country} />
        </Field>
        {(["relegated", "continentalSlots"] as const).map((key) => (
          <Field key={key} label={text[key]} hint={fillMessage(text.between, PLACES)}>
            <Input
              type="number"
              name={key}
              inputMode="numeric"
              {...PLACES}
              defaultValue={competition[key]}
            />
          </Field>
        ))}
      </div>
      <Field label={text.format} hint={text.formatHint}>
        <NativeSelect name="format" defaultValue={competition.format}>
          {FORMATS.map((format) => (
            <option key={format} value={format}>
              {text[`format_${format}`]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <LeagueField
        label={text.clubsFrom}
        leagues={leagues}
        value={leagueId}
        onValueChange={setLeagueId}
      />
      <div role="group" aria-labelledby={label} className="choices">
        <p id={label}>{text.clubsOf}</p>
        <div>
          {clubs.map((club) => (
            <button
              key={club.id}
              type="button"
              className="choice"
              aria-pressed={clubIds.includes(club.id)}
              onClick={() => toggle(club.id)}
            >
              {club.name}
            </button>
          ))}
          <Button
            type="button"
            variant="ghost"
            onClick={() => setClubIds([...new Set([...clubIds, ...clubs.map(({ id }) => id)])])}
          >
            {text.addAll}
          </Button>
        </div>
      </div>
      <div>
        <p role="status" className="text-sm font-medium">
          {fillMessage(text.chosen, { n: clubIds.length })}
        </p>
        {clubIds.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {clubIds.map((id) => {
              const name = CLUBS[id]?.name ?? id;
              return (
                <li key={id}>
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label={fillMessage(text.takeOut, { name })}
                    onClick={() => toggle(id)}
                  >
                    {name}
                    <X aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="creation-note">{text.chosenHint}</p>
        )}
      </div>
    </EditorForm>
  );
}
