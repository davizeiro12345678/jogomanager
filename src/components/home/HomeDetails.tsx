import { Link } from "@tanstack/react-router";
import { homeDetailsMessages } from "@/i18n/pages/home-details";
import { usePageMessages } from "@/i18n/page-messages";
import { HomeSearchGuide } from "./HomeSearchGuide";

export function HomeDetails() {
  const words = usePageMessages(homeDetailsMessages);
  return (
    <>
      <HomeSearchGuide words={words} />
      <section className="home-guide" aria-labelledby="home-faq">
        <h2 id="home-faq">{words.faqTitle}</h2>
        <div className="home-faq">
          {words.faq.map(({ q, a }) => (
            <details key={q}>
              <summary>
                <h3>{q}</h3>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <Link to="/perguntas-frequentes" className="home-link">
          {words.allQuestions}{" "}
          <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
            →
          </span>
        </Link>
      </section>
    </>
  );
}
