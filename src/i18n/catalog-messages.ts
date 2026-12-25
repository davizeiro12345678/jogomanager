import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The public list of bundles and its guide. Lists are split by "|". */
const pt = {
  title: "Pacotes e passe de temporada",
  lead: "Veja o que cada pacote muda na sua carreira. O total é confirmado na tela de pagamento, antes de você pagar.",
  loading: "Carregando os pacotes",
  failed: "Não foi possível carregar os pacotes agora. Nenhum preço foi mostrado para não errar.",
  retry: "Tentar de novo",
  empty: "Nenhum pacote disponível agora.",
  buy: "Comprar",
  show3d: "Ver em 3D",
  hide3d: "Voltar à foto",
  checkout: "Pagamento seguro",
  close: "Voltar aos pacotes",
  openFailed: "Não foi possível abrir o pagamento. Tente de novo em instantes.",

  guide: "Como escolher",
  allTitle: "O que vem em cada pacote",
  allColumns: "Pacote|O que vem dentro",
  freeTitle: "Dá para jogar tudo sem pagar",
  free: "Carreira, mercado, táticas, partidas em 3D e jogo online funcionam sem gastar nada. Os pacotes adiantam o que você também consegue jogando. Um olheiro bem usado e uma folha salarial sob controle valem mais do que qualquer bônus.",

  worthTitle: "Quanto vale cada moeda",
  worth:
    "No jogo, um relatório de olheiro custa {report} moedas e um treino turbinado custa {boost}.",
  columns: "Pacote|Preço|Total em moedas|Por R$ 1",
  worthNote:
    "O menor pacote serve para experimentar. O maior é o que dá mais moedas por real e compensa para quem joga várias temporadas.",

  passTitle: "Passe ou compra única?",
  pass: "O passe custa {price} por mês e deixa resgatar {weekly} moedas na loja a cada sete dias, cerca de {monthly} por mês. A semana sem resgate não acumula. Também libera relatórios de olheiro sem limite. Você cancela quando quiser.",
  compareColumns: "Critério|Passe|Compra única",
  compare:
    "Cobrança|Todo mês, até você cancelar|Uma vez por compra;Moedas|{weekly} a cada sete dias|Todas de uma vez;Relatórios de olheiro|Sem limite|A quantidade do pacote;Até quando vale|Até o fim do período pago|Fica na conta até você usar",
  passNote:
    "O passe rende mais para quem joga toda semana. Para quem joga de vez em quando, a compra única é mais previsível: você paga uma vez e usa no seu ritmo.",

  fitTitle: "Qual pacote combina com você",
  fit: "Quer só experimentar: o menor pacote de moedas.|Joga toda semana: passe de temporada.|Mantém várias carreiras: o maior pacote de moedas.|Gosta de descobrir jovens: pacote de olheiros.|Quer estudar cada rival: pacote de análise tática.|Perde titulares por lesão: pacote do departamento médico.",

  itemsTitle: "O que cada item faz",
  items:
    "Relatório de olheiro: mostra o potencial e a personalidade de {n} jovens de até 23 anos.|Treino turbinado: mais {evolution}% de evolução e {recovery} pontos de recuperação na semana. Vários se somam e rendem mais em jovens com potencial alto.|Relatório do adversário: mostra a forma do próximo rival, os pontos fortes e onde atacar.|Tratamento de lesão: tira {weeks} semanas da lesão de um jogador.",

  stepsTitle: "Como comprar",
  steps:
    "Entre na sua conta. Os itens vão para a conta usada na compra.|Escolha o pacote e confira o total na tela segura da Stripe. O jogo não vê os dados do seu cartão.|Espere a confirmação. Ela pode levar alguns instantes: olhe suas compras antes de pagar de novo.|Use os itens na loja dentro do jogo.",

  helpTitle: "Se algo der errado",
  help: "Os itens só são entregues depois que o pagamento é confirmado, mesmo se você fechar a página. Se algo não aparecer, veja se entrou na mesma conta e confira suas compras. Se ainda faltar, fale com o suporte e informe o e-mail e a data do pedido. Nunca envie número de cartão, senha ou código.",
  links:
    "Loja dentro do jogo|Minhas compras|Contato e suporte|Perguntas frequentes|Termos de uso|Privacidade",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Bundles and season pass",
    lead: "See what each bundle changes in your career. The total is confirmed on the payment screen, before you pay.",
    loading: "Loading the bundles",
    failed: "The bundles could not be loaded now. No price was shown, to avoid a wrong one.",
    retry: "Try again",
    empty: "No bundle available right now.",
    buy: "Buy",
    show3d: "See it in 3D",
    hide3d: "Back to the picture",
    checkout: "Secure payment",
    close: "Back to the bundles",
    openFailed: "The payment could not be opened. Try again shortly.",

    guide: "How to choose",
    allTitle: "What is inside each bundle",
    allColumns: "Bundle|What is inside",
    freeTitle: "You can play everything without paying",
    free: "Career, transfers, tactics, 3D matches and online play work without spending anything. Bundles bring forward what you can also earn by playing. A well-used scout and a wage bill under control are worth more than any bonus.",

    worthTitle: "What a coin is worth",
    worth: "In the game, a scout report costs {report} coins and a boosted training costs {boost}.",
    columns: "Bundle|Price|Total in coins|Per R$1",
    worthNote:
      "The smallest bundle is for trying it out. The largest gives the most coins for your money and pays off if you play several seasons.",

    passTitle: "Pass or single purchase?",
    pass: "The pass costs {price} a month and lets you collect {weekly} coins in the store every seven days, about {monthly} a month. A week you do not collect does not add up. It also unlocks unlimited scout reports. You cancel whenever you want.",
    compareColumns: "Criterion|Pass|Single purchase",
    compare:
      "Payment|Every month, until you cancel|Once per purchase;Coins|{weekly} every seven days|All at once;Scout reports|Unlimited|The number in the bundle;How long it lasts|Until the end of the paid period|Stays in the account until you use it",
    passNote:
      "The pass gives more to those who play every week. If you play now and then, a single purchase is more predictable: you pay once and use it at your pace.",

    fitTitle: "Which bundle suits you",
    fit: "Just trying it out: the smallest coin bundle.|You play every week: season pass.|Several careers at once: the largest coin bundle.|You enjoy finding young players: scouting bundle.|You want to study each opponent: tactical analysis bundle.|You lose starters to injury: medical bundle.",

    itemsTitle: "What each item does",
    items:
      "Scout report: shows the potential and personality of {n} players up to age 23.|Boosted training: {evolution}% more development and {recovery} recovery points in the week. Several add up, and they give more to young players with high potential.|Opponent report: shows the next opponent's form, strengths and where to attack.|Injury treatment: takes {weeks} weeks off one player's injury.",

    stepsTitle: "How to buy",
    steps:
      "Sign in to your account. The items go to the account used for the purchase.|Choose the bundle and check the total on Stripe's secure screen. The game never sees your card details.|Wait for the confirmation. It can take a moment: look at your purchases before paying again.|Use the items in the store inside the game.",

    helpTitle: "If something goes wrong",
    help: "Items are delivered only after the payment is confirmed, even if you close the page. If something does not appear, check that you signed in to the same account and look at your purchases. If it is still missing, contact support with the email and date of the order. Never send a card number, password or code.",
    links:
      "Store inside the game|My purchases|Contact and support|Frequently asked questions|Terms of use|Privacy",
  },
  es: {
    title: "Paquetes y pase de temporada",
    lead: "Mira qué cambia cada paquete en tu carrera. El total se confirma en la pantalla de pago, antes de pagar.",
    loading: "Cargando los paquetes",
    failed:
      "No se pudieron cargar los paquetes ahora. No se mostró ningún precio para no equivocarse.",
    retry: "Intentar de nuevo",
    empty: "Ningún paquete disponible ahora.",
    buy: "Comprar",
    show3d: "Ver en 3D",
    hide3d: "Volver a la foto",
    checkout: "Pago seguro",
    close: "Volver a los paquetes",
    openFailed: "No se pudo abrir el pago. Inténtalo de nuevo en un momento.",

    guide: "Cómo elegir",
    allTitle: "Qué trae cada paquete",
    allColumns: "Paquete|Qué trae",
    freeTitle: "Puedes jugarlo todo sin pagar",
    free: "Carrera, mercado, tácticas, partidos en 3D y juego online funcionan sin gastar nada. Los paquetes adelantan lo que también consigues jugando. Un ojeador bien usado y unos salarios bajo control valen más que cualquier extra.",

    worthTitle: "Cuánto vale cada moneda",
    worth:
      "En el juego, un informe de ojeador cuesta {report} monedas y un entrenamiento potenciado cuesta {boost}.",
    columns: "Paquete|Precio|Total en monedas|Por R$ 1",
    worthNote:
      "El paquete más pequeño sirve para probar. El mayor es el que da más monedas por tu dinero y compensa si juegas varias temporadas.",

    passTitle: "¿Pase o compra única?",
    pass: "El pase cuesta {price} al mes y permite recoger {weekly} monedas en la tienda cada siete días, cerca de {monthly} al mes. La semana que no recoges no se acumula. También libera informes de ojeador sin límite. Lo cancelas cuando quieras.",
    compareColumns: "Criterio|Pase|Compra única",
    compare:
      "Cobro|Cada mes, hasta que canceles|Una vez por compra;Monedas|{weekly} cada siete días|Todas de una vez;Informes de ojeador|Sin límite|La cantidad del paquete;Hasta cuándo vale|Hasta el final del período pagado|Queda en la cuenta hasta que lo uses",
    passNote:
      "El pase rinde más para quien juega cada semana. Si juegas de vez en cuando, la compra única es más previsible: pagas una vez y la usas a tu ritmo.",

    fitTitle: "Qué paquete va contigo",
    fit: "Solo quieres probar: el paquete de monedas más pequeño.|Juegas cada semana: pase de temporada.|Mantienes varias carreras: el mayor paquete de monedas.|Te gusta descubrir jóvenes: paquete de ojeadores.|Quieres estudiar a cada rival: paquete de análisis táctico.|Pierdes titulares por lesión: paquete médico.",

    itemsTitle: "Qué hace cada artículo",
    items:
      "Informe de ojeador: muestra el potencial y la personalidad de {n} jóvenes de hasta 23 años.|Entrenamiento potenciado: {evolution}% más de evolución y {recovery} puntos de recuperación en la semana. Varios se suman y rinden más en jóvenes con potencial alto.|Informe del rival: muestra la forma del próximo rival, sus puntos fuertes y dónde atacar.|Tratamiento de lesión: quita {weeks} semanas de la lesión de un jugador.",

    stepsTitle: "Cómo comprar",
    steps:
      "Entra en tu cuenta. Los artículos van a la cuenta usada en la compra.|Elige el paquete y revisa el total en la pantalla segura de Stripe. El juego no ve los datos de tu tarjeta.|Espera la confirmación. Puede tardar un momento: mira tus compras antes de pagar de nuevo.|Usa los artículos en la tienda dentro del juego.",

    helpTitle: "Si algo sale mal",
    help: "Los artículos solo se entregan después de confirmar el pago, aunque cierres la página. Si algo no aparece, revisa que entraste en la misma cuenta y mira tus compras. Si aún falta, habla con soporte e indica el correo y la fecha del pedido. Nunca envíes número de tarjeta, contraseña ni código.",
    links:
      "Tienda dentro del juego|Mis compras|Contacto y soporte|Preguntas frecuentes|Términos de uso|Privacidad",
  },
};
export const catalogMessages = (lang: Lang) => featureMessages(lang, messages);
