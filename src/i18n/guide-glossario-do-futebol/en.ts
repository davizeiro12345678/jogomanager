import shell from "../guide-shell/en";
import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  ...shell,
  title: "Football and manager games: a glossary",
  intro:
    "The terms you meet on the game's screens and in broadcasts, each explained in a line — and, further down, how each group of ideas changes your decisions on the pitch.",
  updated: "October 2026",

  "terms.1.name": "Low block",
  "terms.1.means":
    "The whole team sits deep near its own box, waiting for the opponent to make a mistake.",
  "terms.2.name": "High block",
  "terms.2.means":
    "A defensive line pushed up to choke the opponent as they play out from the back.",
  "terms.3.name": "Gegenpressing",
  "terms.3.means": "Pressing the moment you lose the ball, before the opponent gets organised.",
  "terms.4.name": "Transition",
  "terms.4.means":
    "The moment between losing the ball and winning it back — where most goals come from.",
  "terms.5.name": "False nine",
  "terms.5.means":
    "A striker who drops into midfield, dragging the centre-back with him and opening up space.",
  "terms.6.name": "Wing-back",
  "terms.6.means":
    "A wide player in systems with three centre-backs; he attacks and defends the whole flank.",
  "terms.7.name": "Holding midfielder",
  "terms.7.means": "A defensive midfielder who shields the back line and plays short passes.",
  "terms.8.name": "Width",
  "terms.8.means":
    "How far the team spreads across the pitch; more width stretches the opposing defence.",
  "terms.9.name": "Compactness",
  "terms.9.means":
    "The distance between the defensive and attacking lines; a compact team concedes less.",
  "terms.10.name": "Zonal marking",
  "terms.10.means": "Each player covers a space, not a particular opponent.",
  "terms.11.name": "Man marking",
  "terms.11.means": "Each defender follows one particular attacker.",
  "terms.12.name": "Offside line",
  "terms.12.means": "How high the last defensive line sits in order to catch the opponent offside.",
  "terms.13.name": "Useful possession",
  "terms.13.means": "Possession that leads to shots, not just passes along the back.",
  "terms.14.name": "xG",
  "terms.14.means": "Expected goals: the quality of the chances created, whatever the score.",
  "terms.15.name": "Overall",
  "terms.15.means": "A player's general rating, a summary of his attributes.",
  "terms.16.name": "Potential",
  "terms.16.means": "The highest rating a player can reach with training and minutes.",
  "terms.17.name": "Condition",
  "terms.17.means":
    "Physical state right now; below 80% performance drops and the risk of injury rises.",
  "terms.18.name": "Form",
  "terms.18.means": "The recent run of performances; good form gives a bonus on the pitch.",
  "terms.19.name": "Morale",
  "terms.19.means":
    "The mood of the squad; low morale hurts passing accuracy and the will to track back.",
  "terms.20.name": "Understanding",
  "terms.20.means":
    "How long the line-up has played together; a lot of signings at once brings it down.",
  "terms.21.name": "Release clause",
  "terms.21.means": "A sum that frees the player automatically if a club pays it.",
  "terms.22.name": "Free agent",
  "terms.22.means": "A player whose contract has ended, signed with no transfer fee.",
  "terms.23.name": "Loan",
  "terms.23.means": "A temporary move, usually to give a youngster some minutes.",
  "terms.24.name": "Transfer window",
  "terms.24.means": "The period when you are allowed to buy and sell.",
  "terms.25.name": "Wage bill",
  "terms.25.means": "All the wages added up; the club's main fixed cost.",
  "terms.26.name": "Financial fair play",
  "terms.26.means": "A rule that ties spending to the size of the income.",
  "terms.27.name": "Academy",
  "terms.27.means": "The youth side that brings players through to the first team.",
  "terms.28.name": "Regen",
  "terms.28.means": "A youngster created by the game to replace a retired veteran.",
  "terms.29.name": "Scout",
  "terms.29.means": "Someone who watches players at other clubs and reports on them.",
  "terms.30.name": "Scouting report",
  "terms.30.means": "A document with strengths, weaknesses and estimated potential.",
  "terms.31.name": "Pre-season",
  "terms.31.means": "A run of friendlies to build up condition before the first match.",
  "terms.32.name": "Rotation",
  "terms.32.means": "Changing the starters around to save legs when the fixtures pile up.",
  "terms.33.name": "Fixture congestion",
  "terms.33.means": "A run of matches with less than three days between them.",
  "terms.34.name": "Home advantage",
  "terms.34.means": "The edge of playing at home: the fans, a familiar pitch and less travelling.",
  "terms.35.name": "Goal difference",
  "terms.35.means": "Goals scored minus goals conceded; the first tie-breaker in the table.",
  "terms.36.name": "Relegation",
  "terms.36.means": "Dropping to the division below after finishing in the bottom places.",
  "terms.37.name": "Play-off",
  "terms.37.means": "A knockout stage played after the league stage.",
  "terms.38.name": "Knockout tie",
  "terms.38.means": "An elimination match-up, often over two legs.",
  "terms.39.name": "Away goals",
  "terms.39.means": "A tie-breaker that several competitions have now scrapped.",
  "terms.40.name": "Extra time",
  "terms.40.means": "Thirty more minutes when a knockout tie ends level.",

  "na-pratica.title": "From the term to the decision: using the glossary in a match",
  "na-pratica.1":
    "Knowing the name of an idea only helps when you can spot the situation on the pitch. The terms above come together in three decisions you make in almost every match:",
  "na-pratica.list.1":
    "**Where to win the ball back** — high block, pressing and defensive line. Against slow centre-backs, a high block wins balls close to the opponent's goal; against quick forwards, drop the line so you leave no space behind it.",
  "na-pratica.list.2":
    "**How to move forward** — through balls, switches of play and short passing. If the opponent closes the middle, open up the pitch with your full-backs; if they push their line up, look for the long ball.",
  "na-pratica.list.3":
    "**How much to risk** — mentality, tempo and fitness. A high tempo for the whole match takes its toll after 70 minutes; save energy when you are winning.",
  "gestao.title": "The management terms that weigh most on your career",
  "gestao.list.1":
    "**Wage bill**: what the squad costs per month. Above two thirds of your income, going out of any cup turns into a loss.",
  "gestao.list.2":
    "**Market value**: what the club would ask for a player today. It goes up with youth, good ratings and minutes played.",
  "gestao.list.3":
    "**Potential**: the ceiling of a player's development. A youngster with high potential and little playing time is the best investment on the market.",
  "gestao.list.4":
    "**Morale**: the confidence of the squad. A winning run speeds up development; an unhappy substitute brings the dressing room down.",
  "gestao.after.1":
    "To see these ideas with real numbers, compare the [league tables](/tabelas) and the [scouting guide](/guia-de-scouting).",
  "faq.1.q": "Do I have to learn all these terms by heart?",
  "faq.1.a":
    "No. They show up on the game's screens; come back here when you find one you do not know.",
  "faq.2.q": "Where do I see these ideas in practice?",
  "faq.2.a":
    "On the tactics screen and on the live match display: mentality, line, marking and condition are all there.",
};
export default words;
