import { definePage } from "../page-messages";

const pt = {
  title: "Contato e suporte",
  intro:
    "Escolha o assunto para chegar mais rápido a quem resolve. O prazo de resposta depende do volume de pedidos.",
  updated: "Página atualizada em <time>30 de dezembro de 2026</time>.",
  officialTitle: "Contatos oficiais e comunidade",
  official:
    "Para carreira, compras ou privacidade, prefira o e-mail principal. Se não receber resposta ou quiser falar de desenvolvimento, use o secundário.",
  mainEmail: "E-mail principal",
  otherEmail: "E-mail secundário",
  discord: "Comunidade no Discord",
  discordText:
    "Para táticas, dúvidas gerais e sugestões. É um espaço público, não um canal para dados de conta. O perfil do criador lá é {user} ({name}) e não substitui o suporte.",
  discordJoin: "Entrar no servidor oficial",
  warning:
    "<b>Nunca pedimos senha, código de verificação ou dados completos do cartão.</b> Desconfie de qualquer pedido desse tipo em nome do jogo e não envie esses dados nem comprovantes com informações pessoais.",
  reproduceTitle: "Ajude a reproduzir o problema",
  reproduce: [
    "Informe a página, o aparelho e o navegador em que aconteceu.",
    "Descreva a ação, o resultado esperado e o que apareceu na tela.",
    "Para uma carreira, anote clube, temporada e rodada; guarde uma cópia exportada.",
    "Para compras, use o canal de atendimento e o número do pedido. Não publique comprovantes com dados pessoais no servidor.",
  ],
  channels: [
    {
      title: "Problema com uma compra",
      body: "Se um pacote foi pago e o benefício não apareceu, abra a página de compras e confira o estado do pedido. Se continuar pendente, entre em contato pelo e-mail principal com o número do pedido e a data aproximada. Não encaminhe dados de cartão.",
      cta: "Ver minhas compras",
    },
    {
      title: "Carreira travada ou progresso perdido",
      body: "Antes de alterar ou substituir a carreira, não limpe os dados do navegador e baixe uma cópia no perfil. Se a carreira não abrir, use “Baixar meus dados” na página de privacidade. Depois descreva clube, temporada, rodada, dispositivo e o estado de sincronização apresentado.",
      cta: "Baixar cópia no perfil",
    },
    {
      title: "Denúncia ou bloqueio no chat",
      body: "Toda mensagem tem a opção de denunciar e de bloquear o autor. As denúncias chegam diretamente para a moderação e são analisadas uma a uma; bloqueios valem na hora e escondem o técnico do seu chat.",
      cta: "Ir para o chat",
    },
    {
      title: "Privacidade e exclusão de conta",
      body: "Pedidos de acesso, correção, exportação ou exclusão de dados devem ser feitos pela conta cadastrada. A política explica quais dados existem e por quanto tempo ficam guardados.",
      cta: "Ler a política",
    },
    {
      title: "Sugerir clube, liga ou correção de elenco",
      body: "Faltou um clube da sua cidade ou um elenco está desatualizado? Você mesmo pode cadastrar clubes e jogadores, e as sugestões entram na fila de revisão da base oficial.",
      cta: "Cadastrar clube ou jogador",
    },
  ],
};

export type ContactWords = typeof pt;
export const contactMessages = definePage<ContactWords>({
  id: "contact",
  pt,
  load: { en: () => import("./contact.en"), es: () => import("./contact.es") },
});
