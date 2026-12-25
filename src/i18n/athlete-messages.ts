import type { PlayerPosition } from "@/game/player-career/types";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** What every player-career screen says about an athlete. */
type Key =
  `pos_${PlayerPosition}` | "years" | "noClub" | "shirt" | "season" | "see3d" | "loading3d";

const messages: FeatureMessages<Key> = {
  pt: {
    pos_GOL: "Goleiro",
    pos_ZAG: "Zagueiro",
    pos_LAT: "Lateral",
    pos_VOL: "Volante",
    pos_MEI: "Meia",
    pos_PON: "Ponta",
    pos_ATA: "Atacante",
    years: "{n} anos",
    noClub: "Sem clube",
    shirt: "Camisa {n}",
    season: "Temporada {season}, semana {week}",
    see3d: "Ver atleta em 3D",
    loading3d: "Preparando o atleta em 3D…",
  },
  en: {
    pos_GOL: "Goalkeeper",
    pos_ZAG: "Centre-back",
    pos_LAT: "Full-back",
    pos_VOL: "Defensive midfielder",
    pos_MEI: "Midfielder",
    pos_PON: "Winger",
    pos_ATA: "Striker",
    years: "{n} years old",
    noClub: "No club",
    shirt: "Shirt {n}",
    season: "Season {season}, week {week}",
    see3d: "See the athlete in 3D",
    loading3d: "Preparing the athlete in 3D…",
  },
  es: {
    pos_GOL: "Portero",
    pos_ZAG: "Defensa central",
    pos_LAT: "Lateral",
    pos_VOL: "Pivote",
    pos_MEI: "Centrocampista",
    pos_PON: "Extremo",
    pos_ATA: "Delantero",
    years: "{n} años",
    noClub: "Sin club",
    shirt: "Camiseta {n}",
    season: "Temporada {season}, semana {week}",
    see3d: "Ver al atleta en 3D",
    loading3d: "Preparando al atleta en 3D…",
  },
};

export const athleteMessages = (lang: Lang) => featureMessages(lang, messages);
