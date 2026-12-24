// ============================================================================
//  screen-kit.ts
//  Kit de telas do jogo: os mesmos blocos em todas as telas.
//
//  Antes cada uma das 18 telas de carreira desenhava o seu próprio "sem
//  carreira" — alguns com botão, outros sem, uns com cartão, outros com texto
//  solto. O resultado era um jogo que parecia 18 jogos diferentes nos estados
//  de borda (vazio, erro, carregando), que são justamente os que o jogador vê
//  quando algo dá errado.
//
//  Regras do kit:
//   - todo estado vazio tem UMA ação clara (nunca beco sem saída);
//   - todo erro tem "tentar de novo" (nunca tela morta);
//   - todo carregamento anuncia para leitor de tela (`aria-busy`);
//   - todo botão tem 44px de altura mínima (toque no celular).
// ============================================================================

import { Link } from "@tanstack/react-router";

import { GameShell } from "@/components/game/GameShell";
import { SkeletonRows } from "@/components/ui/content-state";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { useT } from "@/i18n/provider";

export { EmptyState, ErrorPanel, SkeletonRows } from "@/components/ui/content-state";
export {
  DataTable,
  PrimaryButton,
  PrimaryLink,
  ScreenHeader,
  ScreenTabs,
  SectionCard,
  StatStrip,
} from "@/components/game/screen-parts";

/** Altura mínima de toque (44px) usada em todos os botões do kit. */
const TOUCH = "min-h-11";

/**
 * Estado padrão de "sem carreira": navegação do jogo + cartão com explicação
 * e caminho para começar. Substitui os 18 blocos artesanais espalhados.
 */
export function NoCareer({ hint, loading = false }: { hint?: string; loading?: boolean }) {
  const { t, lang } = useT();
  if (loading) {
    return (
      <GameShell career={null}>
        <SkeletonRows label={careerScreenMessages(lang).loadingCareer} />
      </GameShell>
    );
  }
  return (
    <GameShell career={null}>
      <div className="mx-auto flex min-h-[calc(100dvh-19rem)] w-full max-w-md flex-col items-center justify-center px-6 py-6 pb-28 text-center xl:min-h-[70vh] xl:pb-8">
        <p
          aria-hidden="true"
          className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 font-display text-3xl"
        >
          ⚽
        </p>
        <h1 className="mt-4 font-display text-2xl uppercase tracking-wide">
          {t("screen.noCareer")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{hint ?? t("screen.noCareerHint")}</p>
        <Link
          to="/new"
          className={`mt-6 inline-flex ${TOUCH} items-center rounded-xl bg-primary px-6 font-display text-sm uppercase tracking-wider text-primary-foreground transition-transform hover:scale-[1.02] motion-reduce:transform-none`}
        >
          {t("screen.startCareer")}
        </Link>
        <Link
          to="/partida-rapida"
          className={`mt-2 inline-flex ${TOUCH} items-center rounded-xl px-6 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline`}
        >
          {t("screen.quickMatch")}
        </Link>
      </div>
    </GameShell>
  );
}
