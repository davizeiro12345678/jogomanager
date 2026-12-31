import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Olheiros",
  level: "Departamento nível {n} de 5. Quanto maior o nível, mais nomes por rodada.",
  send: "Enviar olheiros",
  sent: "Os olheiros voltaram com {n} nomes.",
  names: "Nomes observados",
  person: "{pos} · {age} anos · {club}",
  value: "Valor {fee}",
  premium: "Relatório premium",
  premiumHint:
    "Traz as {n} maiores promessas de até 23 anos de clubes sorteados. É ilimitado com o passe de temporada.",
  premiumUse: "Usar um relatório",
  store: "Conseguir relatórios na loja",
  noReport: "Você não tem relatórios premium. Consiga mais na loja.",
  failed: "Não foi possível usar o relatório agora. Tente de novo.",
  lost: "A carreira mudou durante o pedido. Confira seu histórico de moedas antes de tentar de novo.",
  usedPass: "Relatório do passe usado: {n} promessas encontradas.",
  used: "Relatório usado: {n} promessas encontradas. Restam {left}.",
  guest: "Entre na sua conta para usar relatórios premium.",
  unsure: "A conexão falhou. Veja quantos relatórios você tem antes de tentar de novo.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Scouts",
    level: "Department level {n} of 5. The higher the level, the more names each round.",
    send: "Send scouts",
    sent: "The scouts came back with {n} names.",
    names: "Players watched",
    person: "{pos} · age {age} · {club}",
    value: "Value {fee}",
    premium: "Premium report",
    premiumHint:
      "Brings the {n} best prospects up to age 23 from clubs drawn at random. Unlimited with the season pass.",
    premiumUse: "Use a report",
    store: "Get reports in the store",
    noReport: "You have no premium reports. Get more in the store.",
    failed: "The report could not be used now. Try again.",
    lost: "Your career changed during the request. Check your coin history before you try again.",
    usedPass: "Pass report used: {n} prospects found.",
    used: "Report used: {n} prospects found. {left} left.",
    guest: "Sign in to use premium reports.",
    unsure: "The connection failed. Check how many reports you have before you try again.",
  },
  es: {
    title: "Ojeadores",
    level: "Departamento nivel {n} de 5. Cuanto mayor el nivel, más nombres por jornada.",
    send: "Enviar ojeadores",
    sent: "Los ojeadores volvieron con {n} nombres.",
    names: "Jugadores observados",
    person: "{pos} · {age} años · {club}",
    value: "Valor {fee}",
    premium: "Informe premium",
    premiumHint:
      "Trae las {n} mayores promesas de hasta 23 años de clubes sorteados. Es ilimitado con el pase de temporada.",
    premiumUse: "Usar un informe",
    store: "Conseguir informes en la tienda",
    noReport: "No tienes informes premium. Consigue más en la tienda.",
    failed: "No se pudo usar el informe ahora. Inténtalo de nuevo.",
    lost: "La carrera cambió durante la solicitud. Revisa tu historial de monedas antes de intentarlo de nuevo.",
    usedPass: "Informe del pase usado: {n} promesas encontradas.",
    used: "Informe usado: {n} promesas encontradas. Quedan {left}.",
    guest: "Entra en tu cuenta para usar informes premium.",
    unsure: "Falló la conexión. Revisa cuántos informes tienes antes de intentarlo de nuevo.",
  },
};

export const scoutingMessages = (lang: Lang) => featureMessages(lang, messages);
