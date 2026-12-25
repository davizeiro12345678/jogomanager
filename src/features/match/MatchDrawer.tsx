import { lazy, Suspense } from "react";
import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { matchDrawerMessages } from "@/i18n/match-drawer-messages";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const StorePanel = lazy(() =>
  import("@/components/game/StorePanel").then((module) => ({ default: module.StorePanel })),
);

const ChatPanel = lazy(() =>
  import("@/components/game/ChatPanel").then((module) => ({ default: module.ChatPanel })),
);

export default function MatchDrawer({
  open,
  panel,
  trigger,
  onClose,
}: {
  open: boolean;
  panel: "store" | "chat";
  trigger: HTMLButtonElement;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const words = matchDrawerMessages(lang);
  const store = panel === "store";
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="right"
        lang={featureMessageLanguage(lang)}
        dir="ltr"
        onCloseAutoFocus={(event) => {
          if (trigger.isConnected) {
            event.preventDefault();
            trigger.focus();
          }
        }}
        className="flex w-full flex-col overflow-y-auto sm:max-w-md"
        closeLabel={store ? words.closeStore : words.closeChat}
      >
        <SheetHeader>
          <SheetTitle className="pe-12">{store ? words.store : words.chat}</SheetTitle>
          <SheetDescription>{store ? words.storeHint : words.chatHint}</SheetDescription>
        </SheetHeader>
        <div className="mt-4 flex min-h-0 flex-1 flex-col">
          <Suspense
            fallback={
              <p role="status" className="py-8 text-center text-sm text-muted-foreground">
                {t("common.loading")}
              </p>
            }
          >
            {open &&
              (store ? <StorePanel next="/loja" columns={1} /> : <ChatPanel next="/match" />)}
          </Suspense>
        </div>
      </SheetContent>
    </Sheet>
  );
}
