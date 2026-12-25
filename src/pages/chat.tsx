import { ChatPanel } from "@/components/game/ChatPanel";
import { GameShell } from "@/components/game/GameShell";
import { ScreenHeader, SectionCard } from "@/components/game/screen-kit";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { globalChatMessages } from "@/i18n/global-chat-messages";
import { useT } from "@/i18n/provider";

export function ChatPage() {
  const { career } = useCareer();
  const { lang } = useT();
  const text = globalChatMessages(lang);
  return (
    <GameShell career={career}>
      <div
        lang={featureMessageLanguage(lang)}
        dir="ltr"
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col"
      >
        <ScreenHeader title={text.title} description={text.description} />
        {/* The panel, shared with the match screen, still speaks only Portuguese. */}
        <SectionCard lang="pt-BR" className="flex min-h-[28rem] flex-1 flex-col">
          <ChatPanel next="/chat" />
        </SectionCard>
      </div>
    </GameShell>
  );
}
