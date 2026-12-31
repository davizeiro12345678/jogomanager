import shell from "../guide-shell/es";
import type { Words } from "./guide-glossario-do-futebol";

const words: Words = {
  ...shell,
  title: "Glosario del fútbol y de los juegos de gestión",
  intro:
    "Los términos que aparecen en las pantallas del juego y en las transmisiones, explicados en una línea y, más abajo, cómo cada grupo de conceptos cambia tus decisiones en el campo.",
  updated: "octubre de 2026",

  "terms.1.name": "Bloque bajo",
  "terms.1.means": "Todo el equipo replegado cerca de su área, a la espera del error del rival.",
  "terms.2.name": "Bloque alto",
  "terms.2.means": "Línea defensiva adelantada para ahogar la salida de balón del rival.",
  "terms.3.name": "Gegenpressing",
  "terms.3.means": "Presionar justo después de perder el balón, antes de que el rival se organice.",
  "terms.4.name": "Transición",
  "terms.4.means":
    "El momento entre perder y recuperar el balón, donde nace la mayoría de los goles.",
  "terms.5.name": "Falso 9",
  "terms.5.means": "Delantero centro que baja al medio, arrastra al central y abre espacio.",
  "terms.6.name": "Carrilero",
  "terms.6.means":
    "Jugador de banda en esquemas de tres centrales; ataca y defiende todo el costado.",
  "terms.7.name": "Mediocentro defensivo",
  "terms.7.means": "Centrocampista que protege a la defensa y reparte pases cortos.",
  "terms.8.name": "Amplitud",
  "terms.8.means": "Cuánto se abre el equipo en el campo; más amplitud estira a la defensa rival.",
  "terms.9.name": "Equipo compacto",
  "terms.9.means": "Poca distancia entre la línea de defensa y la de ataque; así se sufre menos.",
  "terms.10.name": "Marcaje en zona",
  "terms.10.means": "Cada jugador cubre un espacio, no a un rival concreto.",
  "terms.11.name": "Marcaje individual",
  "terms.11.means": "Cada defensor sigue a un atacante determinado.",
  "terms.12.name": "Línea del fuera de juego",
  "terms.12.means": "Altura de la última línea defensiva para dejar al rival en fuera de juego.",
  "terms.13.name": "Posesión útil",
  "terms.13.means": "Posesión que acaba en tiro, no solo en pases atrás.",
  "terms.14.name": "xG",
  "terms.14.means":
    "Goles esperados: la calidad de las ocasiones creadas, sin importar el marcador.",
  "terms.15.name": "Nivel general",
  "terms.15.means": "Nota global del jugador, resumen de sus atributos.",
  "terms.16.name": "Potencial",
  "terms.16.means": "Nota máxima que el jugador puede alcanzar con entrenamiento y minutos.",
  "terms.17.name": "Condición",
  "terms.17.means":
    "Estado físico actual; por debajo del 80% baja el rendimiento y sube el riesgo de lesión.",
  "terms.18.name": "Forma",
  "terms.18.means":
    "Racha reciente de actuaciones; estar en buena forma da una ventaja en el campo.",
  "terms.19.name": "Moral",
  "terms.19.means":
    "Ánimo de la plantilla; con la moral baja se fallan más pases y se marca con menos ganas.",
  "terms.20.name": "Compenetración",
  "terms.20.means":
    "Tiempo que lleva junta la alineación; muchos fichajes de golpe la hacen bajar.",
  "terms.21.name": "Cláusula de rescisión",
  "terms.21.means": "Cantidad que libera al jugador automáticamente si un club la paga.",
  "terms.22.name": "Jugador libre",
  "terms.22.means": "Jugador con el contrato terminado, que se ficha sin pagar traspaso.",
  "terms.23.name": "Cesión",
  "terms.23.means": "Salida temporal, casi siempre para dar minutos a un joven.",
  "terms.24.name": "Mercado de fichajes",
  "terms.24.means": "Período en el que se puede comprar y vender.",
  "terms.25.name": "Masa salarial",
  "terms.25.means": "Suma de los salarios; el principal gasto fijo del club.",
  "terms.26.name": "Juego limpio financiero",
  "terms.26.means": "Regla que limita los gastos según los ingresos.",
  "terms.27.name": "Cantera",
  "terms.27.means": "Equipo juvenil que forma jugadores para la primera plantilla.",
  "terms.28.name": "Regen",
  "terms.28.means": "Joven creado por el juego para reponer a un veterano retirado.",
  "terms.29.name": "Ojeador",
  "terms.29.means": "Profesional que observa a jugadores de otros clubes e informa sobre ellos.",
  "terms.30.name": "Informe de ojeador",
  "terms.30.means": "Documento con puntos fuertes, puntos débiles y potencial estimado.",
  "terms.31.name": "Pretemporada",
  "terms.31.means": "Período de amistosos para subir la condición física antes del debut.",
  "terms.32.name": "Rotación",
  "terms.32.means": "Alternar titulares para ahorrar desgaste cuando el calendario aprieta.",
  "terms.33.name": "Calendario apretado",
  "terms.33.means": "Serie de partidos con menos de tres días de descanso entre ellos.",
  "terms.34.name": "Ventaja de campo",
  "terms.34.means": "Lo que ganas por jugar en casa: la afición, un césped conocido y menos viaje.",
  "terms.35.name": "Diferencia de goles",
  "terms.35.means":
    "Goles marcados menos recibidos; uno de los criterios de desempate. En Brasil, el número de victorias va antes.",
  "terms.36.name": "Descenso",
  "terms.36.means": "Caída a la división inferior por terminar en los últimos puestos.",
  "terms.37.name": "Playoff",
  "terms.37.means": "Fase eliminatoria que se juega después de la fase de liga.",
  "terms.38.name": "Eliminatoria",
  "terms.38.means": "Cruce en el que uno queda fuera, muchas veces a ida y vuelta.",
  "terms.39.name": "Gol de visitante",
  "terms.39.means": "Criterio de desempate que varias competiciones ya eliminaron.",
  "terms.40.name": "Prórroga",
  "terms.40.means": "Treinta minutos más cuando la eliminatoria termina empatada.",

  "na-pratica.title": "Del término a la decisión: cómo usar el glosario en el partido",
  "na-pratica.1":
    "Saber el nombre de un concepto solo ayuda si reconoces la situación en el campo. Los términos de arriba se juntan en tres decisiones que tomas en casi todos los partidos:",
  "na-pratica.list.1":
    "**Dónde recuperar el balón**: bloque alto, presión y línea defensiva. Contra centrales lentos, el bloque alto roba balones cerca de la portería rival; contra delanteros rápidos, retrasa la línea para no dejar espacio a la espalda.",
  "na-pratica.list.2":
    "**Cómo avanzar**: pase filtrado, cambio de juego y juego asociado. Si el rival cierra el medio, abre el campo con los laterales; si adelanta la línea, busca el pase largo.",
  "na-pratica.list.3":
    "**Cuánto arriesgar**: mentalidad, ritmo y condición física. Un ritmo alto todo el partido pasa factura después del minuto 70; guarda energía cuando vayas ganando.",
  "gestao.title": "Los términos de gestión que más pesan en la carrera",
  "gestao.list.1":
    "**Masa salarial**: lo que cuesta la plantilla por semana. Por encima de dos tercios de los ingresos, caer en cualquier copa se convierte en pérdidas.",
  "gestao.list.2":
    "**Valor de mercado**: lo que el club pediría hoy por un jugador. Sube con la juventud, las buenas notas y los minutos jugados.",
  "gestao.list.3":
    "**Potencial**: el techo de evolución del jugador. Un joven con mucho potencial y pocos minutos es la mejor inversión del mercado.",
  "gestao.list.4":
    "**Moral**: la confianza de la plantilla. Una racha de victorias acelera la evolución; un suplente descontento hunde el vestuario.",
  "gestao.after.1":
    "Para ver estos conceptos con números reales, compara las [tablas de las ligas](/tabelas) y la [guía de ojeadores](/guia-de-scouting).",
  "faq.1.q": "¿Tengo que memorizar todos estos términos?",
  "faq.1.a":
    "No. Aparecen en las pantallas del juego; vuelve aquí cuando encuentres uno que no conozcas.",
  "faq.2.q": "¿Dónde veo estos conceptos en la práctica?",
  "faq.2.a":
    "En la pantalla de táctica y en el marcador del partido en vivo: mentalidad, línea, marcaje y condición física están ahí.",
};
export default words;
