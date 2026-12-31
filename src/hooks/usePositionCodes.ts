import { useT } from "@/i18n/context";
import { positionCodes } from "@/i18n/position-codes";

/** Short names of the four sectors, in the reader's language. */
export const usePositionCodes = () => positionCodes(useT().lang);
