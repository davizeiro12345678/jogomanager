/**
 * The scenes in Spanish. The original, in Portuguese, is in src/content/cutscene-packs.
 * "#scene" is its title, "@who" the role of a speaker, and the rest are the ids
 * of the lines and of the choices, which also have a ".hint".
 */
const words: Readonly<Record<string, string>> = {
  "@manager": "Tú",
  "@president": "Presidente",
  "@press": "Prensa",
  "@captain": "Capitán",
  "@commentator": "Comentarista",
  "@referee": "Árbitro",
  "@assistant": "Asistente",
  "@doctor": "Médico",
  "@scout": "Ojeador",
  "@agent": "Representante",
  "@fan": "Afición",
  "#agent-demands": "Llama el representante",
  "agent-demands.line.001":
    "Martes, 8 de la mañana. El representante de tu figura quiere renovar, y lo quiere hoy.",
  "agent-demands.line.002":
    "Mi cliente tiene una oferta de afuera. O le mejoran el sueldo, o se va en enero.",
  "agent-demands.line.003": "Sostienes el teléfono y piensas. ¿Qué le respondes?",
  "agent-demands.choice.01": "Prometer la renovación",
  "agent-demands.choice.01.hint": "Sube la moral de la figura, la directiva pasa la cuenta",
  "agent-demands.line.004": "Dile que renovamos. Sueldo de estrella para quien decide partidos.",
  "agent-demands.line.005": "La palabra de un entrenador vale oro. Voy a frenar las otras ofertas.",
  "agent-demands.choice.02": "Plantarle cara al representante",
  "agent-demands.choice.02.hint": "Muestra autoridad, pero el jugador puede molestarse",
  "agent-demands.line.006":
    "Los contratos se cumplen jugando. Dile que la cancha lo resuelve todo.",
  "agent-demands.line.007": "Lo veremos en la cancha, entonces. Y también en el mercado.",
  "#unhappy-knock": "Golpes a la puerta",
  "unhappy-knock.line.001":
    "Después del entrenamiento, el suplente más caro del plantel llama a tu puerta.",
  "unhappy-knock.line.002": "Profe, necesito jugar. Tal como están las cosas, voy a pedir salir.",
  "unhappy-knock.line.003": "Su mirada es seria. ¿Cómo lo manejas?",
  "unhappy-knock.choice.01": "Garantizarle minutos",
  "unhappy-knock.choice.01.hint": "Rinde más, pero te lo va a reclamar",
  "unhappy-knock.line.004": "Vas a jugar. Trabaja, que el lugar aparece ya en el próximo partido.",
  "unhappy-knock.line.005": "Es todo lo que necesitaba oír. No lo voy a desperdiciar.",
  "unhappy-knock.choice.02": "Sostener la jerarquía",
  "unhappy-knock.choice.02.hint": "El grupo lo entiende, él no tanto",
  "unhappy-knock.line.006":
    "Aquí nadie tiene el puesto asegurado. Ni tú, ni yo. Demuéstralo entrenando.",
  "unhappy-knock.line.007": "...Entendido, profe.",
  "#derby-eve-talk": "Víspera del clásico",
  "derby-eve-talk.line.001": "Víspera del clásico. El vestuario hierve antes de la charla.",
  "derby-eve-talk.line.002": "La ciudad se detuvo por este partido. ¿Qué les decimos, profe?",
  "derby-eve-talk.line.003": "Las cámaras del canal del club están grabando. Elige el tono:",
  "derby-eve-talk.choice.01": "Provocar al rival",
  "derby-eve-talk.choice.01.hint": "La afición enloquece, la presión se duplica",
  "derby-eve-talk.line.004":
    "Diles que vengan a buscarlo. En nuestra casa, el clásico tiene dueño.",
  "derby-eve-talk.line.005": "¡ESO ES! ¡VAMOS POR ELLOS!",
  "derby-eve-talk.choice.02": "Predicar respeto",
  "derby-eve-talk.choice.02.hint": "Seguro y profesional",
  "derby-eve-talk.line.006": "Máximo respeto, cero miedo. El clásico se gana en los detalles.",
  "derby-eve-talk.line.007": "En los detalles. Todos atentos del primer al último minuto.",
  "#doctor-gamble": "El aviso del médico",
  "doctor-gamble.line.001": "El departamento médico te llama en el pasillo, con cara seria.",
  "doctor-gamble.line.002":
    "La figura está al 70 %. Si juega, se puede romper. La decisión es tuya.",
  "doctor-gamble.line.003": "Mañana hay partido grande. ¿Te arriesgas?",
  "doctor-gamble.choice.01": "Reservar a la figura",
  "doctor-gamble.choice.01.hint": "Seguro: vuelve al 100 %, el equipo lo extraña",
  "doctor-gamble.line.004": "La salud primero. Nadie gana una temporada en un partido.",
  "doctor-gamble.line.005": "Decisión correcta. En diez días está volando.",
  "doctor-gamble.choice.02": "Arriesgarlo todo",
  "doctor-gamble.choice.02.hint": "O héroe, o villano",
  "doctor-gamble.line.006":
    "Infíltralo, ponle un vendaje y a la cancha. Las finales se ganan con los mejores.",
  "doctor-gamble.line.007": "Queda registrado: contra la indicación médica. Suerte para los dos.",
  "#president-call": "Llamada del presidente",
  "president-call.line.001":
    "El teléfono suena después de cenar. Es el presidente. Nunca es para charlar.",
  "president-call.line.002":
    "El consejo quiere una respuesta. Dime: ¿el título todavía es posible?",
  "president-call.line.003": "Respira hondo. ¿Qué prometes?",
  "president-call.choice.01": "Prometer el título",
  "president-call.choice.01.hint": "Compra tiempo, y una soga",
  "president-call.line.004": "Es posible. Y lo voy a entregar. Puedes exigírmelo.",
  "president-call.line.005": "Anotado. El consejo te va a cobrar cada palabra.",
  "president-call.choice.02": "Pedir paciencia",
  "president-call.choice.02.hint": "Honesto, pero tu crédito baja",
  "president-call.line.006": "Un título se construye. Dame la temporada y te devuelvo un equipo.",
  "president-call.line.007": "La paciencia tiene plazo. No hagas que me arrepienta.",
  "#trophyroom": "Sala de trofeos",
  "trophyroom.line.001": "Vidrio, luz baja y estantes que cuentan la historia del club.",
  "trophyroom.line.002": "Cada copa de aquí tiene un nombre detrás. Escribe el tuyo.",
  "trophyroom.line.003": "Voy a llenar un estante entero.",
  "#staffroom": "Sala del cuerpo técnico",
  "staffroom.line.001": "La pizarra está lista. El rival presiona por el lado derecho.",
  "staffroom.line.002": "El plantel está bien físicamente, dos al límite de tarjetas.",
  "staffroom.line.003": "Tengo tres nombres baratos que resuelven el mediocampo.",
  "staffroom.line.004": "Tráeme el informe. Decidimos antes del viernes.",
  "#board": "Reunión con la directiva",
  "board.line.001": "Los números tienen que cerrar. Y la afición tiene que sonreír.",
  "board.line.002": "Dame el mercado y te entrego las dos cosas.",
  "board.line.003": "Queda anotado. Te lo vamos a exigir.",
  "#transferwindow": "Mercado de fichajes",
  "transferwindow.line.001":
    "A mi jugador le gusta el proyecto. Lo que hay que conversar es el sueldo.",
  "transferwindow.line.002": "Nosotros pagamos rendimiento, no currículum.",
  "transferwindow.line.003": "Si dice que no, tengo un chico que hace lo mismo por la mitad.",
  "#arrival": "Llegada al club",
  "arrival.line.001":
    "El autobús se detiene frente al centro de entrenamiento. Cámaras por todas partes.",
  "arrival.line.002": "Bienvenido. La afición está ansiosa, y la directiva también.",
  "arrival.line.003": "Vine a trabajar. Dame tiempo y un equipo para pelear arriba.",
  "arrival.line.004": "Los portones se abren. El escudo del club brilla bajo el sol de la tarde.",
  "#press": "Presentación ante la prensa",
  "press.line.001": "¿Cuál es el objetivo para la temporada?",
  "press.line.002": "Jugar bien, competir en todo y devolverle el orgullo a esta camiseta.",
  "press.line.003": "¿Y si los resultados tardan?",
  "press.line.004": "Entonces trabajo más. No hay atajos.",
  "press.line.005": "Los flashes se disparan. El reloj de tu era empieza ahora.",
  "#dressing": "Vestuario antes del partido",
  "dressing.line.001": "El grupo está listo, profe.",
  "dressing.line.002": "Intensidad en los primeros minutos. La afición hace el resto.",
  "dressing.line.003": "Los tacos golpean el piso. Afuera, el pasillo ya ruge.",
  "#tunnel": "Túnel de acceso",
  "tunnel.line.001": "Luz al final del túnel, el sonido apagado de setenta mil personas.",
  "tunnel.line.002": "Hoy nadie baja la cabeza.",
  "tunnel.line.003": "Vamos a jugar como entrenamos. Así de simple.",
  "#title": "Festejo del título",
  "title.line.001": "Confeti, fuegos artificiales y la copa en alto en un estadio repleto.",
  "title.line.002": "¡Campeones! ¡Campeones!",
  "title.line.003": "Esto es de ustedes. Mañana ya pensamos en la próxima.",
  "#bus-arrival": "La llegada del autobús",
  "bus-arrival.line.001": "Bengalas rojas rodean el autobús a dos cuadras del estadio.",
  "bus-arrival.line.002": "Mira el tamaño de esto, profe.",
  "bus-arrival.line.003": "Para esto entrenamos. Disfruta cada metro de este pasillo.",
  "#warmup-pitch": "Calentamiento en la cancha",
  "warmup-pitch.line.001": "Césped firme, la pelota corre. Sirven los tacos cortos.",
  "warmup-pitch.line.002": "Avísale a la defensa: pelota rápida pide una línea más junta.",
  "#team-talk": "Última charla",
  "team-talk.line.001":
    "Tres cosas: presión alta, pelota al lado fuerte, nadie le reclama al árbitro.",
  "team-talk.line.002": "Entendido. Lo resolvemos dentro de la cancha.",
  "#coin-toss": "El sorteo en el centro",
  "coin-toss.line.001": "Los capitanes frente a frente. La moneda sube y brilla bajo los focos.",
  "coin-toss.line.002": "Elegimos campo. En el segundo tiempo el viento sopla a nuestro favor.",
  "#anthem": "Himno en la cancha",
  "anthem.line.001": "Una bandera gigante cubre toda la tribuna, de arco a arco.",
  "anthem.line.002": "¡Canta, canta, esta camiseta es nuestra vida!",
  "anthem.line.003": "Si el equipo juega con la mitad de eso, no nos para nadie.",
  "#crowd-entry": "Entra la afición",
  "crowd-entry.line.001": "Se abren las puertas y la tribuna se llena en olas de color.",
  "crowd-entry.line.002": "Llegamos temprano porque hoy no nos podemos perder nada.",
  "#goal-roar": "El gol que hizo estallar el estadio",
  "goal-roar.line.001":
    "¡La pelota entra en el ángulo! ¡Qué definición espectacular, salta el estadio entero!",
  "goal-roar.line.002": "¡Gooool! ¡Gooool!",
  "goal-roar.line.003": "Festeja rápido y vuelve a tu posición. El partido no terminó.",
  "#penalty-decisive": "Penal decisivo",
  "penalty-decisive.line.001": "La pelota en el punto, el portero bailando sobre la línea.",
  "penalty-decisive.line.002": "Déjamelo a mí, profe.",
  "penalty-decisive.line.003": "Silencio absoluto por dos segundos. Después, el estruendo.",
  "#red-card": "Tarjeta roja",
  "red-card.line.001": "El árbitro se lleva la mano al bolsillo y el estadio protesta a coro.",
  "red-card.line.002": "Uno menos: cierra el medio, línea baja y contraataque.",
  "red-card.line.003": "Que nadie se desespere. Un pase a la vez.",
  "#substitution": "El cambio que da vuelta el partido",
  "substitution.line.001": "Está volando. Si entra ahora, agarra a la defensa cansada.",
  "substitution.line.002": "Entra por la banda, encara al marcador y no lo pienses dos veces.",
  "#halftime-fix": "Descanso",
  "halftime-fix.line.001":
    "Perdimos el mediocampo. Un volante retrocede, el lateral sube por dentro.",
  "halftime-fix.line.002": "Mejor así. Estábamos corriendo detrás de su sombra.",
  "#press-after-win": "Rueda de prensa tras la victoria",
  "press-after-win.line.001": "¿Fue la mejor actuación del año?",
  "press-after-win.line.002":
    "Fue la más madura. La mejor no existe mientras la temporada siga en marcha.",
  "#press-after-loss": "Rueda de prensa tras la derrota",
  "press-after-loss.line.001": "¿Siente que su puesto está en peligro?",
  "press-after-loss.line.002":
    "Siento responsabilidad. La respuesta está en el entrenamiento del lunes.",
  "#trophy-lift": "La copa en alto",
  "trophy-lift.line.001":
    "Papel picado, el escenario montado y la copa pesando en las manos del capitán.",
  "trophy-lift.line.002": "Esto es de los que madrugaron todo el año.",
  "#promotion-night": "La noche del ascenso",
  "promotion-night.line.001": "Pitido final, y la ciudad entera parece haber entrado a la cancha.",
  "promotion-night.line.002": "Subimos de división. Ahora viene lo difícil: quedarse.",
  "#relegation-night": "La noche del descenso",
  "relegation-night.line.001": "La tribuna vacía antes del final. Un silencio pesado en la cancha.",
  "relegation-night.line.002": "La culpa es mía. La reconstrucción empieza mañana temprano.",
  "#derby-week-buildup": "Víspera del clásico",
  "derby-week-buildup.line.001": "¿El clásico se gana en los detalles o con garra?",
  "derby-week-buildup.line.002":
    "Con las dos cosas. Detalle para crear, garra para no devolver lo que es nuestro.",
  "#scout-report": "Informe del ojeador",
  "scout-report.line.001": "Un chico de 19 años, zurdo, juega por dentro y por fuera.",
  "scout-report.line.002": "Tráelo a entrenar con el grupo antes de cualquier oferta.",
  "#agent-offer": "La oferta del representante",
  "agent-offer.line.001": "Tengo una oferta alta por él. El jugador ya lo sabe.",
  "agent-offer.line.002": "Si se va, se va por el precio justo y con el reemplazo firmado.",
  "#board-review": "Reunión de la directiva",
  "board-review.line.001": "La masa salarial está al límite. Hay que vender o recortar.",
  "board-review.line.002": "Vendo a uno y subo a dos de la cantera. Ahorro e identidad a la vez.",
  "#youth-debut-night": "El debut del canterano",
  "youth-debut-night.line.001": "Lloró en el vestuario cuando vio la camiseta con su nombre.",
  "youth-debut-night.line.002":
    "Entra tranquilo. Equivócate hacia adelante, que nadie te va a reclamar.",
  "#medical-room": "Departamento médico",
  "medical-room.line.001": "Tres jugadores en fisioterapia. Dos vuelven la semana que viene.",
  "medical-room.line.002": "Sin prisa. Una recaída cuesta el doble de partidos.",
  "#fan-meeting": "Encuentro con la afición",
  "fan-meeting.line.001": "Nosotros solo queremos ver correr al equipo, profe.",
  "fan-meeting.line.002": "Correr es lo mínimo. Prometo también un equipo ordenado.",
  "#contract-renewal": "La renovación del capitán",
  "contract-renewal.line.001":
    "Quiero terminar mi carrera aquí, pero necesito sentirme importante.",
  "contract-renewal.line.002":
    "Eres la columna del equipo. La directiva ya tiene mi recomendación.",
  "#season-farewell": "Último partido de la temporada",
  "season-farewell.line.001": "Vuelta olímpica lenta, niños en la cancha, cámaras al fondo.",
  "season-farewell.line.002": "Guarda esta imagen. Es el combustible de la pretemporada.",
  "#prematch-locker": "Vestuario",
  "prematch-locker.line.001":
    "Olor a alcanfor, una radio bajita y la pizarra táctica todavía mojada.",
  "prematch-locker.line.002": "La alineación está en la pizarra, profe. Todos con el alta médica.",
  "prematch-locker.line.003":
    "Los primeros quince minutos, intensos. Después controlamos el partido.",
  "prematch-locker.line.004": "El grupo entendió. Hoy nadie sale a la cancha con dudas.",
  "#prematch-kit": "Ponerse la camiseta",
  "prematch-kit.line.001": "Camisetas numeradas colgadas en fila, cada una en su gancho.",
  "prematch-kit.line.002": "Esta camiseta pesa. Hoy pesa a nuestro favor.",
  "prematch-kit.line.003":
    "Llévala con respeto. Hay gente en la tribuna que ahorró toda la semana para estar aquí.",
  "prematch-kit.line.004": "Botines atados, canilleras en su lugar, el último abrazo al utilero.",
  "#prematch-tunnel": "Túnel de acceso",
  "prematch-tunnel.line.001":
    "La fila formada en la oscuridad. Allá adelante, la boca del túnel en luz blanca.",
  "prematch-tunnel.line.002": "Mano con mano. Aquí nadie camina solo.",
  "prematch-tunnel.line.003": "Cabeza en alto. El partido empieza en el primer paso.",
  "prematch-tunnel.line.004": "¡Vamos, vamos, que el equipo no puede parar!",
  "#prematch-whistle": "El pitido inicial",
  "prematch-whistle.line.001": "La cancha se abre en verde bajo los focos. Setenta mil de pie.",
  "prematch-whistle.line.002":
    "La moneda en el aire, un apretón de manos, la pelota en el círculo central. Todo listo para un gran partido.",
  "prematch-whistle.line.003": "Ahora depende de ustedes.",
  "prematch-whistle.line.004": "Capitanes avisados. A mi señal... ¡a jugar!",
  "#postmatch-tunnel": "De vuelta al túnel",
  "postmatch-tunnel.line.001":
    "Las luces de la cancha quedan atrás. En el túnel, cada taco devuelve el eco de los noventa minutos.",
  "postmatch-tunnel.line.002": "Respira, profe. El grupo va contigo hasta el final.",
  "postmatch-tunnel.line.003": "Cabeza en alto. El resultado termina aquí; el trabajo sigue ahora.",
  "#postmatch-locker": "La puerta del vestuario",
  "postmatch-locker.line.001":
    "La puerta se cierra, el ruido de la tribuna se vuelve un rumor lejano y el marcador todavía pesa en el silencio.",
  "postmatch-locker.line.002":
    "Los datos ya llegaron. Hay respuestas en el video y en el próximo entrenamiento.",
  "postmatch-locker.line.003":
    "Guarden la emoción. Mañana convertimos cada jugada en una decisión mejor.",
  "#postmatch-press": "Rueda de prensa pospartido",
  "postmatch-press.line.001":
    "Luces encendidas, grabadoras en la mesa y decenas de preguntas esperando una frase.",
  "postmatch-press.line.002":
    "¿Qué lectura hace del resultado y qué cambia para el próximo partido?",
  "postmatch-press.line.003":
    "Asumo las decisiones. Vamos a analizar sin excusas y volver más fuertes.",
  "postmatch-press.line.004":
    "Se dispara el último flash. La noche termina, pero la temporada sigue abierta.",
  "#injury-blow": "La lesión de la figura",
  "injury-blow.line.001": "El examen lo confirmó. Seis semanas afuera, en el mejor de los casos.",
  "injury-blow.line.002": "Nadie lo reemplaza solo. Lo vamos a reemplazar entre cuatro.",
  "injury-blow.line.003": "El grupo lo cubre. Solo dinos cómo lo quieres.",
  "#winstreak": "Racha de victorias",
  "winstreak.line.001": "Tres, cuatro, cinco partidos. La ciudad solo habla del equipo.",
  "winstreak.line.002": "Es el mejor momento del club en años. ¿Cuál es el secreto?",
  "winstreak.line.003": "Trabajo aburrido y repetido, todos los días, lejos de los focos.",
  "#comeback": "Remontada histórica",
  "comeback.line.001": "Estaba perdido. Terminó en fiesta en los últimos minutos.",
  "comeback.line.002": "Nadie creyó en nosotros, profe.",
  "comeback.line.003": "Nosotros creímos. Es lo que importa.",
  "#badloss": "Una derrota dolorosa",
  "badloss.line.001": "Vestuario en silencio. Solo el ruido de la ducha al fondo.",
  "badloss.line.002": "La culpa es mía. La respuesta es de todos, en el próximo.",
  "badloss.line.003": "Vamos a dar esa respuesta.",
  "#sackrisk": "Reunión de emergencia",
  "sackrisk.line.001": "No puedo aguantar la presión por mucho más tiempo.",
  "sackrisk.line.002": "Dame tres partidos. Vas a ver otro equipo.",
  "sackrisk.line.003": "Tres. Ni uno más.",
  "#promotion": "Ascenso conseguido",
  "promotion.line.001":
    "La cancha invadida, banderas gigantes y el pitido final más largo del año.",
  "promotion.line.002": "¡Subimos! ¡Subimos!",
  "promotion.line.003": "Ahora empieza la parte difícil: mantenerse arriba.",
  "#farewell": "Despedida",
  "farewell.line.001": "Maletas en el pasillo. El escudo se queda; el entrenador sigue su camino.",
  "farewell.line.002": "Gracias por todo. Este club me enseñó más de lo que yo le enseñé.",
  "farewell.line.003": "Vuelva cuando quiera, profe.",
  "#cup-draw": "Sorteo de la copa",
  "cup-draw.line.001":
    "Las bolillas giran en el globo de vidrio. La sala entera contiene la respiración.",
  "cup-draw.line.002": "Y el rival de tu equipo en la próxima fase es...",
  "cup-draw.line.003":
    "Sea quien sea, lo estudiamos y lo enfrentamos. La copa es un juego de detalles.",
  "cup-draw.line.004": "Ya pido los videos de sus últimos cinco partidos.",
  "#press-defeat": "Rueda de prensa tras la derrota",
  "press-defeat.line.001": "Una sala pequeña, micrófonos abiertos, nadie sonríe.",
  "press-defeat.line.002": "El equipo no creó nada. ¿Se equivocó con la alineación?",
  "press-defeat.line.003":
    "La responsabilidad es mía. Mañana temprano estamos en la cancha corrigiendo.",
  "press-defeat.line.004": "¿La directiva le garantizó el puesto?",
  "press-defeat.line.005": "Mi puesto se garantiza ganando. Es lo que pienso hacer.",
  "#renewal": "Renovación de contrato",
  "renewal.line.001": "El consejo lo aprobó por unanimidad. Te queremos aquí por más tiempo.",
  "renewal.line.002": "Acepto, pero quiero decidir los fichajes del próximo mercado.",
  "renewal.line.003": "Trato hecho. Firma aquí y brindemos.",
  "renewal.line.004": "Flashes, un apretón de manos y un bolígrafo que vale una temporada entera.",
  "#idol-farewell": "La despedida del ídolo",
  "idol-farewell.line.001":
    "Estadio lleno en un amistoso de martes. Todos vinieron por un solo hombre.",
  "idol-farewell.line.002": "Fueron doce años. Voy a extrañar el olor del césped mojado.",
  "idol-farewell.line.003": "¡Eterno! ¡Eterno!",
  "idol-farewell.line.004":
    "La camiseta deja la cancha, pero la vara que él puso queda en el vestuario.",
  "#title-night": "La noche del título",
  "title-night.line.001": "Papel picado en el aire, la cancha desaparece bajo la fiesta.",
  "title-night.line.002": "Profe, esta copa también es tuya. Sube con nosotros.",
  "title-night.line.003": "Es de todos. Del utilero al hincha que vino bajo la lluvia.",
  "title-night.line.004": "¡Campeones! ¡Campeones!",
  "title-night.line.005": "La copa sube. Hoy la ciudad no duerme.",
  "#derby-week": "Semana de clásico",
  "derby-week.line.001":
    "La ciudad amaneció dividida. Banderas en las ventanas, pancartas en los postes.",
  "derby-week.line.002": "Profe, este vale por tres.",
  "derby-week.line.003": "Vale por uno. Pero jugamos como si valiera la temporada entera.",
  "derby-week.line.004": "Marca individual en las pelotas paradas. Viven de eso.",
  "#youth-debut": "El debut del canterano",
  "youth-debut.line.001": "Entrena con el primer equipo desde los quince. Está listo.",
  "youth-debut.line.002": "Chico, juega a tu manera. Si te equivocas, el error es mío.",
  "youth-debut.line.003": "Su número aparece en el cartel. El estadio se pone de pie.",
  "#season-kickoff": "Comienza la temporada",
  "season-kickoff.line.001":
    "Primer lunes de la temporada. El calendario nuevo pegado en la pared del vestuario.",
  "season-kickoff.line.002":
    "El presupuesto está aprobado y el plantel es este. La meta es una sola: pelear arriba.",
  "season-kickoff.line.003": "Mi grupo va a correr por cada punto. Empieza hoy, sin excusas.",
  "season-kickoff.line.004": "Profe, el plantel está contigo. Entramos juntos y salimos juntos.",
  "season-kickoff.line.005":
    "El pitido de la primera jornada ni siquiera sonó, y la ciudad ya sueña.",
  "#crisis-meeting": "Una racha sin ganar",
  "crisis-meeting.line.001":
    "Cuatro partidos sin ganar. El pasillo de la directiva está más callado que de costumbre.",
  "crisis-meeting.line.002": "La afición está inquieta y yo también. ¿Qué está pasando ahí dentro?",
  "crisis-meeting.line.003":
    "El modelo es correcto, la ejecución oscila. Pido paciencia y un ajuste en el plantel.",
  "crisis-meeting.line.004":
    "La paciencia cuesta puntos. Muéstrame una reacción en los próximos dos partidos.",
  "crisis-meeting.line.005":
    "El teléfono del presidente no para. La próxima jornada decide el clima.",
  "#ultimatum": "El ultimátum",
  "ultimatum.line.001":
    "Una reunión convocada de urgencia. En la mesa, solo agua y una planilla de resultados.",
  "ultimatum.line.002":
    "No voy a fingir: tu puesto está en riesgo. Tres partidos. Es lo que puedo aguantar.",
  "ultimatum.line.003":
    "Tres partidos alcanzan. Te voy a devolver un equipo que convence, no solo que gana.",
  "ultimatum.line.004": "Quiero ganar. El resto lo discutimos después.",
  "ultimatum.line.005": "Al salir de la sala, una certeza: una derrota ahora cuesta el puesto.",
  "#captain-split": "El vestuario dividido",
  "captain-split.line.001":
    "El entrenamiento termina temprano. El capitán pide la palabra, y no es para hablar de táctica.",
  "captain-split.line.002":
    "Con todo respeto, profe: el grupo ya no soporta entrenar una cosa y jugar otra.",
  "captain-split.line.003": "Dímelo en la cara, entonces. ¿Qué quieres que cambie?",
  "captain-split.line.004":
    "Menos rotación, más exigencia para el que falla. La jerarquía se gana, pero también se mantiene.",
  "captain-split.line.005": "Habla por la mitad. La otra mitad cree que exagera. Tú decides.",
  "#dressing-unity": "El grupo se une",
  "dressing-unity.line.001":
    "Puerta cerrada, celulares afuera. Solo el grupo, una pelota y la verdad.",
  "dressing-unity.line.002": "De aquí en adelante, mi error es nuestro error. Nadie juega solo.",
  "dressing-unity.line.003":
    "Si hay que caer, caemos juntos. Si hay que subir, subimos juntos. ¿Trato hecho?",
  "dressing-unity.line.004":
    "Desde afuera se escucha: un solo grito, cuarenta voces al mismo tiempo.",
  "dressing-unity.line.005": "Equipos así no necesitan discursos. Necesitan resultados.",
  "#mind-games": "Guerra de palabras",
  "mind-games.line.001": "El técnico rival dijo que su equipo solo sabe defender. ¿Qué responde?",
  "mind-games.line.002":
    "Respondo el sábado, en la cancha, con la pelota rodando. Las provocaciones no hacen goles.",
  "mind-games.line.003": "Pero la afición quiere una respuesta ahora...",
  "mind-games.line.004": "La afición quiere ganar. Y eso es lo que le voy a dar.",
  "mind-games.line.005": "El titular sale igual. El clásico gana un capítulo más.",
  "#captain-injury": "Cae el capitán",
  "captain-injury.line.001":
    "Se tuerce la rodilla solo, sin contacto. El estadio entero lo nota al instante.",
  "captain-injury.line.002": "No es el peor escenario, pero son ocho semanas afuera. Como mínimo.",
  "captain-injury.line.003":
    "El brazalete pasa al segundo capitán. Y el grupo juega por él hasta que vuelva.",
  "captain-injury.line.004": "Prométeme una cosa, profe: cuando yo vuelva, este equipo está mejor.",
  "#academy-gem": "Una joya de la cantera",
  "academy-gem.line.001":
    "Dieciséis años, dos buenas piernas y cabeza de veterano. Nunca vi nada igual.",
  "academy-gem.line.002": "¿Tiene cuerpo para el primer equipo? ¿O vamos a quemar al chico?",
  "academy-gem.line.003":
    "Minutos controlados, protección del cuerpo técnico y paciencia. A una joya no se la apura.",
  "academy-gem.line.004": "Al salir, el chico mira la cancha principal como quien ve el futuro.",
  "#transfer-saga": "La novela del mercado",
  "transfer-saga.line.001":
    "El club grande volvió con una oferta mayor. Mi jugador quiere escuchar. Hoy.",
  "transfer-saga.line.002":
    "Las ofertas llegan a la directiva. Quien decide si el equipo lo necesita soy yo.",
  "transfer-saga.line.003":
    "La cifra es tentadora, pero bajar el rendimiento cuesta más que cualquier venta.",
  "transfer-saga.line.004":
    "Reténganlo hasta diciembre. Después, si es bueno para las dos partes, conversamos.",
  "transfer-saga.line.005": "El mercado cierra en días. El teléfono no para de sonar.",
  "#deadline-day": "Último día del mercado",
  "deadline-day.line.001":
    "Un reloj en la pared, contratos por todos lados y tres teléfonos sonando a la vez.",
  "deadline-day.line.002": "Faltan dos horas. Firma ahora o se va al rival.",
  "deadline-day.line.003":
    "Vamos, presidente. Quien ficha con pánico ficha mal, pero no fichar es peor.",
  "deadline-day.line.004": "Trato hecho. Los papeles ya salieron. Ahora depende de él.",
  "deadline-day.line.005":
    "Mercado cerrado. El plantel que tienes es el que te lleva hasta el final.",
  "#cup-final-eve": "Víspera de la final",
  "cup-final-eve.line.001":
    "Hotel en silencio, luces apagadas temprano. Mañana es el partido del año.",
  "cup-final-eve.line.002": "Aquí nadie llegó hasta aquí por casualidad, profe.",
  "cup-final-eve.line.003": "Duerman. Las finales se ganan descansado, no nervioso.",
  "cup-final-eve.line.004":
    "El capitán se queda diez minutos más mirando la copa en un anuncio de la tele.",
  "#relegation-fight": "Pelear por no descender",
  "relegation-fight.line.001":
    "La tabla muestra al equipo en zona de descenso. La pizarra táctica, la salida.",
  "relegation-fight.line.002":
    "Seis puntos en juego. Necesitamos cuatro. Los dos próximos son en casa.",
  "relegation-fight.line.003": "En casa atacamos, afuera mordemos. Cada punto es una final.",
  "relegation-fight.line.004": "Cuente con eso. Este grupo no desciende.",
  "#sacking-night": "El despido",
  "sacking-night.line.001":
    "Un comunicado oficial en el sitio, a medianoche. Dos líneas y un agradecimiento frío.",
  "sacking-night.line.002": "La decisión está tomada. Nada personal: es fútbol, son resultados.",
  "sacking-night.line.003": "Me voy con la cabeza en alto. Di todo lo que tenía, todos los días.",
  "sacking-night.line.004":
    "En la puerta del centro de entrenamiento, un grupo pequeño aplaude. Pocos, pero sinceros.",
  "sacking-night.line.005": "El ciclo termina. La carrera, no.",
  "#job-interview": "Entrevista de trabajo",
  "job-interview.line.001": "¿Por qué tú, y por qué ahora?",
  "job-interview.line.002":
    "Porque armo equipos que compiten en cada partido. Dame el plantel y el mercado.",
  "job-interview.line.003": "Aquí la afición es exigente. Y la paciencia, corta.",
  "job-interview.line.004":
    "La paciencia se gana con victorias. Las victorias se ganan con trabajo.",
  "#rebuild-day-one": "Primer día de la reconstrucción",
  "rebuild-day-one.line.001": "Otros portones, otro escudo, las mismas ganas.",
  "rebuild-day-one.line.002": "Bienvenido, profe. El grupo necesitaba a alguien con su historia.",
  "rebuild-day-one.line.003":
    "La historia la dejo en la puerta. Aquí todo empieza de cero, con ustedes.",
  "rebuild-day-one.line.004": "El primer entrenamiento empieza en una hora. La nueva era, ahora.",
  "#legend-retirement": "El retiro del ídolo",
  "legend-retirement.line.001":
    "La última vuelta a la cancha, los botines en la mano, la camiseta sudada por última vez.",
  "legend-retirement.line.002":
    "Hace veinte años entré aquí siendo un chico. Salgo hecho un hombre por este club.",
  "legend-retirement.line.003": "Su nombre resuena diez minutos sin parar.",
  "legend-retirement.line.004":
    "¿Retirar la camiseta? No. Espera al próximo que la merezca tanto como él.",
  "legend-retirement.line.005": "Las leyendas no se despiden. Se vuelven estatua.",
  "#unbeatable-run": "Racha imparable",
  "unbeatable-run.line.001":
    "Seis victorias seguidas. El vestuario huele a confianza, y a superstición.",
  "unbeatable-run.line.002":
    "Nadie cambia nada. La misma música, la misma silla, las mismas bromas.",
  "unbeatable-run.line.003":
    "Una racha no gana títulos. Gana quien trata la séptima como si fuera la primera.",
  "unbeatable-run.line.004": "El mosaico del sábado ya está listo: SEIS Y CONTANDO.",
  "#captain-100": "Cien partidos de capitán",
  "captain-100.line.001":
    "Cien veces con el brazalete en el brazo. Cien veces el primero en salir del túnel.",
  "captain-100.line.002": "No cuento partidos. Cuento las veces que este escudo me salvó.",
  "captain-100.line.003":
    "¡Cien! ¡Cien! ¡Cien! La placa plateada espera en el centro de la cancha.",
  "captain-100.line.004":
    "El capitán no es el que grita más fuerte. Es al que los demás siguen en la oscuridad.",
  "#injury-crisis": "Enfermería llena",
  "injury-crisis.line.001": "Tres lesionados, dos al límite. El GPS lleva dos semanas gritando.",
  "injury-crisis.line.002": "Entonces rotamos. Prefiero cuidarlos hoy que llorar en mayo.",
  "injury-crisis.line.003": "La cantera tiene dos listos. Es hora de ver de qué están hechos.",
  "injury-crisis.line.004":
    "Crisis para unos, puerta abierta para otros. Al fútbol le encanta este guion.",
  "#fan-fury": "Furia en la tribuna",
  "fan-fury.line.001":
    "Sábanas blancas en la curva. El partido termina bajo un canto que nadie quería escuchar.",
  "fan-fury.line.002": "¡Vergüenza! ¡Vergüenza! ¡Este equipo no suda la camiseta!",
  "fan-fury.line.003": "Yo escucho a la afición. Y esta vez la afición tiene razón.",
  "fan-fury.line.004":
    "Me lo van a reclamar en el entrenamiento, en el partido, en la calle. Acepto la presión. El miércoles se decide: o respondemos, o el pitido final viene por mí.",
  "#board-pleased": "Una directiva satisfecha",
  "board-pleased.line.001":
    "Los números cambiaron de color. El consejo volvió a sonreír en las reuniones.",
  "board-pleased.line.002": "Bien. Ahora déjame convertir las sonrisas en planificación.",
  "board-pleased.line.003":
    "Crédito en el banco: la palabra más valiosa del fútbol después de gol.",
  "board-pleased.line.004": "Trae la lista de refuerzos. Esta vez, la caja fuerte se abre primero.",
  "#empty-seats": "Asientos vacíos",
  "empty-seats.line.001": "Cuarenta por ciento de ocupación. La entrada cara apagó la fiesta.",
  "empty-seats.line.002": "Amor por el club tengo. Lo que no tengo es dinero de sobra.",
  "empty-seats.line.003": "Los ingresos importan. La cancha llena importa todavía más.",
  "empty-seats.line.004":
    "Dame la tribuna llena y te la devuelvo en puntos. El fútbol es un intercambio.",
  "#training-warmup": "Calentamiento",
  "training-warmup.line.001": "Seis de la mañana. Conos repartidos, el rocío todavía en el césped.",
  "training-warmup.line.002": "Grupo completo. Dos con trabajo reducido.",
  "training-warmup.line.003": "Empieza suave. Quiero a todos enteros el domingo.",
  "#training-tactics": "Trabajo táctico",
  "training-tactics.line.001":
    "Línea alta, achicando la cancha. La pelota vuelve rápido a nosotros.",
  "training-tactics.line.002": "¿Y si juegan al contraataque largo?",
  "training-tactics.line.003":
    "Entonces cubre el central más rápido y el lateral cierra por dentro.",
  "training-tactics.line.004": "Ensayado. Lo repetimos diez veces más hasta que sea costumbre.",
  "#training-finishing": "Definición",
  "training-finishing.line.001":
    "Pelota tras pelota cruzando el área. El portero se queja del ritmo.",
  "training-finishing.line.002": "Remata con el pie de apoyo firme. Colocación antes que fuerza.",
  "training-finishing.line.003": "Si el domingo es así, ganamos fácil.",
  "#training-gym": "Gimnasio y recuperación",
  "training-gym.line.001": "Cargas controladas. Dos jugadores vuelven de lesión esta semana.",
  "training-gym.line.002": "Sin prisa. Prefiero perder un partido que perder un jugador.",
  "#training-talk": "Charla individual",
  "training-talk.line.001": "Sé que quieres jugar más. Te necesito listo cuando te llame.",
  "training-talk.line.002": "Lo estoy. Solo quiero mi oportunidad.",
  "training-talk.line.003": "Va a llegar. Sigue entrenando así.",

  // What the press and the coach say in an interview, by its subject and by the answer.
  "#career-interview-routine": "Próximo partido",
  "interview.routine.open":
    "Temporada {season}, jornada {round}. Los micrófonos están abiertos antes del próximo partido.",
  "#career-interview-derby": "Antes del clásico",
  "interview.derby.open":
    "Temporada {season}, jornada {round}. Un rival histórico es el próximo adversario.",
  "#career-interview-defeat": "Después de la derrota",
  "interview.defeat.open":
    "Temporada {season}, jornada {round}. Último resultado: {ours}-{theirs}.",
  "#career-interview-title": "Después del título",
  "interview.title.open":
    "Temporada {season}, jornada {round}. Un título reciente marca la rueda de prensa.",
  "#career-interview-signing": "Presentación de un fichaje",
  "interview.signing.open":
    "Temporada {season}, jornada {round}. Un fichaje nuevo se presenta ante la prensa.",
  "#career-interview-unhappy": "Jugador descontento",
  "interview.unhappy.open":
    "Temporada {season}, jornada {round}. Una queja del vestuario llegó a la prensa.",
  "#career-interview-crisis": "Crisis interna",
  "interview.crisis.open":
    "Temporada {season}, jornada {round}. La presión y el ambiente del vestuario entran en la agenda.",
  "#career-interview-continental": "Final continental",
  "interview.continental.open":
    "Temporada {season}, jornada {round}. La clasificación a la final continental trae a toda la prensa.",
  "#career-interview-streak": "Racha de victorias",
  "interview.streak.open": "Temporada {season}, jornada {round}. Racha actual: {streak} victorias.",
  "#career-interview-sacking": "Riesgo de despido",
  "interview.sacking.open":
    "Temporada {season}, jornada {round}. La directiva exige resultados para mantener al entrenador.",
  "#career-interview-renewal": "Renovación de contrato",
  "interview.renewal.open": "Temporada {season}, jornada {round}. Un contrato es el tema del día.",
  "interview.routine.ask": "{coach}, ¿cuál es el plan para el próximo partido?",
  "interview.derby.ask":
    "La ciudad espera el clásico. ¿Va a salir a ganar o teme la presión de la rivalidad?",
  "interview.defeat.ask":
    "{club} perdió por {theirs} a {ours} contra {opponent}. ¿Quién asume la responsabilidad?",
  "interview.title.ask":
    "Después del título, ¿qué representa este grupo para el club y qué viene ahora?",
  "interview.signing.ask": "{player} llega con expectativa. ¿Cuál será su papel en su proyecto?",
  "interview.signing.ask.any":
    "El nuevo refuerzo llega con expectativa. ¿Cuál será su papel en su proyecto?",
  "interview.unhappy.ask":
    "{player} mostró su descontento. ¿Perdió usted el control del vestuario?",
  "interview.unhappy.ask.any":
    "Un jugador mostró su descontento. ¿Perdió usted el control del vestuario?",
  "interview.crisis.ask":
    "La presión está en {pressure} y el ambiente preocupa. ¿Cómo piensa reconquistar al grupo y a la tribuna?",
  "interview.continental.ask":
    "El club está en la final continental. ¿Cómo equilibrar valentía y responsabilidad en el partido más grande de la temporada?",
  "interview.streak.ask":
    "Son {streak} victorias seguidas. ¿Es su mejor trabajo o el equipo todavía puede crecer?",
  "interview.sacking.ask":
    "La directiva está discutiendo su continuidad. ¿Todavía tiene el apoyo del plantel?",
  "interview.renewal.ask":
    "{player} y la continuidad del proyecto están en la agenda. ¿El club debe priorizar la renovación o el cambio?",
  "interview.renewal.ask.any":
    "El plantel y la continuidad del proyecto están en la agenda. ¿El club debe priorizar la renovación o el cambio?",
  "interview.decide": "{coach} decide cómo responder.",
  "interview.provoke": "Provocar y asumir el desafío",
  "interview.provoke.hint":
    "Entusiasma en los buenos momentos; aumenta la exigencia y puede dividir a la afición en una crisis.",
  "interview.protect": "Proteger al grupo",
  "interview.protect.hint":
    "Refuerza la confianza de los jugadores y asume la responsabilidad en público.",
  "interview.discipline": "Exigir responsabilidad",
  "interview.discipline.hint":
    "Le gusta a la directiva; el grupo reacciona según su relación con el entrenador.",
  "interview.tactical": "Explicar el plan de juego",
  "interview.tactical.hint": "Baja la tensión con una lectura concreta del partido.",
  "interview.youth": "Defender el lugar de los jóvenes",
  "interview.youth.hint":
    "Refuerza tu identidad con la cantera y crea expectativa de oportunidades.",
  "interview.diplomatic": "Conciliar con la prensa y la afición",
  "interview.diplomatic.hint": "Mejora la relación con la directiva y calma la repercusión.",
  "interview.provoke.said":
    "Salimos a imponer nuestro juego. Respeto al rival, pero no escondo la ambición. Pueden exigirle valentía a este equipo.",
  "interview.provoke.hard.said":
    "Acepto la crítica. Sigo creyendo en nuestro trabajo y quiero la respuesta en la cancha. Quien nos dé por vencidos tendrá que esperar al próximo partido.",
  "interview.protect.said":
    "La responsabilidad es mía. Los jugadores trabajan todos los días y tendrán mi apoyo. Lo que haya que corregir se tratará dentro del club.",
  "interview.protect.player.said":
    "La responsabilidad es mía. Voy a escuchar a {player} en privado y a proteger al grupo. Una persona no va a cargar sola con la situación del club.",
  "interview.discipline.said":
    "El apoyo existe, pero el compromiso es obligatorio. Vamos a exigir cada detalle en el entrenamiento y todos responderán por lo que le dan al grupo.",
  "interview.discipline.player.said":
    "{player} es importante, pero tiene que cumplir lo que el grupo exige. Todos tendrán criterios claros, trabajo y responsabilidad.",
  "interview.tactical.high.said":
    "Queremos recuperar la pelota temprano y atacar con más gente. El foco será la posición, las decisiones y la continuidad, con un {formation}.",
  "interview.tactical.low.said":
    "Queremos reducir los espacios y elegir cuándo acelerar. El foco será la posición, las decisiones y la continuidad, con un {formation}.",
  "interview.tactical.even.said":
    "Queremos equilibrar protección y creación. El foco será la posición, las decisiones y la continuidad, con un {formation}.",
  "interview.youth.said":
    "No le voy a cerrar la puerta a quien viene de la cantera. La oportunidad tiene que venir con trabajo y protección. El desarrollo es parte de este proyecto.",
  "interview.diplomatic.said":
    "Entiendo la expectativa de la afición y la pregunta de la prensa. Vamos a conversar, corregir lo necesario y trabajar con la directiva. El club necesita confianza y una respuesta concreta.",
  "interview.reply":
    "La declaración va a repercutir en el club. Veremos cómo aparece ese compromiso en la cancha.",
  "interview.reply.provoke":
    "Esa declaración sube la expectativa. La afición se la va a cobrar ya en el próximo partido.",
  "interview.reply.protect":
    "Los jugadores escucharon la defensa. Ahora todos esperan la respuesta del equipo.",
  "interview.end":
    "El grupo, la directiva y la afición guardan el mensaje. La identidad del entrenador empieza a reflejar sus decisiones.",
  "interview.end.provoke":
    "La entrevista divide opiniones y refuerza la exigencia. Esta elección pasa a ser parte de la historia del entrenador.",
};

export default words;
