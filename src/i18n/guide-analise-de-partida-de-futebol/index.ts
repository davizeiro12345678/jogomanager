import type { Guide } from "../guide-words";
import pt from "./pt";

const guide: Guide<keyof typeof pt> = {
  id: "guide-analise-de-partida-de-futebol",
  pt,
  load: { en: () => import("./en"), es: () => import("./es") },
};
export default guide;
