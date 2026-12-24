import { Link } from "@tanstack/react-router";

import { ArticleHome } from "@/components/article-parts";
import { PublicLinks } from "@/components/PublicLinks";
import { buttonVariants } from "@/components/ui/button-variants";
import { JOGO_DE_MANAGER_DE_FUTEBOL_PATH as PATH } from "@/lib/public-route-paths";

export function Page() {
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>Jogo de manager de futebol grátis online em 3D</h1>
        <p className="article-intro">
          O Pro Football Manager 3D roda direto no navegador: você assume o comando de um clube,
          decide contratações, escala o time, escolhe a tática e assiste aos 90 minutos com
          jogadores em 3D. Conheça os clubes e campeonatos disponíveis no modo carreira; as opções
          variam conforme o modo e os dados integrados. Você pode começar sem criar conta.
        </p>

        <div className="article-actions">
          <Link to="/new" className={buttonVariants({ size: "lg" })}>
            Começar carreira
          </Link>
          <Link to="/tabelas" className={buttonVariants({ size: "lg", variant: "outline" })}>
            Ver as ligas
          </Link>
        </div>

        <h2>Como funciona</h2>
        <ol>
          <li>
            <h3>Escolha o clube</h3>
            <p>
              Clubes com força acima de 85 cobram título já na primeira temporada; entre 70 e 78 a
              diretoria dá tempo para você construir um projeto.
            </p>
          </li>
          <li>
            <h3>Monte o elenco</h3>
            <p>22 a 26 jogadores é o equilíbrio entre folha salarial e segurança contra lesões.</p>
          </li>
          <li>
            <h3>Defina a tática</h3>
            <p>
              Formação, mentalidade, altura da linha e ritmo mudam o comportamento do time dentro da
              partida.
            </p>
          </li>
          <li>
            <h3>Assista ou pule</h3>
            <p>Veja o jogo em 3D com câmera de transmissão ou simule o resultado em segundos.</p>
          </li>
        </ol>

        <h2>Precisa instalar ou pagar?</h2>
        <p>
          Não. O jogo é gratuito e roda no navegador do computador ou do celular. A conta é
          opcional: jogando como convidado a carreira fica salva no próprio aparelho; criando conta,
          ela é salva na nuvem e você continua de onde parou em qualquer lugar.
        </p>

        <h2>Próximos passos</h2>
        <p>
          Se é sua primeira carreira, comece pelo{" "}
          <Link to="/guias">passo a passo para novos treinadores</Link> e depois estude as{" "}
          <Link to="/melhores-formacoes">táticas e formações</Link>.
        </p>

        <section aria-labelledby="manager-decisoes">
          <h2 id="manager-decisoes">O que faz um treinador no Pro Football Manager 3D?</h2>
          <p>
            Ser técnico não é apenas escolher a escalação. Você precisa conciliar resultados,
            condição dos atletas, dinheiro e desenvolvimento do elenco. Uma mudança tática que
            funciona contra um rival pode deixar espaços contra outro: o desafio está em observar a
            partida e adaptar o planejamento às necessidades do clube.
          </p>
          <div className="article-grid">
            {[
              {
                title: "Escolha do clube e objetivos",
                detail:
                  "Comece por um desafio compatível com sua experiência. Analise a qualidade do elenco, as posições descobertas e as expectativas da temporada antes de aceitar a missão.",
              },
              {
                title: "Formações e instruções",
                detail:
                  "Organize os setores, experimente diferentes esquemas e observe onde o adversário encontra espaço. Compare alterações de mentalidade, pressão e substituições.",
              },
              {
                title: "Elenco e contratações",
                detail:
                  "Compare idade, posição, nota, potencial e custo. Evite gastar toda a verba em um nome quando o time precisa de reforços em mais de uma posição.",
              },
              {
                title: "Partidas e acompanhamento",
                detail:
                  "Assista ao confronto em 3D ou use as opções de simulação disponíveis. Avalie o que mudou em campo antes de tomar a próxima decisão.",
              },
            ].map((item) => (
              <div key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="manager-primeira-temporada">
          <h2 id="manager-primeira-temporada">Exemplo prático: sua primeira temporada</h2>
          <p>
            Imagine que você assumiu um clube de meio de tabela. O elenco tem bons atacantes, mas
            apenas um lateral disponível e pouco orçamento. Em vez de contratar outro centroavante
            famoso, um plano sustentável começa pela posição mais vulnerável. É uma situação
            ilustrativa, não um resultado pré-programado.
          </p>
          <ol>
            <li>
              <strong>Antes da estreia:</strong> confira as posições e a condição física, defina uma
              formação simples e preserve parte da verba.
            </li>
            <li>
              <strong>Após três partidas:</strong> analise os espaços cedidos e a qualidade das
              chances criadas. Faça uma alteração por vez para entender o efeito.
            </li>
            <li>
              <strong>Na janela de transferências:</strong> compare alternativas para o setor
              carente, incluindo salário e perspectiva de evolução.
            </li>
            <li>
              <strong>Na metade da temporada:</strong> revise as metas, o equilíbrio financeiro e o
              desempenho contra adversários de diferentes níveis.
            </li>
            <li>
              <strong>Antes da próxima temporada:</strong> identifique contratações que deram certo
              e exporte uma cópia da carreira.
            </li>
          </ol>
        </section>

        <section aria-labelledby="manager-escolher">
          <h2 id="manager-escolher">Como escolher entre carreira, partida rápida e multiplayer</h2>
          <div>
            <p>
              <strong>Carreira de treinador:</strong> é a escolha para quem gosta de decisões
              acumuladas ao longo de várias rodadas, planejamento e evolução de um clube.{" "}
              <Link to="/new">Criar treinador</Link>.
            </p>
            <p>
              <strong>Partida rápida:</strong> é ideal para conhecer o ritmo da simulação e testar
              um confronto antes de dedicar tempo a uma temporada.{" "}
              <Link to="/partida-rapida">Experimentar uma partida</Link>.
            </p>
            <p>
              <strong>Multiplayer:</strong> permite organizar confrontos com outras pessoas. Confira
              as condições de conexão e a disponibilidade do modo antes de entrar.{" "}
              <Link to="/multiplayer">Conhecer multiplayer</Link>.
            </p>
            <p>
              <strong>Carreira de jogador:</strong> concentra a experiência na trajetória de um
              atleta. Consulte a página do modo para saber os recursos disponíveis nesta versão.{" "}
              <Link to="/jogador">Ver carreira de jogador</Link>.
            </p>
          </div>
        </section>

        <section aria-labelledby="manager-dados">
          <h2 id="manager-dados">
            Clubes reais, catálogo de dados e ligas jogáveis: qual é a diferença?
          </h2>
          <p>
            A plataforma reúne informações de clubes, atletas e competições de diferentes fontes.
            Estar cadastrado na base não significa automaticamente que um clube tenha elenco
            completo, estádio específico ou esteja selecionável em todos os modos. Para escolher seu
            desafio, consulte as opções mostradas dentro do próprio jogo e veja as
            <Link to="/tabelas"> ligas apresentadas</Link>. As{" "}
            <Link to="/tabelas">tabelas reais</Link> são um recurso informativo separado da
            simulação da sua carreira.
          </p>
        </section>

        <section aria-labelledby="manager-saves">
          <h2 id="manager-saves">Como salvar sua carreira e evitar perder progresso</h2>
          <p>
            Ao começar como convidado, seus dados podem ficar associados ao navegador e ao
            dispositivo atual. Uma conta oferece recursos de sincronização quando a conexão está
            disponível, mas é importante confirmar o estado do save antes de alternar aparelhos,
            limpar dados locais ou substituir uma carreira existente.
          </p>
          <p>
            Faça exportações periódicas como cópia de segurança, sobretudo antes de testar mudanças
            importantes. Leia o <Link to="/jogar-offline">guia de uso offline</Link> para conhecer
            as limitações e as recomendações de backup.
          </p>
        </section>

        <section aria-labelledby="manager-treinamento">
          <h2 id="manager-treinamento">Como tomar decisões melhores em cinco rodadas</h2>
          <p>
            Acompanhe um exemplo hipotético: seu time recebe muitos contra-ataques, mas cria boas
            chances pelos lados. Em vez de mudar tudo ao mesmo tempo, estabeleça um objetivo
            observável para cada rodada. O resultado depende dos jogadores e da simulação.
          </p>
          <section aria-labelledby="manager-diagnostico">
            <h3 id="manager-diagnostico">Rodadas 1 e 2: identifique o problema real</h3>
            <p>
              Observe se a perda de bola acontece no meio ou no ataque e se o adversário encontra
              espaço entre seus zagueiros e volantes. Diferencie um erro isolado de um padrão.
            </p>
            <section aria-labelledby="manager-indicadores">
              <h4 id="manager-indicadores">Indicadores úteis para comparar partidas</h4>
              <p>
                Registre finalizações criadas e concedidas, posse quando disponível, cartões,
                cansaço e os momentos em que as chances aconteceram. Use a mesma definição para cada
                indicador e não trate uma única partida como prova definitiva.
              </p>
              <section aria-labelledby="manager-indicador-limite">
                <h5 id="manager-indicador-limite">Quando não há estatística suficiente</h5>
                <p>
                  Se a versão não mostrar uma métrica, use a observação em 3D e registre a
                  incerteza. Não invente números para completar a análise.
                </p>
              </section>
            </section>
          </section>
          <section aria-labelledby="manager-experimento">
            <h3 id="manager-experimento">Rodadas 3 e 4: faça um teste controlado</h3>
            <p>
              Mantenha a formação e altere apenas a pressão ou a altura da linha conforme as
              instruções disponíveis. Compare o comportamento com o jogo anterior, lembrando que os
              adversários não são idênticos. Use o <Link to="/melhores-formacoes">guia tático</Link>{" "}
              para avaliar prós e contras.
            </p>
          </section>
          <section aria-labelledby="manager-revisao">
            <h3 id="manager-revisao">Rodada 5: escolha o próximo investimento</h3>
            <p>
              Se a proteção defensiva melhorou mas falta profundidade, priorize um reforço que cubra
              a função específica, não apenas o atleta com maior nota geral. Compare custo total de
              contrato e o impacto no banco antes de contratar. Veja{" "}
              <Link to="/planejamento-de-elenco">planejamento do elenco</Link>.
            </p>
          </section>
        </section>

        <section aria-labelledby="manager-faq">
          <h2 id="manager-faq">Dúvidas comuns de quem está começando</h2>
          <dl>
            <div>
              <dt>Preciso instalar o jogo?</dt>
              <dd>
                Não para jogar pela web: abra o site em um navegador compatível. O desempenho do 3D
                depende do dispositivo e do navegador.
              </dd>
            </div>
            <div>
              <dt>Qual é a melhor formação?</dt>
              <dd>
                Não existe uma resposta universal. O melhor esquema depende dos jogadores
                disponíveis e do adversário. Veja o{" "}
                <Link to="/melhores-formacoes">comparativo de formações</Link>.
              </dd>
            </div>
            <div>
              <dt>É possível jogar gratuitamente?</dt>
              <dd>
                Existe acesso gratuito aos modos básicos. Produtos opcionais da loja devem ter
                preços e condições consultados antes da compra.
              </dd>
            </div>
            <div>
              <dt>Onde encontro ajuda?</dt>
              <dd>
                Consulte as <Link to="/perguntas-frequentes">perguntas frequentes</Link> ou o{" "}
                <Link to="/contato">suporte</Link>.
              </dd>
            </div>
          </dl>
        </section>
      </article>
      <PublicLinks exclude={PATH} />
    </main>
  );
}
