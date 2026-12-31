import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Há uma carreira neste aparelho",
  where: "{club}, temporada {season}, rodada {round}",
  hint: "Ela foi jogada sem conta. Traga para a sua conta e continue de onde parou. A cópia deste aparelho não é apagada.",
  bring: "Trazer esta carreira",
  bringing: "Trazendo a carreira…",
  failed:
    "Não foi possível trazer a carreira agora. Ela continua neste aparelho. Confira sua conexão e tente de novo.",
  tooLong:
    "Esta carreira já é longa demais para vir por aqui. Ela continua neste aparelho. Para levá-la: saia da conta, baixe a cópia no Perfil, entre de novo, comece uma carreira e importe a cópia no Perfil.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "There is a career on this device",
    where: "{club}, season {season}, round {round}",
    hint: "It was played without an account. Bring it to your account and go on from where you stopped. The copy on this device is not deleted.",
    bring: "Bring this career",
    bringing: "Bringing the career…",
    failed:
      "The career could not be brought now. It is still on this device. Check your connection and try again.",
    tooLong:
      "This career is already too long to come this way. It is still on this device. To take it with you: sign out, download the copy in Profile, sign in again, start a career and import the copy in Profile.",
  },
  es: {
    title: "Hay una carrera en este dispositivo",
    where: "{club}, temporada {season}, jornada {round}",
    hint: "Se jugó sin cuenta. Tráela a tu cuenta y sigue donde la dejaste. La copia de este dispositivo no se borra.",
    bring: "Traer esta carrera",
    bringing: "Trayendo la carrera…",
    failed:
      "No se pudo traer la carrera ahora. Sigue en este dispositivo. Revisa tu conexión e inténtalo de nuevo.",
    tooLong:
      "Esta carrera ya es demasiado larga para venir por aquí. Sigue en este dispositivo. Para llevarla: cierra la sesión, descarga la copia en Perfil, entra de nuevo, empieza una carrera e importa la copia en Perfil.",
  },
};

export const guestCareerMessages = (lang: Lang) => featureMessages(lang, messages);
