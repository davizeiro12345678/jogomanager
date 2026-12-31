import type { LeagueInsightsWords } from "./league-insights";

const en: LeagueInsightsWords = {
  managingTitle: "Real league data to help you study management",
  scoutingTitle: "Real league data to help you scout players",
  managing:
    "Figures imported from {n} leagues for the seasons shown below. The simple average of home win percentages is {home}; every league counts the same, whatever its number of matches. The highest goal average in this sample belongs to {top} ({topGoals} goals per match) and the lowest to {low} ({lowGoals}). Use this data to ask questions; your simulated season has results of its own.",
  scouting:
    "Figures imported from {n} leagues for the seasons shown below. The simple average of home win percentages is {home}; every league counts the same, whatever its number of matches. The highest goal average in this sample belongs to {top} ({topGoals} goals per match) and the lowest to {low} ({lowGoals}). These figures help you organise what you observe, but they do not confirm potential, price or availability in career mode.",
  caption: "Real figures by league",
  head: ["League", "Goals per match", "Home wins", "Draws", "Away wins", "Leader"],
  leader: "{team} (points clear: {gap})",
  place: "{country}, {season}",
  tips: {
    home: "Home teams win {n} of the recorded matches; weigh home advantage against the strength of your rivals before you plan squad rotation.",
    away: "Away teams win {n} of the recorded matches; home advantage alone does not decide how high your defensive line should be.",
    draws:
      "{n} of the recorded matches are draws; judge what one point is worth by the table and your career target.",
    manyGoals:
      "An average of {n} goals per match; look at both chance creation and defensive cover, without putting the average down to a single type of player.",
    fewGoals:
      "An average of {n} goals per match; on its own, this figure does not measure the quality of possession or finishing.",
    injuries:
      "{n} injuries recorded in the available coverage; check the period and the scope before you compare leagues or decide the size of your squad.",
    plain:
      "{home} home wins and {draws} draws in the sample; use the percentages as context when you study your next opponents.",
    defence:
      "{team} have conceded {n} goals in {played} matches in the available data; judge players one by one, because a good team record does not guarantee the quality of the substitutes.",
    above:
      "{team} are number {rank} in the table with a goal difference of +{diff}; compare the opponents faced and the minutes played before you draw conclusions about quality or price.",
    below:
      "{team} are number {rank} in the table with a goal difference of {diff}; a league position does not confirm availability or a discount on the market.",
    fitness: "With {n} injuries recorded, give priority to players with a clean fitness record.",
  },
};
export default en;
