import shell from "../guide-shell/es";
import type { GuideWords } from "../guide-words";
import type pt from "./pt";

const words: GuideWords<keyof typeof pt> = {
  ...shell,
  title: "Cómo analizar un partido con las estadísticas",
  intro:
    "El marcador dice quién ganó; el informe ayuda a entender cómo se dio el partido. Esta guía explica los números que JogoManager muestra durante el juego y cómo usarlos para probar una decisión táctica sin sacar conclusiones de un solo resultado.",
  updated: "octubre de 2026",

  "pergunta.toc": "Empieza por la pregunta, no por el marcador",
  "pergunta.title": "Empieza por la pregunta, no por el marcador",
  "pergunta.1":
    "Antes de abrir las estadísticas, elige qué quieres entender: por qué el equipo creó poco, por dónde le llegó el peligro o si consiguió llevar el balón hasta el ataque. La pregunta decide qué indicadores importan. Sin ella, es fácil quedarse con el número más alto y pasar por alto el problema del partido.",
  "pergunta.steps.1":
    "**Resultado:** anota el marcador y el rival, sin usarlos como única medida del rendimiento.",
  "pergunta.steps.2":
    "**Proceso:** compara posesión, tiros, tiros a puerta, xG y pases completados.",
  "pergunta.steps.3":
    "**Contexto:** repasa los eventos, la formación, la condición de la plantilla y las tarjetas antes de decidir qué cambiar.",
  "pergunta.after.1":
    "Puedes abrir el panel de estadísticas durante el partido. Los números describen la simulación de JogoManager; no son datos de seguimiento de un partido real.",

  "metricas.toc": "Qué muestra cada estadística",
  "metricas.title": "Qué muestra cada estadística, y qué no",
  "metrics.caption": "Significado y límites de las estadísticas del partido",
  "metrics.head.1": "Indicador",
  "metrics.head.2": "Ayuda a ver",
  "metrics.head.3": "No te quedes solo con eso",
  "metrics.1.1": "Posesión",
  "metrics.1.2": "La parte del tiempo en que cada equipo tuvo el balón durante la simulación.",
  "metrics.1.3": "Por sí sola no mide el territorio, el peligro ni el control del resultado.",
  "metrics.2.1": "Tiros y a puerta",
  "metrics.2.2": "Cuántos tiros hubo y cuántos exigieron una parada o entraron en la portería.",
  "metrics.2.3":
    "Un tiro a puerta puede ser fácil para el portero; compáralo con el xG y los eventos.",
  "metrics.3.1": "xG",
  "metrics.3.2": "La suma estimada de las ocasiones de gol que calcula el simulador.",
  "metrics.3.3":
    "Es una medida del modelo del juego, no una promesa de goles ni un pronóstico del próximo marcador.",
  "metrics.4.1": "Pases y precisión de pase",
  "metrics.4.2": "Pases intentados, pases completados y el porcentaje de acierto del equipo.",
  "metrics.4.3":
    "Un porcentaje alto puede convivir con poca progresión; mira también las jugadas y las ocasiones creadas.",
  "metrics.5.1": "Córners, faltas y tarjetas",
  "metrics.5.2": "Parte del contexto de presión, duelos y disciplina que hubo en el partido.",
  "metrics.5.3":
    "Son señales para investigar, no una explicación automática de la victoria o la derrota.",
  "metricas.1":
    "Para valorar la creación, lee juntos los tiros, los tiros a puerta y el xG. Para valorar la circulación, compara los pases completados con el número de ocasiones. Ninguno de estos grupos sustituye la lectura de los eventos y del momento en que pasó cada jugada.",

  "diagnostico.toc": "De la señal a una prueba",
  "diagnostico.title": "De la señal a una prueba táctica",
  "diagnostico.1":
    "Una estadística útil lleva a una pregunta que se puede comprobar. La tabla sugiere una próxima prueba, no una respuesta para todo: el mismo equipo puede necesitar otro ajuste contra otro rival o en una situación diferente.",
  "diagnoses.caption": "Ejemplos de diagnóstico de un partido y próximas pruebas",
  "diagnoses.head.1": "Señal",
  "diagnoses.head.2": "Pregunta de diagnóstico",
  "diagnoses.head.3": "Próxima prueba",
  "diagnoses.1.1": "Mucha posesión y pocas ocasiones",
  "diagnoses.1.2": "¿El equipo lleva el balón a una zona de tiro o solo intercambia pases?",
  "diagnoses.1.3":
    "Revisa la amplitud y el ritmo como dos hipótesis separadas. Observa si una de ellas abre una opción de pase o acelera la llegada al ataque.",
  "diagnoses.2.1": "Muchos tiros, poco xG",
  "diagnoses.2.2": "¿Los tiros salen desde posiciones poco favorables o bajo presión?",
  "diagnoses.2.3":
    "Revisa los eventos y el apoyo al delantero antes de aumentar todavía más la cantidad de tiros.",
  "diagnoses.3.1": "xG alto, pocos goles",
  "diagnoses.3.2":
    "¿El equipo creó ocasiones que se pueden repetir o fue un partido fuera de lo común?",
  "diagnoses.3.3":
    "Compara más partidos en contextos parecidos antes de cambiar a la vez titulares, formación e instrucciones.",
  "diagnoses.4.1": "Buena precisión de pase y pocos ataques",
  "diagnoses.4.2": "¿Los pases completados llevan al equipo hacia adelante?",
  "diagnoses.4.3":
    "Mira dónde terminan los eventos y prueba un cambio de ritmo o de amplitud, sin tocar el resto del plan.",
  "diagnoses.5.1": "Muchas faltas o tarjetas",
  "diagnoses.5.2": "¿En qué jugadas y minutos la disciplina se volvió un problema?",
  "diagnoses.5.3":
    "Lee la línea de tiempo y revisa quién está amonestado. No atribuyas todas las tarjetas a un único ajuste sin mirar las jugadas.",
  "diagnostico.after.1":
    "Si la dificultad está en el dibujo del equipo, compara las funciones de cada esquema en la guía de [tácticas y formaciones](/taticas-e-formacoes). Si estás preparando el próximo partido, sigue la [rutina de carrera](/guias).",

  "comparar.toc": "Compara partidos con contexto",
  "comparar.title": "Compara partidos con contexto",
  "comparar.1":
    "Anota la formación, la mentalidad, la presión, la amplitud y el ritmo junto a los números que comparas. Registra también el rival, si jugabas en casa o fuera y cualquier expulsión o lesión. Un partido con diez jugadores o contra un equipo más fuerte no se compara directamente con una alineación completa contra otro rival.",
  "comparar.list.1": "Elige un indicador que responda a la pregunta que te haces.",
  "comparar.list.2": "Compara partidos de contexto parecido siempre que puedas.",
  "comparar.list.3":
    "Cambia una instrucción a la vez y mantén estable la formación durante la prueba.",
  "comparar.list.4": "Comprueba si el patrón se repite antes de convertir la excepción en regla.",
  "comparar.after.1":
    "El xG y la posesión sirven como parte de una lectura, no como nota final. Una diferencia pequeña puede ser cosa de ese partido; un problema que se repite en partidos comparables es mejor base para revisar tu plan.",

  "rotina.toc": "Lleva el análisis a la próxima jornada",
  "rotina.title": "Lleva el análisis a la próxima jornada",
  "rotina.1":
    "Cierra cada repaso con una frase corta: “Quiero probar X porque vi Y; voy a comparar Z en el próximo partido”. Por ejemplo: “Voy a abrir más el campo porque tuvimos posesión, pero creamos pocas ocasiones; voy a mirar si llegan más pases al último tercio”. Esa nota ayuda a separar la hipótesis del resultado final.",
  "rotina.2":
    "Puedes practicar esta lectura en un [partido rápido](/partida-rapida). En la carrera, después de cada jornada, revisa quién está disponible y quién queda en el banquillo con la guía de [gestión entre partidos](/guias).",

  "faq.1.q": "¿Tener más posesión significa que el equipo jugó mejor?",
  "faq.1.a":
    "No necesariamente. La posesión muestra cuánto tiempo tuvo el balón el equipo, pero por sí sola no dice si avanzó, creó ocasiones o protegió su área.",
  "faq.2.q": "¿El xG predice cuántos goles marcará mi equipo?",
  "faq.2.a":
    "No. En JogoManager, el xG es una estimación del simulador para las ocasiones del partido. Úsalo para comparar la cantidad y la calidad estimada de las ocasiones, sin tratar el número como un marcador garantizado.",
  "faq.3.q": "¿Debo cambiar la formación después de una derrota?",
  "faq.3.a":
    "Solo si las jugadas y los números apuntan a un problema que el cambio puede resolver. Anota la hipótesis y cambia una parte del plan a la vez para entender el efecto.",
  "faq.4.q": "¿Qué estadística debo mirar primero?",
  "faq.4.a":
    "Empieza por la pregunta del partido. Para entender la creación, compara tiros, tiros a puerta y xG; para valorar la circulación, mira los pases y la precisión de pase junto con los eventos.",
};
export default words;
