import { Link } from "@tanstack/react-router";

import { ArticleHome } from "@/components/article-parts";
import { buttonVariants } from "@/components/ui/button-variants";
import { PublicLinks } from "@/components/PublicLinks";

import { CREATOR } from "@/content/creator";
import { CreatorDetails } from "@/components/creator/CreatorDetails";

import { CommunityInvite } from "@/components/CommunityInvite";

import { SOBRE_PATH as PATH } from "@/lib/public-route-paths";

const BLOCKS = [
  {
    title: "O que é o jogo",
    body: "Um jogo de técnico de futebol que roda direto no navegador, sem instalar nada. Você assume um clube, escolhe a escalação e a tática, negocia contratações e acompanha cada partida em 3D, com narração, torcida e placar ao vivo.",
  },
  {
    title: "A carreira de técnico",
    body: "Cada temporada tem liga, copa, orçamento, salários, pressão da diretoria e humor da torcida. Ganhar títulos abre portas em clubes maiores; sequências ruins podem custar o emprego. O calendário avança dia a dia, com treinos, lesões e transferências.",
  },
  {
    title: "Partidas em 3D",
    body: "O estádio, o gramado, as arquibancadas e os jogadores são gerados pelo próprio jogo, com clima, horário e desgaste do campo. A qualidade se ajusta sozinha ao aparelho, então roda bem tanto no computador quanto no celular.",
  },
  {
    title: "Grátis e sem obrigação de pagar",
    body: "Dá para jogar uma carreira inteira sem gastar nada. As compras da loja são só atalhos: moedas, relatórios de olheiro, impulsos de treino e temas visuais. Nada disso é necessário para ganhar títulos.",
  },
  {
    title: "Seu progresso fica salvo",
    body: "Com conta, a carreira é guardada na nuvem e volta em qualquer aparelho. Sem internet, o jogo continua funcionando no próprio navegador e sincroniza assim que a conexão volta.",
  },
  {
    title: "Em português, com 39 idiomas",
    body: "O jogo nasceu em português do Brasil, com clubes e competições brasileiras, e pode ser jogado em dezenas de outros idiomas. Nomes, escudos e uniformes podem ser editados por você no modo editor.",
  },
];

// Dados de catálogo não entram no JS da página "Sobre". Consulte o catálogo no jogo.
export function SobrePage() {
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>Sobre o Pro Football Manager 3D</h1>
        <p className="article-intro">
          Um jogo de técnico de futebol feito para ser aberto e jogado na hora: escolha o clube,
          monte o time e viva a temporada inteira com as partidas acontecendo em 3D na sua frente.
        </p>
        <div className="article-actions">
          <Link to="/new" className={buttonVariants({ size: "lg" })}>
            Começar carreira
          </Link>
          <Link to="/guias" className={buttonVariants({ size: "lg", variant: "outline" })}>
            Ler os guias
          </Link>
        </div>

        {BLOCKS.map((b) => (
          <section key={b.title}>
            <h2>{b.title}</h2>
            <p>{b.body}</p>
          </section>
        ))}

        <section>
          <h2>Quem faz o jogo</h2>
          <p>
            O Pro Football Manager 3D é criado e mantido por <strong>{CREATOR.name}</strong>,{" "}
            {CREATOR.role.toLowerCase()}. Bastidores, novidades e vídeos das partidas saem no canal
            do YouTube.
          </p>
          <div className="article-actions">
            <a
              href={CREATOR.youtube}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              Canal {CREATOR.youtubeLabel}
            </a>
            <Link to="/criador" className={buttonVariants({ variant: "outline" })}>
              Sobre o criador
            </Link>
          </div>
        </section>

        <CreatorDetails />

        <section>
          <h2>Do primeiro teste ao seu projeto de clube</h2>
          <p>
            Experimente uma partida rápida para conhecer o jogo. Na carreira, comece com uma
            escalação equilibrada, confira o orçamento antes de contratar e mantenha uma cópia
            exportada do progresso. Os guias ajudam a aprofundar cada decisão; a comunidade é um
            espaço para compartilhar o que você aprendeu.
          </p>
        </section>
        <section aria-labelledby="sobre-escolher-modo">
          <h2 id="sobre-escolher-modo">Qual modo combina com o seu objetivo?</h2>
          <section aria-labelledby="sobre-carreira">
            <h3 id="sobre-carreira">Quero construir uma equipe por várias temporadas</h3>
            <p>
              Comece pela carreira de treinador: compare elenco, calendário e orçamento; defina
              metas e reveja as decisões depois das partidas. O catálogo de clubes e campeonatos
              pode mudar conforme a versão e os dados disponíveis.{" "}
              <Link to="/guias">Entenda a carreira</Link>.
            </p>
          </section>
          <section aria-labelledby="sobre-partida">
            <h3 id="sobre-partida">Quero experimentar o simulador primeiro</h3>
            <p>
              Na <Link to="/partida-rapida">partida rápida</Link>, teste esquemas e observe os
              movimentos em campo antes de iniciar uma temporada longa. Para avaliar desempenho,
              compare no mesmo aparelho e nas mesmas configurações gráficas.
            </p>
          </section>
          <section aria-labelledby="sobre-catalogo">
            <h3 id="sobre-catalogo">Onde conferir os dados realmente disponíveis?</h3>
            <p>
              Consulte as <Link to="/tabelas">tabelas e ligas</Link> e a seleção de clube dentro do
              jogo. Um registro no banco de dados não significa necessariamente que a equipe esteja
              jogável com elenco completo em todos os modos.
            </p>
          </section>
        </section>
      </article>
      <CommunityInvite />
      <PublicLinks exclude={PATH} />
    </main>
  );
}
