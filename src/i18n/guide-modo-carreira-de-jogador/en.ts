import shell from "../guide-shell/en";
import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  ...shell,
  title: "Build the career of a football player",
  intro:
    "In this mode you follow one player instead of making every decision at a club. Create his identity and position, choose where he starts, plan the week's training and take part in the moves that can define a season.",
  updated: "October 2026",
  careers: "See my careers",
  athletes: "Manage players",

  "modo.toc": "How the player career works",
  "modo.title": "A career built around one player",
  "modo.1":
    "The player career follows one character from week to week: training, a possible place in the match, performance, development and moves between clubs. You do not pick the whole line-up or control every move as the manager. Instead, you decide how your player prepares and answer the big moments of the match.",
  "modo.2":
    "That focus changes the question of every round. Instead of “which system suits my squad?”, you ask “which area should I train?”, “am I ready to play?” and “which option fits my attributes and the risk of the move?”.",

  "criar.toc": "Create an identity and choose a position",
  "criar.title": "Create an identity and choose a position",
  "criar.1":
    "When you create the player you set his name and nickname, nationality and city, number, preferred foot, height, build and looks. The position decides which attributes count most, and the kinds of training and situations you meet during the career.",
  "criar.cards.1.title": "Positions available",
  "criar.cards.1.text":
    "Goalkeeper, centre-back, full-back, defensive midfielder, attacking midfielder, winger and forward.",
  "criar.cards.2.title": "Your profile",
  "criar.cards.2.text": "Personality, physical traits and origin make up your starting point.",
  "criar.after.1":
    "Overall helps to sum up the moment, but it does not replace the attributes your position needs. When you decide what to develop, compare the training areas with the role you want to play on the pitch.",

  "origem.toc": "Choose your origin and first club",
  "origem.title": "Choose your origin and read the club options",
  "origem.1":
    "Your origin changes the opening context and the list of clubs you can choose from. The club academy lets you pick a club from the league; the open trial gives you a shorter list; amateur football is another way in. The game also changes your player's starting point according to the origin you choose.",
  "origem.2":
    "Use the preview to compare club, position and looks before you confirm. No origin guarantees a starting place or trophies: the career moves on with condition, attributes, training decisions and the situations simulated over the weeks.",

  "semana.toc": "Plan training and match decisions",
  "semana.title": "Plan your training and decide the big moments",
  "semana.1":
    "Each week you pick the training areas and an intensity: light, normal or heavy. The highest intensity brings a greater risk of injury, so think about your player's energy, his position and what is coming up in the season. Training an area is a decision about development, not a guarantee of a fixed rise in overall.",
  "semana.2":
    "Before the match, you can prepare decisions for the important moments. The options point out the attributes involved in the move and show a level of risk. The boldest option may bring a different reward, but it is also more likely to go wrong; a safe one can be right when keeping the move alive comes first.",
  "semana.3":
    "Afterwards, check minutes, role in the match, rating, goals, assists and the summary of the moves. Read that report next to your training and condition to decide what to focus on the following week.",

  "temporadas.toc": "Follow contract, seasons and legacy",
  "temporadas.title": "Follow your contract, transfers and legacy",
  "temporadas.1":
    "The panel records season, week, contract, performance and news about your career. As it moves on, renewals or offers from other clubs may come up; look at the terms and at your player's situation before you choose. Injuries are part of the road too, and can change your decisions about training and playing.",
  "temporadas.2":
    "Every season leaves a line in the history with matches, starts, goals, assists and rating. When you decide to end the career, the panel keeps a summary of the legacy so you can look back on the story you built.",

  "arquivo.toc": "Keep separate careers",
  "arquivo.title": "Keep separate careers",
  "arquivo.1":
    "The career list keeps three player slots and a separate manager save. You can go back to the list to carry on with one story or start another without replacing your other players. The save status tells you whether the career is only on this device or synced with your account.",
  "arquivo.2":
    "To understand local saves and syncing, read the guide to [playing offline and saving](/jogar-offline) too. To take charge of a whole club, start with the [manager career guide](/guias).",

  "faq.1.q": "Does the player career replace the manager career?",
  "faq.1.a":
    "No. They are separate modes: in the manager career you run the club; in the player career you follow one player, his week of training and his decisions in the big moments.",
  "faq.2.q": "How many players can I keep?",
  "faq.2.a":
    "The career list has three slots for player careers. You can pick up each one separately from the manager save.",
  "faq.3.q": "Does heavy training guarantee that my player develops more?",
  "faq.3.a":
    "Intensity is a choice between risk and development, not a promise of results. Training also affects energy and can cause an injury; choose with your player's condition and the length of the season in mind.",
  "faq.4.q": "Can I play as a goalkeeper?",
  "faq.4.a":
    "Yes. You can create a goalkeeper, centre-back, full-back, defensive midfielder, attacking midfielder, winger or forward; the career adapts the training areas and the moves to the position you choose.",
};
export default words;
