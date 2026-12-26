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
import { Button } from "@/components/ui/button";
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
} from "@/components/game/screen-parts";

/**
 * Estado padrão de "sem carreira": navegação do jogo + cartão com explicação
 * e caminho para começar. Substitui os 18 blocos artesanais espalhados.
 */
export function NoCareer({
  hint,
  loading = false,
  title,
}: {
  hint?: string;
  loading?: boolean;
  /** Names a page that has no visible heading of its own while the career is read. */
  title?: string;
}) {
  const { t, lang } = useT();
  if (loading) {
    return (
      <GameShell career={null}>
        {title ? <h1 className="sr-only">{title}</h1> : null}
        <SkeletonRows label={careerScreenMessages(lang).loadingCareer} />
      </GameShell>
    );
  }
  return (
    <GameShell career={null}>
      <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center py-6 text-center">
        <h1 className="font-display text-2xl">{t("screen.noCareer")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{hint ?? t("screen.noCareerHint")}</p>
        <Button asChild className="mt-6">
          <Link to="/new">{t("screen.startCareer")}</Link>
        </Button>
        <Button asChild variant="ghost" className="mt-2">
          <Link to="/partida-rapida">{t("screen.quickMatch")}</Link>
        </Button>
      </div>
    </GameShell>
  );
}
