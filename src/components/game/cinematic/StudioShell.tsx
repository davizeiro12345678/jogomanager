import type { ReactNode } from "react";
import { Clapperboard, UserRound } from "lucide-react";
import { useT } from "@/i18n/context";
import { gamePartMessages } from "@/i18n/game-part-messages";
import "./studio.css";

export function StudioShell({
  current,
  children,
}: {
  current: "players" | "cinema";
  children: ReactNode;
}) {
  const words = gamePartMessages(useT().lang);
  return (
    <main className="studio-page">
      <div className="studio-shell">
        <nav className="studio-nav" aria-label={words.studios}>
          <span className="studio-brand">
            JOGOMANAGER <span className="text-primary">/</span> STUDIO
          </span>
          <a href="/player-studio.html" aria-current={current === "players" ? "page" : undefined}>
            <UserRound size={15} />
            {words.players}
          </a>
          <a href="/cinematic-studio.html" aria-current={current === "cinema" ? "page" : undefined}>
            <Clapperboard size={15} />
            {words.cinema}
          </a>
        </nav>
        <h1 className="sr-only">
          {current === "players" ? words.playersTitle : words.cinemaTitle}
        </h1>
        {children}
      </div>
    </main>
  );
}
