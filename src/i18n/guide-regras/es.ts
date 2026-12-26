import shell from "../guide-shell/es";
import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  ...shell,
  title: "Reglas del fútbol: lo básico y lo que muestra la simulación",
  intro:
    "Esta guía resume las situaciones más comunes de un partido y separa lo que aparece en JogoManager de la aplicación completa de las Reglas de Juego. La simulación simplifica las decisiones arbitrales; para una regla oficial o actualizada, consulta la IFAB.",
  updated: "octubre de 2026",

  "tempo.toc": "Tiempo de juego y tiempo añadido",
  "tempo.title": "1. Tiempo de juego y tiempo añadido",
  "tempo.1":
    "El partido se divide en dos tiempos con un descanso. El reloj también puede mostrar tiempo añadido, así que mira cuánto queda antes de decidir si aceleras, pausas o terminas el partido.",

  "impedimento.toc": "Fuera de juego",
  "impedimento.title": "2. Fuera de juego",
  "impedimento.1":
    "La posición de fuera de juego se juzga en el momento en que un compañero toca o juega el balón. Estar adelantado no basta por sí solo: el jugador también tiene que participar activamente en la jugada. La regla completa incluye situaciones y excepciones que no caben en una sola frase.",
  "impedimento.2":
    "El simulador señala los fueras de juego a partir de la posición de los jugadores y del pase. Léelos como parte del partido, sin dar por hecho que la simulación cubre todas las interpretaciones de las Reglas de Juego.",

  "faltas.toc": "Faltas y balón parado",
  "faltas.title": "3. Faltas y balón parado",
  "faltas.1":
    "Un contacto ilegal, una mano u otra infracción pueden acabar en falta y en una jugada a balón parado. La decisión concreta depende de la situación y del criterio del árbitro; el simulador representa este tipo de acciones de forma simplificada.",
  "faltas.2":
    "Los córners también aparecen en las estadísticas del partido. Mira la jugada y la situación antes de explicar el resultado por un solo atributo de un jugador.",

  "cartoes.toc": "Tarjetas y expulsiones",
  "cartoes.title": "4. Tarjetas y expulsiones",
  "cartoes.1":
    "La amarilla es una amonestación; dos amarillas al mismo jugador en un partido pueden acabar en expulsión. La carrera también lleva la cuenta de las tarjetas acumuladas para aplicar las suspensiones que fija el propio juego.",
  "cartoes.2":
    "Revisa quién vio tarjeta antes de pasar de jornada y prepara una alternativa para esa posición por si el jugador queda suspendido.",

  "penaltis.toc": "Penales",
  "penaltis.title": "5. Penales",
  "penaltis.1":
    "Según las Reglas de Juego, una infracción dentro del área puede acabar en penal. La simulación incluye penales y paradas, pero no cubre todas las circunstancias y procedimientos de un partido oficial.",

  "substituicoes.toc": "Cambios",
  "substituicoes.title": "6. Cambios",
  "substituicoes.1":
    "La pantalla del partido permite hacer hasta cinco cambios y muestra cuántos te quedan. Piensa en la función del jugador que sale y en la posición del que entra para no dejar un hueco en la alineación. En las competiciones oficiales, las normas sobre los cambios pueden depender del reglamento de cada torneo.",

  "limites.toc": "Lo que la simulación no sustituye",
  "limites.title": "La simulación no sustituye al reglamento oficial",
  "limites.1":
    "JogoManager es un juego de gestión y simulación. Simplifica el arbitraje y no usa el VAR para revisar jugadas. Un partido oficial también sigue el reglamento de la competición, que puede añadir detalles sobre cambios, desempates, prórroga y penales.",
  "limites.2":
    "Para estudiar la regla completa, consulta la edición vigente de las [Reglas de Juego de la IFAB](https://www.theifab.com/laws-of-the-game-documents/). La página oficial ofrece ediciones en varios idiomas, también en español.",

  "faq.1.q": "¿El juego sigue las reglas oficiales de la IFAB?",
  "faq.1.a":
    "El juego recrea fueras de juego, faltas, tarjetas y cambios, pero no reproduce por completo las Reglas de Juego ni todos los procedimientos arbitrales. Para una decisión oficial, consulta la IFAB.",
  "faq.2.q": "¿Cuántos cambios puedo hacer?",
  "faq.2.a": "Hasta cinco por partido. Cuando usas los cinco, el control deja de estar disponible.",
  "faq.3.q": "¿Cómo funcionan las tarjetas a lo largo de la temporada?",
  "faq.3.a":
    "En la simulación, dos amarillas en un partido son expulsión. Las amarillas también cuentan en la carrera y pueden traer una suspensión según los límites del juego.",
  "faq.4.q": "¿El juego tiene VAR?",
  "faq.4.a":
    "No. La simulación actual no revisa jugadas con el VAR. Los eventos y el marcador muestran las decisiones del motor del partido.",
};
export default words;
