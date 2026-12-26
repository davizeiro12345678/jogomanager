import shell from "../guide-shell/en";
import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  ...shell,
  title: "How to read a match through its statistics",
  intro:
    "The score tells you who won; the report helps you see how the match unfolded. This guide explains the numbers JogoManager shows during a match and how to use them to test a tactical decision without drawing conclusions from a single result.",
  updated: "October 2026",

  "pergunta.toc": "Start with the question, not the score",
  "pergunta.title": "Start with the question, not the score",
  "pergunta.1":
    "Before you open the statistics, decide what you want to understand: why the team created so little, where the danger came from, or whether you managed to get the ball up to the attack. The question tells you which numbers matter. Without one, it is easy to point at the biggest number and miss what actually went wrong.",
  "pergunta.steps.1":
    "**Result:** note the score and the opponent, but do not make them your only measure of performance.",
  "pergunta.steps.2":
    "**Process:** compare possession, shots, shots on target, xG and completed passes.",
  "pergunta.steps.3":
    "**Context:** go back over the events, the formation, the condition of the squad and the cards before you decide what to change.",
  "pergunta.after.1":
    "You can open the statistics panel during the match. The numbers describe the JogoManager simulation; they are not tracking data from a real match.",

  "metricas.toc": "What each statistic shows",
  "metricas.title": "What each statistic shows — and what it does not",
  "metrics.caption": "What the match statistics mean, and their limits",
  "metrics.head.1": "Statistic",
  "metrics.head.2": "Helps you see",
  "metrics.head.3": "Do not stop there",
  "metrics.1.1": "Possession",
  "metrics.1.2": "The share of the time each team had the ball in the simulation.",
  "metrics.1.3": "On its own it does not measure territory, danger or control of the result.",
  "metrics.2.1": "Shots and on target",
  "metrics.2.2": "How many shots there were, and how many forced a save or found the goal.",
  "metrics.2.3":
    "A shot on target can still be an easy one for the goalkeeper; compare it with xG and the events.",
  "metrics.3.1": "xG",
  "metrics.3.2": "The estimated total of the goal chances, worked out by the simulator.",
  "metrics.3.3":
    "It is a measure from the game's own model, not a promise of goals or a forecast of the next score.",
  "metrics.4.1": "Passes and pass accuracy",
  "metrics.4.2": "Passes attempted, passes completed and the team's success rate.",
  "metrics.4.3":
    "A high percentage can go with very little progress up the pitch; look at the moves and the chances created too.",
  "metrics.5.1": "Corners, fouls and cards",
  "metrics.5.2": "Part of the picture of pressure, duels and discipline in the match.",
  "metrics.5.3": "They are signs to look into, not an automatic reason for a win or a defeat.",
  "metricas.1":
    "To judge how much you created, read shots, shots on target and xG together. To judge how you moved the ball, compare completed passes with the number of chances. None of these groups replaces reading the events and the moment each one happened.",

  "diagnostico.toc": "From the sign to a test",
  "diagnostico.title": "From the sign to a tactical test",
  "diagnostico.1":
    "A useful statistic leads to a question you can check. The table suggests a next test, not an answer for every case: the same team may need another adjustment against a different opponent or in a different situation.",
  "diagnoses.caption": "Examples of match diagnosis and next tests",
  "diagnoses.head.1": "Sign",
  "diagnoses.head.2": "Question to ask",
  "diagnoses.head.3": "Next test",
  "diagnoses.1.1": "Plenty of possession, few chances",
  "diagnoses.1.2":
    "Does the team get the ball into a shooting position, or does it just pass it around?",
  "diagnoses.1.3":
    "Look at width and tempo as two separate ideas. See if one of them opens up a pass or gets you to the attack faster.",
  "diagnoses.2.1": "Lots of shots, little xG",
  "diagnoses.2.2": "Are the shots coming from poor positions or under pressure?",
  "diagnoses.2.3":
    "Check the events and the support around the striker before you push for even more shots.",
  "diagnoses.3.1": "High xG, few goals",
  "diagnoses.3.2": "Can the team create those chances again, or was it a one-off?",
  "diagnoses.3.3":
    "Compare more matches in similar conditions before you change the starters, the formation and the instructions all at once.",
  "diagnoses.4.1": "Good pass accuracy, few attacks",
  "diagnoses.4.2": "Are the completed passes taking the team forward?",
  "diagnoses.4.3":
    "See where the events end and try a change of tempo or width, keeping the rest of the plan as it is.",
  "diagnoses.5.1": "Too many fouls or cards",
  "diagnoses.5.2": "In which moves and minutes did discipline become a problem?",
  "diagnoses.5.3":
    "Read the timeline and check who has been booked. Do not blame every card on a single adjustment without looking at the moves.",
  "diagnostico.after.1":
    "If the trouble is in the shape of the team, compare what each system asks for in the [tactics and formations](/taticas-e-formacoes) guide. If you are getting ready for the next match, follow the [career routine](/guias).",

  "comparar.toc": "Compare matches in context",
  "comparar.title": "Compare matches in context",
  "comparar.1":
    "Write down the formation, mentality, pressing, width and tempo next to the numbers you are comparing. Note the opponent, whether you were home or away, and any sending-off or injury too. A match with ten men, or against a stronger side, does not compare directly with a full line-up against someone else.",
  "comparar.list.1": "Choose a number that fits the question you want to answer.",
  "comparar.list.2": "Compare matches in similar conditions whenever you can.",
  "comparar.list.3":
    "Change one instruction at a time and keep the formation steady during the test.",
  "comparar.list.4": "See if the pattern comes back before you turn the exception into a rule.",
  "comparar.after.1":
    "xG and possession are useful as parts of a reading, not as final marks. A small difference may just be how that match went; a problem that keeps coming back in comparable matches is a better reason to rethink your plan.",

  "rotina.toc": "Take the analysis into the next round",
  "rotina.title": "Take the analysis into the next round",
  "rotina.1":
    "Close every review with one short sentence: “I want to try X because I saw Y; I will compare Z in the next match”. For example: “I will play wider because we had possession but created few chances; I will watch whether more passes reach the final third”. That note helps you keep the idea apart from the final result.",
  "rotina.2":
    "You can practise this in a [quick match](/partida-rapida). In your career, after each round, check who is available and who is on the bench with the guide to [managing between matches](/guias).",

  "faq.1.q": "Does more possession mean the team played better?",
  "faq.1.a":
    "Not necessarily. Possession shows how long the team had the ball, but on its own it does not tell you whether it moved forward, created chances or protected its own box.",
  "faq.2.q": "Does xG predict how many goals my team will score?",
  "faq.2.a":
    "No. In JogoManager, xG is the simulator's estimate for the chances in the match. Use it to compare how many chances there were and how good they were, not as a guaranteed score.",
  "faq.3.q": "Should I change the formation after a defeat?",
  "faq.3.a":
    "Only if the moves and the numbers point to a problem that the change can solve. Write down your idea and alter one part of the plan at a time, so you can see what it does.",
  "faq.4.q": "Which statistic should I look at first?",
  "faq.4.a":
    "Start with your question about the match. For chances created, compare shots, shots on target and xG; for ball circulation, look at passes and pass accuracy alongside the events.",
};
export default words;
