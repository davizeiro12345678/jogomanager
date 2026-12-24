import { Link, useLocation } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

import { ArticleHome } from "@/components/article-parts";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { PublicLinks } from "@/components/PublicLinks";

import { SiteFooter } from "@/components/SiteFooter";

import { DiscordLink } from "@/components/DiscordLink";
import { CREATOR } from "@/content/creator";
import { CreatorDetails } from "@/components/creator/CreatorDetails";
import { CONTATO_PATH as PATH, MODERATION_ANCHOR } from "@/lib/public-route-paths";
import { reportRoomFromSearch } from "@/lib/support-report-context";
import { useT } from "@/i18n/provider";
import { creatorMessages } from "@/i18n/creator-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { moderationReviewMessages } from "@/i18n/moderation-review-messages";

const CHANNELS = [
  {
    title: "Problema com uma compra",
    body: "Se um pacote foi pago e o benefício não apareceu, abra a página de compras e confira o estado do pedido. Se continuar pendente, entre em contato pelo e-mail principal com o número do pedido e a data aproximada. Não encaminhe dados de cartão.",
    to: "/compras" as const,
    cta: "Ver minhas compras",
  },
  {
    title: "Carreira travada ou progresso perdido",
    body: "Antes de alterar ou substituir a carreira, preserve as cópias locais e exporte o progresso quando a opção estiver disponível. Depois descreva clube, temporada, rodada, dispositivo e o estado de sincronização apresentado.",
    to: "/editor" as const,
    cta: "Abrir o editor",
  },
  {
    title: "Denúncia ou bloqueio no chat",
    body: "Toda mensagem tem a opção de denunciar e de bloquear o autor. As denúncias chegam diretamente para a moderação e são analisadas uma a uma; bloqueios valem na hora e escondem o técnico do seu chat.",
    to: "/chat" as const,
    cta: "Ir para o chat",
  },
  {
    title: "Privacidade e exclusão de conta",
    body: "Pedidos de acesso, correção, exportação ou exclusão de dados devem ser feitos pela conta cadastrada. A política explica quais dados existem e por quanto tempo ficam guardados.",
    to: "/privacidade" as const,
    cta: "Ler a política",
  },
  {
    title: "Sugerir clube, liga ou correção de elenco",
    body: "Faltou um clube da sua cidade ou um elenco está desatualizado? Você mesmo pode cadastrar clubes e jogadores, e as sugestões entram na fila de revisão da base oficial.",
    to: "/cadastro" as const,
    cta: "Cadastrar clube ou jogador",
  },
] as const;

const SupportTicketForm = lazy(() =>
  import("@/components/support/SupportTicketForm").then((module) => ({
    default: module.SupportTicketForm,
  })),
);

const ModerationReviewCenter = lazy(() =>
  import("@/components/support/ModerationReviewCenter").then((module) => ({
    default: module.ModerationReviewCenter,
  })),
);

export function ContatoPage() {
  const { lang } = useT();
  const copy = creatorMessages(lang);
  const moderationCopy = moderationReviewMessages(lang);
  // Render the same initial HTML on server and browser, then open contextually.
  const [supportOpen, setSupportOpen] = useState(false);
  const [moderationOpen, setModerationOpen] = useState(false);
  const hash = useLocation({ select: (location) => location.hash });
  useEffect(() => {
    if (hash === MODERATION_ANCHOR) setModerationOpen(true);
  }, [hash]);
  useEffect(() => {
    if (reportRoomFromSearch(window.location.search) !== null) setSupportOpen(true);
  }, []);
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>Contato e suporte</h1>
        <p className="article-intro">
          Escolha o assunto para chegar mais rápido a quem resolve. O prazo de resposta depende do
          volume de pedidos.
        </p>
        <p className="article-note">
          Página atualizada em{" "}
          <time dateTime="2026-11-08" lang={featureMessageLanguage(lang)}>
            {copy.updatedDate}
          </time>
          .
        </p>

        <section aria-labelledby="support-ticket-title" lang={featureMessageLanguage(lang)}>
          <h2 id="support-ticket-title">{copy.supportTitle}</h2>
          <p>{copy.supportDescription}</p>
          {supportOpen ? (
            <Suspense fallback={<p role="status">{copy.supportLoading}</p>}>
              <SupportTicketForm />
            </Suspense>
          ) : (
            <Button size="lg" onClick={() => setSupportOpen(true)}>
              {copy.supportStart}
            </Button>
          )}
        </section>

        <section
          id={MODERATION_ANCHOR}
          aria-label={moderationCopy.sectionAria}
          lang={featureMessageLanguage(lang)}
        >
          <h2>{moderationCopy.title}</h2>
          <p>{moderationCopy.centerIntro}</p>
          {moderationOpen ? (
            <Suspense fallback={<p role="status">{moderationCopy.loading}</p>}>
              <ModerationReviewCenter />
            </Suspense>
          ) : (
            <Button variant="outline" onClick={() => setModerationOpen(true)}>
              {moderationCopy.open}
            </Button>
          )}
        </section>

        <section>
          <h2>Contatos oficiais e comunidade</h2>
          <p>
            Para carreira, compras ou privacidade, prefira o e-mail principal. Se não receber
            resposta ou quiser falar de desenvolvimento, use o secundário.
          </p>
          <dl>
            <div>
              <dt>E-mail principal</dt>
              <dd>
                <a href={`mailto:${CREATOR.primaryEmail}`}>{CREATOR.primaryEmail}</a>
              </dd>
            </div>
            <div>
              <dt>E-mail secundário</dt>
              <dd>
                <a href={`mailto:${CREATOR.secondaryEmail}`}>{CREATOR.secondaryEmail}</a>
              </dd>
            </div>
            <div>
              <dt>WhatsApp</dt>
              <dd>
                <a href="https://wa.me/5527997294771" target="_blank" rel="noopener noreferrer">
                  +55 27 99729-4771
                </a>
              </dd>
            </div>
            <div>
              <dt>Comunidade no Discord</dt>
              <dd>
                <p>
                  Para táticas, dúvidas gerais e sugestões. É um espaço público, não um canal para
                  dados de conta. O perfil do criador lá é {CREATOR.discordUsername} (
                  {CREATOR.discordDisplayName}) e não substitui o suporte.
                </p>
              </dd>
            </div>
          </dl>
          <DiscordLink className={buttonVariants({ variant: "outline" })}>
            Entrar no servidor oficial
          </DiscordLink>
          <p>
            <strong>
              Nunca pedimos senha, código de verificação ou dados completos do cartão.
            </strong>{" "}
            Desconfie de qualquer pedido desse tipo em nome do jogo e não envie esses dados nem
            comprovantes com informações pessoais.
          </p>
        </section>

        <section>
          <h2>Ajude a reproduzir o problema</h2>
          <ol>
            <li>Informe a página, o aparelho e o navegador em que aconteceu.</li>
            <li>Descreva a ação, o resultado esperado e o que apareceu na tela.</li>
            <li>Para uma carreira, anote clube, temporada e rodada; guarde uma cópia exportada.</li>
            <li>
              Para compras, use o canal de atendimento e o número do pedido. Não publique
              comprovantes com dados pessoais no servidor.
            </li>
          </ol>
        </section>

        {CHANNELS.map((c) => (
          <section key={c.title}>
            <h2>{c.title}</h2>
            <p>{c.body}</p>
            <Link to={c.to} className={buttonVariants({ variant: "outline" })}>
              {c.cta}
            </Link>
          </section>
        ))}

        <CreatorDetails />
      </article>
      <PublicLinks exclude={PATH} />
      <SiteFooter path={PATH} />
    </main>
  );
}
