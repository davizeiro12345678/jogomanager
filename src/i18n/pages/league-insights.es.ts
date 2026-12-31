import type { LeagueInsightsWords } from "./league-insights";

const es: LeagueInsightsWords = {
  managingTitle: "Contexto de las ligas reales para estudiar la gestión",
  scoutingTitle: "Contexto de las ligas reales para observar jugadores",
  managing:
    "Indicadores importados de {n} ligas en las temporadas indicadas abajo. La media simple de los porcentajes de victorias locales es {home}; cada liga tiene el mismo peso, sin importar el número de partidos. La mayor media de goles de esta muestra es la de {top} ({topGoals} goles por partido) y la menor es la de {low} ({lowGoals}). Usa estos datos para plantear preguntas; tu temporada simulada tiene resultados propios.",
  scouting:
    "Indicadores importados de {n} ligas en las temporadas indicadas abajo. La media simple de los porcentajes de victorias locales es {home}; cada liga tiene el mismo peso, sin importar el número de partidos. La mayor media de goles de esta muestra es la de {top} ({topGoals} goles por partido) y la menor es la de {low} ({lowGoals}). Los indicadores ayudan a ordenar las observaciones, pero no confirman potencial, precio ni disponibilidad en el modo carrera.",
  caption: "Indicadores reales por liga",
  head: ["Liga", "Goles por partido", "Victorias en casa", "Empates", "Victorias fuera", "Líder"],
  leader: "{team} (ventaja de puntos: {gap})",
  place: "{country}, {season}",
  tips: {
    home: "Los locales ganan el {n} de los partidos registrados; compara la ventaja de campo con la fuerza de los rivales antes de planificar las rotaciones.",
    away: "Los visitantes ganan el {n} de los partidos registrados; la ventaja de campo por sí sola no determina la altura de la línea defensiva.",
    draws:
      "{n} de empates en los registros; valora un punto según la clasificación y el objetivo de tu carrera.",
    manyGoals:
      "Media de {n} goles por partido; observa la creación y la protección defensiva sin atribuir la media a un único perfil de jugador.",
    fewGoals:
      "Media de {n} goles por partido; este dato por sí solo no mide la calidad de la posesión ni de la definición.",
    injuries:
      "{n} registros de lesión en la cobertura disponible; comprueba el período y el alcance antes de comparar ligas o definir el tamaño de la plantilla.",
    plain:
      "{home} de victorias en casa y {draws} de empates en la muestra; usa los porcentajes como contexto para observar a tus próximos rivales.",
    defence:
      "{team} encajó {n} goles en {played} partidos en los datos disponibles; evalúa a los jugadores uno a uno, porque el rendimiento colectivo no garantiza la calidad de los suplentes.",
    above:
      "{team} está en el puesto {rank} con una diferencia de goles de +{diff}; compara los rivales y los minutos de los candidatos antes de sacar conclusiones sobre calidad o precio.",
    below:
      "{team} ocupa el puesto {rank} con una diferencia de goles de {diff}; la posición en la tabla no confirma disponibilidad ni descuento en el mercado.",
    fitness:
      "Con {n} lesiones registradas, da prioridad a jugadores con un historial físico limpio.",
  },
};
export default es;
