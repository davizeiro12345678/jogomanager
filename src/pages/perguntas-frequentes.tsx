import { Link } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";

import { ArticleHome, ArticleQuestions } from "@/components/article-parts";
import { CommunityInvite } from "@/components/CommunityInvite";
import { PublicLinks } from "@/components/PublicLinks";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FAQ_COUNT, FAQ_GROUPS, searchFaq } from "@/content/faq";
import { PERGUNTAS_FREQUENTES_PATH as PATH } from "@/lib/public-route-paths";

export function Page() {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const groups = searchFaq(deferred);
  const found = groups.reduce((n, g) => n + g.questions.length, 0);
  const searching = deferred.trim() !== "";
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>Perguntas frequentes sobre o jogo</h1>
        <p className="article-intro">
          São {FAQ_COUNT} respostas em {FAQ_GROUPS.length} temas: como começar, escolher o clube,
          acompanhar partidas em 3D, proteger a carreira e resolver problemas. Alguns recursos mudam
          com a versão e o modo de jogo.
        </p>

        <Field
          label="Buscar nas perguntas"
          hint="Digite uma palavra e as respostas aparecem na hora."
        >
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ex.: save, moedas, celular, formação"
          />
        </Field>
        <p role="status" className="article-note">
          {!searching
            ? null
            : found === 0
              ? "Nenhuma resposta encontrada. Tente outra palavra ou fale com o suporte."
              : `${found} ${found === 1 ? "resposta encontrada" : "respostas encontradas"}`}
        </p>

        {searching ? null : (
          <nav aria-label="Navegar por assuntos">
            <ul>
              {FAQ_GROUPS.map((group) => (
                <li key={group.id}>
                  <a href={`#${group.id}`}>{group.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {groups.map((group) => (
          <section id={group.id} key={group.id}>
            <h2>{group.title}</h2>
            <p>{group.intro}</p>
            <ArticleQuestions items={group.questions} open={searching} />
          </section>
        ))}

        <section>
          <h2>Para ir além das respostas rápidas</h2>
          <p>
            Veja exemplos de escalação, scouting e planejamento financeiro. Para sua primeira
            temporada, siga os passos do guia completo e compare as principais formações.
          </p>
          <ul>
            <li>
              <Link to="/guias">Guias do treinador</Link>
            </li>
            <li>
              <Link to="/melhores-formacoes">Táticas e formações</Link>
            </li>
            <li>
              <Link to="/jogar-offline">Salvamento offline</Link>
            </li>
            <li>
              <Link to="/contato">Contato e suporte</Link>
            </li>
          </ul>
        </section>

        <div className="article-actions">
          <Link to="/new" className={buttonVariants({ size: "lg" })}>
            Começar a jogar
          </Link>
        </div>
      </article>
      <CommunityInvite compact />
      <PublicLinks exclude={PATH} />
    </main>
  );
}
