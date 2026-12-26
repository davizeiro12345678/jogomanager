import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  "shell.readTime": "{n} min de lectura",
  "shell.beginner": "Principiante",
  "shell.intermediate": "Intermedio",
  "shell.revised": "Revisión: {date}",
  "shell.contents": "Índice de la guía",
  "shell.parts": "En esta guía: {n} partes",
  "shell.questions": "Preguntas frecuentes",
  "shell.start": "Empezar carrera",
  "shell.quickMatch": "Jugar un partido rápido",
};
export default words;
