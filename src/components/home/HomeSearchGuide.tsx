import { Link } from "@tanstack/react-router";

/**
 * Server-rendered editorial copy for the home page. It answers what visitors
 * search for ("jogo de técnico de futebol", "jogo grátis de futebol") with
 * facts about this game, so the page is not only a hero and buttons.
 */
export function HomeSearchGuide() {
  return (
    <>
      <section className="home-guide" aria-labelledby="home-what-is">
        <h2 id="home-what-is">Um jogo de técnico de futebol grátis, direto no navegador</h2>
        <div className="home-guide-columns">
          <p>
            No jogomanager você não controla o jogador com o polegar: você é o técnico. Escolhe quem
            joga, como o time se posiciona, quem contratar e quando poupar um atleta cansado. Depois
            assiste às suas decisões ganharem forma numa partida em 3D, lance a lance, com narração
            em português.
          </p>
          <p>
            É um jogo grátis de futebol que abre no celular ou no computador sem instalar nada e sem
            cadastro obrigatório. A carreira fica salva no próprio aparelho e continua funcionando
            sem internet; com uma conta, você também pode guardar uma cópia na nuvem. A loja é
            opcional.
          </p>
        </div>
      </section>

      <section className="home-guide" aria-labelledby="home-real-football">
        <h2 id="home-real-football">Futebol real como ponto de partida</h2>
        <p>
          O catálogo reúne clubes e ligas de vários países, do Brasileirão às ligas europeias,
          americanas e asiáticas. Fora do jogo, as{" "}
          <Link to="/tabelas">tabelas de classificação</Link> mostram a temporada atual de
          campeonatos como a{" "}
          <Link to="/tabelas/$slug" params={{ slug: "brasileirao-serie-a" }}>
            Série A do Brasileirão
          </Link>{" "}
          e a{" "}
          <Link to="/tabelas/$slug" params={{ slug: "premier-league" }}>
            Premier League
          </Link>
          , com artilharia, forma recente e desempenho em casa e fora. É uma boa forma de escolher o
          clube que você quer comandar.
        </p>
        <p>
          Quer comparar com outros jogos de manager? O{" "}
          <Link to="/comparativo-jogos-manager">comparativo</Link> mostra onde o jogomanager se sai
          melhor e onde os simuladores de PC vão mais fundo. Para aprender a jogar, comece pelo guia
          de <Link to="/melhores-formacoes">formações</Link> e pelo{" "}
          <Link to="/glossario-do-futebol">glossário tático</Link>.
        </p>
      </section>
    </>
  );
}
