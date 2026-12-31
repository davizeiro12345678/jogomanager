import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { EditorTools } from "@/features/editor/EditorTools";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import editorPage from "@/i18n/pages/editor";
import { useT } from "@/i18n/provider";
import "@/components/game/creation-steps.css";

/** The short way into the editor: only clubs and players. */
export function CadastroPage() {
  const { lang } = useT();
  const text = usePageMessages(editorPage);
  return (
    <main className="creation" lang={featureMessageLanguage(lang)} dir="ltr">
      <Link to="/" className="creation-link">
        <ArrowLeft size={16} aria-hidden="true" />
        {text.home}
      </Link>
      <div className="creation-head">
        <h1>{text.registerTitle}</h1>
        <p>{text.registerIntro}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link to="/new" className={buttonVariants({ variant: "outline" })}>
            {text.start}
          </Link>
          <Link to="/editor" className="creation-link">
            {text.allTools}
          </Link>
        </div>
      </div>
      <EditorTools parts={["clubs", "players"]} />
    </main>
  );
}
