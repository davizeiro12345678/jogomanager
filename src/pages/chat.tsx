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
        {/* Only the conversation needs the height; the invitation to sign in does not. */}
        <SectionCard className="flex flex-col has-[[role=log]]:min-h-[28rem] has-[[role=log]]:flex-1">
          <ChatPanel next="/chat" />
        </SectionCard>
      </div>
    </GameShell>
  );
}
