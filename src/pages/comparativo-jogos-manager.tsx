import { Link } from "@tanstack/react-router";

import { ArticleShell, Section } from "@/components/ArticleShell";
import { ArticleTable } from "@/components/article-parts";
import { COMPARATIVO_JOGOS_MANAGER_PATH as PATH } from "@/lib/public-route-paths";

const CHECKS = [
  {
    criterion: "Decisões de gestão",
    question: "O jogo permite escolher escalação, tática e substituições?",
    why: "Verifique quais decisões você toma antes e durante a partida. Uma boa apresentação não substitui controles claros para montar a equipe.",
  },
  {
    criterion: "Ciclo de carreira",
    question: "O que muda entre uma partida e a próxima?",
    why: "Veja como calendário, elenco, contratos, treinos, orçamento e objetivos do clube se conectam ao longo da temporada.",
  },
  {
    criterion: "Forma de assistir",
    question: "Há texto, campo 2D ou partida em 3D?",
    why: "Escolha a apresentação que combina com seu tempo e preferência. Compare também se é possível acelerar, assistir ou simular o jogo.",
  },
  {
    criterion: "Modo de jogo",
    question: "Você quer jogar sozinho, contra amigos ou em uma liga online?",
    why: "Carreira individual, confronto direto e competição persistente com outros usuários são experiências diferentes. Confirme quais modos existem e se exigem conexão.",
  },
  {
    criterion: "Acesso e continuidade",
    question: "Onde o jogo funciona e como o progresso é salvo?",
    why: "Confira suporte ao seu aparelho, requisitos de instalação, sincronização entre dispositivos e o que continua disponível sem internet.",
  },
  {
    criterion: "Preço e compras",
    question: "O que é gratuito e o que custa à parte?",
    why: "Leia a descrição da loja, identifique compras opcionais e recorrentes e avalie o jogo pelo conteúdo que você realmente pretende usar.",
  },
] as const;

const FAQ = [
  {
    q: "Um jogo de manager no navegador é sempre mais simples?",
    a: "Não. A plataforma não revela sozinha a profundidade do jogo. Confira quais sistemas de carreira, elenco, tática e competição estão presentes e experimente o fluxo disponível.",
  },
  {
    q: "Partida em 3D significa uma simulação melhor?",
    a: "Não necessariamente. O 3D descreve a apresentação visual. Para avaliar a gestão, observe as decisões disponíveis, as regras da partida e como os resultados afetam a temporada.",
  },
  {
    q: "Como comparar jogos gratuitos?",
    a: "Confira o que pode ser jogado sem pagar, quais compras são opcionais e se há limites ou recursos recorrentes. Não compare apenas o preço inicial.",
  },
  {
    q: "Qual é a forma mais rápida de saber se vou gostar?",
    a: "Faça uma partida curta, teste os controles e depois examine uma carreira. Assim você avalia tanto a apresentação do jogo quanto as decisões entre rodadas.",
  },
] as const;

export function ComparePage() {
  return (
    <ArticleShell
      title="Como escolher um jogo de manager de futebol"
      intro="Não existe um formato ideal para todo mundo. Compare o tipo de gestão, a apresentação das partidas, os modos disponíveis e as condições de acesso antes de investir tempo em uma temporada. Este guia oferece critérios práticos e descreve o Pro Football Manager 3D com base nos recursos disponíveis no próprio jogo."
      path={PATH}
      readMinutes={8}
      level="Iniciante"
      updated="outubro de 2026"
      toc={[
        { id: "prioridade", title: "Defina o que você quer jogar" },
        { id: "criterios", title: "Compare seis critérios" },
        { id: "simulacao", title: "Separe visual e profundidade" },
        { id: "avaliar", title: "Teste antes de começar uma carreira" },
        { id: "jogomanager", title: "Onde o Pro Football Manager 3D se encaixa" },
        { id: "perfil", title: "Qual tipo de jogo combina com você" },
        { id: "comparar", title: "Compare de forma justa" },
        { id: "honesto", title: "Onde o Pro Football Manager 3D ainda fica atrás" },
      ]}
      faq={FAQ}
    >
      <Section id="prioridade" title="Defina o que você quer jogar">
        <p>
          Antes de comparar nomes ou imagens, escolha a experiência que procura. Você pode querer
          uma carreira longa com decisões entre rodadas, partidas rápidas para conhecer as equipes,
          confronto direto com outra pessoa ou uma competição online. Também vale definir quanto
          tempo quer dedicar por sessão e se pretende jogar principalmente no computador ou no
          celular.
        </p>
        <p>
          Anote duas prioridades e uma condição indispensável. Por exemplo: gerir uma temporada,
          assistir a partidas em vez de receber apenas o placar e poder continuar sem conexão. Essa
          lista torna a comparação mais objetiva e ajuda a descartar recursos que parecem atraentes,
          mas não fazem diferença para o seu jeito de jogar.
        </p>
      </Section>

      <Section id="criterios" title="Compare seis critérios antes de escolher">
        <ArticleTable
          caption="Critérios para comparar jogos de manager de futebol"
          head={["Critério", "Pergunta para fazer", "O que observar"]}
          rows={CHECKS.map((item) => [item.criterion, item.question, item.why])}
        />
        <p>
          Procure respostas nas telas de demonstração, na página oficial e nas regras do jogo. Se
          uma característica não estiver explicada, trate-a como algo a confirmar, não como um
          recurso garantido. Isso é especialmente importante para salvamento em nuvem, jogo offline
          e compras opcionais.
        </p>
      </Section>

      <Section id="simulacao" title="Separe apresentação visual de profundidade da simulação">
        <p>
          Uma partida em 3D ajuda a acompanhar lances e a reconhecer a formação em campo, mas não
          responde sozinha se a gestão é profunda. Para isso, examine o que você pode decidir: quem
          escala, quais instruções táticas existem, como as substituições funcionam e quais dados
          ajudam a revisar o desempenho depois do apito final.
        </p>
        <p>
          Faça o mesmo para a carreira. Verifique se calendário, condição dos jogadores, orçamento,
          contratos e objetivos influenciam suas escolhas. Um ciclo de temporada fica mais legível
          quando o jogo mostra por que uma decisão importa e permite observar seu efeito nas rodadas
          seguintes. Compare os sistemas que você realmente usará, em vez de contar recursos pelo
          nome.
        </p>
      </Section>

      <Section id="avaliar" title="Teste antes de começar uma carreira longa">
        <ol>
          <li>Abra uma partida curta e confira controles, legibilidade e ritmo.</li>
          <li>Observe como escalação, formação e substituições aparecem durante o jogo.</li>
          <li>
            Entre em uma carreira e localize calendário, elenco, orçamento e próximo compromisso.
          </li>
          <li>Leia as opções de salvamento, sincronização e funcionamento sem internet.</li>
          <li>Consulte a loja e separe os recursos gratuitos das compras opcionais.</li>
          <li>
            Repita o teste no aparelho em que pretende jogar e ajuste a qualidade visual se
            necessário.
          </li>
        </ol>
        <p>
          No Pro Football Manager 3D, uma <Link to="/partida-rapida">partida rápida</Link> permite
          conhecer a apresentação em 3D. Para entender a sequência de decisões, consulte o{" "}
          <Link to="/guias">guia para começar uma carreira</Link>.
        </p>
      </Section>

      <Section id="jogomanager" title="Onde o Pro Football Manager 3D se encaixa">
        <p>
          O Pro Football Manager 3D é um manager de futebol que roda no navegador e oferece
          carreira, escolhas de escalação e tática, mercado, partidas em 3D e uma opção de jogar
          offline após os dados necessários estarem disponíveis no aparelho. Alguns recursos que
          dependem de serviço, como chat, loja, assistente e multiplayer, precisam de conexão.
        </p>
        <p>
          A experiência pode ser experimentada em uma partida rápida antes de assumir uma temporada.
          Se o planejamento do elenco for sua prioridade, veja como funcionam os{" "}
          <Link to="/planejamento-de-elenco">relatórios de scouting, transferências e custos</Link>.
          Para os detalhes de disponibilidade e sincronização, leia o guia de{" "}
          <Link to="/jogar-offline">jogo offline</Link>.
        </p>
      </Section>
      <Section id="perfil" title="Qual tipo de jogo de manager combina com você">
        <ul>
          <li>
            <strong>Quer profundidade total e tem horas livres</strong>: simuladores de PC pagos e
            completos, com banco de dados enorme e partidas em 2D/3D simples.
          </li>
          <li>
            <strong>Quer jogar no celular em sessões curtas</strong>: jogos de navegador e apps
            gratuitos, com partidas rápidas e progresso salvo na nuvem.
          </li>
          <li>
            <strong>Quer ver o time jogar em 3D sem instalar nada</strong>: é o foco do Pro Football
            Manager 3D — clubes e elencos reais, carreira completa e partida em 3D no navegador.
          </li>
        </ul>
      </Section>
      <Section id="comparar" title="Critérios para comparar de forma justa">
        <ul>
          <li>
            <strong>Preço</strong>: grátis, compra única ou assinatura anual.
          </li>
          <li>
            <strong>Plataforma</strong>: PC, console, celular ou navegador; precisa instalar?
          </li>
          <li>
            <strong>Dados</strong>: clubes e jogadores reais ou genéricos, e com que frequência são
            atualizados.
          </li>
          <li>
            <strong>Partida</strong>: texto, 2D ou 3D; dá para intervir durante o jogo?
          </li>
          <li>
            <strong>Tempo por temporada</strong>: horas de dedicação até fechar um ano de carreira.
          </li>
        </ul>
      </Section>
      <Section id="honesto" title="Onde o Pro Football Manager 3D ainda fica atrás">
        <p>
          Simuladores pagos de PC trazem mais camadas de gestão — staff detalhado, base com dezenas
          de categorias e negociações longas. Aqui a escolha foi outra: decisões rápidas, partida em
          3D e funcionar em qualquer navegador, inclusive em celulares médios. Se você quer gerir
          cada detalhe por centenas de horas, um simulador de PC tende a servir melhor; se quer
          começar em segundos e ver o resultado em campo, este é o caminho.
        </p>
      </Section>
    </ArticleShell>
  );
}
