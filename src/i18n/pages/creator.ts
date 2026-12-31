import { CHANGELOG } from "@/content/changelog";
import { CREATOR } from "@/content/creator";
import { definePage } from "../page-messages";

const pt = {
  title: "Sobre o criador",
  bio: CREATOR.bio,
  identity: "<b>{name}</b>, criador e desenvolvedor. Canal no YouTube: <a>{channel}</a>",

  whyTitle: "Por que este jogo existe",
  why: [
    "O Pro Football Manager 3D nasceu de uma vontade simples: ter um manager de futebol completo, gratuito e bonito que rode em qualquer aparelho, sem instalação. Muitos jogos de gestão exigem computador potente, download grande ou compra antecipada. Outros são leves, mas parecem planilhas e não mostram o jogo acontecendo. A proposta aqui é juntar as duas coisas: profundidade de gestão e uma partida em 3D que você assiste e entende.",
    "O projeto é desenvolvido de forma independente, por uma única pessoa, como criação autoral. Isso explica algumas escolhas: o foco em recursos que realmente mudam a experiência, as atualizações frequentes em vez de grandes lançamentos raros e a conversa direta com quem joga, pela comunidade e pelos canais do criador.",
  ],

  pillarsTitle: "Os quatro princípios do projeto",
  pillarsIntro:
    "Toda nova funcionalidade passa por quatro perguntas. Se uma ideia não respeita esses princípios, ela é adiada ou redesenhada, mesmo que pareça atraente à primeira vista.",
  pillars: [
    {
      title: "Grátis e sem instalação",
      body: "O jogo abre direto no navegador, no celular ou no computador. A ideia é que qualquer pessoa consiga começar uma carreira em segundos, sem baixar arquivos pesados nem depender de uma loja de aplicativos.",
    },
    {
      title: "Decisão antes de efeito",
      body: "A prioridade é que cada escolha do treinador pese no resultado. Gráficos, câmeras e cenas vêm depois e nunca podem atrapalhar a leitura do jogo ou a fluidez num aparelho intermediário.",
    },
    {
      title: "Resultado justo e verificável",
      body: "A simulação é determinística: os mesmos dados produzem o mesmo resultado. Isso deixa os replays fiéis, impede que o aparelho mais lento perca a partida e permite conferir no servidor os placares do multiplayer.",
    },
    {
      title: "Progresso protegido",
      body: "A carreira fica salva no aparelho e, com conta, também na nuvem. A nuvem recusa um save mais antigo que o já guardado, e as conquistas permanentes são decididas pelo servidor a partir de progresso verificável.",
    },
  ],

  howTitle: "Como o jogo é construído",
  howIntro:
    "Por trás da tela existe uma divisão clara de responsabilidades. O motor de simulação decide o que acontece em campo; o 3D só desenha. Essa separação é o que permite acelerar uma partida, pular para o resultado ou assistir ao jogo inteiro sem que o placar mude. Também é o que permite reduzir a qualidade gráfica num celular mais simples sem tirar nada da partida em si.",
  techCaption: "Partes técnicas do jogo e o motivo de cada escolha",
  techHead: ["Parte", "Escolha", "Motivo"],
  techRows: [
    [
      "Simulação da partida",
      "Motor próprio, determinístico, rodando em segundo plano",
      "Calcula lance a lance sem travar a tela e produz sempre o mesmo resultado para os mesmos dados.",
    ],
    [
      "Visual da partida",
      "3D no navegador com qualidade automática",
      "Ajusta resolução, sombras e efeitos ao aparelho para manter a partida fluida também em celulares intermediários.",
    ],
    [
      "Física visual",
      "Física de corpos rígidos apenas para o visual",
      "Bola, rede e contatos ganham realismo sem alterar as regras, que continuam no motor determinístico.",
    ],
    [
      "Temporada automática",
      "Simulação sequencial semana a semana",
      "Cada semana depende da anterior; manter a ordem preserva resultados reproduzíveis.",
    ],
    [
      "Salvamento",
      "Local no aparelho + nuvem opcional com conta",
      "Permite jogar offline e continuar em outro aparelho sem que um save antigo sobrescreva o recente.",
    ],
    [
      "Pagamentos",
      "Checkout seguro da Stripe com validação no servidor",
      "Os itens só são entregues depois da confirmação assinada do pagamento e pelo preço oficial do catálogo.",
    ],
  ],
  howEnd:
    "O desempenho é tratado como requisito, não como detalhe. Antes de uma versão ir ao ar, ela passa por uma bateria de verificações automáticas, incluindo centenas de partidas simuladas em sequência para garantir estabilidade, limites de tamanho do carregamento inicial e testes que conferem que o resultado continua idêntico para os mesmos dados.",

  worldTitle: "Um mundo de futebol que não para de crescer",
  world: [
    "A base do jogo reúne mais de 100 ligas e mais de 1.300 clubes, com escudos, uniformes e cores próprias, montada a partir de dados esportivos reais e atualizada em lotes. As ligas nacionais seguem uma pirâmide com acesso e rebaixamento resolvidos ao mesmo tempo no fim da temporada, mantendo o número de clubes de cada divisão.",
    "A interface fala mais de 20 idiomas e detecta o idioma do navegador automaticamente. A narração ao vivo das partidas está em português, inglês e espanhol. As tabelas das principais ligas do mundo também ficam disponíveis no site, como em <a>tabelas das ligas</a>, para quem quer acompanhar o futebol real e usá-lo como referência na carreira.",
  ],

  modesTitle: "Os modos de jogo e o que cada um ensina",
  modesIntro:
    "O jogo foi organizado em modos que se complementam. Cada um responde a um tipo de sessão: alguns minutos no ônibus, uma noite inteira planejando a temporada ou uma disputa com um amigo. A tabela mostra como eles se encaixam.",
  modesCaption: "Modos de jogo, duração típica e foco",
  modesHead: ["Modo", "Sessão típica", "Foco", "Precisa de internet?"],
  modesRows: [
    [
      "Partida rápida",
      "10 a 20 minutos",
      "Conhecer o 3D, a narração e a leitura tática de uma partida",
      "Não, depois do primeiro carregamento",
    ],
    [
      "Carreira de treinador",
      "De uma rodada a uma temporada inteira",
      "Elenco, mercado, treino, finanças e objetivos da diretoria",
      "Não; com conta, sincroniza quando houver conexão",
    ],
    [
      "Temporada automática",
      "Poucos minutos por temporada",
      "Avançar rápido e interferir só nas decisões importantes",
      "Não",
    ],
    [
      "Multiplayer",
      "Uma partida por desafio",
      "Enfrentar outro treinador com resultado conferido no servidor",
      "Sim, durante toda a sessão",
    ],
  ],
  modesEnd:
    "A partida rápida é a porta de entrada: você escolhe dois clubes, a dificuldade e assiste ao jogo com narração e placar ao vivo. É o melhor jeito de entender como o 3D mostra a tática em ação antes de assumir uma carreira. A carreira de treinador é o coração do jogo, com mercado, elenco, treino, diretoria e temporadas que se encadeiam. A temporada automática existe para quem quer avançar rápido: o computador joga semana a semana, ou até o fim, e você interfere quando quiser. O multiplayer coloca dois treinadores frente a frente, com o placar conferido no servidor.",

  devicesTitle: "Pensado primeiro para o celular",
  devices: [
    "A maior parte de quem joga usa celular, muitas vezes um modelo intermediário. Por isso o ponto de partida de cada tela é o aparelho mais simples, e não o computador mais rápido. A interface reorganiza menus e tabelas para telas pequenas, os botões têm área de toque confortável e a partida 3D escolhe sozinha a qualidade gráfica que o aparelho aguenta.",
    "Quando a aba vai para segundo plano, o desenho 3D pausa para economizar bateria. A simulação pesada roda separada da tela, então mesmo uma temporada inteira simulada não congela a interface. E, depois do primeiro carregamento, a carreira e as partidas funcionam sem internet — útil para quem joga no metrô ou com dados móveis limitados.",
    "A acessibilidade segue a mesma lógica. Há opções de leitura e contraste, respeito à preferência de reduzir movimento do sistema e controles que funcionam pelo teclado. As cenas de história podem ser pausadas, puladas ou desligadas por completo.",
  ],

  valuesTitle: "Compromissos com quem joga",
  values: [
    "<b>Sem vantagem escondida:</b> o placar do multiplayer é conferido no servidor.",
    "<b>Progresso respeitado:</b> a nuvem não deixa um aparelho desatualizado apagar suas rodadas mais recentes.",
    "<b>Pagamento claro:</b> o preço é confirmado antes de pagar, e os itens só são entregues depois da confirmação.",
    "<b>Dados cuidados:</b> a política de privacidade explica o que é tratado e como pedir acesso ou exclusão.",
    "<b>Comunicação direta:</b> as novidades ficam registradas aqui, e o criador responde pelos canais oficiais.",
  ],

  timelineTitle: "Linha do tempo das últimas atualizações",
  timeline:
    "As {n} entregas mais recentes somam {updates} melhorias visíveis. A tabela resume o foco de cada uma; os detalhes completos aparecem logo abaixo, na seção de novidades.",
  timelineCaption: "Resumo das atualizações recentes",
  timelineHead: ["Atualização", "Mês", "Melhorias"],

  businessTitle: "Como o projeto se mantém",
  business:
    "O jogo continua gratuito. A loja oferece itens opcionais — moedas, olheiros, treino e um passe mensal — que ajudam a manter servidores, dados esportivos e desenvolvimento. Nenhum item muda a simulação de forma escondida. A explicação completa, com custo por moeda e comparações, está na página de <a>pacotes</a>.",

  insideTitle: "Bastidores: o que acontece numa partida",
  inside: [
    "Quando o apito inicial soa, o motor de simulação começa a avançar a partida em pequenos passos. A cada passo, cada atleta decide para onde ir conforme a função tática, a posição da bola, os companheiros e os adversários. Quem está com a bola escolhe entre passar, driblar ou chutar, pesando o espaço livre e o risco de perder a posse. Atributos como passe, finalização, velocidade e físico mudam a chance de cada ação dar certo.",
    "Ao mesmo tempo, o desgaste avança. Correr muito, jogar no calor ou sob chuva consome mais energia, e um atleta cansado reage mais devagar e erra mais. Os corpos dos jogadores não se atravessam: contatos empurram os atletas, e as traves do gol são sólidas. É por isso que as substituições e os ajustes no intervalo fazem diferença de verdade.",
    "O 3D recebe esses resultados e cuida da apresentação: animações de corrida e chute, câmera de transmissão, iluminação do estádio, torcida e replays. Como a apresentação não decide nada, ela pode ficar mais leve num celular sem alterar o placar, e a mesma partida pode ser reassistida com o mesmo resultado.",
  ],

  faqTitle: "Perguntas sobre o projeto",
  faq: [
    {
      q: "O jogo é feito por uma empresa grande?",
      a: "Não. É um projeto independente, criado e mantido por Davi Andrian Thomazini. As decisões de design, as correções e as novidades saem da mesma pessoa, com ajuda do retorno da comunidade.",
    },
    {
      q: "O jogo tem relação com outros jogos de manager famosos?",
      a: "Não. O Pro Football Manager 3D é uma criação própria, com motor, interface e regras desenvolvidos para rodar no navegador. Comparações com outros jogos do gênero estão no comparativo do site.",
    },
    {
      q: "Com que frequência sai atualização?",
      a: "As melhorias saem em entregas frequentes e menores, registradas na linha do tempo desta página. Cada entrega passa pelas verificações de estabilidade e desempenho antes de ir ao ar.",
    },
    {
      q: "Posso sugerir uma liga, um clube ou um recurso?",
      a: "Pode e deve. Envie pela comunidade ou pelo e-mail do criador, explicando o que você gostaria de ver e por quê. Pedidos com exemplos concretos ajudam a priorizar.",
    },
    {
      q: "Como reporto um erro de forma útil?",
      a: "Diga o aparelho, o navegador, a página, o passo a passo do que fez e o que aconteceu. Se for na carreira, inclua clube, temporada e rodada. Uma captura de tela ajuda muito.",
    },
    {
      q: "O jogo vai continuar gratuito?",
      a: "Sim. A proposta é manter a carreira e as partidas acessíveis de graça; a loja é opcional e financia servidores, dados esportivos e desenvolvimento.",
    },
  ],

  feedbackTitle: "Como sua opinião vira atualização",
  feedback:
    "Sugestões chegam pela comunidade no Discord, pelo e-mail do criador e pela página de contato. Os relatos mais úteis dizem o aparelho, o navegador, a página, o que você fez e o que aconteceu; para problemas de carreira, clube, temporada e rodada. Com essas informações é possível reproduzir o problema, corrigir a causa e conferir a correção antes de publicar.",
  feedbackSteps: [
    "O relato é registrado e reproduzido em um ambiente de teste.",
    "A causa é corrigida e coberta por um teste automático quando possível.",
    "A versão passa pelas verificações de desempenho e estabilidade.",
    "A melhoria entra na linha do tempo de novidades desta página.",
  ],
  feedbackEnd:
    "Antes de enviar uma dúvida, vale consultar as {n} <faq>perguntas frequentes</faq>, que já respondem a maioria das questões sobre saves, partidas 3D e compras. Para aprender a jogar melhor, os <guides>guias do treinador</guides> e o <glossary>glossário</glossary> são o melhor ponto de partida.",

  talkTitle: "Fale com o criador",
  talk: "Para sugestões, dúvidas sobre desenvolvimento ou colaborações, use os canais oficiais. Pedidos sobre compras ou dados de conta devem ir para o suporte, sem divulgar informações privadas em canais públicos.",
  mainEmail: "E-mail principal",
  otherEmail: "E-mail secundário",
  discordProfile: "Perfil do criador no Discord",
  discordText:
    "{user} ({name}). É o perfil pessoal; para entrar na comunidade, use o convite oficial abaixo.",
  secrets: "Não compartilhe senhas nem códigos de autenticação.",
  discord: "Comunidade no Discord",
  contact: "Contato e suporte",

  newsTitle: "Novidades",
  news: CHANGELOG,
};

export type CreatorWords = typeof pt;
export const creatorPageMessages = definePage<CreatorWords>({
  id: "creator",
  pt,
  load: { en: () => import("./creator.en"), es: () => import("./creator.es") },
});
