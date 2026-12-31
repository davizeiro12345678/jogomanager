import type { GuideWords } from "../guide-words";
import { definePage } from "../page-messages";
/** The questions page. `src/content/faq.ts` puts these into groups and also feeds the search engines. */
const words = {
  title: "Perguntas frequentes sobre o jogo",
  intro:
    "São {n} respostas em {themes} temas: como começar, escolher o clube, acompanhar partidas em 3D, proteger a carreira e resolver problemas. Alguns recursos mudam com a versão e o modo de jogo.",
  search: "Buscar nas perguntas",
  searchHint: "Digite uma palavra e as respostas aparecem na hora.",
  searchExample: "Ex.: save, moedas, celular, formação",
  none: "Nenhuma resposta encontrada. Tente outra palavra ou fale com o suporte.",
  foundOne: "1 resposta encontrada",
  found: "{n} respostas encontradas",
  subjects: "Navegar por assuntos",
  moreTitle: "Para ir além das respostas rápidas",
  more: "Veja exemplos de escalação, scouting e planejamento financeiro. Para sua primeira temporada, siga os passos do guia completo e compare as principais formações.",
  "links.1": "[Guias do treinador](/guias)",
  "links.2": "[Táticas e formações](/melhores-formacoes)",
  "links.3": "[Salvamento offline](/jogar-offline)",
  "links.4": "[Contato e suporte](/contato)",
  start: "Começar a jogar",
  /** Stands where a price would be, if the pack left the store. */
  catalogPrice: "o valor mostrado no catálogo",

  "comecar.title": "Começar a jogar",
  "comecar.intro": "O básico para abrir o jogo pela primeira vez e entender o que dá para fazer.",
  "comecar.1.q": "O Pro Football Manager 3D é gratuito?",
  "comecar.1.a":
    "Sim. Você começa a carreira, joga partidas rápidas e assiste aos jogos em 3D sem pagar. A loja oferece pacotes opcionais; nenhum deles é necessário para disputar uma temporada completa.",
  "comecar.2.q": "Preciso instalar algo para jogar?",
  "comecar.2.a":
    "Não. O jogo roda direto no navegador, no celular ou no computador. Basta abrir o site; não há download nem loja de aplicativos envolvida.",
  "comecar.3.q": "Posso jogar sem criar uma conta?",
  "comecar.3.a":
    "Pode. Como convidado, a carreira fica guardada no próprio navegador. Criar uma conta adiciona o salvamento na nuvem, para continuar em outro aparelho e proteger o progresso.",
  "comecar.4.q": "Funciona em celulares e computadores?",
  "comecar.4.a":
    "Funciona nos dois. A interface se reorganiza para telas pequenas e a qualidade gráfica do 3D é ajustada automaticamente conforme o aparelho, para manter a partida fluida.",
  "comecar.5.q": "Qual modo devo experimentar primeiro?",
  "comecar.5.a":
    "Comece por uma partida rápida para conhecer a visualização 3D em poucos minutos. Depois, abra uma carreira de treinador para administrar elenco, táticas, mercado e temporadas inteiras.",
  "comecar.6.q": "Em quais idiomas o jogo está disponível?",
  "comecar.6.a":
    "A interface tem mais de 20 idiomas e detecta automaticamente o idioma do navegador. A narração ao vivo das partidas está disponível em português, inglês e espanhol.",
  "comecar.7.q": "Quanto tempo dura uma temporada?",
  "comecar.7.a":
    "Depende do seu ritmo. Você pode assistir a cada jogo, simular apenas o resultado ou usar o modo automático, que joga semana a semana ou até o fim da temporada por você.",
  "comecar.8.q": "Como faço login?",
  "comecar.8.a":
    "A tela de entrada aceita e-mail e senha e também contas Google, Apple e Microsoft, além de chave de acesso (passkey) nos navegadores compatíveis. Escolha o método que você usa com mais frequência.",

  "carreira.title": "Carreira, clubes e competições",
  "carreira.intro": "Como escolher o clube, montar o elenco e entender as competições.",
  "carreira.1.q": "Os clubes e jogadores são reais?",
  "carreira.1.a":
    "A base reúne mais de 100 ligas e mais de 1.300 clubes com escudos, uniformes e cores próprias, a partir de dados esportivos reais. Alguns registros podem ter lacunas ou atraso de atualização.",
  "carreira.2.q": "Por que a quantidade de clubes do catálogo difere da tela de carreira?",
  "carreira.2.a":
    "O catálogo global inclui todos os registros importados, enquanto a carreira oferece os clubes com elenco e regras de competição completos. A tela de seleção mostra exatamente o que está disponível.",
  "carreira.3.q": "Existe acesso e rebaixamento entre divisões?",
  "carreira.3.a":
    "Sim. As ligas nacionais seguem uma pirâmide com acesso e rebaixamento resolvidos ao fim da temporada, mantendo o número de clubes de cada divisão.",
  "carreira.4.q": "Como escolho minha primeira equipe?",
  "carreira.4.a":
    "Compare o objetivo da diretoria, o orçamento e a profundidade do elenco por posição. Um clube intermediário costuma ensinar mais sobre gestão do que um favorito ao título.",
  "carreira.5.q": "O que a diretoria espera de mim?",
  "carreira.5.a":
    "Cada clube tem um objetivo de temporada, como evitar o rebaixamento, brigar por vaga continental ou conquistar o título. O desempenho em relação a essa meta pesa na sua avaliação.",
  "carreira.6.q": "O que são overall e potencial?",
  "carreira.6.a":
    "Overall resume o nível atual do atleta; potencial estima até onde ele pode chegar. Use os dois com cuidado: função tática, idade, salário e condição física também decidem se a contratação vale a pena.",
  "carreira.7.q": "Como funcionam as estatísticas da carreira?",
  "carreira.7.a":
    "O jogo guarda o histórico de cada partida, com gols, assistências e notas dos atletas. Assim você compara a fase de cada jogador ao longo da temporada, não só o resultado final.",
  "carreira.8.q": "Posso trocar de clube no meio da carreira?",
  "carreira.8.a":
    "A carreira acompanha o treinador. Consulte as propostas e opções exibidas no jogo para saber quando uma mudança está disponível na versão atual.",

  "partida.title": "Partida 3D",
  "partida.intro": "O que você vê em campo e como deixar a partida mais fluida.",
  "partida.1.q": "Dá para assistir à partida inteira em 3D?",
  "partida.1.a":
    "Sim. A partida é exibida em 3D com placar ao vivo e narração. Também é possível acelerar, pausar ou trocar de câmera durante o jogo.",
  "partida.2.q": "O resultado é decidido antes de o jogo começar?",
  "partida.2.a":
    "Não. A simulação acontece lance a lance e leva em conta atributos, tática, cansaço e clima. O 3D apenas desenha o que a simulação decide, então o que você vê é o que conta.",
  "partida.3.q": "Por que o mesmo jogo sempre dá o mesmo resultado no replay?",
  "partida.3.a":
    "A simulação é determinística: com os mesmos dados de entrada, ela produz o mesmo resultado. Isso garante replays fiéis e impede que o resultado mude só porque o aparelho é mais lento.",
  "partida.4.q": "Quais câmeras existem?",
  "partida.4.a":
    "Há uma câmera de transmissão de TV e outras visões selecionáveis no menu da partida. Os replays de gol usam enquadramentos próprios para destacar o lance.",
  "partida.5.q": "A partida está travando no meu celular. O que faço?",
  "partida.5.a":
    "Feche outras abas, mantenha o aparelho carregado e deixe a qualidade gráfica em automático. Se continuar, escolha uma qualidade menor nas opções gráficas; a simulação continua igual.",
  "partida.6.q": "O clima influencia o jogo?",
  "partida.6.a":
    "Sim. Calor e chuva aumentam o desgaste físico e a chuva deixa a movimentação mais pesada, o que muda o ritmo da partida e a importância das substituições.",
  "partida.7.q": "O que acontece se eu trocar de aba durante a partida?",
  "partida.7.a":
    "O desenho 3D pausa quando a aba fica em segundo plano para economizar bateria. Ao voltar, a partida continua de onde parou.",
  "partida.8.q": "O que são as cenas antes do jogo?",
  "partida.8.a":
    "São cenas curtas em 3D, como vestiário e túnel, que contam a história da sua carreira. Você pode pular, pausar ou desativar essas cenas a qualquer momento.",

  "taticas.title": "Táticas e treino",
  "taticas.intro": "Escalação, formação e evolução dos atletas.",
  "taticas.1.q": "Qual é a melhor formação?",
  "taticas.1.a":
    "Não existe esquema que vence sempre. Escolha a formação conforme os jogadores que você tem e o adversário: pontas rápidos pedem amplitude, volantes fortes sustentam um meio mais compacto.",
  "taticas.2.q": "Posso mudar a tática durante a partida?",
  "taticas.2.a":
    "Sim. Ajustes no intervalo ou durante o jogo mudam a postura do time. Avalie o efeito ao longo de vários minutos antes de mudar de novo.",
  "taticas.3.q": "Quando devo fazer substituições?",
  "taticas.3.a":
    "Observe o cansaço, os cartões e o placar. Atletas exaustos perdem rendimento, e uma troca no momento certo pode virar uma partida apertada.",
  "taticas.4.q": "Como o treino melhora o elenco?",
  "taticas.4.a":
    "Os atletas evoluem semana a semana conforme idade, potencial e carga de treino. Jovens com bom potencial respondem mais rápido ao trabalho contínuo.",
  "taticas.5.q": "O que é um impulso de treino?",
  "taticas.5.a":
    "É um item que acelera a evolução da semana: +25% de evolução e +5 de recuperação. Os impulsos se somam semana a semana e podem vir de pacotes ou ser trocados por moedas.",
  "taticas.6.q": "Como funciona o scouting?",
  "taticas.6.a":
    "Os olheiros revelam informações escondidas dos atletas. Cada relatório premium mapeia {youngsters} jovens de até 23 anos com potencial e personalidade revelados, ajudando a contratar antes dos rivais.",
  "taticas.7.q": "Como lido com lesões no elenco?",
  "taticas.7.a":
    "Um atleta lesionado fica fora até se recuperar. Mantenha reservas para cada posição e dose a carga de treino para reduzir o desgaste do grupo.",
  "taticas.8.q": "O cansaço muda o desempenho em campo?",
  "taticas.8.a":
    "Sim. A energia cai durante o jogo conforme o esforço, o clima e o físico de cada atleta. Jogadores cansados correm menos e erram mais, por isso as trocas importam.",

  "mercado.title": "Mercado de transferências",
  "mercado.intro": "Contratar, vender e equilibrar o orçamento.",
  "mercado.1.q": "Como contrato um jogador?",
  "mercado.1.a":
    "Encontre o atleta no mercado, confira valor, salário e função e faça a proposta. O clube vendedor e o próprio jogador precisam aceitar as condições.",
  "mercado.2.q": "Vale a pena vender um titular?",
  "mercado.2.a":
    "Às vezes. Uma boa venda libera orçamento para reforçar posições mais fracas. Antes, confirme que o elenco tem um substituto à altura para não perder rendimento.",
  "mercado.3.q": "Como evito problemas financeiros no clube?",
  "mercado.3.a":
    "Mantenha a folha salarial dentro do orçamento, priorize contratos que cabem na receita e evite comprar só pelo overall. O guia de gestão do site detalha estratégias.",
  "mercado.4.q": "Jovens da base valem a pena?",
  "mercado.4.a":
    "Jovens com potencial alto custam pouco e podem virar titulares ou vendas lucrativas. Combine minutos em jogo e treino para que eles se desenvolvam.",
  "mercado.5.q": "Quando abre a janela de transferências?",
  "mercado.5.a":
    "O mercado segue o calendário da temporada exibido na carreira. Fora da janela, você ainda pode observar atletas e preparar as propostas para quando ela abrir.",
  "mercado.6.q": "Como sei se um jogador combina com meu time?",
  "mercado.6.a":
    "Compare a posição, o pé preferido, a idade e os atributos que importam para a sua tática. Um relatório de olheiro revela potencial e personalidade antes de você investir.",

  "salvamento.title": "Salvamento, nuvem e modo offline",
  "salvamento.intro": "Como seu progresso é guardado e como protegê-lo.",
  "salvamento.1.q": "Como minha carreira é salva?",
  "salvamento.1.a":
    "Como convidado, o progresso fica no navegador. Com uma conta, a carreira também é enviada à nuvem quando há conexão. Confira o estado da sincronização antes de fechar o jogo.",
  "salvamento.2.q": "Posso continuar no computador depois de jogar no celular?",
  "salvamento.2.a":
    "Sim, entrando com a mesma conta nos dois aparelhos. Aguarde a sincronização terminar no primeiro aparelho antes de abrir a carreira no segundo.",
  "salvamento.3.q": "Um aparelho antigo pode apagar meu progresso mais recente?",
  "salvamento.3.a":
    "Não. A nuvem recusa um save com menos progresso do que o já guardado para a mesma carreira, então um aparelho desatualizado não sobrescreve as rodadas mais recentes.",
  "salvamento.4.q": "Posso jogar offline?",
  "salvamento.4.a":
    "Depois do primeiro carregamento, a carreira e as partidas funcionam sem internet. Login, nuvem, multiplayer, compras e atualizações precisam de conexão.",
  "salvamento.5.q": "Posso apagar os dados do navegador sem perder minha carreira?",
  "salvamento.5.a":
    "Só se a carreira estiver na sua conta. A carreira de convidado fica no navegador e some junto com os dados. Antes de limpar, abra o perfil e use “Baixar cópia”. Se a sua conta ainda não tem carreira, entre nela e toque em “Trazer esta carreira” no perfil. Quando ela aparecer ali, já está na conta.",
  "salvamento.6.q": "Comecei de novo com o mesmo clube e o progresso antigo voltou. É normal?",
  "salvamento.6.a":
    "Ao confirmar a substituição de uma carreira existente, o jogo limpa a anterior antes de criar a nova. Se o progresso antigo reaparecer, anote clube, temporada e aparelho e fale com o suporte.",
  "salvamento.7.q": "As conquistas podem ser perdidas?",
  "salvamento.7.a":
    "Conquistas permanentes são validadas pelo servidor a partir de progresso verificável, e não pelo save enviado pelo aparelho. Isso protege as conquistas legítimas contra trapaças.",

  "loja.title": "Loja, moedas e pacotes",
  "loja.intro": "O que cada item faz e como a compra funciona.",
  "loja.1.q": "A loja é obrigatória para disputar partidas?",
  "loja.1.a":
    "Não. Todo o jogo pode ser disputado de graça. Os pacotes adiantam recursos, como moedas, relatórios e impulsos de treino.",
  "loja.2.q": "Para que servem as moedas?",
  "loja.2.a":
    "As moedas são trocadas por itens dentro do jogo: um relatório de olheiro custa {report} moedas e um impulso de treino custa {boost} moedas.",
  "loja.3.q": "Qual pacote de moedas rende mais?",
  "loja.3.a": "O Cofre de moedas de {vault} é o que dá mais moedas por real.",
  "loja.4.q": "Como funciona o Passe de temporada?",
  "loja.4.a":
    "É uma assinatura mensal de {pass} que deixa resgatar {coins} moedas a cada 7 dias e libera relatórios premium ilimitados. Você pode cancelar quando quiser.",
  "loja.5.q": "Posso comprar sem criar conta?",
  "loja.5.a":
    "Não. Para comprar, entre na sua conta ou crie uma grátis: os itens comprados ficam guardados nela. Para jogar, a conta continua opcional.",
  "loja.6.q": "O pagamento é seguro?",
  "loja.6.a":
    "O pagamento é processado pela Stripe em uma tela segura. O jogo nunca vê nem guarda os dados completos do seu cartão, e o servidor só entrega os itens depois que o pagamento é confirmado.",
  "loja.7.q": "Paguei, mas não recebi o produto. O que faço?",
  "loja.7.a":
    "Confira o histórico em Minhas compras e se você está na mesma conta usada na compra. Se o item não aparecer, fale com o suporte informando o e-mail e a data do pedido; nunca envie dados do cartão.",
  "loja.8.q": "Os preços podem mudar?",
  "loja.8.a":
    "Sim. Ofertas e valores podem mudar. O preço final é sempre confirmado na tela de pagamento antes de você concluir a compra.",

  "suporte.title": "Multiplayer, suporte e privacidade",
  "suporte.intro": "Jogar com amigos, pedir ajuda e cuidar dos seus dados.",
  "suporte.1.q": "Como funciona o multiplayer?",
  "suporte.1.a":
    "Você cria uma sala e compartilha o convite com outro jogador. O placar final é decidido pela reprodução da partida no servidor, o que impede resultados inventados.",
  "suporte.2.q": "Preciso de internet para enfrentar amigos?",
  "suporte.2.a":
    "Sim. O multiplayer depende da conexão com os servidores do jogo durante toda a sessão.",
  "suporte.3.q": "Onde encontro outros treinadores?",
  "suporte.3.a":
    "Na comunidade oficial do Discord, pelo convite do site. Nunca compartilhe senhas, códigos de verificação ou dados de pagamento em chats.",
  "suporte.4.q": "Como peço suporte ou faço uma sugestão?",
  "suporte.4.a":
    "Use a página de contato. Informe o aparelho, o navegador, a página, o que você fez e o que aconteceu. Para problemas de carreira, inclua clube, temporada e rodada.",
  "suporte.5.q": "Posso pedir acesso ou exclusão dos meus dados?",
  "suporte.5.a":
    "Sim. A política de privacidade explica quais dados são tratados e como fazer pedidos de acesso, correção ou exclusão.",
  "suporte.6.q": "Como acompanho as novidades do jogo?",
  "suporte.6.a":
    "A página do criador reúne o histórico de atualizações, e o canal do criador no YouTube mostra as novidades em vídeo.",
  "suporte.7.q": "Quem desenvolve o jogo?",
  "suporte.7.a":
    "O Pro Football Manager 3D é criado por Davi Andrian Thomazini, um desenvolvedor independente apaixonado por futebol e por jogos de gestão.",
};
export type Words = GuideWords<keyof typeof words>;
export default definePage<Words>({
  id: "guide-perguntas-frequentes",
  pt: words,
  load: {
    en: () => import("./guide-perguntas-frequentes.en"),
    es: () => import("./guide-perguntas-frequentes.es"),
  },
});
