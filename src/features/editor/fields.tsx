/** The pieces the editor tabs share: pickers, image input, lists and forms. */
import { CircleAlert, CircleCheck, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Children,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { LeagueField } from "@/components/game/creation-parts";
import { SectionCard } from "@/components/game/screen-parts";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { getLeague, LEAGUES } from "@/game/data/leagues";
import { editorMessages } from "@/i18n/custom-data-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { readImage, type ClubPick, type EditorNote } from "./shared";

export function ClubPicker({
  pick,
  onChange,
}: {
  pick: ClubPick;
  onChange: (pick: ClubPick) => void;
}) {
  const text = editorMessages(useT().lang);
  const { clubs } = getLeague(pick.leagueId);
  return (
    <div className="creation-pair">
      <LeagueField
        label={text.league}
        leagues={LEAGUES}
        value={pick.leagueId}
        onValueChange={(leagueId) =>
          onChange({ leagueId, clubId: getLeague(leagueId).clubs[0]?.id ?? "" })
        }
      />
      <Field label={text.club}>
        <NativeSelect
          value={pick.clubId}
          onChange={(event) => onChange({ ...pick, clubId: event.target.value })}
        >
          {clubs.some((club) => club.id === pick.clubId) ? null : (
            <option value={pick.clubId}>{pick.clubId}</option>
          )}
          {clubs.map((club) => (
            <option key={club.id} value={club.id}>
              {club.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </div>
  );
}

/** A button that opens the device's files, with the image beside it. */
export function ImageField({
  label,
  hint,
  size,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  size: number;
  value: string | undefined;
  onChange: (image: string | undefined) => void;
}) {
  const text = editorMessages(useT().lang);
  const id = useId();
  const [failed, setFailed] = useState(false);
  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      onChange(await readImage(file, size));
      setFailed(false);
    } catch {
      setFailed(true);
    }
    // The same file can be chosen again.
    input.value = "";
  }
  return (
    <div role="group" aria-labelledby={id} className="grid gap-2">
      <p id={id} className="text-sm font-medium">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {value ? <img src={value} alt="" className="size-12 rounded-lg object-cover" /> : null}
        <FileButton
          label={value ? text.imageChange : text.imagePick}
          accept="image/*"
          onPick={pick}
        />
        {value ? (
          <Button type="button" variant="ghost" onClick={() => onChange(undefined)}>
            {text.imageRemove}
          </Button>
        ) : null}
      </div>
      {failed ? (
        <p role="alert" className="creation-problem">
          {text.imageFailed}
        </p>
      ) : null}
      {hint ? <p className="creation-note">{hint}</p> : null}
    </div>
  );
}

export function FileButton({
  label,
  accept,
  onPick,
}: {
  label: string;
  accept: string;
  onPick: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label
      className={buttonVariants({
        variant: "outline",
        className: "focus-within:outline-2 focus-within:outline-ring",
      })}
    >
      {label}
      <input type="file" accept={accept} className="sr-only" onChange={onPick} />
    </label>
  );
}

export function Note({ note }: { note: EditorNote }) {
  if (!note) return null;
  const Icon = note.ok ? CircleCheck : CircleAlert;
  return (
    <Alert variant={note.ok ? "success" : "destructive"}>
      <Icon aria-hidden="true" />
      <AlertContent>{note.text}</AlertContent>
    </Alert>
  );
}

/** What the person already created, with one way to add another. */
export function EntryList({
  title,
  hint,
  empty,
  emptyHint,
  create,
  onCreate,
  returned,
  children,
}: {
  title: string;
  hint: string;
  empty: string;
  emptyHint: string;
  create: string;
  onCreate: () => void;
  /** The form was just closed, so the keyboard goes back to where it started. */
  returned: boolean;
  children: ReactNode;
}) {
  const button = (
    <Button autoFocus={returned} onClick={onCreate}>
      <Plus aria-hidden="true" />
      {create}
    </Button>
  );
  if (!Children.count(children))
    return (
      <SectionCard
        aria-label={title}
        state={{ kind: "empty", title: empty, hint: emptyHint, action: button }}
      />
    );
  return (
    <SectionCard title={title} action={button}>
      <p className="mb-3 text-sm text-muted-foreground">{hint}</p>
      <ul>{children}</ul>
    </SectionCard>
  );
}

export function Entry({
  picture,
  name,
  detail,
  question,
  onEdit,
  onRemove,
}: {
  picture?: ReactNode;
  name: string;
  detail: string;
  question: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const text = editorMessages(useT().lang);
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-border py-3">
      {picture}
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-medium break-words">{name}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      <Button variant="outline" aria-label={fillMessage(text.editOne, { name })} onClick={onEdit}>
        <Pencil aria-hidden="true" />
        {text.edit}
      </Button>
      <AskFirst
        compact
        icon={<Trash2 aria-hidden="true" />}
        label={fillMessage(text.remove, { name })}
        question={question}
        yes={text.removeYes}
        no={text.cancel}
        onYes={onRemove}
      />
    </li>
  );
}

/** One thing being created or changed. It opens in place of the list. */
export function EditorForm({
  title,
  save,
  problem,
  onSubmit,
  onCancel,
  children,
}: {
  title: string;
  save: string;
  problem: string | null;
  onSubmit: (read: (field: string) => string) => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  const text = editorMessages(useT().lang);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSubmit((field) => String(form.get(field) ?? "").trim());
  }
  return (
    <form className="creation-editor" noValidate onSubmit={submit}>
      <header className="creation-step-heading">
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
      </header>
      <div className="creation-fields">{children}</div>
      <div className="creation-actions">
        {problem ? (
          <p role="alert" className="creation-problem">
            {problem}
          </p>
        ) : null}
        <Button type="button" variant="ghost" onClick={onCancel}>
          {text.cancel}
        </Button>
        <Button type="submit" className="creation-next">
          {save}
        </Button>
      </div>
    </form>
  );
}
