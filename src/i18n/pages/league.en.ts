import type { LeagueWords } from "./league";

const en: LeagueWords = {
  standings: "League table",
  group: "Group {n}",
  groupStandings: "League table: {group}",
  updated: "{country} · Updated on {date}",
  onThisPage: "On this page",
  shortcuts: {
    analise: "Analysis",
    artilharia: "Top scorers",
    promessas: "Young talents",
    "casa-fora": "Home and away",
    desfalques: "Absences",
    faq: "Questions",
  },
  play: "Manage a club from this league",
  scoutingGuide: "Scouting guide",
  emptyTitle: "The table has not arrived yet",
  emptyHint: "The data for this league is being updated. Come back in a few hours.",
  allTables: "See all league tables",

  position: "Position",
  club: "Club",
  columns: [
    { short: "Pts", name: "Points" },
    { short: "P", name: "Played" },
    { short: "W", name: "Won" },
    { short: "D", name: "Drawn" },
    { short: "L", name: "Lost" },
    { short: "GF", name: "Goals for" },
    { short: "GA", name: "Goals against" },
    { short: "GD", name: "Goal difference" },
  ],
  form: "Form",
  formHint: "Form: last five matches",
  results: {
    W: { short: "W", name: "win" },
    D: { short: "D", name: "draw" },
    L: { short: "L", name: "loss" },
  },
  swipe: "Swipe the table sideways to see more numbers.",

  analysisTitle: "Season analysis",
  leadLevel:
    "<b>{team}</b> lead with {points} points from {played} matches, level on points with {second}.",
  leadOne:
    "<b>{team}</b> lead with {points} points from {played} matches, 1 point ahead of {second}.",
  leadMany:
    "<b>{team}</b> lead with {points} points from {played} matches, {gap} points ahead of {second}.",
  groupLevel:
    "<b>{team}</b> lead group 1 with {points} points from {played} matches, level on points with {second}.",
  groupOne:
    "<b>{team}</b> lead group 1 with {points} points from {played} matches, 1 point ahead of {second}.",
  groupMany:
    "<b>{team}</b> lead group 1 with {points} points from {played} matches, {gap} points ahead of {second}.",
  average: "The average is {n} goals per match.",
  bestAttack: "Best attack",
  scored: "{n} goals scored",
  bestDefence: "Best defence",
  conceded: "{n} goals conceded",
  bestHome: "Strongest at home",
  bestAway: "Best on the road",
  record: "{win} W, {draw} D, {lose} L",
  bestForm:
    "The team in the best form over the last five rounds is <b>{team}</b>: {n} out of a possible 15 points. In the game, a team in form usually has high morale. It is worth strengthening the midfield to keep the run going.",
  chooseTitle: "Which club should you choose for your career?",
  choose:
    "Want pressure to win the title from the first round? Take over {leader}. Prefer a rebuilding job? Clubs in the bottom half of the table, such as {low}, need good signings and a patient board.",

  scorer: "The top scorer is <b>{name}</b> ({team}), with {goals} goals in {apps} matches.",
  scorerAverage:
    "The top scorer is <b>{name}</b> ({team}), with {goals} goals in {apps} matches, an average of {average} per match.",
  scorerMinutes:
    "The top scorer is <b>{name}</b> ({team}), with {goals} goals in {apps} matches, an average of {average} per match and a goal every {minutes} minutes.",
  assister: "The player with the most assists is {name} ({team}), with {n}.",
  scorersTitle: "Top scorers",
  assistersTitle: "Most assists",
  age: "{n} years old",
  goals: "{n} goals",
  assists: "{n} assists",
  matches: "{n} matches",

  prospectsTitle: "Young talents to sign in career mode",
  prospects:
    "Players aged 23 or under who are already among the best of the season. In the game, young players develop with training and minutes on the pitch. Signing them early usually costs less than waiting for the price to rise.",
  prospect: "Goals: {goals} · Assists: {assists}",
  prospectRated: "Goals: {goals} · Assists: {assists} · Rating: {rating}",

  venueTitle: "Home and away: who relies on playing at home",
  strongHome: "Strong only at home",
  strongAway: "Good on the road",
  venuePoints: "Points per match at home: {home} · away: {away}",
  venueTip:
    "In the game, against a team that relies on its own fans, close down the midfield when you play at their ground and press high when they visit yours.",

  stakesTitle: "What is at stake",
  stakes: [
    "Place in: ",
    "Promotion",
    "Relegation: ",
    "(relegation decider)",
    "Relegation",
    "group stage",
    "league phase",
    "qualifying round",
    "play-offs",
  ],

  absencesTitle: "Recent absences",
  absences: {
    "achilles tendon injury": "Achilles tendon injury",
    "ankle injury": "Ankle injury",
    "back injury": "Back injury",
    "broken leg": "Broken leg",
    "calf injury": "Calf injury",
    "coach's decision": "Manager's decision",
    concussion: "Concussion",
    "foot injury": "Foot injury",
    "groin injury": "Groin injury",
    hamstring: "Hamstring injury",
    "hamstring injury": "Hamstring injury",
    "hip injury": "Hip injury",
    illness: "Illness",
    inactive: "Not in the squad",
    injury: "Injury",
    "knee injury": "Knee injury",
    knock: "Knock",
    "missing fixture": "Out of the match",
    "muscle injury": "Muscle injury",
    questionable: "Doubtful",
    "red card": "Red card",
    "shoulder injury": "Shoulder injury",
    suspended: "Suspended",
    "thigh injury": "Thigh injury",
    "yellow cards": "Suspended for yellow cards",
  },

  faqTitle: "Frequently asked questions",
  faq: {
    leader: {
      q: "Who is top of the {league} in {season}?",
      a: "{team}, with {points} points from {played} matches.",
    },
    scorer: {
      q: "Who is the top scorer in the {league}?",
      a: "{name} ({team}), with {goals} goals.",
    },
    assists: {
      q: "Who has the most assists in the {league}?",
      a: "{name} ({team}), with {assists} assists.",
    },
    play: {
      q: "Can I manage a {league} club in the game?",
      a: "Yes. Every {league} club is in Pro Football Manager 3D, free in the browser, with real squads.",
    },
  },

  beat: "Can you do better than {team}?",
  build: "Build your team in this league.",
  free: "Free, right in your browser, with real squads.",
  takeOver: "Take over a club",
  otherTables: "Other league tables",
  leagueTable: "{league} table",

  unknownTitle: "League not found",
  failedTitle: "The table could not be loaded",
  failedHint: "Try again in a few moments.",
  backToTables: "Back to the league tables",
};
export default en;
