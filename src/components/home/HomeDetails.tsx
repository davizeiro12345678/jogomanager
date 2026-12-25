import { Link } from "@tanstack/react-router";
import { HomeSearchGuide } from "./HomeSearchGuide";

const FAQ = [
  [
    "Preciso criar uma conta para começar?",
    "Você pode jogar como convidado. A carreira fica neste navegador; uma conta permite usar os recursos de nuvem quando a conexão está disponível.",
  ],
  [
    "Como encontro outros jogadores?",
    "Entre pelo convite do Discord nesta página e combine uma partida. Compartilhe o código da sala apenas com quem você quer convidar.",
  ],
  [
    "Como protejo minha carreira?",
    "Exporte uma cópia no editor e confira a sincronização antes de trocar de aparelho ou limpar os dados do navegador.",
  ],
  [
    "O catálogo de clubes é igual às equipes jogáveis?",
    "Não necessariamente. O catálogo pode incluir registros informativos; confira na seleção de clube as opções de carreira disponíveis nesta versão.",
  ],
  [
    "O 3D funciona do mesmo jeito em qualquer celular?",
    "O jogo adapta a qualidade conforme o hardware. Para comparar fluidez, teste no mesmo aparelho e navegador, com o mesmo nível gráfico.",
  ],
  [
    "Onde aprendo a jogar melhor?",
    "Os guias explicam escalação, táticas, scouting e finanças. Comece por uma partida rápida e aplique uma mudança por vez.",
  ],
] as const;

export function HomeDetails() {
  return (
    <>
      <HomeSearchGuide />
      <section className="home-guide" aria-labelledby="home-faq">
        <h2 id="home-faq">Antes do primeiro apito</h2>
        <div className="home-faq">
          {FAQ.map(([question, answer]) => (
            <details key={question}>
              <summary>
                <h3>{question}</h3>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
        <Link to="/perguntas-frequentes" className="home-link">
          Ver todas as perguntas →
        </Link>
      </section>
    </>
  );
}
