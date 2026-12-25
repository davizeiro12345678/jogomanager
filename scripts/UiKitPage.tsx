import { useState, type ReactNode } from "react";
import { ArrowRight, CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { DataTable, ScreenTabs, SectionCard } from "../src/components/game/screen-parts";
import { Alert, AlertContent, AlertDescription, AlertTitle } from "../src/components/ui/alert";
import { Button } from "../src/components/ui/button";
import type { ContentState } from "../src/components/ui/content-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../src/components/ui/dialog";
import { DialogBody } from "../src/components/ui/dialog-body";
import { Field } from "../src/components/ui/field";
import { HudBar } from "../src/components/ui/hud";
import { Input } from "../src/components/ui/input";
import { NativeSelect } from "../src/components/ui/native-select";
import { Textarea } from "../src/components/ui/textarea";
import { UiKitMotion } from "./UiKitMotion";

const loading: ContentState = { kind: "loading", rows: 2 };
const empty: ContentState = {
  kind: "empty",
  title: "Nenhuma proposta",
  hint: "Coloque um jogador à venda para receber ofertas.",
  action: <Button variant="outline">Abrir mercado</Button>,
};
const error: ContentState = {
  kind: "error",
  title: "Não foi possível carregar",
  hint: "Confira a conexão e tente de novo.",
  onRetry: () => undefined,
  detail: "GET /api/market 503",
};
const STATES: [string, ContentState | undefined][] = [
  ["normal", undefined],
  ["carregando", loading],
  ["vazio", empty],
  ["erro", error],
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12 border-t border-border pt-4">
      <h2 className="text-2xl">{title}</h2>
      <div className="mt-4 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
    </section>
  );
}
function State({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div data-state-name={name} className="grid min-w-0 content-start gap-2">
      <p className="text-muted-foreground">{name}</p>
      {children}
    </div>
  );
}

function Table({ state }: { state: ContentState | undefined }) {
  return (
    <DataTable label="Classificação" state={state}>
      <thead>
        <tr>
          <th scope="col">Clube</th>
          <th scope="col">Pts</th>
        </tr>
      </thead>
      <tbody>
        {[
          ["Flamengo", 14],
          ["Palmeiras", 13],
        ].map(([club, points]) => (
          <tr key={club}>
            <td>{club}</td>
            <td>{points}</td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}

function TabsDemo({ state }: { state: ContentState | undefined }) {
  const [tab, setTab] = useState("table");
  return (
    <ScreenTabs
      label="Liga"
      value={tab}
      onValueChange={setTab}
      state={state}
      tabs={[
        { value: "table", label: "Tabela" },
        { value: "rounds", label: "Rodadas" },
        { value: "cup", label: "Copa", disabled: true },
      ]}
    >
      <p>Conteúdo da aba aberta.</p>
    </ScreenTabs>
  );
}

/** The shared components in every state. Mounted by ui-kit.tsx for development only. */
export function UiKitPage() {
  return (
    <div className="career-shell">
      <main className="career-content file-page">
        <h1 className="text-4xl">Componentes comuns</h1>
        <p className="mt-2 text-muted-foreground">
          Cada componente nos estados normal, foco, pressionado, carregando, vazio, erro e
          desativado. Use a tecla Tab para ver o foco. No fim da página, cada movimento tem um botão
          que o dispara.
        </p>

        <Group title="Botão">
          <State name="normal">
            <Button>Ir para o jogo</Button>
            <Button variant="outline">Ver tabela</Button>
            <Button variant="secondary">Elogiar</Button>
            <Button variant="destructive">Apagar carreira</Button>
          </State>
          <State name="foco e pressionado">
            <Button id="kit-focus">Foco pelo teclado</Button>
            <Button id="kit-press" variant="outline">
              Pressionado
            </Button>
          </State>
          <State name="carregando">
            <Button loading>Salvando</Button>
            <Button loading variant="outline">
              Salvando
            </Button>
          </State>
          <State name="desativado">
            <Button disabled>Ir para o jogo</Button>
            <Button disabled variant="outline">
              Ver tabela
            </Button>
          </State>
        </Group>

        <Group title="Campo">
          <State name="normal">
            <Field label="Nome do treinador" hint="Até 24 letras.">
              <Input defaultValue="Marina Duarte" />
            </Field>
            <Field label="Setor">
              <NativeSelect>
                <option>Todos os setores</option>
              </NativeSelect>
            </Field>
          </State>
          <State name="erro">
            <Field label="Nome do treinador" error="Escreva um nome para continuar.">
              <Input defaultValue="" />
            </Field>
          </State>
          <State name="carregando">
            <Field label="Código do cupom" busy hint="Conferindo o código.">
              <Input defaultValue="GOL10" />
            </Field>
          </State>
          <State name="desativado e vazio">
            <Field label="Mensagem" disabled hint="Disponível depois da partida.">
              <Textarea placeholder="Escreva aqui" />
            </Field>
          </State>
        </Group>

        <Group title="Cartão">
          {STATES.map(([name, state]) => (
            <State key={name} name={name}>
              <SectionCard
                title="Propostas"
                state={state}
                action={
                  <a className="file-card-link" href="#cartao">
                    Ver todas <ArrowRight size={16} aria-hidden="true" />
                  </a>
                }
              >
                <p>Duas propostas esperando resposta.</p>
              </SectionCard>
            </State>
          ))}
          <State name="desativado">
            <SectionCard title="Copa continental" locked="Abre quando o clube se classificar.">
              <Button>Ver chave</Button>
            </SectionCard>
          </State>
        </Group>

        <Group title="Tabela">
          {STATES.map(([name, state]) => (
            <State key={name} name={name}>
              <Table state={state} />
            </State>
          ))}
        </Group>

        <Group title="Abas">
          {STATES.map(([name, state]) => (
            <State key={name} name={name}>
              <TabsDemo state={state} />
            </State>
          ))}
        </Group>

        <Group title="Aviso">
          <State name="informação">
            <Alert variant="info">
              <Info />
              <AlertContent>
                <AlertTitle>Janela aberta</AlertTitle>
                <AlertDescription>O mercado fecha em 3 rodadas.</AlertDescription>
              </AlertContent>
            </Alert>
          </State>
          <State name="sucesso">
            <Alert variant="success">
              <CircleCheck />
              <AlertContent>Carreira salva neste aparelho.</AlertContent>
            </Alert>
          </State>
          <State name="atenção, com ação">
            <Alert variant="warning">
              <TriangleAlert />
              <AlertContent>
                <AlertTitle>2 titulares fora</AlertTitle>
                <AlertDescription>Escolha os substitutos antes do jogo.</AlertDescription>
              </AlertContent>
              <Button size="sm" variant="outline">
                Revisar
              </Button>
            </Alert>
          </State>
          <State name="erro">
            <Alert variant="destructive">
              <CircleAlert />
              <AlertContent>
                <AlertTitle>A cópia na nuvem falhou</AlertTitle>
                <AlertDescription>Sua carreira continua salva aqui.</AlertDescription>
              </AlertContent>
            </Alert>
          </State>
        </Group>

        <Group title="Barra de progresso">
          <State name="normal">
            <HudBar label="Moral média" value={89} tone="good" />
            <HudBar label="Condição" value={58} tone="warn" />
            <HudBar label="Confiança" value={22} tone="bad" />
          </State>
          <State name="vazio">
            <HudBar label="Ampliações" value={0} />
          </State>
          <State name="carregando">
            <HudBar label="Baixando o estádio" value={null} />
          </State>
        </Group>

        <Group title="Janela">
          {STATES.map(([name, state]) => (
            <State key={name} name={name}>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" data-kit-dialog={name}>
                    Abrir janela
                  </Button>
                </DialogTrigger>
                <DialogContent className="career-shell">
                  <DialogHeader>
                    <DialogTitle>Renovar contrato</DialogTitle>
                    <DialogDescription>Pedro, atacante, 28 anos.</DialogDescription>
                  </DialogHeader>
                  <DialogBody state={state}>
                    <p>Salário pedido: €438k por semana, por dois anos.</p>
                  </DialogBody>
                  <DialogFooter>
                    <Button disabled={state !== undefined}>Assinar</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </State>
          ))}
        </Group>

        <UiKitMotion />
      </main>
    </div>
  );
}
