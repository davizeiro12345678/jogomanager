import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { GameShell } from "@/components/game/GameShell";
import { NoClub } from "@/components/game/NoClub";
import { NoCareer, ScreenHeader, SectionCard } from "@/components/game/screen-kit";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CLUBS } from "@/game/data/leagues";
import { computeTable, nextFixture } from "@/game/season";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { assistantMessages, type AssistantText } from "@/i18n/assistant-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { slotKey } from "@/lib/career-slot";
import { aiErrorKey, type AiErrorKey } from "@/lib/ai-error";
import {
  assistenteTatico,
  chatIA,
  coletiva,
  diretorEsportivo,
  jornalista,
  olheiro,
} from "@/lib/ai.functions";

/** The limits of the server; a longer text would be refused. */
const QUESTION_MAX = 400;
const MESSAGE_MAX = 1000;

/* Answers cost money, so each one is kept on this device for its round. */

function readAnswer(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeAnswer(key: string, answer: string) {
  try {
    localStorage.setItem(key, answer);
  } catch {
    // Without storage the answer stays on the screen until the page closes.
  }
}

/** One tool's answer. The key travels with the request, so a late answer never lands elsewhere. */
function useAnswer(key: string) {
  const stored = useMemo(() => readAnswer(key), [key]);
  const [latest, setLatest] = useState<{ key: string; answer: string } | null>(null);
  const request = useMutation({
    mutationFn: async (asked: { key: string; run: () => Promise<string> }) => ({
      key: asked.key,
      answer: await asked.run(),
    }),
    onSuccess: (done) => {
      writeAnswer(done.key, done.answer);
      setLatest(done);
    },
  });
  return {
    answer: latest?.key === key ? latest.answer : stored,
    loading: request.isPending,
    // The failure of another question says nothing about the answer on the screen.
    error: request.isError && request.variables?.key === key ? aiErrorKey(request.error) : null,
    ask: (run: () => Promise<string>, askedKey = key) => request.mutate({ key: askedKey, run }),
  };
}

/** The whole squad, starters first, so the assistant does not think it is only eleven players. */
function squadSummary({ players, lineup }: CareerState) {
  const starters = new Set(lineup);
  return Object.values(players)
    .sort((a, b) => Number(starters.has(b.id)) - Number(starters.has(a.id)) || b.ovr - a.ovr)
    .slice(0, 26)
    .map((p) => ({
      nome: p.name,
      pos: p.pos,
      ovr: p.ovr,
      idade: p.age,
      moral: p.morale,
      forma: p.form,
      lesionado: p.injuryWeeks > 0,
    }));
}

function Problem({ error, text }: { error: AiErrorKey | null; text: AssistantText }) {
  return error ? (
    <Alert variant="destructive">
      <AlertContent>{text[error]}</AlertContent>
    </Alert>
  ) : null;
}

function ToolCard({
  title,
  hint,
  text,
  tool,
  button,
  disabled = false,
  onAsk,
  children,
}: {
  title: string;
  hint: string;
  text: AssistantText;
  tool: ReturnType<typeof useAnswer>;
  button?: string;
  disabled?: boolean;
  onAsk: () => void;
  children?: ReactNode;
}) {
  return (
    <SectionCard title={title}>
      <form
        className="grid justify-items-start gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!tool.loading) onAsk();
        }}
      >
        <p className="text-sm text-muted-foreground">{hint}</p>
        {children}
        <Button type="submit" variant="outline" loading={tool.loading} disabled={disabled}>
          {button ?? (tool.answer ? text.again : text.generate)}
        </Button>
      </form>
      <div aria-live="polite" className="mt-4 grid gap-3 empty:hidden">
        <Problem error={tool.error} text={text} />
        {tool.answer ? (
          <p lang="pt-BR" className="whitespace-pre-line border-s-2 border-border ps-4">
            {tool.answer}
          </p>
        ) : null}
      </div>
    </SectionCard>
  );
}

export function AssistentePage() {
  const { career, isLoading } = useCareer();
  if (!career) return <NoCareer loading={isLoading} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );
  return (
    <GameShell career={career}>
      <AssistantTools career={career} />
    </GameShell>
  );
}

function AssistantTools({ career }: { career: CareerState }) {
  const { lang } = useT();
  const text = assistantMessages(lang);
  const club = CLUBS[career.clubId];
  const clube = club?.name ?? career.clubId;
  const table = useMemo(() => computeTable(career), [career]);
  const row = table.findIndex((r) => r.clubId === career.clubId);
  const position = Math.max(1, row + 1);
  const fixture = nextFixture(career);
  const atHome = fixture ? fixture.home === career.clubId : true;
  const opponent = fixture ? CLUBS[atHome ? fixture.away : fixture.home] : undefined;
  const last = career.results.at(-1);
  const lastScore = last ? `${last.hg} x ${last.ag}` : undefined;

  const askDirector = useServerFn(diretorEsportivo);
  const askScout = useServerFn(olheiro);
  const askJournalist = useServerFn(jornalista);
  const askTactician = useServerFn(assistenteTatico);
  const askPress = useServerFn(coletiva);
  const askChat = useServerFn(chatIA);

  const keyFor = (tool: string) =>
    slotKey(`pfm3d:ai:${career.clubId}:${career.season}:${career.round}:${tool}`);
  const director = useAnswer(keyFor("diretor"));
  const scout = useAnswer(keyFor("olheiro"));
  const journalist = useAnswer(keyFor("jornalista"));
  const tactician = useAnswer(keyFor("tatico"));
  const lastQuestion = keyFor("pergunta");
  const [question, setQuestion] = useState(() => readAnswer(lastQuestion) ?? "");
  const [asked, setAsked] = useState(question);
  const press = useAnswer(keyFor(`coletiva:${asked}`));

  const targets = career.scoutReports.slice(0, 12).map((r) => ({
    nome: r.name,
    pos: r.pos,
    ovr: r.ovr,
    potencial: r.potential,
    idade: r.age,
    valor: r.value,
    clube: CLUBS[r.clubId]?.name ?? r.clubId,
  }));

  function askTheManager() {
    const pergunta = question.trim();
    if (!pergunta) return;
    const known = readAnswer(keyFor(`coletiva:${pergunta}`));
    setAsked(pergunta);
    writeAnswer(lastQuestion, pergunta);
    // Answered before in this round and not on the screen: it is shown, not paid for again.
    if (known && pergunta !== asked) return;
    press.ask(
      () =>
        askPress({
          data: {
            personalidade: career.manager?.personality ?? "calmo",
            pergunta,
            contexto: { clube, posicaoTabela: position, resultadoRecente: lastScore },
          },
        }),
      keyFor(`coletiva:${pergunta}`),
    );
  }

  return (
    <div lang={featureMessageLanguage(lang)} dir="ltr" className="grid gap-4">
      <ScreenHeader title={text.title} description={fillMessage(text.intro, { club: clube })} />

      <div className="grid items-start gap-4 md:grid-cols-2">
        <ToolCard
          title={text.director}
          hint={text.directorHint}
          text={text}
          tool={director}
          onAsk={() =>
            director.ask(() =>
              askDirector({
                data: {
                  clube,
                  formacao: career.tactics.formation,
                  objetivo: career.objective,
                  posicaoAtual: position,
                  // The server refuses a negative amount: a club in debt has nothing to spend.
                  orcamento: Math.max(0, career.finances.budget),
                  jogadores: squadSummary(career),
                },
              }),
            )
          }
        />

        <ToolCard
          title={text.scout}
          hint={targets.length ? text.scoutHint : text.scoutEmpty}
          text={text}
          tool={scout}
          disabled={targets.length === 0}
          onAsk={() => scout.ask(() => askScout({ data: { alvos: targets } }))}
        >
          {targets.length ? null : (
            <Link to="/scouting" className={buttonVariants({ variant: "link", className: "px-0" })}>
              {text.scoutOpen}
            </Link>
          )}
        </ToolCard>

        <ToolCard
          title={text.journalist}
          hint={text.journalistHint}
          text={text}
          tool={journalist}
          onAsk={() =>
            journalist.ask(() =>
              askJournalist({
                data: {
                  clube,
                  temporada: career.season,
                  rodada: career.round,
                  posicaoTabela: position,
                  pontos: table[row]?.pts ?? 0,
                  sequencia: career.streak,
                  ultimoResultado: lastScore,
                },
              }),
            )
          }
        />

        <ToolCard
          title={text.tactics}
          hint={text.tacticsHint}
          text={text}
          tool={tactician}
          disabled={!opponent}
          onAsk={() =>
            tactician.ask(() =>
              askTactician({
                data: {
                  clube,
                  formacaoAtual: career.tactics.formation,
                  mandante: atHome,
                  adversario: {
                    nome: opponent?.name ?? "adversário",
                    forca: opponent?.strength ?? 70,
                  },
                  elencoResumo: squadSummary(career)
                    .map((p) => `${p.nome} (${p.pos}, ${p.ovr})`)
                    .join(", "),
                },
              }),
            )
          }
        >
          <p className="text-sm">
            {opponent
              ? fillMessage(atHome ? text.nextHome : text.nextAway, { opponent: opponent.name })
              : text.noMatch}
          </p>
        </ToolCard>
      </div>

      <ToolCard
        title={text.press}
        hint={text.pressHint}
        text={text}
        tool={press}
        button={text.ask}
        disabled={!question.trim()}
        onAsk={askTheManager}
      >
        <Field label={text.question} className="w-full">
          <Input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={text.questionExample}
            maxLength={QUESTION_MAX}
          />
        </Field>
      </ToolCard>

      <AssistantChat
        text={text}
        answer={(mensagens) =>
          askChat({
            data: {
              resumoCarreira: `${clube}, temporada ${career.season}, rodada ${career.round}, posição ${position}, orçamento ${career.finances.budget}M€, pressão ${career.pressure}%, aprovação ${career.approval}%, sequência ${career.streak}, formação ${career.tactics.formation}, próximo rival ${opponent?.name ?? "a definir"}, força rival ${opponent?.strength ?? "desconhecida"}, último placar ${lastScore ?? "sem jogo"}.`,
              mensagens,
            },
          })
        }
      />
    </div>
  );
}

type ChatMessage = { role: "user" | "assistant"; text: string };

function AssistantChat({
  text,
  answer,
}: {
  text: AssistantText;
  answer: (messages: ChatMessage[]) => Promise<string>;
}) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const request = useMutation({
    mutationFn: (sent: ChatMessage[]) =>
      answer(sent.slice(-10).map((m) => ({ ...m, text: m.text.slice(0, MESSAGE_MAX) }))),
    onSuccess: (reply) => setMessages((prev) => [...prev, { role: "assistant", text: reply }]),
  });

  const log = useRef<HTMLDivElement>(null);
  // The box has a fixed height: what was just said is below its edge.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, request.isPending]);

  function send() {
    const message = draft.trim();
    if (!message || request.isPending) return;
    const next = [...messages, { role: "user" as const, text: message }];
    setMessages(next);
    setDraft("");
    request.mutate(next);
  }

  return (
    <SectionCard title={text.chat}>
      <p className="text-sm text-muted-foreground">{text.chatHint}</p>
      <div
        ref={log}
        role="log"
        aria-live="polite"
        aria-label={text.chatLog}
        tabIndex={0}
        className="my-4 grid max-h-72 gap-3 overflow-y-auto border-y border-border py-4"
      >
        {messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">{text.chatEmpty}</p>
        ) : (
          messages.map((m, i) => (
            <div key={i}>
              <p className="text-sm text-muted-foreground">
                {m.role === "user" ? text.you : text.assistant}
              </p>
              <p
                lang={m.role === "assistant" ? "pt-BR" : undefined}
                className="whitespace-pre-line break-words"
              >
                {m.text}
              </p>
            </div>
          ))
        )}
        {request.isPending ? <p className="text-sm text-muted-foreground">{text.typing}</p> : null}
      </div>
      {request.isError ? (
        <div className="mb-4 grid justify-items-start gap-2">
          <Problem error={aiErrorKey(request.error)} text={text} />
          <Button type="button" variant="outline" onClick={() => request.mutate(messages)}>
            {text.retry}
          </Button>
        </div>
      ) : null}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Field label={text.message} className="flex-1">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={MESSAGE_MAX}
            autoComplete="off"
          />
        </Field>
        <Button type="submit" loading={request.isPending} disabled={!draft.trim()}>
          {text.send}
        </Button>
      </form>
    </SectionCard>
  );
}
