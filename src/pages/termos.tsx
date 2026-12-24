import { ArticleHome } from "@/components/article-parts";
import { PublicLinks } from "@/components/PublicLinks";

import { CONTENT_UPDATED, SiteFooter } from "@/components/SiteFooter";
import { TERMOS_PATH as PATH } from "@/lib/public-route-paths";

const BLOCKS: { title: string; body: string }[] = [
  {
    title: "O serviço",
    body: "O Pro Football Manager 3D é um jogo de gestão de futebol executado no navegador, oferecido gratuitamente. Podemos mudar, acrescentar ou remover recursos a qualquer momento para melhorar o jogo, avisando quando a mudança afetar carreiras salvas.",
  },
  {
    title: "Conta e acesso",
    body: "Jogar não exige conta. Ao criar uma, você é responsável por manter o acesso ao e-mail cadastrado e por tudo que acontecer na conta. Contas usadas para fraude, burla de pagamento ou ataque ao serviço podem ser encerradas.",
  },
  {
    title: "Conduta no chat",
    body: "O chat é público. São proibidos discurso de ódio, assédio, conteúdo sexual, divulgação de dados pessoais de terceiros, spam e propaganda. Mensagens podem ser removidas e contas podem ser silenciadas ou encerradas em caso de reincidência. Denúncias são analisadas manualmente.",
  },
  {
    title: "Compras na loja",
    body: "Moedas, relatórios de olheiro, impulsos de treino, cosméticos e o passe de temporada são itens de conveniência, vinculados à sua conta e sem valor fora do jogo. Nenhuma compra é necessária para completar a carreira e nenhuma delas altera o resultado das partidas em favor de quem pagou.",
  },
  {
    title: "Pagamento e reembolso",
    body: "Os pagamentos são processados pela Stripe. Compras de itens entregues na hora podem ser canceladas em até sete dias, conforme o Código de Defesa do Consumidor, desde que os itens ainda não tenham sido consumidos. O passe de temporada é uma assinatura mensal e pode ser cancelado a qualquer momento, seguindo válido até o fim do período pago.",
  },
  {
    title: "Conteúdo criado por você",
    body: "Clubes, escudos, uniformes e elencos criados no editor continuam seus. Ao publicá-los no jogo, você nos autoriza a exibi-los para outros jogadores. Não envie conteúdo protegido por direitos de terceiros nem imagens ofensivas.",
  },
  {
    title: "Nomes reais",
    body: "Clubes, competições e jogadores reais aparecem como referência esportiva pública, a partir de bases abertas. O jogo não é licenciado nem patrocinado por clubes, ligas ou federações.",
  },
  {
    title: "Limites",
    body: "O jogo é oferecido como está. Fazemos o possível para manter tudo no ar e as carreiras salvas, mas não garantimos disponibilidade ininterrupta. Mantenha uma cópia local das carreiras que você não quer perder — o próprio jogo permite exportar.",
  },
];

export function TermosPage() {
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>Termos de uso</h1>
        <p className="article-intro">
          Regras claras para jogar, conversar e comprar no Pro Football Manager 3D.
        </p>
        <p className="article-note">
          Atualizados em <time dateTime={CONTENT_UPDATED}>14 de setembro de 2026</time>.
        </p>
        {BLOCKS.map((b) => (
          <section key={b.title}>
            <h2>{b.title}</h2>
            <p>{b.body}</p>
          </section>
        ))}
      </article>
      <PublicLinks exclude={PATH} />
      <SiteFooter path={PATH} />
    </main>
  );
}
