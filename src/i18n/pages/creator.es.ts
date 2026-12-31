import type { CreatorWords } from "./creator";

const es: CreatorWords = {
  title: "Sobre el creador",
  bio: "Aficionado al fútbol y a los juegos de gestión, construye un mánager 3D gratuito que funciona directo en el navegador, en cualquier teléfono o computadora.",
  identity: "<b>{name}</b>, creador y desarrollador. Canal de YouTube: <a>{channel}</a>",

  whyTitle: "Por qué existe este juego",
  why: [
    "Pro Football Manager 3D nació de un deseo sencillo: tener un mánager de fútbol completo, gratuito y bonito que funcione en cualquier dispositivo, sin instalación. Muchos juegos de gestión exigen una computadora potente, una descarga grande o una compra anticipada. Otros son ligeros, pero parecen hojas de cálculo y no muestran el partido. La propuesta aquí es unir las dos cosas: una gestión profunda y un partido en 3D que puedes ver y entender.",
    "El proyecto se desarrolla de forma independiente, por una sola persona, como creación propia. Eso explica algunas decisiones: el foco en funciones que de verdad cambian la experiencia, las actualizaciones frecuentes en lugar de grandes lanzamientos poco habituales y la conversación directa con quien juega, por la comunidad y los canales del creador.",
  ],

  pillarsTitle: "Los cuatro principios del proyecto",
  pillarsIntro:
    "Cada función nueva pasa por cuatro preguntas. Si una idea no respeta estos principios, se aplaza o se rediseña, aunque parezca atractiva a primera vista.",
  pillars: [
    {
      title: "Gratis y sin instalación",
      body: "El juego se abre directo en el navegador, en el teléfono o en la computadora. La idea es que cualquiera pueda empezar una carrera en segundos, sin descargar archivos pesados ni depender de una tienda de aplicaciones.",
    },
    {
      title: "Decisión antes que efecto",
      body: "La prioridad es que cada elección del entrenador pese en el resultado. Los gráficos, las cámaras y las escenas vienen después y nunca pueden dificultar la lectura del juego ni la fluidez en un dispositivo de gama media.",
    },
    {
      title: "Resultado justo y verificable",
      body: "La simulación es determinista: los mismos datos dan siempre el mismo resultado. Eso mantiene fieles las repeticiones, impide que el dispositivo más lento pierda el partido y permite comprobar en el servidor los marcadores del multijugador.",
    },
    {
      title: "Progreso protegido",
      body: "La carrera se guarda en el dispositivo y, con una cuenta, también en la nube. La nube rechaza una partida guardada más antigua que la que ya tiene, y el servidor decide los logros permanentes a partir de un progreso verificable.",
    },
  ],

  howTitle: "Cómo está construido el juego",
  howIntro:
    "Detrás de la pantalla hay una división clara de responsabilidades. El motor de simulación decide lo que pasa en el campo; el 3D solo lo dibuja. Esa separación permite acelerar un partido, saltar al resultado o verlo entero sin que cambie el marcador. También permite reducir la calidad gráfica en un teléfono más sencillo sin quitarle nada al partido.",
  techCaption: "Partes técnicas del juego y el motivo de cada elección",
  techHead: ["Parte", "Elección", "Motivo"],
  techRows: [
    [
      "Simulación del partido",
      "Motor propio, determinista, en segundo plano",
      "Calcula jugada a jugada sin bloquear la pantalla y da siempre el mismo resultado con los mismos datos.",
    ],
    [
      "Aspecto del partido",
      "3D en el navegador con calidad automática",
      "Ajusta resolución, sombras y efectos al dispositivo para que el partido sea fluido también en teléfonos de gama media.",
    ],
    [
      "Física visual",
      "Física de cuerpos rígidos solo para lo visual",
      "El balón, la red y los contactos ganan realismo sin cambiar las reglas, que siguen en el motor determinista.",
    ],
    [
      "Temporada automática",
      "Simulación secuencial semana a semana",
      "Cada semana depende de la anterior; mantener el orden conserva resultados reproducibles.",
    ],
    [
      "Guardado",
      "Local en el dispositivo + nube opcional con cuenta",
      "Permite jugar sin conexión y continuar en otro dispositivo sin que una partida antigua reemplace la reciente.",
    ],
    [
      "Pagos",
      "Pago seguro de Stripe con validación en el servidor",
      "Los artículos se entregan solo después de la confirmación firmada del pago y al precio oficial del catálogo.",
    ],
  ],
  howEnd:
    "El rendimiento se trata como un requisito, no como un detalle. Antes de publicarse, cada versión pasa por una serie de comprobaciones automáticas, con cientos de partidos simulados seguidos para garantizar la estabilidad, límites de tamaño de la carga inicial y pruebas que confirman que el resultado sigue siendo idéntico con los mismos datos.",

  worldTitle: "Un mundo de fútbol que no deja de crecer",
  world: [
    "La base del juego reúne más de 100 ligas y más de 1.300 clubes, con escudos, uniformes y colores propios, creada a partir de datos deportivos reales y actualizada por lotes. Las ligas nacionales siguen una pirámide con ascensos y descensos resueltos a la vez al final de la temporada, de modo que cada división mantiene su número de clubes.",
    "La interfaz habla más de 20 idiomas y detecta automáticamente el idioma del navegador. La narración en vivo de los partidos está en portugués, inglés y español. Las clasificaciones de las principales ligas del mundo también están en el sitio, en <a>clasificaciones de las ligas</a>, para quien quiera seguir el fútbol real y usarlo como referencia en su carrera.",
  ],

  modesTitle: "Los modos de juego y lo que enseña cada uno",
  modesIntro:
    "El juego se organiza en modos que se complementan. Cada uno responde a un tipo de sesión: unos minutos en el autobús, una noche entera planificando la temporada o un duelo con un amigo. La tabla muestra cómo encajan.",
  modesCaption: "Modos de juego, duración típica y foco",
  modesHead: ["Modo", "Sesión típica", "Foco", "¿Necesita internet?"],
  modesRows: [
    [
      "Partido rápido",
      "De 10 a 20 minutos",
      "Conocer el 3D, la narración y la lectura táctica de un partido",
      "No, después de la primera carga",
    ],
    [
      "Carrera de entrenador",
      "De una jornada a una temporada entera",
      "Plantilla, mercado, entrenamiento, finanzas y objetivos de la directiva",
      "No; con cuenta, se sincroniza cuando hay conexión",
    ],
    [
      "Temporada automática",
      "Pocos minutos por temporada",
      "Avanzar rápido e intervenir solo en las decisiones importantes",
      "No",
    ],
    [
      "Multijugador",
      "Un partido por desafío",
      "Enfrentarse a otro entrenador con el resultado comprobado en el servidor",
      "Sí, durante toda la sesión",
    ],
  ],
  modesEnd:
    "El partido rápido es la puerta de entrada: eliges dos clubes y la dificultad, y ves el partido con narración y marcador en vivo. Es la mejor forma de entender cómo el 3D muestra la táctica en acción antes de empezar una carrera. La carrera de entrenador es el corazón del juego, con mercado, plantilla, entrenamiento, directiva y temporadas que se encadenan. La temporada automática es para quien quiere avanzar rápido: la computadora juega semana a semana, o hasta el final, y tú intervienes cuando quieras. El multijugador pone a dos entrenadores frente a frente, con el marcador comprobado en el servidor.",

  devicesTitle: "Pensado primero para el teléfono",
  devices: [
    "La mayoría de quienes juegan usan el teléfono, muchas veces de gama media. Por eso cada pantalla parte del dispositivo más sencillo y no de la computadora más rápida. La interfaz reorganiza menús y tablas para pantallas pequeñas, los botones son cómodos de tocar y el partido en 3D elige solo la calidad gráfica que aguanta el dispositivo.",
    "Cuando la pestaña pasa a segundo plano, el dibujo en 3D se detiene para ahorrar batería. La simulación pesada va separada de la pantalla, así que ni una temporada entera simulada congela la interfaz. Y, después de la primera carga, la carrera y los partidos funcionan sin internet: útil si juegas en el metro o con datos móviles limitados.",
    "La accesibilidad sigue la misma lógica. Hay opciones de lectura y contraste, respeto a la preferencia del sistema de reducir el movimiento y controles que funcionan con el teclado. Las escenas de historia se pueden pausar, saltar o desactivar por completo.",
  ],

  valuesTitle: "Compromisos con quien juega",
  values: [
    "<b>Sin ventajas ocultas:</b> el marcador del multijugador se comprueba en el servidor.",
    "<b>Progreso respetado:</b> la nube no deja que un dispositivo desactualizado borre tus jornadas más recientes.",
    "<b>Pago claro:</b> el precio se confirma antes de pagar, y los artículos se entregan solo después de la confirmación.",
    "<b>Datos cuidados:</b> la política de privacidad explica qué se trata y cómo pedir acceso o eliminación.",
    "<b>Comunicación directa:</b> las novedades quedan registradas aquí, y el creador responde por los canales oficiales.",
  ],

  timelineTitle: "Cronología de las últimas actualizaciones",
  timeline:
    "Las {n} entregas más recientes suman {updates} mejoras visibles. La tabla resume el foco de cada una; los detalles completos aparecen justo debajo, en la sección de novedades.",
  timelineCaption: "Resumen de las actualizaciones recientes",
  timelineHead: ["Actualización", "Mes", "Mejoras"],

  businessTitle: "Cómo se mantiene el proyecto",
  business:
    "El juego sigue siendo gratuito. La tienda ofrece artículos opcionales — monedas, ojeadores, entrenamiento y un pase mensual — que ayudan a mantener los servidores, los datos deportivos y el desarrollo. Ningún artículo cambia la simulación de forma oculta. La explicación completa, con el costo por moneda y comparaciones, está en la página de <a>paquetes</a>.",

  insideTitle: "Entre bastidores: qué pasa en un partido",
  inside: [
    "Cuando suena el pitido inicial, el motor de simulación empieza a avanzar el partido en pequeños pasos. En cada paso, cada futbolista decide adónde ir según su función táctica, la posición del balón, los compañeros y los rivales. Quien tiene el balón elige entre pasar, regatear o disparar, valorando el espacio libre y el riesgo de perder la posesión. Atributos como el pase, la definición, la velocidad y el físico cambian la probabilidad de que cada acción salga bien.",
    "Al mismo tiempo, avanza el desgaste. Correr mucho o jugar con calor o lluvia consume más energía, y un futbolista cansado reacciona más lento y falla más. Los cuerpos de los jugadores no se atraviesan: los contactos los empujan, y los postes son sólidos. Por eso los cambios y los ajustes en el descanso marcan la diferencia de verdad.",
    "El 3D recibe esos resultados y se encarga de la presentación: animaciones de carrera y tiro, cámara de transmisión, iluminación del estadio, público y repeticiones. Como la presentación no decide nada, puede ser más ligera en un teléfono sin cambiar el marcador, y el mismo partido se puede volver a ver con el mismo resultado.",
  ],

  faqTitle: "Preguntas sobre el proyecto",
  faq: [
    {
      q: "¿El juego lo hace una empresa grande?",
      a: "No. Es un proyecto independiente, creado y mantenido por Davi Andrian Thomazini. Las decisiones de diseño, las correcciones y las novedades salen de la misma persona, con la ayuda de los comentarios de la comunidad.",
    },
    {
      q: "¿El juego tiene relación con otros juegos de mánager famosos?",
      a: "No. Pro Football Manager 3D es una creación propia, con motor, interfaz y reglas desarrollados para funcionar en el navegador. Las comparaciones con otros juegos del género están en el comparativo del sitio.",
    },
    {
      q: "¿Cada cuánto hay actualizaciones?",
      a: "Las mejoras salen en entregas frecuentes y pequeñas, registradas en la cronología de esta página. Cada entrega pasa las comprobaciones de estabilidad y rendimiento antes de publicarse.",
    },
    {
      q: "¿Puedo sugerir una liga, un club o una función?",
      a: "Sí, y te animamos a hacerlo. Envíalo por la comunidad o al correo del creador, explicando qué te gustaría ver y por qué. Las peticiones con ejemplos concretos ayudan a priorizar.",
    },
    {
      q: "¿Cómo informo de un error de forma útil?",
      a: "Indica el dispositivo, el navegador, la página, lo que hiciste paso a paso y lo que ocurrió. Si fue en la carrera, incluye club, temporada y jornada. Una captura de pantalla ayuda mucho.",
    },
    {
      q: "¿El juego seguirá siendo gratuito?",
      a: "Sí. La propuesta es mantener la carrera y los partidos gratis; la tienda es opcional y financia servidores, datos deportivos y desarrollo.",
    },
  ],

  feedbackTitle: "Cómo tu opinión se convierte en una actualización",
  feedback:
    "Las sugerencias llegan por la comunidad de Discord, el correo del creador y la página de contacto. Los avisos más útiles indican el dispositivo, el navegador, la página, lo que hiciste y lo que ocurrió; para problemas de la carrera, club, temporada y jornada. Con esa información es posible reproducir el problema, corregir la causa y comprobar la corrección antes de publicarla.",
  feedbackSteps: [
    "El aviso se registra y se reproduce en un entorno de pruebas.",
    "La causa se corrige y, cuando es posible, se cubre con una prueba automática.",
    "La versión pasa las comprobaciones de rendimiento y estabilidad.",
    "La mejora entra en la cronología de novedades de esta página.",
  ],
  feedbackEnd:
    "Antes de enviar una duda, vale la pena consultar las {n} <faq>preguntas frecuentes</faq>, que ya responden la mayoría de las dudas sobre partidas guardadas, partidos en 3D y compras. Para aprender a jugar mejor, las <guides>guías del entrenador</guides> y el <glossary>glosario</glossary> son el mejor punto de partida.",

  talkTitle: "Habla con el creador",
  talk: "Para sugerencias, dudas sobre el desarrollo o colaboraciones, usa los canales oficiales. Las solicitudes sobre compras o datos de la cuenta deben ir al soporte, sin divulgar información privada en canales públicos.",
  mainEmail: "Correo principal",
  otherEmail: "Correo secundario",
  discordProfile: "Perfil del creador en Discord",
  discordText:
    "{user} ({name}). Es el perfil personal; para entrar en la comunidad, usa la invitación oficial de abajo.",
  secrets: "No compartas contraseñas ni códigos de autenticación.",
  discord: "Comunidad en Discord",
  contact: "Contacto y soporte",

  newsTitle: "Novedades",
  news: [
    {
      date: "2026-09",
      title: "Modo automático e historial por partido",
      items: [
        "Nueva pantalla de temporada automática: la computadora juega por ti, semana a semana o hasta el final.",
        "Las estadísticas ahora guardan el historial de cada partido, con goles, asistencias y notas.",
        "Resúmenes de jornada animados que respetan la opción de reducir el movimiento.",
      ],
    },
    {
      date: "2026-09",
      title: "Partido rápido y rendimiento en el teléfono",
      items: [
        "Pantalla de partido rápido: elige tu equipo y enfréntate a la computadora con narración y marcador en vivo.",
        "Calidad gráfica automática según el dispositivo y pausa del dibujo cuando la pestaña está en segundo plano.",
        "Simulación pesada en segundo plano, sin bloquear los partidos largos.",
      ],
    },
    {
      date: "2026-09",
      title: "Un mundo de juego más grande",
      items: [
        "Más de 100 ligas y más de 1.300 clubes con escudos, uniformes y colores propios.",
        "Más de 20 idiomas con detección automática por el navegador.",
        "Narración en vivo en portugués, inglés y español.",
      ],
    },
  ],
};
export default es;
