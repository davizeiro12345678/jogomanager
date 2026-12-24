import { Download, TriangleAlert } from "lucide-react";
import { useState, type ChangeEvent } from "react";

import { SectionCard } from "@/components/game/screen-parts";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { editorMessages } from "@/i18n/custom-data-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { exportCustomJson, importCustomJson } from "@/lib/customData";
import { FileButton, Note } from "./fields";
import { applyEdit, type EditorNote, type EditorTabProps } from "./shared";

export default function FilesTab({ data, onChange }: EditorTabProps) {
  const text = editorMessages(useT().lang);
  const [note, setNote] = useState<EditorNote>(null);
  /** A file that would take the place of what is stored waits for an answer. */
  const [waiting, setWaiting] = useState<{ file: string; content: string } | null>(null);
  const counts = {
    clubs: Object.keys(data.clubs).length,
    players: data.players.length,
    competitions: data.competitions.length,
  };

  function download() {
    const url = URL.createObjectURL(new Blob([exportCustomJson()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "pfm3d-editor.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function open(content: string) {
    const result = applyEdit(() => importCustomJson(content));
    setWaiting(null);
    setNote({ ok: result.ok, text: result.ok ? text.imported : text[`err_${result.error}`] });
    onChange();
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setNote(null);
    setWaiting(null);
    try {
      const content = await file.text();
      if (counts.clubs + counts.players + counts.competitions)
        setWaiting({ file: file.name, content });
      else open(content);
    } catch {
      setNote({ ok: false, text: text.err_unreadable });
    }
    input.value = "";
  }

  return (
    <div className="grid gap-4">
      <Note note={note} />
      <SectionCard title={text.exportTitle}>
        <p>{text.exportHint}</p>
        <p className="mt-1 text-sm text-muted-foreground">{fillMessage(text.counts, counts)}</p>
        <Button className="mt-4" onClick={download}>
          <Download aria-hidden="true" />
          {text.exportButton}
        </Button>
      </SectionCard>
      <SectionCard title={text.importTitle}>
        <p className="mb-4">{text.importHint}</p>
        {waiting ? (
          <Alert variant="warning">
            <TriangleAlert aria-hidden="true" />
            <AlertContent className="break-words">
              {fillMessage(text.importAsk, { file: waiting.file })}
            </AlertContent>
            <Button variant="destructive" onClick={() => open(waiting.content)}>
              {text.importYes}
            </Button>
            <Button variant="outline" autoFocus onClick={() => setWaiting(null)}>
              {text.cancel}
            </Button>
          </Alert>
        ) : (
          <FileButton label={text.importButton} accept="application/json" onPick={choose} />
        )}
      </SectionCard>
    </div>
  );
}
