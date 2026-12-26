import { definePage } from "../page-messages";

const pt = {
  label: "Comunidade no Discord",
  title: "Jogue com a comunidade",
  text: "No nosso Discord você encontra outros treinadores, troca táticas e mostra a história do seu clube.",
  topics: [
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
  ],
  join: "Entrar na comunidade",
  note: "O convite abre em outra aba. Respeite os outros jogadores e não compartilhe dados pessoais.",
};

export type CommunityWords = typeof pt;
export const communityMessages = definePage<CommunityWords>({
  id: "community",
  pt,
  load: { en: () => import("./community.en"), es: () => import("./community.es") },
});
