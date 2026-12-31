import { describe, expect, it } from "vitest";
import { supportMessages } from "@/i18n/support-messages";
import { reportPrefill, reportRoomFromSearch } from "./support-report-context";

const room = "45fd1d08-4f81-44bc-9072-1e35ce9d1d94";

describe("multiplayer report context", () => {
  it("extracts only a valid room identifier", () => {
    expect(reportRoomFromSearch(`?reportRoom=${room}`)).toBe(room);
    expect(reportRoomFromSearch("?reportRoom=../../../private")).toBeNull();
    expect(reportRoomFromSearch("?reportRoom=%3Cscript%3E")).toBeNull();
    expect(reportRoomFromSearch("?irrelevant=true")).toBeNull();
  });

  it("fills a safe editable report without accusing an individual", () => {
    const copy = supportMessages("pt-BR");
    const prefill = reportPrefill(room, copy);
    expect(prefill?.category).toBe("report");
    expect(prefill?.subject).toContain("multiplayer");
    expect(prefill?.message).toContain(room);
    expect(reportPrefill("../bad", copy)).toBeNull();
  });

  it.each(["en", "es"] as const)("writes the report in the language of the reader: %s", (lang) => {
    const { subject, message } = reportPrefill(room, supportMessages(lang))!;
    const portuguese = reportPrefill(room, supportMessages("pt-BR"))!;
    expect(subject).toMatch(/multi(player|jugador)/i);
    expect(message).toContain(room);
    for (const line of [portuguese.subject, "Tipo de ocorrência", "Não compartilhe"])
      expect(`${subject}\n${message}`).not.toContain(line);
  });
});
