/**
 * Imported competitions a new career may choose, with the number of clubs each one really has
 * (api-football standings, seasons 2025 to 2027, read on 2026-12-31).
 *
 * The database files a club under the first competition it was seen in, often a cup, so most
 * imported leagues arrive with too few or too many clubs. A league is offered only when it is
 * listed here and arrives whole. Left out on purpose: cups, friendlies, national sides, youth,
 * reserve and women's competitions, leagues whose sources disagree on the size, and every
 * competition the game already ships under its own id.
 */
const SIZES =
  // Countries without a league in the game.
  "1048:9 421:10 422:10 416:7 1031:10 423:16 566:16 410:11 589:8 844:16 759:8 370:12 847:16 " +
  "363:18 376:10 845:16 1080:10 390:12 962:16 760:18 969:10 391:16 598:14 762:14 764:9 588:12 " +
  "405:18 568:9 425:14 571:12 591:12 636:8 585:18 647:11 " +
  // Lower divisions of countries that already have one. Only seasons as recent as the game's
  // own snapshot: an older table still holds clubs that moved to a division the game ships.
  "1195:18 489:17 722:20 872:10 336:18 148:18 192:16 194:12 195:14 196:12 482:12 648:10 " +
  "592:14 593:14 594:14 595:14 596:14 597:14 774:14 775:14 776:14 777:14 778:14 779:14 " +
  "247:10 248:10 249:10 350:15 351:16 352:16 353:16 354:16 686:16";

export const OFFERED_IMPORTS: ReadonlyMap<string, number> = new Map(
  SIZES.split(" ").map((entry) => {
    const [id, clubs] = entry.split(":");
    return [`af${id}`, Number(clubs)];
  }),
);
