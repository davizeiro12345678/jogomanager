import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { EditorTools } from "@/features/editor/EditorTools";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import editorPage from "@/i18n/pages/editor";
import { useT } from "@/i18n/provider";
import "@/components/game/creation-steps.css";

/** Players, clubs and competitions changed by the person, kept on the device. */
export function EditorPage() {
  const { lang } = useT();
  const text = usePageMessages(editorPage);
  return (
    <main className="creation" lang={featureMessageLanguage(lang)} dir="ltr">
      <Link to="/dashboard" className="creation-link">
        <ArrowLeft size={16} aria-hidden="true" />
        {text.back}
      </Link>
      <div className="creation-head">
        <h1>{text.title}</h1>
        <p>{text.intro}</p>
      </div>
      <EditorTools parts={["players", "clubs", "competitions", "files"]} />
    </main>
  );
}
