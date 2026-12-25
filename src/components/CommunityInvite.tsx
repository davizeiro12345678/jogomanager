import { buttonVariants } from "@/components/ui/button-variants";
import { DiscordLink } from "./DiscordLink";

export { DiscordLink } from "./DiscordLink";

// Only the full community section needs this editorial copy.
const COMMUNITY_TOPICS = [
  {
    title: "Encontre um rival",
    text: "Conheça outros treinadores, combine partidas e compartilhe o código da sua sala.",
  },
  {
    title: "Troque ideias",
    text: "Converse sobre formações, contratações e os desafios da sua carreira.",
  },
  {
    title: "Ajude a construir o jogo",
    text: "Mande sugestões, conte problemas e acompanhe as novidades.",
  },
] as const;

export function CommunityInvite({ compact = false }: { compact?: boolean }) {
  return (
    <section
      aria-label="Comunidade no Discord"
      className="grid gap-4 border-t border-border pt-8 text-base"
    >
      <h2 className="font-display text-2xl leading-tight">Jogue com a comunidade</h2>
      <p>
        No nosso Discord você encontra outros treinadores, troca táticas e mostra a história do seu
        clube.
      </p>
      {compact ? null : (
        <div className="grid gap-6 md:grid-cols-3">
          {COMMUNITY_TOPICS.map((topic) => (
            <div key={topic.title}>
              <h3 className="font-display text-lg">{topic.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{topic.text}</p>
            </div>
          ))}
        </div>
      )}
      <DiscordLink
        className={buttonVariants({ variant: "outline", className: "justify-self-start" })}
      >
        Entrar na comunidade
      </DiscordLink>
      <p className="text-sm text-muted-foreground">
        O convite abre em outra aba. Respeite os outros jogadores e não compartilhe dados pessoais.
      </p>
    </section>
  );
}
