import { definePage } from "../page-messages";

const pt = {
  title: "Política de privacidade",
  /** Only the translations carry it: the Portuguese text is the one that applies. */
  translation: "",
  original: "",
  back: "",
  intro:
    "Esta página explica, em linguagem simples, o que o Pro Football Manager 3D faz com os seus dados.",
  updated:
    "Atualizada em <time>30 de dezembro de 2026</time>. Os dados completos do cartão são processados pela Stripe e não são armazenados pelo JogoManager.",
  blocks: [
    {
      title: "O que guardamos",
      body: "Para jogar não é preciso criar conta: a carreira fica salva no próprio navegador. Quando você entra com e-mail ou com a conta Google, guardamos o endereço de e-mail, o identificador da conta, o apelido de técnico que você escolher e os dados da sua carreira (clube, elenco, temporada, conquistas, carteira de moedas e compras). Se você permitir os dados de desempenho, guardamos também fluidez, navegador, nível da placa de vídeo, qualidade gráfica, tempo de carregamento, código de erro e versão do jogo, ligados à sua conta. Se ativar as notificações, guardamos o identificador do aparelho que vai recebê-las.",
    },
    {
      title: "Por que guardamos",
      body: "Os dados existem para três finalidades: manter a carreira salva e sincronizada entre aparelhos, entregar as compras feitas na loja e evitar abusos no chat. Não vendemos dados, não fazemos perfis de publicidade e não exibimos anúncios.",
    },
    {
      title: "Quem processa junto com a gente",
      body: "A conta e o banco de dados ficam hospedados na infraestrutura do jogo (Supabase). Os pagamentos são processados pela Stripe, que recebe os dados do cartão diretamente — nós nunca vemos nem armazenamos número de cartão. A narração usa serviços de voz em nuvem, que recebem apenas o texto narrado, sem dados pessoais. Se você permitir as estatísticas de uso, PostHog, Google Analytics e Firebase (Google) recebem quais telas e recursos são usados, sem o seu nome nem o seu e-mail. As notificações, quando ativadas, são entregues pelo Firebase. A verificação contra robôs, quando aparece na entrada da conta, é feita pela Cloudflare.",
    },
    {
      title: "Chat e moderação",
      body: "As mensagens do chat global ficam visíveis para quem está logado e guardam o apelido e o horário de envio. Você pode bloquear outro técnico, denunciar uma mensagem e apagar as suas próprias mensagens a qualquer momento. Denúncias são guardadas para análise e para impedir reincidência.",
    },
    {
      title: "Pedidos de suporte",
      body: "Ao abrir um pedido, registramos a categoria, o título, o relato, o protocolo e o identificador da sua conta. O e-mail confirmado e o conteúdo do pedido são encaminhados ao serviço de atendimento configurado pelo responsável, com assinatura para validar a origem. O protocolo e o estado da entrega ficam no banco privado para evitar duplicidade e permitir novas tentativas. Não inclua senhas, códigos de acesso, documentos ou dados de cartão no relato. A exclusão da conta também exclui os pedidos armazenados no banco do jogo; mensagens já encaminhadas precisam ser tratadas pelo suporte.",
    },
    {
      title: "Contas de menores",
      body: "Contas marcadas como supervisionadas têm o chat livre desligado até a autorização de um responsável e não coletam dados pessoais além do necessário para salvar a carreira. Nunca pedimos endereço, telefone ou documentos.",
    },
    {
      title: "Por quanto tempo",
      body: "Os dados da carreira ficam guardados enquanto a conta existir. Registros de compra são mantidos pelo prazo exigido pela legislação fiscal. Mensagens de chat são removidas depois de doze meses.",
    },
    {
      title: "Seus direitos",
      body: "Você pode pedir acesso, correção ou exclusão dos seus dados, além da exportação da carreira. Basta mandar o pedido pela página de contato, usando o mesmo e-mail cadastrado. Respondemos em até quinze dias.",
    },
    {
      title: "Cookies e armazenamento local",
      body: "Usamos armazenamento local do navegador para guardar a carreira, as preferências visuais, o idioma e a sessão de login. Para sair em um aparelho compartilhado, use a opção de sair da conta. Só com a sua permissão, os serviços de estatística usam cookies ou armazenamento próprios para medir o uso, e você desliga isso nas escolhas desta página. Não há cookies de publicidade nem rastreamento entre sites.",
    },
  ],
};

export type PrivacyWords = typeof pt;
export const privacyMessages = definePage<PrivacyWords>({
  id: "privacy",
  pt,
  load: { en: () => import("./privacy.en"), es: () => import("./privacy.es") },
});
