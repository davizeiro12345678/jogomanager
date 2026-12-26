import shell from "../guide-shell/en";
import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  ...shell,
  title: "The rules of football: the basics, and what the simulation shows",
  intro:
    "This guide sums up the situations you meet in most matches and separates what JogoManager shows from the full Laws of the Game. The simulation simplifies refereeing decisions; for an official or up-to-date rule, go to the IFAB.",
  updated: "October 2026",

  "tempo.toc": "Match time and stoppage time",
  "tempo.title": "1. Match time and stoppage time",
  "tempo.1":
    "A match has two halves with a break in between. The clock can also run into stoppage time, so check how long is left before you speed the match up, pause it or end it.",

  "impedimento.toc": "Offside",
  "impedimento.title": "2. Offside",
  "impedimento.1":
    "Offside is judged at the moment a team-mate plays or touches the ball. Being ahead of the last defender is not an offence by itself: the player also has to take an active part in the move. The full law covers situations and exceptions that do not fit in one sentence.",
  "impedimento.2":
    "The simulator calls offside from where the players stand and when the pass is made. Read those events as part of the match, without assuming that the simulation covers every interpretation in the Laws of the Game.",

  "faltas.toc": "Fouls and set pieces",
  "faltas.title": "3. Fouls and set pieces",
  "faltas.1":
    "Illegal contact, handball and other offences can lead to a foul and a set piece. The actual call depends on the situation and on the referee; the simulator shows this kind of event in a simplified way.",
  "faltas.2":
    "Corners are in the match statistics too. Look at the event and the situation before you put the outcome down to a single attribute of one player.",

  "cartoes.toc": "Cards and sendings-off",
  "cartoes.title": "4. Cards and sendings-off",
  "cartoes.1":
    "A yellow card is a caution; two yellows for the same player in one match can get him sent off. Your career also keeps count of the cards and applies the suspensions that the game sets.",
  "cartoes.2":
    "Check who was booked before you move on to the next round, and have someone ready for that position in case the player is suspended.",

  "penaltis.toc": "Penalties",
  "penaltis.title": "5. Penalties",
  "penaltis.1":
    "Under the Laws of the Game, an offence inside the box can mean a penalty. The simulation has penalties and penalty saves, but it does not cover every circumstance and procedure of an official match.",

  "substituicoes.toc": "Substitutions",
  "substituicoes.title": "6. Substitutions",
  "substituicoes.1":
    "The match screen lets you make up to five substitutions and shows how many you have left. Think about the role of the player going off and the position of the one coming on, so you do not leave a hole in the line-up. In official competitions, the rules on substitutions can depend on the competition.",

  "limites.toc": "What the simulation does not replace",
  "limites.title": "The simulation does not replace the official rules",
  "limites.1":
    "JogoManager is a management and simulation game. It simplifies refereeing and does not use VAR to review incidents. An official match also follows the rules of its competition, which can add details on substitutions, tie-breakers, extra time and penalties.",
  "limites.2":
    "To study the full rules, read the current edition of the [IFAB Laws of the Game](https://www.theifab.com/laws-of-the-game-documents/). The official page has editions in several languages, English included.",

  "faq.1.q": "Does the game follow the official IFAB rules?",
  "faq.1.a":
    "The game models offsides, fouls, cards and substitutions, but it does not reproduce the whole of the Laws of the Game or every refereeing procedure. For an official ruling, go to the IFAB.",
  "faq.2.q": "How many substitutions can I make?",
  "faq.2.a":
    "Up to five per match. Once you have used all five, the button is no longer available.",
  "faq.3.q": "How do cards work over the season?",
  "faq.3.a":
    "In the simulation, two yellows in one match mean a sending-off. Yellows also add up over your career season and can bring a suspension once they reach the limit set by the game.",
  "faq.4.q": "Does the game have VAR?",
  "faq.4.a":
    "No. The simulation has no VAR reviews. The events and the score show the decisions made by the match engine.",
};
export default words;
