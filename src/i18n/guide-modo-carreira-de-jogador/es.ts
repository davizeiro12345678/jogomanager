import shell from "../guide-shell/es";
import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  ...shell,
  title: "Construye la trayectoria de un futbolista",
  intro:
    "En este modo sigues a un jugador, en vez de tomar todas las decisiones de un club. Crea su identidad y su posición, elige dónde empieza, planifica el entrenamiento de la semana y participa en las jugadas que pueden marcar la temporada.",
  updated: "octubre de 2026",
  careers: "Ver mis carreras",
  athletes: "Gestionar jugadores",

  "modo.toc": "Cómo funciona la carrera de jugador",
  "modo.title": "Una trayectoria centrada en el jugador",
  "modo.1":
    "La carrera individual sigue a un personaje semana a semana: entrenamiento, posible participación en el partido, rendimiento, evolución y cambios de club. No eliges toda la alineación ni controlas todas las jugadas como entrenador. En cambio, decides la preparación de tu jugador y respondes en los momentos importantes del partido.",
  "modo.2":
    "Ese enfoque cambia la pregunta de cada jornada. En vez de “¿qué esquema le va bien a mi plantilla?”, piensas “¿qué área debo entrenar?”, “¿estoy listo para jugar?” y “¿qué opción encaja con mis atributos y con el riesgo de la jugada?”.",

  "criar.toc": "Crea una identidad y elige una posición",
  "criar.title": "Crea una identidad y elige una posición",
  "criar.1":
    "Al crear al jugador defines nombre y apodo, nacionalidad y ciudad, dorsal, pie bueno, altura, tipo físico y aspecto. La posición decide qué atributos pesan más y qué tipos de entrenamiento y de situación aparecen durante la carrera.",
  "criar.cards.1.title": "Posiciones disponibles",
  "criar.cards.1.text":
    "Portero, defensa central, lateral, mediocentro defensivo, mediapunta, extremo y delantero.",
  "criar.cards.2.title": "Tu perfil",
  "criar.cards.2.text":
    "La personalidad, los rasgos físicos y el origen forman el punto de partida del personaje.",
  "criar.after.1":
    "El nivel general ayuda a resumir el momento, pero no sustituye los atributos propios de la posición. Al decidir qué desarrollar, compara las áreas de entrenamiento con la función que quieres cumplir en el campo.",

  "origem.toc": "Elige el origen y el primer club",
  "origem.title": "Elige el origen y lee las opciones de club",
  "origem.1":
    "El origen cambia el contexto inicial y la lista de clubes entre los que puedes elegir. La cantera te deja escoger un club de la liga; la prueba de talentos ofrece una lista más corta; el fútbol de barrio abre otro camino de entrada. El juego también cambia el punto de partida del jugador según el origen.",
  "origem.2":
    "Usa la vista previa para comparar club, posición y aspecto antes de confirmar. Ningún origen garantiza la titularidad ni los premios: la carrera avanza con la condición, los atributos, las decisiones de entrenamiento y las situaciones simuladas a lo largo de las semanas.",

  "semana.toc": "Planifica el entrenamiento y las decisiones de juego",
  "semana.title": "Planifica el entrenamiento y decide las jugadas importantes",
  "semana.1":
    "Cada semana eliges las áreas de entrenamiento y una intensidad ligera, normal o fuerte. La intensidad más alta trae más riesgo de lesión, así que ten en cuenta la energía del jugador, la posición y lo que viene en la temporada. Entrenar un área es una decisión de desarrollo, no la garantía de una subida fija del nivel general.",
  "semana.2":
    "Antes del partido puedes preparar decisiones para los momentos importantes. Las opciones destacan los atributos que cuentan en la jugada y muestran un nivel de riesgo. La opción más agresiva puede dar una recompensa distinta, pero también aumenta la probabilidad de que salga mal; una alternativa segura puede ser la buena cuando la prioridad es no perder la jugada.",
  "semana.3":
    "Después, revisa minutos, función en el partido, nota, goles, asistencias y el resumen de las jugadas. Lee ese informe junto con el entrenamiento y la condición física para decidir en qué te centras la semana siguiente.",

  "temporadas.toc": "Sigue el contrato, las temporadas y el legado",
  "temporadas.title": "Sigue el contrato, los cambios de club y el legado",
  "temporadas.1":
    "El panel registra la temporada, la semana, el contrato, el rendimiento y las noticias de la trayectoria. Con el avance de la carrera pueden llegar renovaciones u ofertas de otros clubes; estudia las condiciones y la situación del jugador antes de elegir. Las lesiones también son parte del camino y pueden cambiar tus decisiones de entrenamiento y participación.",
  "temporadas.2":
    "Cada temporada deja una línea en el historial con partidos, titularidades, goles, asistencias y nota. Cuando decidas cerrar la trayectoria, el panel conserva un resumen del legado para que repases la historia que construiste.",

  "arquivo.toc": "Guarda trayectorias separadas",
  "arquivo.title": "Guarda trayectorias separadas",
  "arquivo.1":
    "La lista de carreras tiene tres espacios de jugador y una partida guardada de entrenador aparte. Puedes volver a la lista para continuar una historia o empezar otra sin reemplazar a los demás jugadores. El estado del guardado indica si la carrera está solo en este dispositivo o sincronizada con tu cuenta.",
  "arquivo.2":
    "Para entender el guardado local y la sincronización, lee también la guía de [juego sin conexión y guardado](/jogar-offline). Para dirigir el club entero, empieza por la [guía de la carrera de entrenador](/guias).",

  "faq.1.q": "¿La carrera de jugador sustituye a la carrera de entrenador?",
  "faq.1.a":
    "No. Son modos separados: en la carrera de entrenador diriges el club; en la carrera de jugador sigues a un futbolista, su semana de entrenamiento y sus decisiones en las jugadas importantes.",
  "faq.2.q": "¿Cuántos jugadores puedo tener?",
  "faq.2.a":
    "La lista de carreras ofrece tres espacios para trayectorias de jugador. Puedes retomar cada uno por separado de la partida guardada de entrenador.",
  "faq.3.q": "¿Entrenar fuerte garantiza que el jugador evolucione más?",
  "faq.3.a":
    "La intensidad es una elección entre riesgo y desarrollo, no una promesa de resultado. El entrenamiento también afecta a la energía y puede causar una lesión; elige según la condición y lo larga que sea la temporada.",
  "faq.4.q": "¿Puedo jugar de portero?",
  "faq.4.a":
    "Sí. Al crear al jugador puedes elegir portero, defensa central, lateral, mediocentro defensivo, mediapunta, extremo o delantero; la carrera adapta las áreas de entrenamiento y las jugadas a la posición elegida.",
};
export default words;
