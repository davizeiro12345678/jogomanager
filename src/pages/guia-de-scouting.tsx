import { Link } from "@tanstack/react-router";

import { ArticleShell, Section } from "@/components/ArticleShell";
import { ArticleTable } from "@/components/article-parts";

import { LeagueDataInsights } from "@/components/LeagueDataInsights";
import { GUIA_DE_SCOUTING_PATH as PATH } from "@/lib/public-route-paths";

import { getRouteApi } from "@tanstack/react-router";
const Route = getRouteApi("/guia-de-scouting");

export function ScoutingPage() {
  const { leagues } = Route.useLoaderData();
  return (
    <ArticleShell
      title="Guia de scouting: encontrar craques antes dos rivais"
      intro="Scouting é transformar uma necessidade do elenco em uma escolha de contratação justificável. Aprenda a organizar observações, comparar opções e interpretar incertezas antes de investir."
      path={PATH}
      readMinutes={17}
      level="Intermediário"
      updated="13 de outubro de 2026"
      toc={[
        { id: "potencial", title: "Potencial vale mais que nota atual" },
        { id: "idade", title: "A janela de idade" },
        { id: "carencia", title: "Contrate por carência, não por vitrine" },
        { id: "sinais", title: "Sinais de bom negócio" },
        { id: "erros", title: "Erros clássicos de olheiro" },
        { id: "metodo", title: "Método de avaliação" },
        { id: "matriz", title: "Matriz comparativa" },
        { id: "observacao", title: "Como interpretar estatísticas" },
        { id: "perfis", title: "Perfis por função" },
        { id: "amostra", title: "Minutos e tamanho da amostra" },
        { id: "checklist-decisao", title: "Checklist de decisão e orçamento" },
        { id: "relatorio", title: "Relatório antes de negociar" },
        { id: "pos-contratacao", title: "Revisão depois da chegada" },
        { id: "dados-scouting", title: "Contexto das ligas reais" },
      ]}
      faq={[
        {
          q: "Prefiro um jovem promissor ou um veterano pronto?",
          a: "Jovem quando o objetivo é crescer ao longo de temporadas; veterano quando a meta é subir de divisão ou brigar por título agora.",
        },
        {
          q: "Quantos reforços por janela?",
          a: "Não existe limite ideal universal. Priorize carências, orçamento e o tempo de adaptação; movimentos numerosos aumentam a complexidade da gestão.",
        },
        {
          q: "Onde acho jogadores baratos?",
          a: "Observe jogadores com poucos minutos, contratos perto do fim e atletas fora do protagonismo, sempre conferindo condição física, custo e disponibilidade real.",
        },
      ]}
    >
      <Section id="potencial" title="1. Potencial vale mais que nota atual">
        <p>
          Imagine dois candidatos: um jovem com nota 68 e potencial estimado 85 e um atleta
          experiente com nota 76. O primeiro oferece perspectiva de crescimento, mas pode precisar
          de tempo; o segundo pode resolver uma necessidade imediata. Os números são ilustrativos,
          não uma avaliação de jogadores reais. Compare também salário, posição e risco.
        </p>
      </Section>
      <Section id="idade" title="2. A janela de idade">
        <p>
          A idade ajuda a situar o momento de carreira, mas não determina isoladamente evolução,
          valor ou desempenho. Atletas jovens podem ter maior margem de crescimento; veteranos podem
          oferecer consistência. Observe atributos atuais, potencial estimado, custo e metas do
          clube.
        </p>
      </Section>
      <Section id="carencia" title="3. Contrate por carência, não por vitrine">
        <p>
          Antes de abrir o mercado, conte quantos atletas realmente podem ocupar cada função.
          Considere lesões, suspensões, improvisações e minutos de jogo. Um reserva versátil pode
          solucionar dois problemas diferentes, sem exigir duas contratações.
        </p>
      </Section>
      <Section id="sinais" title="4. Sinais de bom negócio">
        <p>
          Contratos perto do fim, poucos minutos e mudança no papel do jogador são pistas para
          investigar uma oportunidade, não provas de desconto. Sempre compare valor pedido, salário,
          risco de lesão e expectativa de uso antes de negociar.
        </p>
      </Section>
      <Section id="erros" title="5. Erros clássicos de olheiro">
        <p>
          Evite montar a lista apenas por overall, assumir que um potencial alto será alcançado e
          gastar toda a verba numa única posição. Muitas chegadas simultâneas podem dificultar a
          gestão do elenco; o efeito exato depende das regras e da simulação.
        </p>
      </Section>
      <Section id="metodo" title="6. Um método em quatro passos">
        <p>
          Primeiro, defina a lacuna tática que precisa ser corrigida. Segundo, crie uma lista curta
          com candidatos de perfis e preços diferentes. Terceiro, compare atributos, idade, salário
          e consistência de rendimento. Quarto, revise as informações disponíveis e escolha quem
          resolve o problema sem comprometer as outras prioridades financeiras.
        </p>
      </Section>

      <Section id="matriz" title="Matriz de scouting: escolha com critérios claros">
        <p>
          Em vez de escolher o atleta com a maior nota isolada, crie critérios de avaliação. A
          tabela abaixo usa notas ilustrativas de 1 a 5 atribuídas pelo treinador, não uma fórmula
          oficial de overall do jogo.
        </p>
        <ArticleTable
          caption="Notas de exemplo para dois jogadores"
          head={["Critério", "Jogador A", "Jogador B", "O que analisar"]}
          rows={[
            ["Encaixe na posição", "5", "3", "Função e atributos relevantes"],
            ["Custo total", "3", "5", "Transferência e salários"],
            ["Prontidão atual", "4", "2", "Condição e rendimento recente"],
            ["Perspectiva futura", "2", "5", "Idade e potencial estimado"],
          ]}
        />
        <p>
          O Jogador A pode ser mais adequado para uma disputa imediata por título. O Jogador B pode
          fazer sentido num projeto de formação, desde que o orçamento e o tempo de jogo permitam. O
          importante é documentar por que a contratação atende à estratégia.
        </p>
      </Section>
      <Section id="observacao" title="Como analisar estatísticas sem tirar conclusões apressadas">
        <p>
          Gols, assistências e minutos jogados são úteis, mas precisam de contexto. Compare atletas
          por função e tempo em campo. Um volante pode ser essencial pela recuperação de bolas e
          pelo posicionamento, mesmo sem muitos gols. Um atacante com poucos minutos pode ter
          números reduzidos simplesmente por entrar sempre no fim das partidas.
        </p>
        <p>
          Confira se as estatísticas vêm da mesma temporada e competição. Misturar amostras de ligas
          diferentes sem considerar a força dos adversários pode produzir comparações injustas.
          Quando faltar uma informação, registre a incerteza em vez de inventar uma nota. Consulte
          as <Link to="/tabelas">páginas de tabelas reais</Link> para ampliar o contexto da
          competição.
        </p>
      </Section>
      <Section id="perfis" title="Defina o perfil por função antes de buscar nomes">
        <p>
          Uma busca útil começa com uma frase concreta: preciso de um lateral que ofereça
          profundidade sem deixar a cobertura vazia; preciso de um meia que conecte os volantes aos
          atacantes; preciso de um atacante que complemente o titular. Essa descrição ajuda a
          interpretar atributos e posições, em vez de reunir nomes sem um problema definido.
        </p>
        <ul>
          <li>
            <strong>Defesa:</strong> observe cobertura, condição e compatibilidade com a altura da
            linha.
          </li>
          <li>
            <strong>Meio-campo:</strong> diferencie proteção, circulação e criação; três jogadores
            parecidos podem deixar uma função descoberta.
          </li>
          <li>
            <strong>Ataque:</strong> avalie se o candidato cria profundidade, recebe entre linhas ou
            ocupa a área conforme o plano.
          </li>
          <li>
            <strong>Banco:</strong> considere versatilidade e prontidão; potencial distante não
            resolve necessariamente uma ausência imediata.
          </li>
        </ul>
        <p>
          Use os atributos e informações efetivamente disponíveis no perfil. Esses critérios são um
          roteiro de observação, não pesos secretos do motor. O
          <Link to="/melhores-formacoes"> guia de formações</Link>
          ajuda a relacionar a necessidade com a organização da equipe.
        </p>
      </Section>
      <Section id="amostra" title="Minutos e amostra: compare o que realmente é comparável">
        <p>
          Exemplo fictício: um jogador marcou seis gols em 900 minutos e outro oito em 1.800.
          Convertendo para 90 minutos, seriam 0,60 e 0,40 gol. Isso corrige a diferença de tempo em
          campo, mas não resolve diferenças de posição, adversários, pênaltis ou participação como
          titular. A conta organiza uma pergunta; não escolhe o reforço sozinha.
        </p>
        <p>
          Quando houver poucos minutos, um único lance altera bastante a taxa. Compare o mesmo
          período, identifique a competição e anote o que falta. Uma sequência contra rivais
          inferiores pode produzir números diferentes de outra contra candidatos ao título. Se a
          fonte não informa minutos ou função, evite completar a informação por suposição.
        </p>
        <p>
          Separe a avaliação atual da expectativa: desempenho registrado é uma observação; evolução
          futura depende das condições da carreira. Um candidato pode ser bom para desenvolver e
          ainda estar distante da prontidão exigida para a próxima partida.
        </p>
      </Section>
      <Section id="checklist-decisao" title="Checklist de decisão: do objetivo à proposta">
        <section aria-labelledby="scout-encaixe">
          <h3 id="scout-encaixe">1. Confirme o encaixe esportivo</h3>
          <p>
            Relacione a função procurada com uma carência do elenco. Compare o candidato com a
            alternativa que já está no clube e registre qual problema ele deve resolver.
          </p>
        </section>
        <section aria-labelledby="scout-orcamento">
          <h3 id="scout-orcamento">2. Verifique a viabilidade financeira</h3>
          <section aria-labelledby="scout-custo">
            <h4 id="scout-custo">Some o compromisso total do contrato</h4>
            <p>
              Separe a transferência dos pagamentos recorrentes. Use os valores e a periodicidade
              apresentados na interface, sem tratar o preço de compra como o custo completo.
            </p>
            <section aria-labelledby="scout-periodicidade">
              <h5 id="scout-periodicidade">Confira a periodicidade antes de comparar salários</h5>
              <p>
                Compare propostas no mesmo período. Um valor semanal e outro mensal não podem ser
                somados ou comparados diretamente; registre também a duração do compromisso.
              </p>
            </section>
            <section aria-labelledby="scout-incerteza">
              <h5 id="scout-incerteza">Registre custos e informações ainda desconhecidos</h5>
              <p>
                Se uma condição não estiver disponível, marque-a como pendente. Não complete dados
                ausentes por suposição e não conte com uma venda futura ainda não confirmada.
              </p>
            </section>
          </section>
          <section aria-labelledby="scout-reserva">
            <h4 id="scout-reserva">Preserve uma reserva para o restante da temporada</h4>
            <p>
              Reveja o saldo previsto depois da proposta. Considere contratos existentes e a
              possibilidade de precisar substituir um atleta indisponível antes de comprometer todo
              o orçamento.
            </p>
          </section>
        </section>
        <section aria-labelledby="scout-decisao">
          <h3 id="scout-decisao">3. Registre a decisão e o momento de revisar</h3>
          <p>
            Anote se vai contratar, observar mais ou manter o elenco atual. Depois de uma sequência
            de oportunidades, compare o papel esperado com a participação real do jogador.
          </p>
        </section>
      </Section>
      <Section id="relatorio" title="Um relatório curto que melhora a decisão de contratação">
        <ol>
          <li>
            <strong>Necessidade:</strong> função, urgência e alternativa já existente no elenco.
          </li>
          <li>
            <strong>Evidência:</strong> posição, atributos disponíveis, condição e período
            observado.
          </li>
          <li>
            <strong>Custo:</strong> transferência, salário e duração, nas unidades da interface.
          </li>
          <li>
            <strong>Incerteza:</strong> poucos minutos, dados ausentes ou potencial estimado.
          </li>
          <li>
            <strong>Decisão:</strong> contratar, observar mais ou manter a alternativa atual, com
            uma justificativa.
          </li>
        </ol>
        <p>
          Defina quais condições fariam você desistir antes de negociar. Pode ser ultrapassar o
          limite financeiro, não haver espaço para minutos ou faltar uma informação essencial. Um
          relatório que recomenda esperar também pode proteger o projeto. Para comparar propostas e
          custo total, continue no
          <Link to="/mercado-de-transferencias"> guia de transferências</Link>.
        </p>
      </Section>
      <Section
        id="pos-contratacao"
        title="Depois da chegada: avalie se a contratação cumpriu sua função"
      >
        <p>
          Registre a expectativa inicial e revise depois de uma sequência de oportunidades
          compatíveis. Compare a função que o jogador ocupou com aquela para a qual foi contratado.
          Poucos minutos, improvisação e condição física ruim tornam a avaliação menos conclusiva.
          Não transforme um primeiro jogo excelente ou ruim em veredito definitivo.
        </p>
        <p>
          Se o reforço não resolveu a carência, descubra se o problema estava no perfil, na
          utilização ou no plano coletivo. Essa revisão melhora a próxima lista curta e evita
          repetir contratações para a mesma vaga. Organize minutos e prioridades no
          <Link to="/dicas-de-gestao"> planejamento da temporada</Link>.
        </p>
      </Section>
      <LeagueDataInsights leagues={leagues} mode="scouting" />
      <p>
        Depois de contratar, organize o elenco com as{" "}
        <Link to="/dicas-de-gestao">orientações de temporada e finanças</Link> e acompanhe as{" "}
        <Link to="/tabelas">tabelas atualizadas</Link>.
      </p>
    </ArticleShell>
  );
}
