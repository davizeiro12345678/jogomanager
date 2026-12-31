import type { GraphicsPresetId } from "@/game/graphics-presets";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

type Key = "title" | "hint" | "auto" | "custom" | GraphicsPresetId | `about_${GraphicsPresetId}`;

const messages: FeatureMessages<Key> = {
  pt: {
    title: "Escolha o acabamento",
    hint: "Cada opção muda vários ajustes de uma vez. Refine abaixo o que quiser.",
    auto: "Agora: automático, o jogo escolhe para este aparelho",
    custom: "Agora: ajustes seus",
    performance: "Fluidez",
    about_performance: "Campo leve, menos efeitos e prioridade ao movimento.",
    balanced: "Equilíbrio",
    about_balanced: "Boa definição com grama, torcida e efeitos moderados.",
    broadcast: "Transmissão",
    about_broadcast: "Atletas detalhados, sombras e acabamento de televisão.",
    performance120: "Desempenho 120",
    about_performance120:
      "No computador, busca 120 imagens por segundo e ajusta só a nitidez do 3D.",
    cinema: "Cinema",
    about_cinema: "Detalhe máximo, para aparelhos potentes.",
  },
  en: {
    title: "Choose the finish",
    hint: "Each option changes several settings at once. Refine what you like below.",
    auto: "Now: automatic, the game picks for this device",
    custom: "Now: your own settings",
    performance: "Smooth",
    about_performance: "A light pitch, fewer effects and movement first.",
    balanced: "Balanced",
    about_balanced: "Good definition with moderate grass, crowd and effects.",
    broadcast: "Broadcast",
    about_broadcast: "Detailed players, shadows and a television finish.",
    performance120: "Performance 120",
    about_performance120:
      "On a computer, aims for 120 frames per second and changes only the 3D sharpness.",
    cinema: "Cinema",
    about_cinema: "Maximum detail, for powerful devices.",
  },
  es: {
    title: "Elige el acabado",
    hint: "Cada opción cambia varios ajustes a la vez. Refina abajo lo que quieras.",
    auto: "Ahora: automático, el juego elige para este dispositivo",
    custom: "Ahora: tus propios ajustes",
    performance: "Fluidez",
    about_performance: "Campo ligero, menos efectos y prioridad al movimiento.",
    balanced: "Equilibrio",
    about_balanced: "Buena definición con césped, afición y efectos moderados.",
    broadcast: "Transmisión",
    about_broadcast: "Jugadores detallados, sombras y acabado de televisión.",
    performance120: "Rendimiento 120",
    about_performance120:
      "En la computadora busca 120 imágenes por segundo y ajusta solo la nitidez del 3D.",
    cinema: "Cine",
    about_cinema: "Detalle máximo, para dispositivos potentes.",
  },
};

export const graphicsPresetMessages = (lang: Lang) => featureMessages(lang, messages);
