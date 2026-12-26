import type { Guide } from "../guide-words";
import pt from "./pt";

const guide: Guide<keyof typeof pt> = {
  id: "guide-perguntas-frequentes",
  pt,
  load: { en: () => import("./en"), es: () => import("./es") },
};
export default guide;
