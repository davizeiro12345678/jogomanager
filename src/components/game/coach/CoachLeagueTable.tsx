import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";

import { LeagueStandings } from "@/components/game/LeagueStandings";
import { Button } from "@/components/ui/button";
import { computeTable } from "@/game/season";
import type { CareerState } from "@/game/types";
import { coachMessages } from "@/i18n/coach-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

/**
 * Tabela de classificação completa dentro da carreira. Fica recolhida por
 * padrão e só monta a grade pesada (busca, zonas, expansão por clube) quando
 * o treinador abre a seção, preservando a primeira pintura no celular.
 */
export function CoachLeagueTable({ career }: { career: CareerState }) {
  const words = coachMessages(useT().lang);
  const [open, setOpen] = useState(false);
  const table = useMemo(() => computeTable(career), [career]);
  const place = table.findIndex((row) => row.clubId === career.clubId) + 1;

  return (
    <section id="coach-table" className="coach-office-band" aria-labelledby="coach-table-title">
      <div className="coach-section-heading">
        <h2 id="coach-table-title">{words.table}</h2>
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          aria-controls={open ? "coach-table-body" : undefined}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? words.closeTable : words.openTable}
          <ChevronDown aria-hidden="true" className={open ? "rotate-180" : undefined} />
        </Button>
      </div>
      {open ? (
        <div id="coach-table-body">
          <LeagueStandings career={career} table={table} />
        </div>
      ) : place > 0 ? (
        <p className="file-note">{fillMessage(words.myPlace, { n: place })}</p>
      ) : null}
    </section>
  );
}
