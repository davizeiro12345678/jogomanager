import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  "shell.readTime": "{n} min read",
  "shell.beginner": "Beginner",
  "shell.intermediate": "Intermediate",
  "shell.revised": "Revised {date}",
  "shell.contents": "Contents of the guide",
  "shell.parts": "In this guide: {n} parts",
  "shell.questions": "Frequently asked questions",
  "shell.start": "Start career",
  "shell.quickMatch": "Play a quick match",
};
export default words;
