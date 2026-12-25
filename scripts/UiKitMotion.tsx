import { useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { ScreenTabs } from "../src/components/game/screen-parts";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../src/components/ui/accordion";
import { Alert, AlertContent } from "../src/components/ui/alert";
import { Button } from "../src/components/ui/button";
import { ChangingNumber } from "../src/components/ui/changing-number";
import { Checkbox } from "../src/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../src/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../src/components/ui/dropdown-menu";
import { HudBar } from "../src/components/ui/hud";
import { Popover, PopoverContent, PopoverTrigger } from "../src/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "../src/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../src/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "../src/components/ui/sheet";
import { Toaster } from "../src/components/ui/sonner";
import { SpecialMoment } from "../src/components/ui/special-moment";
import type { Moment, MomentKind } from "../src/components/ui/special-moment-rules";
import { Switch } from "../src/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../src/components/ui/tooltip";
import { useListMotion } from "../src/components/ui/use-list-motion";
import { useSpecialMoment } from "../src/components/ui/use-special-moment";
import { useAccessibility } from "../src/hooks/useAccessibility";
import { LANG_NAMES, useT, type Lang } from "../src/i18n/provider";

function Case({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div data-motion-case={name} className="grid min-w-0 content-start gap-3">
      <h3 className="text-lg">{name}</h3>
      {children}
    </div>
  );
}

const LANGUAGES: Lang[] = ["pt-BR", "en", "es", "ar"];

function Controls({ rtl, setRtl }: { rtl: boolean; setRtl: (rtl: boolean) => void }) {
  const { reducedMotion, update } = useAccessibility();
  const { lang, setLang } = useT();
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Button
        variant={reducedMotion ? "default" : "outline"}
        aria-pressed={reducedMotion}
        data-kit="reduced"
        onClick={() => update({ motion: reducedMotion ? "full" : "reduced" })}
      >
        Movimento reduzido
      </Button>
      <Button
        variant={rtl ? "default" : "outline"}
        aria-pressed={rtl}
        data-kit="rtl"
        onClick={() => {
          // Windows and menus are drawn outside this section and follow <html>.
          document.documentElement.dir = rtl ? "ltr" : "rtl";
          setRtl(!rtl);
        }}
      >
        Da direita para a esquerda
      </Button>
      {LANGUAGES.map((each) => (
        <Button
          key={each}
          variant={each === lang ? "default" : "outline"}
          aria-pressed={each === lang}
          data-kit={`lang-${each}`}
          onClick={() => setLang(each)}
        >
          {LANG_NAMES[each]}
        </Button>
      ))}
    </div>
  );
}

const TABS = [
  { value: "table", label: "Tabela" },
  { value: "rounds", label: "Todas as rodadas" },
  { value: "scorers", label: "Artilharia" },
];

function TabsCase() {
  const [tab, setTab] = useState("table");
  return (
    <ScreenTabs label="Liga" value={tab} onValueChange={setTab} tabs={TABS}>
      <p>Conteúdo de {TABS.find(({ value }) => value === tab)?.label}.</p>
    </ScreenTabs>
  );
}

function ValueCase() {
  const [value, setValue] = useState(58);
  return (
    <>
      <div className="text-3xl font-bold">
        <ChangingNumber value={value} format={(n) => `€${n}M`} />
      </div>
      <HudBar label="Condição" value={value} tone={value > 60 ? "good" : "warn"} />
      <div className="flex gap-2">
        <Button data-kit="more" onClick={() => setValue((now) => Math.min(100, now + 9))}>
          Aumentar
        </Button>
        <Button
          data-kit="less"
          variant="outline"
          onClick={() => setValue((now) => Math.max(0, now - 9))}
        >
          Diminuir
        </Button>
      </div>
    </>
  );
}

const OFFERS = ["Pedro", "Marcos", "Rafael", "Danilo", "Vitor", "Gabriel", "Luan", "Igor"];

function ListCase() {
  const list = useListMotion<HTMLUListElement>();
  const next = useRef(4);
  const [offers, setOffers] = useState([0, 1, 2, 3]);
  const add = () => {
    const id = next.current++;
    setOffers((now) => [id, ...now]);
  };
  return (
    <>
      <ul ref={list} data-kit="list" className="grid gap-2">
        {offers.map((id) => (
          <li
            key={id}
            className="surface-card flex items-center justify-between rounded-xl border border-border p-2 ps-4"
          >
            {OFFERS[id % OFFERS.length]} {id + 1}
            <Button
              variant="outline"
              aria-label={`Recusar a proposta ${id + 1}`}
              data-kit="remove"
              onClick={() => setOffers((now) => now.filter((each) => each !== id))}
            >
              Recusar
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button data-kit="add" onClick={add}>
          Nova proposta
        </Button>
        <Button
          data-kit="sort"
          variant="outline"
          onClick={() => setOffers((now) => [...now].reverse())}
        >
          Inverter a ordem
        </Button>
      </div>
    </>
  );
}

const MOMENTS: [MomentKind, string, Moment["values"]][] = [
  ["goal", "Gol", { name: "Pedro", minute: 78 }],
  ["win", "Vitória", { gf: 2, ga: 0, name: "Vasco" }],
  ["signing", "Contratação", { name: "Rafael Nunes" }],
  ["promotion", "Subida", { name: "Brasileirão Série A" }],
  ["title", "Título", { name: "Brasileirão Série B", season: 3, league: "Brasileirão Série A" }],
];

function MomentCase() {
  const [moment, setMoment] = useState<Moment | null>(null);
  const count = useRef(0);
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Dura até 0,9 segundo. Toque na tela ou aperte uma tecla para pular.
      </p>
      <div className="flex flex-wrap gap-2">
        {MOMENTS.map(([kind, label, values]) => (
          <Button
            key={kind}
            variant="outline"
            data-kit={`moment-${kind}`}
            onClick={() => setMoment({ id: `${kind}:${count.current++}`, kind, values })}
          >
            {label}
          </Button>
        ))}
      </div>
      <SpecialMoment moment={moment} onDone={() => setMoment(null)} />
    </>
  );
}

const SAVED_WEEK = "kit.week";

/** The rule at work: a saved week, a win in it, and a page that may be reloaded. */
function SavedMomentCase() {
  const [week, setWeek] = useState(() => Number(localStorage.getItem(SAVED_WEEK) ?? 1));
  const win: Moment = {
    id: `win:${week}`,
    kind: "win",
    values: { gf: 1, ga: 0, name: "Vasco" },
  };
  const { moment, done } = useSpecialMoment("career:kit", week, week > 1 ? [win] : []);
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Semana salva: <strong data-kit="week">{week}</strong>. Recarregue a página: a vitória já
        mostrada não volta.
      </p>
      <Button
        data-kit="win-week"
        onClick={() => {
          localStorage.setItem(SAVED_WEEK, String(week + 1));
          setWeek(week + 1);
        }}
      >
        Vencer a próxima partida
      </Button>
      <SpecialMoment moment={moment} onDone={done} />
    </>
  );
}

function NoticeCase() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button data-kit="notice" variant="outline" onClick={() => setShown((now) => !now)}>
          {shown ? "Fechar aviso" : "Mostrar aviso"}
        </Button>
        <Button data-kit="toast" onClick={() => toast.success("Carreira salva neste aparelho.")}>
          Salvar
        </Button>
      </div>
      {shown ? (
        <Alert variant="warning" data-kit="notice-box">
          <AlertContent>2 titulares fora. Escolha os substitutos antes do jogo.</AlertContent>
        </Alert>
      ) : null}
    </>
  );
}

/** Every movement of the interface, each with a button that sets it off. */
export function UiKitMotion() {
  const [rtl, setRtl] = useState(false);
  return (
    <section id="movimento" dir={rtl ? "rtl" : "ltr"} className="mt-12 border-t border-border pt-4">
      <h2 className="text-2xl">Movimento</h2>
      <p className="mt-2 text-muted-foreground">
        Só posição, escala e opacidade: 150 ms no toque, 240 ms na entrada, 160 ms na saída.
      </p>
      <Controls rtl={rtl} setRtl={setRtl} />
      <div className="mt-6 grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
        <Case name="Botão e link">
          <div className="flex flex-wrap gap-2">
            <Button data-kit="press">Aperte e segure</Button>
            <Button data-kit="press-outline" variant="outline">
              Contorno
            </Button>
          </div>
        </Case>
        <Case name="Abas">
          <TabsCase />
        </Case>
        <Case name="Números e barra">
          <ValueCase />
        </Case>
        <Case name="Lista">
          <ListCase />
        </Case>
        <Case name="Janela e gaveta">
          <div className="flex flex-wrap gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" data-kit="dialog">
                  Janela
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogTitle>Renovar contrato</DialogTitle>
                <DialogDescription>Pedro, atacante, 28 anos.</DialogDescription>
              </DialogContent>
            </Dialog>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" data-kit="sheet">
                  Gaveta
                </Button>
              </SheetTrigger>
              <SheetContent closeLabel="Fechar">
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription>Elenco, táticas e mercado.</SheetDescription>
              </SheetContent>
            </Sheet>
          </div>
        </Case>
        <Case name="Menus e dica">
          <div className="flex flex-wrap gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" data-kit="menu">
                  Menu <ChevronDown aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem>Emprestar</DropdownMenuItem>
                <DropdownMenuItem>Vender</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" data-kit="popover">
                  Painel
                </Button>
              </PopoverTrigger>
              <PopoverContent>Condição média: 82%.</PopoverContent>
            </Popover>
            <TooltipProvider delayDuration={0}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" data-kit="tooltip">
                    Dica
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Nível de 0 a 99</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </Case>
        <Case name="Seleção">
          <Select defaultValue="433">
            <SelectTrigger aria-label="Formação" data-kit="select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="433">4-3-3</SelectItem>
              <SelectItem value="442">4-4-2</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex flex-wrap items-center gap-4">
            <Checkbox aria-label="Só disponíveis" data-kit="checkbox" />
            <Switch aria-label="Sons do estádio" data-kit="switch" />
            <RadioGroup defaultValue="a" aria-label="Intensidade" className="flex gap-4">
              <RadioGroupItem value="a" aria-label="Leve" />
              <RadioGroupItem value="b" aria-label="Intensa" data-kit="radio" />
            </RadioGroup>
          </div>
        </Case>
        <Case name="Sanfona">
          <Accordion type="single" collapsible>
            <AccordionItem value="a">
              <AccordionTrigger data-kit="accordion">Como subir de divisão?</AccordionTrigger>
              <AccordionContent>Termine entre os quatro primeiros.</AccordionContent>
            </AccordionItem>
          </Accordion>
          <details>
            <summary data-kit="details" className="cursor-pointer py-2">
              Detalhe técnico
            </summary>
            <p>GET /api/market 503</p>
          </details>
        </Case>
        <Case name="Aviso">
          <NoticeCase />
        </Case>
        <Case name="Momento especial">
          <MomentCase />
        </Case>
        <Case name="Momento a partir da carreira salva">
          <SavedMomentCase />
        </Case>
      </div>
      <Toaster position="top-center" richColors />
    </section>
  );
}
