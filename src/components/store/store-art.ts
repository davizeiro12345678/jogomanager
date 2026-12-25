import coins from "@/assets/store/coins.jpg?format=webp&w=640&quality=65&as=url";
import cosmetic from "@/assets/store/cosmetic.jpg?format=webp&w=640&quality=65&as=url";
import pass from "@/assets/store/pass.jpg?format=webp&w=640&quality=65&as=url";
import scout from "@/assets/store/scout.jpg?format=webp&w=640&quality=65&as=url";
import training from "@/assets/store/training.jpg?format=webp&w=640&quality=65&as=url";

const ART: Record<string, string> = {
  coins,
  cosmetic,
  pass,
  scout,
  training,
  medical: training,
  tactical: scout,
};
/** The picture of a kind of bundle. */
export const productArt = (kind: string) => ART[kind] ?? coins;
