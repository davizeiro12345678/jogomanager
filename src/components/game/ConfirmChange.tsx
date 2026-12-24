import { toast } from "sonner";

import { useDialogLife } from "@/components/game/dialog-life";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { CareerState } from "@/game/types";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

export interface CareerChangeRequest {
  title: string;
  text: string;
  action: string;
  /** The way back, in words of the subject: "Keep him". */
  keep: string;
  /** Said when the rules do not allow it. */
  refused: string;
  /** Gives back the same career when the rules do not allow it. */
  apply: (career: CareerState) => CareerState;
}

/** For what has no way back in the game: it asks once, then does it once. */
export function ConfirmChange({
  request,
  career,
  update,
  onClose,
}: {
  request: CareerChangeRequest;
  career: CareerState;
  update: (next: CareerState) => boolean;
  onClose: () => void;
}) {
  const { lang } = useT();
  const life = useDialogLife(onClose);
  return (
    <AlertDialog open={life.open} onOpenChange={life.onOpenChange}>
      <AlertDialogContent
        className="w-[calc(100%-2rem)] rounded-2xl"
        lang={featureMessageLanguage(lang)}
        dir="ltr"
        onCloseAutoFocus={life.onCloseAutoFocus}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{request.title}</AlertDialogTitle>
          <AlertDialogDescription>{request.text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{request.keep}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (!life.open) return;
              const next = request.apply(career);
              if (next === career) toast.error(request.refused);
              else if (!update(next)) toast.error(careerScreenMessages(lang).stillSaving);
            }}
          >
            {request.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
